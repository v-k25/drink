import 'server-only'

import type { OwnReview, Review, Target, Values } from '../app/reviews/rules'
import { cached, completeRows, COUNTED, MAX_ROWS, supabase } from './supabase'

// Reviews. Everyone reads the approved ones with the anon key; a signed-in person writes with their own token. Row Level Security
// decides both: nobody can approve a review, write as someone else, or read a waiting one that isn't theirs.

// A bottle's sizes share their reviews, so it is found by several ids.
const drink = (kind: Target['kind'], ids: readonly string[]) => `${kind}_id=in.(${ids.map(id => `%22${encodeURIComponent(id)}%22`).join(',')})`
const isReview = (r: Record<string, unknown>) => typeof r?.name === 'string' && r.name !== '' && Number.isInteger(r.rating) && (r.comment === null || typeof r.comment === 'string')

// Saved for five minutes, like the catalogue, so a newly approved review can take that long to show. Null: they can't be read now.
export async function readReviews(kind: Target['kind'], ids: readonly string[]): Promise<Review[] | null> {
  try {
    const response = await supabase('public', `/rest/v1/reviews?select=id,name,rating,comment,created_at&${drink(kind, ids)}&order=created_at.desc,id.asc&limit=${MAX_ROWS}`, { ...cached('reviews'), headers: COUNTED })
    if (response.status !== 200) throw new Error(`HTTP ${response.status}`)
    const rows = await completeRows(response) as Record<string, unknown>[] | null
    if (!rows || !rows.every(row => isReview(row) && typeof row.id === 'string' && typeof row.created_at === 'string')) throw new Error('incomplete or unexpected row')
    return rows.map(row => ({ id: row.id, name: row.name, rating: row.rating, comment: row.comment, date: row.created_at }) as Review)
  } catch (error) {
    console.error('reviews: read failed:', error instanceof Error ? error.message : error)
    return null
  }
}

// The writes below throw when they fail. The message has the code only: Postgres puts the rejected row, name included, in its own.
async function write(token: string, path: string, init: { method: string; body?: string; headers?: Record<string, string> }): Promise<Response> {
  const response = await supabase('public', `/rest/v1/reviews${path}`, { ...init, token, cache: 'no-store' })
  if (response.ok) return response
  const { code } = await response.json().catch(() => ({})) as { code?: string }
  throw new Error(`HTTP ${response.status} ${code ?? ''}`)
}

// This person's review of the drink, and the name they used last, to fill in the form.
export async function readOwnReview(token: string, kind: Target['kind'], ids: readonly string[]): Promise<{ own: OwnReview | null; name: string }> {
  const rows = await (await write(token, `?select=bottle_id,recipe_id,name,rating,comment,status&order=updated_at.desc&limit=${MAX_ROWS}`, { method: 'GET' })).json() as Record<string, unknown>[]
  if (!Array.isArray(rows) || !rows.every(isReview)) throw new Error('unexpected row')
  const found = rows.find(row => ids.includes(row[`${kind}_id`] as string))
  return { own: found ? { name: found.name, rating: found.rating, comment: found.comment, status: found.status } as OwnReview : null, name: (rows[0]?.name as string | undefined) ?? '' }
}

// Changes their review of this drink, or adds one. Either way it waits to be approved.
export async function saveReview(token: string, kind: Target['kind'], ids: readonly string[], id: string, { rating, name, comment }: Values): Promise<void> {
  const values = { rating, name, comment: comment || null }
  const changed: unknown = await (await write(token, `?${drink(kind, ids)}&select=id`, { method: 'PATCH', headers: { Prefer: 'return=representation' }, body: JSON.stringify(values) })).json()
  if (Array.isArray(changed) && changed.length) return
  await write(token, '', { method: 'POST', headers: { Prefer: 'return=minimal' }, body: JSON.stringify({ [`${kind}_id`]: id, ...values }) })
}

export async function deleteReview(token: string, kind: Target['kind'], ids: readonly string[]): Promise<void> {
  await write(token, `?${drink(kind, ids)}`, { method: 'DELETE', headers: { Prefer: 'return=minimal' } })
}
