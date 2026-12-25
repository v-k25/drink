import type { Product } from '../party-planner/model'

// A catalogue row as both tools use it: its kind of drink, and a price that compares fairly across sizes.
// Names, brands and sizes come straight from the database. Fix a wrong one in the spreadsheet or the tables, not here.

export const KINDS = ['gin', 'vodka', 'rum', 'whisky', 'tequila', 'brandy', 'wine', 'beer', 'liqueur', 'rtd'] as const
export type Kind = typeof KINDS[number]

export type Bottle = {
  id: string
  kind: Kind
  name: string
  brand: string
  sizeMl: number
  pricePaise: number
  // Price scaled to 750 ml, so budget bands compare a 700 ml and a 1 litre bottle fairly. Beer and RTD keep their own price.
  price750Paise: number
}

// By pattern, first match wins, so a new or renamed category ("Single Malt", "Cognac") lands in the right place.
const CATEGORY_KINDS: readonly [RegExp, Kind][] = [
  [/liqueur|aperitif/i, 'liqueur'],
  [/ready to drink|rtd|premix/i, 'rtd'],
  [/beer/i, 'beer'],
  [/wine|champagne|prosecco/i, 'wine'],
  [/tequila|agave|mezcal/i, 'tequila'],
  [/whisk|scotch|bourbon|malt/i, 'whisky'],
  [/vodka/i, 'vodka'],
  [/\brum\b/i, 'rum'],
  [/\bgin\b/i, 'gin'],
  [/brandy|cognac/i, 'brandy'],
]

export const kindOf = (category: string): Kind | null => CATEGORY_KINDS.find(([pattern]) => pattern.test(category))?.[1] ?? null

// Every product with a known kind, cheapest first.
export function toBottles(products: readonly Product[]): Bottle[] {
  return products.flatMap(({ id, category, name, brand, sizeMl, pricePaise }) => {
    const kind = kindOf(category)
    if (!kind) return []
    const price750Paise = kind === 'beer' || kind === 'rtd' ? pricePaise : Math.round(pricePaise * 750 / sizeMl)
    return [{ id, kind, name, brand, sizeMl, pricePaise, price750Paise }]
  }).sort((a, b) => a.pricePaise - b.pricePaise || (a.id < b.id ? -1 : 1))
}
