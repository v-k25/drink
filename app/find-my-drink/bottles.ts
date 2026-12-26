import type { Bottle, Kind } from '../catalogue/bottle'
import { search } from '../search'
import type { Taste } from './discovery'
import type { SpiritMatch, Spirit } from './spirit'

// Find a Drink's main result (tools redesign, TR2): the stocked bottles of the picked spirit within a budget band.
// Pure: no I/O, so scripts/spirit-check.cjs runs it directly. Bottles come from toBottles().

export const BANDS = ['u1', 'b2', 'b4', 'o4', 'any'] as const
export type Band = typeof BANDS[number]
type BandInfo = { label: string; minPaise: number; maxPaise: number; targetPaise: number | null }
// Bands compare the 750 ml-equivalent price. `max` is exclusive. `target` is the price "Recommended" sorts closest to;
// No limit uses the spirit's median price instead.
export const BAND_INFO: Record<Band, BandInfo> = {
  u1: { label: 'Under ₹1,000', minPaise: 0, maxPaise: 100_000, targetPaise: 75_000 },
  b2: { label: '₹1,000–2,000', minPaise: 100_000, maxPaise: 200_000, targetPaise: 150_000 },
  b4: { label: '₹2,000–4,000', minPaise: 200_000, maxPaise: 400_000, targetPaise: 300_000 },
  o4: { label: '₹4,000+', minPaise: 400_000, maxPaise: Number.MAX_SAFE_INTEGER, targetPaise: 600_000 },
  any: { label: 'No limit', minPaise: 0, maxPaise: Number.MAX_SAFE_INTEGER, targetPaise: null },
}
// A spirit is only picked when the band has at least this many of its bottles.
export const MIN_BOTTLES = 2
const JUST_OVER = 3

export const SORTS = ['recommended', 'low', 'high'] as const
export type Sort = typeof SORTS[number]
export const SORT_LABELS: Record<Sort, string> = { recommended: 'Recommended', low: 'Price: low to high', high: 'Price: high to low' }

export const inBand = (bottle: Bottle, band: Band) => bottle.price750Paise >= BAND_INFO[band].minPaise && bottle.price750Paise < BAND_INFO[band].maxPaise
const ofSpirit = (bottles: readonly Bottle[], spirit: Spirit) => bottles.filter(bottle => bottle.kind === spirit)

export type SpiritPick = {
  // The best match with enough bottles in the band, and the runner-up for "Try X instead" (null when no other qualifies).
  top: SpiritMatch; alternative: SpiritMatch | null
  // False when no spirit has two bottles in the band: `top` is then the best match regardless, and its grid is empty or thin.
  stocked: boolean
}

// `matches` is rankSpirits() output, best first. The budget filters it; it never reorders it.
export function pickSpirit(matches: readonly SpiritMatch[], bottles: readonly Bottle[], band: Band): SpiritPick {
  const stocked = matches.filter(match => ofSpirit(bottles, match.profile.spirit).filter(bottle => inBand(bottle, band)).length >= MIN_BOTTLES)
  if (!stocked.length) return { top: matches[0], alternative: matches[1] ?? null, stocked: false }
  return { top: stocked[0], alternative: stocked[1] ?? null, stocked: true }
}

// Beer comes in two clear groups, 4.5–5% and 7–8%. Other drinks sit too close together for a strength filter to help.
export const STRENGTHS = ['mild', 'strong'] as const
export type Strength = typeof STRENGTHS[number]
export const STRENGTH_LABELS: Record<Strength, string> = { mild: 'Mild, up to 5%', strong: 'Strong, 7% and up' }
export const strengthOf = (bottle: Bottle): Strength | null => bottle.kind !== 'beer' ? null : bottle.abv < 6 ? 'mild' : 'strong'

// Price ranges for each kind, for the price of the pack itself. Each splits the kind into useful groups; kinds with few bottles have none.
const PRICE_STEPS: Partial<Record<Kind, readonly number[]>> = {
  gin: [2000, 2800], vodka: [800, 2000], rum: [600, 1200], whisky: [1000, 3000], brandy: [1000], wine: [500, 1500], beer: [150, 180],
}
export type PriceRange = { key: string; label: string; count: number }
export const priceRangeOf = (bottle: Bottle) => String((PRICE_STEPS[bottle.kind] ?? []).filter(step => bottle.pricePaise >= step * 100).length)
export function countPrices(list: readonly Bottle[]): PriceRange[] {
  const steps = list.length ? PRICE_STEPS[list[0].kind] ?? [] : []
  if (!steps.length) return []
  const rupees = (value: number) => '₹' + value.toLocaleString('en-IN')
  const labels = ['Under ' + rupees(steps[0]), ...steps.map((step, index) => index + 1 < steps.length ? `${rupees(step)}–${steps[index + 1].toLocaleString('en-IN')}` : rupees(step) + '+')]
  return labels.map((label, index) => ({ key: String(index), label, count: list.filter(bottle => priceRangeOf(bottle) === String(index)).length })).filter(range => range.count > 0)
}

// The sheet's "grain" means clean and neutral. That reads right on a whisky, but not on a rum or vodka.
export const flavourLabel = (flavour: string, kind: Kind) => flavour === 'grain' && kind !== 'whisky' ? 'Clean' : flavour.charAt(0).toUpperCase() + flavour.slice(1).replaceAll('-', ' ')

// Which bottle flavours answer the quiz's tastes.
const TASTE_FLAVOURS: Record<Taste, readonly string[]> = {
  citrusy: ['citrus', 'crisp'], fruity: ['fruity'], sweet: ['caramel', 'vanilla', 'fruity'],
  bitter: ['hops'], herbal: ['herbal', 'mint', 'spice'], creamy: ['vanilla', 'caramel', 'coffee'],
}
const tasteMatches = (bottle: Bottle, tastes: readonly Taste[]) => tastes.filter(taste => TASTE_FLAVOURS[taste].includes(bottle.flavour)).length

export const kindLabel = (kind: Kind) => kind === 'rtd' ? 'Ready to drink' : kind.charAt(0).toUpperCase() + kind.slice(1)
export const searchBottles = (list: readonly Bottle[], query: string) => search(list, query, bottle => [bottle.name, bottle.brand, kindLabel(bottle.kind), bottle.flavour])

const count = <K>(keys: readonly K[]) => [...new Set(keys)].map(key => ({ key, count: keys.filter(k => k === key).length }))
export type FlavourCount = { flavour: string; count: number }
export type StrengthCount = { strength: Strength; count: number }
export const countFlavours = (list: readonly Bottle[]): FlavourCount[] =>
  count(list.map(bottle => bottle.flavour)).sort((a, b) => b.count - a.count || a.key.localeCompare(b.key)).map(({ key, count }) => ({ flavour: key, count }))
export const countStrengths = (list: readonly Bottle[]): StrengthCount[] =>
  STRENGTHS.map(strength => ({ strength, count: list.filter(bottle => strengthOf(bottle) === strength).length })).filter(item => item.count > 0)

export type BottleFilter = { brands: readonly string[]; sizes: readonly number[]; flavours: readonly string[]; strengths: readonly Strength[] }
export const NO_FILTER: BottleFilter = { brands: [], sizes: [], flavours: [], strengths: [] }

const median = (values: number[]) => {
  if (!values.length) return 0
  const sorted = [...values].sort((a, b) => a - b)
  return sorted[Math.floor((sorted.length - 1) / 2)]
}
const byId = (a: Bottle, b: Bottle) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0)

export function sortBottles(list: readonly Bottle[], sort: Sort, band: Band, tastes: readonly Taste[] = []): Bottle[] {
  if (sort === 'low') return [...list].sort((a, b) => a.price750Paise - b.price750Paise || byId(a, b))
  if (sort === 'high') return [...list].sort((a, b) => b.price750Paise - a.price750Paise || byId(a, b))
  // Recommended: the flavours someone picked first, then closest to the middle of the band, so neither the cheapest nor the dearest bottle leads.
  const target = BAND_INFO[band].targetPaise ?? median(list.map(bottle => bottle.price750Paise))
  return [...list].sort((a, b) => tasteMatches(b, tastes) - tasteMatches(a, tastes) || Math.abs(a.price750Paise - target) - Math.abs(b.price750Paise - target) || a.price750Paise - b.price750Paise || byId(a, b))
}

export type BottleListing = {
  bottles: Bottle[]
  // Before the filters, for their counts and the "N of M" line.
  total: number
  // The cheapest few bottles of the same spirit above the band (none for ₹4,000+ and No limit). Not filtered.
  justOver: Bottle[]
  brands: { brand: string; count: number }[]
  sizes: { sizeMl: number; count: number }[]
  flavours: FlavourCount[]
  strengths: StrengthCount[]
}

export function listBottles(all: readonly Bottle[], spirit: Spirit, band: Band, sort: Sort = 'recommended', filter: BottleFilter = NO_FILTER, tastes: readonly Taste[] = []): BottleListing {
  const mine = ofSpirit(all, spirit)
  const banded = mine.filter(bottle => inBand(bottle, band))
  const brands = count(banded.map(bottle => bottle.brand)).sort((a, b) => b.count - a.count || a.key.localeCompare(b.key)).map(({ key, count }) => ({ brand: key, count }))
  const sizes = count(banded.map(bottle => bottle.sizeMl)).sort((a, b) => a.key - b.key).map(({ key, count }) => ({ sizeMl: key, count }))
  const flavours = countFlavours(banded), strengths = countStrengths(banded)
  // Filters only apply to values still on offer, so a stale brand from another spirit can't empty the grid.
  const brandSet = new Set(filter.brands.filter(brand => brands.some(item => item.brand === brand)))
  const sizeSet = new Set(filter.sizes.filter(size => sizes.some(item => item.sizeMl === size)))
  const flavourSet = new Set(filter.flavours.filter(flavour => flavours.some(item => item.flavour === flavour)))
  const strengthSet = new Set<Strength | null>(filter.strengths.filter(strength => strengths.some(item => item.strength === strength)))
  const filtered = banded.filter(bottle => (!brandSet.size || brandSet.has(bottle.brand)) && (!sizeSet.size || sizeSet.has(bottle.sizeMl))
    && (!flavourSet.size || flavourSet.has(bottle.flavour)) && (!strengthSet.size || strengthSet.has(strengthOf(bottle))))
  const max = BAND_INFO[band].maxPaise
  const justOver = max === Number.MAX_SAFE_INTEGER ? [] : mine.filter(bottle => bottle.price750Paise >= max)
    .sort((a, b) => a.price750Paise - b.price750Paise || byId(a, b)).slice(0, JUST_OVER)
  return { bottles: sortBottles(filtered, sort, band, tastes), total: banded.length, justOver, brands, sizes, flavours, strengths }
}

// "750 ml", "1 litre". Beer and RTD show their own sizes.
export const sizeLabel = (sizeMl: number) => sizeMl === 1000 ? '1 litre' : `${sizeMl} ml`
