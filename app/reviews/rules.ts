// Reviews of bottles, cocktails and mocktails: what a review is and what the form accepts. Shared by the form and the server action.
// Pure: no I/O, so scripts/reviews-check.cjs runs it. The limits match the table's checks (migration 20261229000001_reviews).

// "bottle:JPR_012" or "recipe:dn-negroni", the same keys as saved drinks.
export type Target = { kind: 'bottle' | 'recipe'; id: string }
export const keyOf = ({ kind, id }: Target) => `${kind}:${id}`
export function parseKey(key: unknown): Target | null {
  const found = typeof key === 'string' ? /^(bottle|recipe):([A-Za-z0-9._~-]{1,200})$/.exec(key) : null
  return found && { kind: found[1] as Target['kind'], id: found[2] }
}
// The drink's page with the form open. Sign-in comes back here (afterSignIn in app/account/rules.ts).
export const reviewHref = ({ kind, id }: Target) => `/find-my-drink/${kind === 'bottle' ? 'bottle/' : ''}${encodeURIComponent(id)}?review=1`

export type Review = { id: string; name: string; rating: number; comment: string | null; date: string }
export type Status = 'pending' | 'approved' | 'rejected'
export type OwnReview = { name: string; rating: number; comment: string | null; status: Status }
export const STATUS_LABELS: Record<Status, string> = { pending: 'Waiting for approval', approved: 'Published', rejected: 'Not published' }

export const MAX_LENGTH = { name: 40, comment: 500 } as const
export type Values = { rating: number; name: string; comment: string }
export type Errors = Partial<Record<keyof Values, string>>

// What was sent, tidied. Anything that isn't the right type becomes empty, and then fails the check.
export function cleanValues(sent: unknown): Values {
  const { rating, name, comment } = (sent ?? {}) as Record<string, unknown>
  const text = (value: unknown) => typeof value === 'string' ? value.trim().slice(0, 1000) : ''
  return { rating: typeof rating === 'number' ? rating : 0, name: text(name).replace(/\s+/g, ' '), comment: text(comment) }
}
export function checkReview({ rating, name, comment }: Values): Errors {
  const errors: Errors = {}
  if (!Number.isInteger(rating) || rating < 1 || rating > 5) errors.rating = 'Pick 1 to 5 stars.'
  if (comment.length > MAX_LENGTH.comment) errors.comment = `Keep this under ${MAX_LENGTH.comment} characters.`
  if (!name) errors.name = 'Enter your name.'
  else if (name.length > MAX_LENGTH.name) errors.name = `Keep this under ${MAX_LENGTH.name} characters.`
  return errors
}

// "4.3", from every approved review.
export const average = (reviews: readonly Pick<Review, 'rating'>[]) => (reviews.reduce((sum, { rating }) => sum + rating, 0) / reviews.length).toFixed(1)
