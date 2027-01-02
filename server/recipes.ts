import 'server-only'

import { cache } from 'react'
import type { IngredientDetail, PreparationMethod, RecipeRow } from '../app/find-my-drink/recipe'
import { cached, completeRows, COUNTED, MAX_ROWS, supabase } from './supabase'

// Recipes: the publishable rows of public.drinks, read with the anon key through its Row Level Security policy.
//
// Only reviewed recipes may show. The same rule is applied three times: by the policy, in the request below, and to
// every returned row. One bad row fails the whole read, and the pages say "unavailable" rather than show a draft.
// There is one read, of every recipe; the recipe page and "More like this" pick from it, so they cost no extra calls.

// The single source of the eligible predicate, appended to every drinks read.
const ELIGIBLE_PARAMS: readonly (readonly [string, string])[] = [
  ['status', 'eq.published'],
  ['editorial_ready', 'is.true'],
  ['alcohol_type', 'in.(cocktail,mocktail)'],
  ['source_name', 'not.is.null'],
  ['source_url', 'not.is.null'],
  ['source_retrieved_at', 'not.is.null'],
  ['content_origin', 'not.is.null'],
  ['recipe_quality_issues', 'eq.{}'],
]

const COLUMNS = 'id,name,status,editorial_ready,description,category,base_spirit,alcohol_type,ingredients,preparation,ingredient_details,recipe_yield,servings,preparation_method,recipe_quality_issues,glassware,garnish,abv,prep_time_min,ice_type,allergens,has_caffeine,featured,source_name,source_url,source_retrieved_at,content_origin,image_url,image_alt'

export type ReadOutcome<T> =
  | { state: 'ok'; data: T }
  | { state: 'not-ready' }
  | { state: 'unavailable' }

const isText = (value: unknown): value is string => typeof value === 'string' && value.trim().length > 0

// The optional stored original image: null/absent is unknown; a present value
// must be a non-empty https URL of at most 2048 characters or the row fails
// closed. Relative and http values never pass — presentation then falls back
// to the hand-authored artwork.
function isHttpsImageUrl(value: unknown): value is string {
  if (typeof value !== 'string' || value.length === 0 || value.length > 2048) return false
  try {
    return new URL(value).protocol === 'https:'
  } catch {
    return false
  }
}

// Re-check the frozen eligible predicate in full on every returned row (defense
// in depth on top of the REST filter). Returns null for any failing row.
function toRecipeRow(value: unknown): RecipeRow | null {
  if (typeof value !== 'object' || value === null) return null
  const r = value as Record<string, unknown>
  if (r.status !== 'published' || r.editorial_ready !== true) return null
  if (r.alcohol_type !== 'cocktail' && r.alcohol_type !== 'mocktail') return null
  if (!isText(r.id) || !isText(r.name)) return null
  if (!isText(r.source_name) || !isText(r.source_url) || !isText(r.source_retrieved_at) || !isText(r.content_origin)) return null
  if (!Array.isArray(r.ingredients) || !r.ingredients.every(isText)) return null
  if (!Array.isArray(r.preparation) || !r.preparation.every(isText)) return null
  if (r.ingredients.length === 0 || r.preparation.length === 0) return null
  if (!Array.isArray(r.recipe_quality_issues) || r.recipe_quality_issues.length !== 0) return null
  if (r.ingredient_details !== null && (!Array.isArray(r.ingredient_details) || !r.ingredient_details.every(isIngredientDetail))) return null
  if (r.recipe_yield !== null && typeof r.recipe_yield !== 'string') return null
  if (r.servings !== null && (typeof r.servings !== 'number' || !Number.isInteger(r.servings) || r.servings <= 0)) return null
  if (r.preparation_method !== null && !['shake', 'stir', 'blend', 'build', 'batch', 'hot'].includes(String(r.preparation_method))) return null
  if (r.prep_time_min !== null && (typeof r.prep_time_min !== 'number' || !Number.isInteger(r.prep_time_min) || r.prep_time_min < 0)) return null
  if (r.ice_type !== null && typeof r.ice_type !== 'string') return null
  if (r.allergens !== null && (!Array.isArray(r.allergens) || !r.allergens.every(isText))) return null
  if (r.has_caffeine !== null && typeof r.has_caffeine !== 'boolean') return null
  if (r.description !== null && typeof r.description !== 'string') return null
  if (r.base_spirit !== null && typeof r.base_spirit !== 'string') return null
  if (r.category !== null && typeof r.category !== 'string') return null
  if (r.glassware !== null && typeof r.glassware !== 'string') return null
  if (r.garnish !== null && typeof r.garnish !== 'string') return null
  if (r.abv !== null && (typeof r.abv !== 'number' || !Number.isFinite(r.abv) || r.abv < 0 || r.abv > 100)) return null
  if (r.image_url !== null && r.image_url !== undefined && !isHttpsImageUrl(r.image_url)) return null
  if (r.image_alt !== null && r.image_alt !== undefined && typeof r.image_alt !== 'string') return null
  if (typeof r.featured !== 'boolean') return null
  return {
    id: r.id,
    name: r.name,
    description: r.description,
    category: r.category,
    baseSpirit: r.base_spirit,
    alcoholType: r.alcohol_type,
    ingredients: r.ingredients,
    preparation: r.preparation,
    ingredientDetails: r.ingredient_details,
    recipeYield: r.recipe_yield,
    servings: r.servings,
    preparationMethod: r.preparation_method as PreparationMethod | null,
    prepTimeMin: r.prep_time_min,
    iceType: r.ice_type,
    allergens: r.allergens,
    hasCaffeine: r.has_caffeine,
    glassware: r.glassware,
    garnish: r.garnish,
    abv: r.abv,
    featured: r.featured,
    sourceName: r.source_name,
    sourceUrl: r.source_url,
    sourceRetrievedAt: r.source_retrieved_at,
    contentOrigin: r.content_origin,
    imageUrl: typeof r.image_url === 'string' ? r.image_url : null,
    imageAlt: typeof r.image_alt === 'string' ? r.image_alt : null,
  }
}

function isIngredientDetail(value: unknown): value is IngredientDetail {
  if (typeof value !== 'object' || value === null) return false
  const detail = value as Record<string, unknown>
  return isText(detail.raw) && (detail.name === null || typeof detail.name === 'string') &&
    (detail.amount === null || (typeof detail.amount === 'string' && detail.amount.trim().length > 0)) &&
    (detail.unit === null || typeof detail.unit === 'string')
}

// PostgREST rejects filters/selects on a column that is absent from its schema
// cache with 42703 (undefined column) or a PGRST204 message naming the column.
// Before the director-owned editorial migration is applied, that is the expected
// response to the eligible predicate — mapped to 'not-ready', not to an outage.
function isNotReadyError(payload: { code?: string; message?: string } | null): boolean {
  if (!payload) return false
  return payload.code === '42703' || /editorial_ready/.test(payload.message ?? '')
}

export const loadRecipes = cache(async (): Promise<ReadOutcome<RecipeRow[]>> => {
  const query = new URLSearchParams([['select', COLUMNS], ...ELIGIBLE_PARAMS.map(([name, value]) => [name, value]), ['order', 'id.asc'], ['limit', String(MAX_ROWS)]])
  try {
    const response = await supabase('public', `/rest/v1/drinks?${query}`, { ...cached('recipes'), headers: COUNTED })
    if (!response.ok) {
      const payload = (await response.json().catch(() => null)) as { code?: string; message?: string } | null
      if (isNotReadyError(payload)) return { state: 'not-ready' }
      throw new Error(`HTTP ${response.status} ${payload?.code ?? ''}`)
    }
    const rows = await completeRows(response)
    if (!rows) throw new Error('incomplete')
    const recipes = rows.map(toRecipeRow).filter(row => row !== null)
    if (recipes.length !== rows.length) throw new Error('a row is not publishable')
    return { state: 'ok', data: recipes }
  } catch (error) {
    console.error('recipes: read failed:', error instanceof Error ? error.message : error)
    return { state: 'unavailable' }
  }
})

// One publishable recipe, or null: the page then answers 404.
export async function loadRecipe(id: string): Promise<ReadOutcome<RecipeRow | null>> {
  const all = await loadRecipes()
  return all.state === 'ok' ? { state: 'ok', data: all.data.find(row => row.id === id) ?? null } : all
}

// More like this: the same base spirit, or other mocktails when there is none.
export async function loadRelated(recipe: RecipeRow, limit = 4): Promise<ReadOutcome<RecipeRow[]>> {
  const all = await loadRecipes()
  if (all.state !== 'ok') return all
  // Keep neighbours in both directions so the first four recipes don't get every link.
  const group = all.data.filter(row => row.alcoholType === recipe.alcoholType && row.baseSpirit === recipe.baseSpirit)
    .sort((a, b) => (a.preparationMethod ?? '').localeCompare(b.preparationMethod ?? '') || a.name.localeCompare(b.name, 'en-IN'))
  const index = group.findIndex(row => row.id === recipe.id)
  const start = Math.max(0, Math.min(index - Math.floor(limit / 2), group.length - limit - 1))
  return { state: 'ok', data: group.slice(start, start + limit + 1).filter(row => row.id !== recipe.id).slice(0, limit) }
}
