import { TASTES, reviewedDiscovery, type Taste } from './discovery'
import { search } from '../search'
import { needsUnlistedBottle, type PreparationMethod, type RecipeRow } from './recipe'

// Browse all recipes: search, filters, counts and keyset pagination over the rows from server/recipes.ts. Pure: no I/O.

const PAGE_SIZE = 24

export type ListingFilters = {
  q: string
  types: string[] // base spirits, OR within this facet
  drinkType: 'all' | 'cocktail' | 'mocktail'
  method: PreparationMethod | null
  maxIngredients: number | null
  tastes?: readonly Taste[] // OR within this facet; recipes with more of them lead the first picks
  unlisted?: boolean // also show cocktails that need a bottle we don't list
  picks?: string[] // restored choices; always intersected with the filtered eligible pool
}

export type ListingData = {
  pageRows: RecipeRow[]
  recommendations: RecipeRow[]
  matchingRows: RecipeRow[]
  shownTotal: number
  total: number
  eligibleTotal: number
  spiritChips: { name: string; count: number }[]
  typeChips: { value: ListingFilters['drinkType']; count: number }[]
  methodChips: { name: PreparationMethod; count: number }[]
  maxChips: { value: 3 | 5; count: number }[]
  tasteChips: { name: Taste; count: number }[]
  nextCursor: { name: string; id: string } | null
  hidden: number // cocktails left out only because they need a bottle we don't list
  close: boolean // the search only found near spellings
}

function matches(row: RecipeRow, filters: ListingFilters, tastesOf: ReadonlyMap<string, readonly Taste[]>, found: ReadonlySet<string>): boolean {
  const tastes = filters.tastes ?? []
  // Search and the All, Cocktails and Mocktails tabs show everything; the filter panel shows only what people can buy the bottles for.
  const filtering = filters.types.length > 0 || filters.method !== null || filters.maxIngredients !== null || tastes.length > 0
  return !(filtering && !filters.unlisted && needsUnlistedBottle(row)) && found.has(row.id) &&
    (filters.drinkType === 'all' || row.alcoholType === filters.drinkType) &&
    (filters.types.length === 0 || filters.types.includes(row.baseSpirit ?? '')) &&
    (filters.method === null || row.preparationMethod === filters.method) &&
    (filters.maxIngredients === null || row.ingredients.length <= filters.maxIngredients) &&
    (tastes.length === 0 || tastes.some(taste => tastesOf.get(row.id)?.includes(taste)))
}

function comparePair(nameA: string, idA: string, nameB: string, idB: string): number {
  const byName = nameA.localeCompare(nameB)
  return byName || (idA < idB ? -1 : idA > idB ? 1 : 0)
}

export function buildListingData(all: RecipeRow[], filters: ListingFilters, cursor: { name: string; id: string } | null): ListingData {
  // Tastes come from the reviewed records, so a recipe that changed since its review drops out of this filter.
  const tastesOf = new Map(all.map(row => [row.id, reviewedDiscovery(row)?.tastes ?? []]))
  const result = search(all, filters.q, row => [row.name, row.baseSpirit, ...row.ingredients])
  const found = new Set(result.items.map(row => row.id))
  const matchingRows = all.filter(row => matches(row, filters, tastesOf, found)).sort((a, b) => comparePair(a.name, a.id, b.name, b.id))
  const restored = [...new Set(filters.picks ?? [])].map(id => matchingRows.find(row => row.id === id)).filter((row): row is RecipeRow => row !== undefined).slice(0, 3)
  const tasteCount = (row: RecipeRow) => (filters.tastes ?? []).filter(taste => tastesOf.get(row.id)?.includes(taste)).length
  const choices = restored.length ? restored : [...matchingRows].sort((a, b) => tasteCount(b) - tasteCount(a) || Number(b.featured) - Number(a.featured) || comparePair(a.name, a.id, b.name, b.id)).slice(0, 3)
  const chosen = new Set(choices.map(row => row.id))
  const browseRows = matchingRows.filter(row => !chosen.has(row.id))
  let start = 0
  if (cursor) {
    const index = browseRows.findIndex(row => comparePair(row.name, row.id, cursor.name, cursor.id) > 0)
    start = index === -1 ? browseRows.length : index
  }
  const pageRows = browseRows.slice(start, start + PAGE_SIZE)
  const shownTotal = choices.length + start + pageRows.length
  const last = pageRows.at(-1)
  const nextCursor = last && shownTotal < matchingRows.length ? { name: last.name, id: last.id } : null
  const countWith = (overrides: Partial<ListingFilters>) => all.filter(row => matches(row, { ...filters, ...overrides }, tastesOf, found)).length
  const spirits = [...new Set(all.map(row => row.baseSpirit).filter((spirit): spirit is string => spirit !== null))].sort()
  const methods = [...new Set(all.map(row => row.preparationMethod).filter((method): method is PreparationMethod => method !== null))].sort()
  return {
    pageRows, recommendations: cursor ? [] : choices, matchingRows, shownTotal,
    total: matchingRows.length, eligibleTotal: all.length,
    spiritChips: spirits.map(name => ({ name, count: countWith({ types: filters.types.includes(name) ? filters.types : [...filters.types, name] }) })),
    typeChips: (['all', 'mocktail', 'cocktail'] as const).map(value => ({ value, count: countWith({ drinkType: value }) })),
    methodChips: methods.map(name => ({ name, count: countWith({ method: name }) })),
    maxChips: ([3, 5] as const).map(value => ({ value, count: countWith({ maxIngredients: value }) })),
    tasteChips: TASTES.map(name => ({ name, count: countWith({ tastes: [...new Set([...(filters.tastes ?? []), name])] }) })),
    nextCursor, hidden: countWith({ unlisted: true }) - matchingRows.length, close: result.close,
  }
}
