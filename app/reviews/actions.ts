'use server'

import { allowRequest } from '../../server/rate-limit'
import { eligibilityAccepted } from '../../server/age-gate'
import { readCatalogue } from '../../server/catalogue'
import { loadRecipe } from '../../server/recipes'
import { deleteReview, readOwnReview, saveReview } from '../../server/reviews'
import { actionToken } from '../account/session'
import { toBottles } from '../catalogue/bottle'
import { sameDrink } from '../find-my-drink/pairing'
import { checkReview, cleanValues, parseKey, type Errors, type OwnReview, type Target } from './rules'

type Failed = { status: 'signed-out' | 'error' }

// Every call starts here: a drink we list, an adult, and a signed-in person. `ids` are the bottle's sizes, which share one review.
async function writing<T>(key: unknown, run: (token: string, target: Target, ids: string[]) => Promise<T>): Promise<T | Failed> {
  try {
    const target = parseKey(key)
    if (!target || !(await eligibilityAccepted())) return { status: 'error' }
    const ids = target.kind === 'recipe' ? await recipeIds(target.id) : await bottleIds(target.id)
    if (!ids.length) return { status: 'error' }
    const token = await actionToken()
    return token ? await run(token, target, ids) : { status: 'signed-out' }
  } catch (error) {
    console.error('reviews: action failed:', error instanceof Error ? error.message : 'unknown error')
    return { status: 'error' }
  }
}
async function recipeIds(id: string): Promise<string[]> {
  const recipe = await loadRecipe(id)
  return recipe.state === 'ok' && recipe.data ? [id] : []
}
async function bottleIds(id: string): Promise<string[]> {
  const bottles = toBottles(await readCatalogue()), bottle = bottles.find(item => item.id === id)
  return bottle ? bottles.filter(other => sameDrink(other, bottle)).map(other => other.id) : []
}

export async function openReview(key: string): Promise<Failed | { status: 'ready'; own: OwnReview | null; name: string }> {
  return writing(key, async (token, { kind }, ids) => ({ status: 'ready' as const, ...await readOwnReview(token, kind, ids) }))
}

export async function sendReview(key: string, sent: unknown): Promise<Failed | { status: 'invalid'; errors: Errors } | { status: 'sent' }> {
  const values = cleanValues(sent), errors = checkReview(values)
  if (Object.keys(errors).length) return { status: 'invalid', errors }
  if (!(await allowRequest('review'))) return { status: 'error' }
  return writing(key, async (token, { kind, id }, ids) => { await saveReview(token, kind, ids, id, values); return { status: 'sent' as const } })
}

export async function removeReview(key: string): Promise<Failed | { status: 'removed' }> {
  if (!(await allowRequest('review'))) return { status: 'error' }
  return writing(key, async (token, { kind }, ids) => { await deleteReview(token, kind, ids); return { status: 'removed' as const } })
}
