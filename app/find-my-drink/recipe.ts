// app/find-my-drink/recipe.ts
// What a recipe is, and shared pure helpers for showing one. No 'server-only' import: this runs in server components
// and the making client component alike, always over rows validated by server/recipes.ts.

export type IngredientDetail = { raw: string; name: string | null; amount: string | null; unit: string | null }
export type PreparationMethod = 'shake' | 'stir' | 'blend' | 'build' | 'batch' | 'hot'

export type RecipeRow = {
  id: string
  name: string
  description: string | null
  category: string | null
  baseSpirit: string | null
  alcoholType: 'cocktail' | 'mocktail'
  ingredients: string[]
  preparation: string[]
  ingredientDetails: IngredientDetail[] | null
  recipeYield: string | null
  servings: number | null
  preparationMethod: PreparationMethod | null
  prepTimeMin: number | null
  iceType: string | null
  allergens: string[] | null
  hasCaffeine: boolean | null
  glassware: string | null
  garnish: string | null
  abv: number | null
  featured: boolean
  sourceName: string
  sourceUrl: string
  sourceRetrievedAt: string
  contentOrigin: string
  imageUrl: string | null
  imageAlt: string | null
}

// One on-brand placeholder (public/images/recipe-placeholder.svg) for every
// recipe without a stored photo. It replaced the per-spirit bottle drawings,
// whose mixed colours looked broken next to real photos. The base spirit is
// still shown in text on the card.
export function artFor(_baseSpirit: string | null): string {
  return '/images/recipe-placeholder.svg'
}

export function capitalize(value: string): string {
  return value.length > 0 ? value[0].toUpperCase() + value.slice(1) : value
}

// Cards and the detail hero prefer the stored original image when present
// (alt from image_alt, else the recipe name); otherwise the hand-authored
// artwork renders decoratively with an empty alt. image_url is already
// validated by the query layer, so this always runs over validated data.
export function imageFor(
  imageUrl: string | null,
  imageAlt: string | null,
  baseSpirit: string | null,
  name: string,
): { src: string; alt: string } {
  if (imageUrl !== null) return { src: imageUrl, alt: imageAlt ?? name }
  return { src: artFor(baseSpirit), alt: '' }
}

// Cocktails that also need a liqueur, Campari or vermouth, which the catalogue doesn't list (owner, 2026-12-26): people
// find them by browsing or searching, but filters and quiz suggestions leave them out. Bitters don't count.
// When the catalogue gains one of these, remove its word here; scripts/recipe-guided-check.cjs fails as a reminder.
export const UNLISTED_BOTTLES = ['campari', 'vermouth', 'cointreau', 'triple sec', 'liqueur', 'schnapps', 'creme de', 'chartreuse', 'kahlua'] as const
export function needsUnlistedBottle(row: Pick<RecipeRow, 'alcoholType' | 'ingredients'>): boolean {
  return row.alcoholType === 'cocktail' && row.ingredients.some(line => UNLISTED_BOTTLES.some(word => line.toLowerCase().includes(word)))
}

// Type line from the stored alcohol_type and base_spirit columns; never inferred.
export function typeLabel(alcoholType: 'cocktail' | 'mocktail', baseSpirit: string | null): string {
  const label = alcoholType === 'mocktail' ? 'Mocktail' : 'Cocktail'
  return baseSpirit ? `${label} · ${capitalize(baseSpirit)}` : label
}

// Only a local finder URL may be used for the return link.
export function safeResultsHref(value: string | undefined): string {
  if (!value || value.length > 4000) return '/find-my-drink'
  try {
    const url = new URL(value, 'https://allcheers.local')
    if (url.origin !== 'https://allcheers.local' || url.pathname !== '/find-my-drink') return '/find-my-drink'
    return `${url.pathname}${url.search}${url.hash}`
  } catch { return '/find-my-drink' }
}

export function pickRecipeIds(ids: string[], seen: ReadonlySet<string>, random = Math.random, count = 3): string[] {
  const available = ids.filter(id => !seen.has(id))
  const picked: string[] = []
  while (picked.length < count && available.length) {
    picked.push(available.splice(Math.floor(random() * available.length), 1)[0])
  }
  return picked
}
