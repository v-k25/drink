import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { eligibilityAccepted } from '../../../server/age-gate'
import { readCatalogue } from '../../../server/catalogue'
import { loadRecipe, loadRelated } from '../../../server/recipes'
import { readReviews } from '../../../server/reviews'
import { toBottles } from '../../catalogue/bottle'
import Gate from '../gate'
import Detail, { DetailUnavailable } from '../components/detail'

// Recipe ids are slug primary keys (verified: every id matches this charset);
// anything else cannot be an eligible recipe and 404s before any read.
const SAFE_ID = /^[A-Za-z0-9._~-]{1,200}$/

const GENERIC_METADATA: Metadata = {
  title: 'Find a recipe | Socifer',
  description: 'Browse curated cocktail and mocktail recipes.',
  robots: { index: false },
}

// The recipe name never appears in metadata before the eligibility gate. So a search engine sees the same age check on every
// recipe, and these pages stay out of its results.
export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const { id } = await params
  if (!SAFE_ID.test(id) || !(await eligibilityAccepted())) return GENERIC_METADATA
  const outcome = await loadRecipe(id)
  if (outcome.state !== 'ok' || !outcome.data) return GENERIC_METADATA
  const recipe = outcome.data
  return {
    title: `${recipe.name} | Socifer`,
    description: recipe.description ?? `A curated ${recipe.alcoholType === 'mocktail' ? 'mocktail' : 'cocktail'} recipe on Socifer.`,
  }
}

// Gate first; then eligible id only else 404. Database errors fail closed with
// a clear unavailable state — no content, never legacy or draft rows.
export default async function RecipePage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ from?: string | string[] }> }) {
  const { id } = await params
  const eligible = await eligibilityAccepted()
  if (!eligible) return <Gate />
  if (!SAFE_ID.test(id)) notFound()
  const outcome = await loadRecipe(id)
  if (outcome.state === 'unavailable') return <DetailUnavailable />
  if (outcome.state !== 'ok' || !outcome.data) notFound()
  const recipe = outcome.data
  // Bottles are optional: without the catalogue the recipe still shows.
  const [related, bottles, reviews] = await Promise.all([loadRelated(recipe), readCatalogue().then(toBottles).catch(() => []), readReviews('recipe', [recipe.id])])
  const { from } = await searchParams
  return <Detail returnTo={typeof from === 'string' ? from : undefined} recipe={recipe} bottles={bottles} reviews={reviews} related={related.state === 'ok' ? related.data : null} />
}
