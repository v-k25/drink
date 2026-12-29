import type { Bottle } from '../catalogue/bottle'
import { CHIPS, CHIP_LABELS, type Chip } from '../party-planner/list'
import { capitalize } from './recipe'

// Find a Drink, step for step from the owner's "Find My Sip" flowchart (2026-12-28). The steps, their order, their options and
// their words are the owner's: change them only when the owner does. Every option is always shown.
// Pure: no I/O, so scripts/sip-check.cjs runs it directly.

// Step 2. One or more. Every bottle type in the catalogue, the same list as the planner, and no cocktails or mocktails: those are in
// Recipes (user, 2026-12-29).
export const DRINKS = CHIPS
export type Drink = Chip
export const drinkLabel = (drink: Drink) => CHIP_LABELS[drink]

// Step 3, and the word each finds in the sheet's Taste Profile column. The sheet has no Rich or Balanced: they find its Bold and
// Light (user, 2026-12-29). Crisp is in its Sensory Keyword column too, and either counts.
export const TASTES = { strong: 'strong', mild: 'mild', smooth: 'smooth', crisp: 'crisp', rich: 'bold', balanced: 'light' } as const
export type Taste = keyof typeof TASTES
export const TASTE_KEYS = Object.keys(TASTES) as Taste[]

// Step 4. ₹250 to ₹2,000+ on a slider, or any amount typed in. 2,000 is the "+": no upper limit.
export const BUDGETS = [250, 500, 750, 1000, 1250, 1500, 1750, 2000] as const
export const START_BUDGET = 1000, NO_LIMIT = 2000, MAX_BUDGET = 100_000
export const budgetLabel = (budget: number) => budget === NO_LIMIT ? '₹2,000+' : `Up to ₹${budget.toLocaleString('en-IN')}`

// Step 5, optional. What each finds: the sheet's Sensory Keyword, its Taste Profile for Bold, and for Sweet its Caramel and Vanilla
// (user, 2026-12-29).
type Finds = { flavours?: readonly string[]; taste?: string }
export const KEYWORDS = {
  sweet: { flavours: ['caramel', 'vanilla'] },
  bold: { taste: 'bold' },
  smoky: { flavours: ['smoke'] },
  fruity: { flavours: ['fruity'] },
  spicy: { flavours: ['spice'] },
} as const satisfies Record<string, Finds>
export type Keyword = keyof typeof KEYWORDS
export const KEYWORD_KEYS = Object.keys(KEYWORDS) as Keyword[]

export type Answers = { vibe: Vibe | null; drinks: Drink[] | null; taste: Taste | null; budget: number | null; notes: Keyword[] | null } // notes: null not asked yet, [] skipped
export const STEPS = ['vibe', 'drinks', 'taste', 'budget', 'notes'] as const
export type Step = typeof STEPS[number]
export const NO_ANSWERS: Answers = { vibe: null, drinks: null, taste: null, budget: null, notes: null }

// One thing to recommend: a drink with its sizes. The best size gives the price.
export type Item = { id: string; drink: Drink; bottles: Bottle[] }
// Why it was picked, as short tags: what fits the answers, and what doesn't.
export type Tag = { text: string; fits: boolean }
export type Pick = { item: Item; bottle: Bottle; tags: Tag[] }

export function itemsFor(drink: Drink, bottles: readonly Bottle[]): Item[] {
  const drinks = new Map<string, Item>()
  for (const bottle of bottles) if (bottle.kind === drink) {
    const name = bottle.brand + '|' + bottle.name, same = drinks.get(name)
    if (same) same.bottles.push(bottle)
    else drinks.set(name, { id: bottle.id, drink, bottles: [bottle] })
  }
  return [...drinks.values()]
}

// Step 1. The data has no vibe, so each one is a plain rule over facts it does have (approved by the user, 2026-12-28). It orders
// the matches and never hides one. `mid` is the middle price of the drinks that match.
type Facts = { taste: string; flavour: string; price: number; mid: number }
export const VIBES = {
  chill: { label: 'Chill Scenes', fits: f => ['light', 'mild', 'smooth'].includes(f.taste) },
  house: { label: 'House Party', fits: f => f.price <= f.mid },
  golden: { label: 'Golden Hour', fits: f => f.taste === 'crisp' || ['citrus', 'crisp', 'fruity', 'herbal', 'mint'].includes(f.flavour) },
  night: { label: 'Night Out', fits: f => f.taste === 'bold' || ['spice', 'smoke', 'coffee', 'hops'].includes(f.flavour) },
  date: { label: 'Date Night', fits: f => f.price >= f.mid },
} as const satisfies Record<string, { label: string; fits: (facts: Facts) => boolean }>
export type Vibe = keyof typeof VIBES
export const VIBE_KEYS = Object.keys(VIBES) as Vibe[]

// The sheet's own word when it differs from the one asked for, so a tag never claims more than the data says: "Rich (bold)".
const word = (asked: string, found: string) => asked === found ? capitalize(asked) : `${capitalize(asked)} (${found})`
function keywordWord(keyword: Keyword, bottle: Bottle): string | null {
  const finds: Finds = KEYWORDS[keyword]
  if (finds.taste) return bottle.taste === finds.taste ? capitalize(keyword) : null
  return finds.flavours?.includes(bottle.flavour) ? finds.flavours.length > 1 ? word(keyword, bottle.flavour) : capitalize(keyword) : null
}

const TOP = 5
// `matching`: how many of the picks, the first ones, fit every answer. `none`: drink types with no pick because nothing of theirs fits.
export type Result = { picks: Pick[]; matching: number; none: Drink[] }

// Steps 6 and 7: filter by the answers, then the top 5 (fewer when the types picked have fewer drinks) by vibe, price (low to high), taste and flavour. When fewer than five fit
// every answer, the closest others follow: inside the budget first, then the nearest above it. Each says what doesn't fit.
// Several drink types take turns, each with its best first, or the cheapest type would fill all five.
export function recommend(items: readonly Item[], answers: Answers): Result {
  const { vibe, drinks, taste, budget } = answers, notes = answers.notes ?? []
  if (!vibe || !drinks || !taste || budget === null) return { picks: [], matching: 0, none: [] }
  const limit = budget === NO_LIMIT ? Infinity : budget * 100
  const types = drinks.map(drink => ranked(items.filter(item => item.drink === drink), vibe, taste, limit, notes))
  const top = types.flatMap(type => type.map((entry, turn) => ({ ...entry, turn })))
    .sort((a, b) => Number(a.group > 0) - Number(b.group > 0) || a.turn - b.turn || bestFirst(a, b)).slice(0, TOP).sort(bestFirst)
  const picks = top.map(({ item, bottle, found, onTaste, onNotes, over, onVibe }): Pick => {
    const kind = drinks.length > 1 ? drinkLabel(item.drink).toLowerCase() : ''
    return { item, bottle, tags: [
      onTaste ? { text: `${word(taste, TASTES[taste])} ${kind}`.trim(), fits: true } : { text: kind ? `${capitalize(kind)}, not ${taste}` : `Not ${taste}`, fits: false },
      ...(onNotes ? found.map(text => ({ text, fits: true })) : [{ text: `Not ${notes.join(' or ')}`, fits: false }]),
      ...(onVibe ? [{ text: VIBES[vibe].label, fits: true }] : []),
      ...(over ? [{ text: `₹${Math.ceil(over / 100).toLocaleString('en-IN')} over`, fits: false }] : []),
    ] }
  })
  const none = drinks.filter((drink, index) => !types[index].some(({ group }) => group === 0) && !picks.some(({ item }) => item.drink === drink))
  return { picks, matching: top.filter(({ group }) => group === 0).length, none }
}

type Entry = { item: Item; bottle: Bottle; found: string[]; onTaste: boolean; onNotes: boolean; onVibe: boolean; over: number; group: number }
const bestFirst = (a: Entry, b: Entry) => a.group - b.group
  || (a.group ? Number(b.onTaste) - Number(a.onTaste) || Number(b.onNotes) - Number(a.onNotes) : 0)
  || (a.group === 2 ? 0 : Number(b.onVibe) - Number(a.onVibe))
  || a.bottle.pricePaise - b.bottle.pricePaise
  || b.found.length - a.found.length || (a.item.id < b.item.id ? -1 : a.item.id > b.item.id ? 1 : 0)
// One drink type, best first. `group`: 0 fits every answer, 1 is inside the budget, 2 is over it.
function ranked(items: readonly Item[], vibe: Vibe, taste: Taste, limit: number, notes: readonly Keyword[]): Entry[] {
  const all = items.flatMap(item => item.bottles.map(bottle => {
    const found = notes.flatMap(note => keywordWord(note, bottle) ?? [])
    const onTaste = bottle.taste === TASTES[taste] || bottle.flavour === TASTES[taste], onNotes = !notes.length || found.length > 0, over = Math.max(0, bottle.pricePaise - limit)
    return { item, bottle, found, onTaste, onNotes, over, group: over ? 2 : onTaste && onNotes ? 0 : 1 }
  }))
  const best = Math.min(...all.map(entry => entry.group)), prices = all.filter(entry => entry.group === best).map(entry => entry.bottle.pricePaise).sort((a, b) => a - b)
  const mid = prices[Math.floor((prices.length - 1) / 2)] ?? 0
  // Each drink appears once, in its best size.
  const seen = new Set<string>()
  return all.map(entry => ({ ...entry, onVibe: VIBES[vibe].fits({ taste: entry.bottle.taste, flavour: entry.bottle.flavour, price: entry.bottle.pricePaise, mid }) }))
    .sort(bestFirst).filter(({ item }) => !seen.has(item.id) && seen.add(item.id))
}

export const nextStep = (answers: Answers): Step | null => STEPS.find(step => answers[step] === null) ?? null

// The answers live in the address, so Back, reload and shared links work. `step` reopens an answered question.
type Params = Record<string, string | string[] | undefined>
export function parseSip(params: Params): { answers: Answers; step: Step | null } {
  const get = (key: string) => { const value = params[key]; return (Array.isArray(value) ? value[0] : value)?.slice(0, 200) }
  const pick = <T extends string>(list: readonly T[], value: string | undefined) => list.find(item => item === value) ?? null
  const budget = get('budget'), amount = budget && /^\d{1,6}$/.test(budget) ? Number(budget) : 0, note = get('note')?.split(','), drink = get('drink')?.split(',')
  const drinks = DRINKS.filter(item => drink?.includes(item))
  return {
    answers: {
      vibe: pick(VIBE_KEYS, get('vibe')), drinks: drinks.length ? drinks : null, taste: pick(TASTE_KEYS, get('taste')),
      budget: amount >= 1 && amount <= MAX_BUDGET ? amount : null,
      notes: note ? KEYWORD_KEYS.filter(keyword => note.includes(keyword)) : null,
    },
    step: pick(STEPS, get('step')),
  }
}
export function sipHref(answers: Answers, step: Step | null = null): string {
  const p = new URLSearchParams({ mode: 'guided' })
  if (answers.vibe) p.set('vibe', answers.vibe)
  if (answers.drinks) p.set('drink', answers.drinks.join(','))
  if (answers.taste) p.set('taste', answers.taste)
  if (answers.budget !== null) p.set('budget', String(answers.budget))
  if (answers.notes) p.set('note', answers.notes.join(','))
  if (step) p.set('step', step)
  return '/find-my-drink?' + p.toString()
}
