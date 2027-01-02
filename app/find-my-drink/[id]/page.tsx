import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { eligibilityAccepted } from '../../../server/age-gate'
import { readCatalogue } from '../../../server/catalogue'
import { loadRecipe, loadRelated } from '../../../server/recipes'
import { readReviews } from '../../../server/reviews'
import { toBottles } from '../../catalogue/bottle'
import { AgeWall } from '../gate'
import Detail, { DetailUnavailable } from '../components/detail'
import { metricIngredients } from '../metric'
import { capitalize, type RecipeRow } from '../recipe'

// Recipe ids are slug primary keys (verified: every id matches this charset);
// anything else cannot be an eligible recipe and 404s before any read.
const SAFE_ID = /^[A-Za-z0-9._~-]{1,200}$/

const GENERIC_METADATA: Metadata = {
  title: 'Find a recipe | Socifer',
  description: 'Browse curated cocktail and mocktail recipes.',
}

// The recipe for search engines, which can show it with its picture. It says only what the page says.
function recipeData(recipe: RecipeRow) {
  return JSON.stringify({
    '@context': 'https://schema.org', '@type': 'Recipe', name: recipe.name, description: recipe.description ?? undefined,
    image: `https://www.socifer.com/images/discover/${recipe.id}.webp`, recipeCategory: capitalize(recipe.alcoholType), recipeYield: recipe.recipeYield ?? undefined,
    prepTime: recipe.prepTimeMin ? `PT${recipe.prepTimeMin}M` : undefined,
    recipeIngredient: metricIngredients(recipe.ingredients).lines.map(line => line.display),
    recipeInstructions: recipe.preparation.map(text => ({ '@type': 'HowToStep', text })),
  }).replace(/</g, '\\u003c')
}

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const { id } = await params
  if (!SAFE_ID.test(id)) return GENERIC_METADATA
  const outcome = await loadRecipe(id)
  if (outcome.state !== 'ok' || !outcome.data) return GENERIC_METADATA
  const recipe = outcome.data
  return {
    title: `${recipe.name} recipe${recipe.name.length <= 24 ? ' – How to make it at home' : ''} | Socifer`,
    description: [
      recipe.description || `Make ${recipe.name} at home with measured ingredients.`,
      recipe.ingredients.some(line => /\boptional\b/i.test(line)) ? 'Optional extras included' : `${recipe.ingredients.length} ingredients`,
      `· ${recipe.preparation.length} ${recipe.preparation.length === 1 ? 'step' : 'steps'}`,
      recipe.prepTimeMin ? `· ${recipe.prepTimeMin} min prep` : '',
    ].filter(Boolean).join(' '),
  }
}

// Publishable id only, else 404; the age check lies on top until it is confirmed. Database errors fail closed with
// a clear unavailable state — no content, never legacy or draft rows.
export default async function RecipePage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ from?: string | string[] }> }) {
  const { id } = await params
  if (!SAFE_ID.test(id)) notFound()
  const outcome = await loadRecipe(id)
  if (outcome.state === 'unavailable') return <DetailUnavailable />
  if (outcome.state !== 'ok' || !outcome.data) notFound()
  const recipe = outcome.data
  // Bottles are optional: without the catalogue the recipe still shows.
  const [related, bottles, reviews] = await Promise.all([loadRelated(recipe), readCatalogue().then(toBottles).catch(() => []), readReviews('recipe', [recipe.id])])
  const { from } = await searchParams
  const page = <>
    <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: recipeData(recipe) }} />
    <Detail returnTo={typeof from === 'string' ? from : undefined} recipe={recipe} bottles={bottles} reviews={reviews} related={related.state === 'ok' ? related.data : null} />
  </>
  return await eligibilityAccepted() ? page : <AgeWall>{page}</AgeWall>
}
