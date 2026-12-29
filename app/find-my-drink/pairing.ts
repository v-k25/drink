import { kindOf, type Bottle } from '../catalogue/bottle'
import { strengthOf } from './bottles'
import { UNLISTED_BOTTLES, needsUnlistedBottle, type RecipeRow } from './recipe'

// Links between bottles and recipes, and from a bottle to others like it. Pure: no I/O. Checked by scripts/pairing-check.cjs.

const SHOWN = 3
const byId = (a: { id: string }, b: { id: string }) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0)
const perMl = (bottle: Bottle) => bottle.pricePaise / bottle.sizeMl
export const sameDrink = (a: Pick<Bottle, 'brand' | 'name'>, b: Pick<Bottle, 'brand' | 'name'>) => a.brand === b.brand && a.name === b.name

// "Similar" rests on one flavour word (and mild or strong for beer), so pages say "similar flavour", never "tastes the same".
// Red and white wine, or dark and white rum, never count as similar, nor does a bottle under 40% or over 2.5 times the price.
// Closest in price first. `less` is at least 10% cheaper for the same volume, and costs less to buy. `nearby` ignores
// flavour and is only filled when nothing shares it, so no page is a dead end.
export function similarBottles(all: readonly Bottle[], bottle: Bottle): { less: Bottle[]; similar: Bottle[]; nearby: Bottle[]; sizes: Bottle[] } {
  const near = (a: Bottle, b: Bottle) => Math.abs(perMl(a) - perMl(bottle)) - Math.abs(perMl(b) - perMl(bottle)) || byId(a, b)
  const others = all.filter(other => other.id !== bottle.id && other.kind === bottle.kind)
  const priced = others.filter(other => !sameDrink(other, bottle) && strengthOf(other) === strengthOf(bottle)
    && (bottle.kind === 'whisky' || styleOf(other.kind, other.name) === styleOf(bottle.kind, bottle.name))
    && perMl(other) >= perMl(bottle) * 0.4 && perMl(other) <= perMl(bottle) * 2.5).sort(near)
  const alike = priced.filter(other => other.flavour === bottle.flavour)
  const less = alike.filter(other => perMl(other) <= perMl(bottle) * 0.9 && other.pricePaise < bottle.pricePaise).slice(0, SHOWN)
  return { less, similar: alike.filter(other => !less.includes(other)).slice(0, SHOWN), nearby: alike.length ? [] : priced.slice(0, SHOWN), sizes: others.filter(other => sameDrink(other, bottle)).sort((a, b) => a.sizeMl - b.sizeMl) }
}

// Kinds inside a spirit that matter in a recipe, read from the bottle's name or the recipe's own ingredient line.
type Style = 'sparkling' | 'red' | 'white' | 'dark' | 'bourbon' | 'irish'
const STYLES: Partial<Record<Bottle['kind'], readonly [RegExp, Style][]>> = {
  wine: [[/bubbly red/i, 'red'], [/sparkling|bubbly|brut|champagne|prosecco/i, 'sparkling'], [/\bred\b|shiraz|cabernet/i, 'red'], [/white|blanc/i, 'white']],
  rum: [[/dark|black|xxx/i, 'dark'], [/white|light|blanca/i, 'white']],
  whisky: [[/bourbon|tennessee/i, 'bourbon'], [/irish/i, 'irish']],
}
const styleOf = (kind: Bottle['kind'], text: string): Style | null => STYLES[kind]?.find(([pattern]) => pattern.test(text))?.[1] ?? null
const baseWords: Partial<Record<Bottle['kind'], RegExp>> = { wine: /wine|champagne|prosecco/i, rum: /\brum\b/i, whisky: /whisk|bourbon|scotch/i }
function recipeStyle(row: Pick<RecipeRow, 'ingredients'>, kind: Bottle['kind']): Style | null {
  const line = row.ingredients.find(ingredient => baseWords[kind]?.test(ingredient))
  return line ? styleOf(kind, line) : null
}
const baseKind = (row: Pick<RecipeRow, 'alcoholType' | 'baseSpirit'>) => row.alcoholType === 'cocktail' && row.baseSpirit ? kindOf(row.baseSpirit) : null

// Recipes to make with a bottle's kind of drink: never one that also needs a bottle we don't list. The bottle's own style comes
// first (dark rum recipes for a dark rum); red, white and sparkling wine are never swapped.
export function recipesFor(bottle: Bottle, rows: readonly RecipeRow[]): RecipeRow[] {
  const style = styleOf(bottle.kind, bottle.name)
  const fits = (row: RecipeRow) => Number(recipeStyle(row, bottle.kind) === style)
  return rows.filter(row => baseKind(row) === bottle.kind && !needsUnlistedBottle(row) && (bottle.kind !== 'wine' || fits(row)))
    .sort((a, b) => fits(b) - fits(a) || Number(b.featured) - Number(a.featured) || a.name.localeCompare(b.name) || byId(a, b))
}

// Flavoured spirits (orange vodka, mango rum) are left out where at least three plain bottles remain.
export const FLAVOURED = /flavou?r|infused|orange|jamun|mango|apple|lemon|lime|limon|citron|cranberr|mint|coffee|chilli|coconut|vanilla/i

// Up to three bottles for a recipe, cheaper to dearer (10th, 45th and 80th percentile): its style when we have it, plain rather than flavoured.
export function bottlesFor(row: Pick<RecipeRow, 'alcoholType' | 'baseSpirit' | 'ingredients'>, all: readonly Bottle[]): Bottle[] {
  const kind = baseKind(row)
  if (!kind) return []
  const style = recipeStyle(row, kind), ofKind = all.filter(bottle => bottle.kind === kind)
  const styled = style ? ofKind.filter(bottle => styleOf(kind, bottle.name) === style) : []
  // Recipes ask for a cold lager, so beer means a mild one.
  const mild = ofKind.filter(bottle => strengthOf(bottle) === 'mild')
  const fitting = mild.length ? mild : styled.length || kind === 'wine' ? styled : ofKind
  const plain = fitting.filter(bottle => !FLAVOURED.test(bottle.name))
  const pool = [...(plain.length ? plain : fitting)].sort((a, b) => a.price750Paise - b.price750Paise || byId(a, b))
  return pool.length <= SHOWN ? pool : [0.1, 0.45, 0.8].map(share => pool[Math.floor((pool.length - 1) * share)])
}

// The bottles a recipe needs that the catalogue doesn't have, by the recipe's own names: "Campari", "Sweet Vermouth".
export function unlistedNames(row: Pick<RecipeRow, 'alcoholType' | 'ingredients' | 'ingredientDetails'>): string[] {
  if (!needsUnlistedBottle(row)) return []
  return [...new Set((row.ingredientDetails ?? []).flatMap(({ name }) => name && UNLISTED_BOTTLES.some(word => name.toLowerCase().includes(word)) ? [name] : []))]
}

// Alcohol in one serving, in Indian standard drinks (10 g of alcohol, about 30 ml of spirit), to the nearest half. The strengths are
// typical ones, so the result is an estimate. Null when an amount, a serving or a strength isn't clear: say nothing rather than guess.
const STRENGTHS: readonly [RegExp, number][] = [
  [/bitters/i, 45], [/triple sec|cointreau/i, 40], [/chartreuse/i, 55], [/campari/i, 25], [/vermouth/i, 16], [/maraschino/i, 32], [/kahlua|coffee liqueur/i, 20],
  [/creme de/i, 24], [/schnapps/i, 20], [/champagne|prosecco|\bwine\b/i, 12], [/\b(lager|beer|stout)\b/i, 5],
  [/\b(gin|vodka|rum|whisky|whiskey|bourbon|scotch|tequila|brandy|cognac)\b/i, 40], [/liqueur/i, 24],
]
const NOT_ALCOHOL = /ginger (beer|ale)|root beer|vinegar|alcohol.free|non.alcoholic/i
const ML: Record<string, number> = { ml: 1, oz: 29.5735, tbsp: 15, tablespoon: 15, tablespoons: 15, tsp: 5, teaspoon: 5, teaspoons: 5, cup: 240, cups: 240, dash: 1, dashes: 1 }
const GRAMS_PER_ML = 0.789, STANDARD_DRINK_GRAMS = 10
export function standardDrinks(row: Pick<RecipeRow, 'alcoholType' | 'servings' | 'ingredientDetails'>): number | null {
  if (row.alcoholType !== 'cocktail' || !row.servings || !row.ingredientDetails) return null
  let grams = 0
  for (const { raw, amount, unit } of row.ingredientDetails) {
    const strength = NOT_ALCOHOL.test(raw) ? undefined : STRENGTHS.find(([pattern]) => pattern.test(raw))?.[1]
    if (strength === undefined) continue
    const ml = Number(amount) * (ML[(unit ?? '').toLowerCase().replace(/\.$/, '')] ?? NaN)
    if (!(ml > 0)) return null
    grams += ml * strength / 100 * GRAMS_PER_ML
  }
  const drinks = Math.round(grams / row.servings / STANDARD_DRINK_GRAMS * 2) / 2
  return drinks > 0 ? drinks : null
}
