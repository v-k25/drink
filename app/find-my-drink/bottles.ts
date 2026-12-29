import type { Bottle, Kind } from '../catalogue/bottle'
import { search } from '../search'

// Facts and filters shared by every bottle list. Pure: no I/O, so the checks run it directly. Bottles come from toBottles().

// Beer comes in two clear groups, 4.5–5% and 7–8%. Other drinks sit too close together for a strength filter to help.
export const STRENGTHS = ['mild', 'strong'] as const
export type Strength = typeof STRENGTHS[number]
export const STRENGTH_LABELS: Record<Strength, string> = { mild: 'Mild, up to 5%', strong: 'Strong, 7% and up' }
export const strengthOf = (bottle: Bottle): Strength | null => bottle.kind !== 'beer' ? null : bottle.abv < 6 ? 'mild' : 'strong'

// The sheet's "grain" means clean and neutral. That reads right on a whisky, but not on a rum or vodka.
const FLAVOUR_WORDS: Record<string, string> = { smoke: 'Smoky', spice: 'Spicy' }
export const flavourLabel = (flavour: string, kind: Kind) => flavour === 'grain' && kind !== 'whisky' ? 'Clean' : FLAVOUR_WORDS[flavour] ?? flavour.charAt(0).toUpperCase() + flavour.slice(1).replaceAll('-', ' ')

export const kindLabel = (kind: Kind) => kind === 'rtd' ? 'Ready to drink' : kind.charAt(0).toUpperCase() + kind.slice(1)
export const searchBottles = (list: readonly Bottle[], query: string) => search(list, query, bottle => [bottle.name, bottle.brand, kindLabel(bottle.kind), bottle.flavour])

const count = <K>(keys: readonly K[]) => [...new Set(keys)].map(key => ({ key, count: keys.filter(k => k === key).length }))
export type FlavourCount = { flavour: string; count: number }
export type StrengthCount = { strength: Strength; count: number }
export const countFlavours = (list: readonly Bottle[]): FlavourCount[] =>
  count(list.map(bottle => bottle.flavour)).sort((a, b) => b.count - a.count || a.key.localeCompare(b.key)).map(({ key, count }) => ({ flavour: key, count }))
export const countStrengths = (list: readonly Bottle[]): StrengthCount[] =>
  STRENGTHS.map(strength => ({ strength, count: list.filter(bottle => strengthOf(bottle) === strength).length })).filter(item => item.count > 0)

// "750 ml", "1 litre". Beer and RTD show their own sizes.
export const sizeLabel = (sizeMl: number) => sizeMl === 1000 ? '1 litre' : `${sizeMl} ml`
