import { strengthOf } from '../find-my-drink/bottles'
import { FLAVOURED } from '../find-my-drink/pairing'
import type { Bottle, Kind } from '../catalogue/bottle'
import type { PlannerInput } from './model'

// Party Planner: guests, a total budget and drink types in; bottles, quantities and the cost per person out. The plan uses as much of
// the budget as it can and never goes over it (user, 2026-12-29). When the host picks a bottle, the others change to match the budget.
// Pure: no I/O, so scripts/party-planner-list-check.cjs runs it.

// Every type the catalogue has, the flowchart's five first. The page shows the ones in stock (user, 2026-12-29: no "Mix").
export const CHIPS = ['beer', 'rum', 'whisky', 'vodka', 'gin', 'wine', 'brandy', 'tequila', 'rtd'] as const satisfies readonly Kind[]
export type Chip = typeof CHIPS[number]
export const CHIP_LABELS: Record<Chip, string> = { beer: 'Beer', rum: 'Rum', whisky: 'Whiskey', vodka: 'Vodka', gin: 'Gin', wine: 'Wine', brandy: 'Brandy', tequila: 'Tequila', rtd: 'Ready to drink' }
export const inStock = (bottles: readonly Bottle[]): Chip[] => CHIPS.filter(chip => bottles.some(bottle => bottle.kind === chip))
export const toggleChip = (chips: readonly Chip[], chip: Chip): Chip[] => CHIPS.filter(item => item === chip ? !chips.includes(chip) : chips.includes(item))

// Drinks a guest, shared equally between the types. Two is the usual (user, 2026-12-26). Better bottles come first; only when the best
// ones still leave money does it buy more, up to three. A budget too small for two buys fewer rather than going over.
// One drink is a 330 ml beer, a 60 ml pour of a spirit, a 150 ml glass of wine or one ready-to-drink bottle.
const USUAL = 2, MOST = 3
const SERVING_ML: Record<Chip, number> = { beer: 330, rum: 60, whisky: 60, vodka: 60, gin: 60, wine: 150, brandy: 60, tequila: 60, rtd: 275 }

const MAX_QUANTITY = 1000
// The size our own picks come from, when the catalogue has at least three of them. Beer is fine in any size.
const STANDARD_ML: Partial<Record<Chip, number>> = { rum: 750, whisky: 750, vodka: 750, gin: 750, wine: 750, brandy: 750, tequila: 750, rtd: 275 }
const byPrice = (a: Bottle, b: Bottle) => a.pricePaise - b.pricePaise || (a.id < b.id ? -1 : 1)

// Every bottle the host can swap to, cheapest first.
export const swapsFor = (bottles: readonly Bottle[], chip: Chip) => bottles.filter(bottle => bottle.kind === chip).sort(byPrice)
// The ones we pick from ourselves: the usual size, plain rather than flavoured, and never a strong beer. Those are the host's choice.
export function poolFor(bottles: readonly Bottle[], chip: Chip): Bottle[] {
  let pool = swapsFor(bottles, chip)
  const narrow = (keep: (bottle: Bottle) => boolean, least: number) => { const kept = pool.filter(keep); if (kept.length >= least) pool = kept }
  if (STANDARD_ML[chip]) narrow(bottle => bottle.sizeMl === STANDARD_ML[chip], 3)
  if (chip !== 'rtd') narrow(bottle => !FLAVOURED.test(bottle.name), 3)
  narrow(bottle => strengthOf(bottle) !== 'strong', 1)
  return pool
}

export type ListInput = {
  guests: number
  budgetPaise: number
  chips: readonly Chip[]
  // What the host chose: a bottle id per kind, and a bottle count per kind. These never change by themselves.
  picks?: Partial<Record<Chip, string>>
  quantities?: Partial<Record<Chip, number>>
}
export type ListLine = {
  chip: Chip; label: string; bottle: Bottle
  first: Bottle // our own pick for this budget, before the host changed anything
  kept: boolean // the host's pick
  suggested: number; quantity: number; subtotalPaise: number
}
export type PartyList = {
  lines: ListLine[]; totalPaise: number; remainingPaise: number; perGuestPaise: number; withinBudget: boolean
  bottles: number
  drinks: number // about how many drinks these bottles pour
  // Kinds with nothing in the catalogue; they are left out of the list.
  missing: Chip[]
}

const guestsOf = (input: ListInput) => Math.min(1000, Math.max(1, Math.floor(input.guests) || 1))
const stockedOf = (input: ListInput, bottles: readonly Bottle[]) => CHIPS.filter(chip => input.chips.includes(chip) && bottles.some(bottle => bottle.kind === chip))
// Whole bottles, always enough.
const bottlesFor = (drinks: number, bottle: Bottle) => Math.min(MAX_QUANTITY, Math.max(1, Math.ceil(drinks * SERVING_ML[bottle.kind as Chip] / bottle.sizeMl - 1e-9)))
// The least a plan can cost: one bottle of each type.
export const leastPaise = (input: ListInput, bottles: readonly Bottle[]) => stockedOf(input, bottles).reduce((sum, chip) => sum + poolFor(bottles, chip)[0].pricePaise, 0)

type Choice = { bottle: Bottle; cost: number; distance: number }
type Way = { cost: number; distance: number; from: Way | null; bottle: Bottle | null }
const cheapest = (groups: readonly (readonly Choice[])[]) => groups.map(group => group.reduce((least, choice) => choice.cost < least.cost ? choice : least))
const costOf = (choices: readonly { cost: number }[]) => choices.reduce((sum, choice) => sum + choice.cost, 0)

// One bottle per kind that spends as much of the money as possible, never more. Among the ways to spend within `slack` of the most, it
// takes the one with the least distance. The budget is cut into slots, and after each kind only the best way to reach each slot is kept.
const SLOTS = 400
function spend(groups: readonly (readonly Choice[])[], money: number, slack: number): Bottle[] | null {
  if (costOf(cheapest(groups)) > money) return null
  let ways: Way[] = [{ cost: 0, distance: 0, from: null, bottle: null }]
  for (const group of groups) {
    const slots: Way[] = []
    for (const way of ways) for (const choice of group) {
      const cost = way.cost + choice.cost
      if (cost > money) continue
      const slot = Math.floor(cost / money * SLOTS), distance = way.distance + choice.distance, best = slots[slot]
      if (!best || distance < best.distance || distance === best.distance && cost > best.cost) slots[slot] = { cost, distance, from: way, bottle: choice.bottle }
    }
    ways = slots.filter(Boolean)
  }
  if (!ways.length) return cheapest(groups).map(choice => choice.bottle)
  const most = Math.max(...ways.map(way => way.cost))
  let way: Way | null = ways.filter(({ cost }) => cost >= most - slack).reduce((best, next) => next.distance < best.distance || next.distance === best.distance && next.cost > best.cost ? next : best)
  const picks: Bottle[] = []
  for (; way?.bottle; way = way.from) picks.unshift(way.bottle)
  return picks
}

// Our own plan, before the host changes anything. It depends only on the party and the budget, so a bottle swapped and swapped back
// brings the same plan back. Every kind sits at about the same level, from cheapest to premium.
export type FirstPlan = { perGuest: number; picks: Bottle[] }
export function firstPlan(input: ListInput, bottles: readonly Bottle[]): FirstPlan {
  const guests = guestsOf(input), money = input.budgetPaise, pools = stockedOf(input, bottles).map(chip => poolFor(bottles, chip))
  const groupsAt = (perGuest: number) => pools.map(pool => {
    const choices = pool.map(bottle => ({ bottle, cost: bottle.pricePaise * bottlesFor(guests * perGuest / pools.length, bottle), distance: 0 })).sort((a, b) => a.cost - b.cost || byPrice(a.bottle, b.bottle))
    return choices.map((choice, index) => ({ ...choice, level: index / Math.max(1, choices.length - 1) }))
  })
  const planAt = (perGuest: number) => {
    const groups = groupsAt(perGuest)
    let level = 1
    while (level > 0 && costOf(groups.map(group => group[Math.floor((group.length - 1) * level)])) > money) level = Math.max(0, level - 0.02)
    const picks = spend(groups.map(group => group.map(choice => ({ ...choice, distance: (choice.level - level) ** 2 }))), money, money * 0.01)
    return picks && { perGuest, picks, cost: picks.reduce((sum, bottle, index) => sum + groups[index].find(choice => choice.bottle === bottle)!.cost, 0) }
  }
  let best = planAt(USUAL)
  if (best) {
    for (let tenths = USUAL * 10 + 1; tenths <= MOST * 10 && best.cost < money * 0.98; tenths++) {
      const more = planAt(tenths / 10)
      if (more && more.cost > best.cost + money * 0.01) best = more
    }
    return best
  }
  for (let tenths = USUAL * 10 - 1; tenths > 0; tenths--) if ((best = planAt(tenths / 10))) return best
  return { perGuest: 0, picks: pools.map(pool => pool[0]) }
}

// How far a bottle is from our first pick: nothing for the same one, a little for any change, more for each step in price and for
// another taste, flavour or strength. The price part is squared, so two drinks each give way a little before one gives way a lot.
const distance = (from: Bottle, to: Bottle) => from.id === to.id ? 0
  : 10 + 42 * Math.log(from.pricePaise / to.pricePaise) ** 2 + (from.taste === to.taste ? 0 : 4) + (from.flavour === to.flavour ? 0 : 2) + Math.min(3, Math.abs(from.abv - to.abv))

// `first` is firstPlan() for the same guests, budget and types; pass it in when building many lists that differ only in the host's picks.
export function buildList(input: ListInput, bottles: readonly Bottle[], first: FirstPlan = firstPlan(input, bottles)): PartyList {
  const guests = guestsOf(input), money = input.budgetPaise, stocked = stockedOf(input, bottles)
  const share = guests * first.perGuest / stocked.length
  const picked = stocked.map(chip => { const id = input.picks?.[chip]; return id ? bottles.find(bottle => bottle.id === id && bottle.kind === chip) ?? null : null })
  const count = (index: number, bottle: Bottle) => {
    const own = input.quantities?.[stocked[index]]
    return own === undefined ? bottlesFor(share, bottle) : Math.min(MAX_QUANTITY, Math.max(1, Math.floor(own)))
  }
  const price = (index: number, bottle: Bottle) => bottle.pricePaise * count(index, bottle)
  const totalOf = (list: readonly Bottle[]) => list.reduce((sum, bottle, index) => sum + price(index, bottle), 0)

  // The host's bottles stay. Ours stay too while the plan still fits and still uses the budget about as well; otherwise they move, as
  // little as they can, to match it again.
  let chosen = first.picks.map((bottle, index) => picked[index] ?? bottle)
  const free = stocked.flatMap((_, index) => picked[index] ? [] : [index]), total = totalOf(chosen)
  const planned = first.picks.reduce((sum, bottle) => sum + bottle.pricePaise * bottlesFor(share, bottle), 0)
  if (free.length && free.length < stocked.length && (total > money || total < planned * 0.9)) {
    const groups = free.map(index => poolFor(bottles, stocked[index]).map(bottle => ({ bottle, cost: price(index, bottle), distance: distance(first.picks[index], bottle) })))
    const spare = money - picked.reduce((sum, bottle, index) => sum + (bottle ? price(index, bottle) : 0), 0)
    const ours = spend(groups, spare, money * 0.05) ?? cheapest(groups).map(choice => choice.bottle)
    chosen = chosen.map((bottle, index) => free.includes(index) ? ours[free.indexOf(index)] : bottle)
  }

  const lines = stocked.map((chip, index): ListLine => {
    const bottle = chosen[index], quantity = count(index, bottle)
    return { chip, label: CHIP_LABELS[chip], bottle, first: first.picks[index], kept: picked[index] !== null, suggested: bottlesFor(share, bottle), quantity, subtotalPaise: bottle.pricePaise * quantity }
  })
  const totalPaise = lines.reduce((sum, line) => sum + line.subtotalPaise, 0)
  return {
    lines, totalPaise, remainingPaise: money - totalPaise, perGuestPaise: Math.round(totalPaise / guests), withinBudget: totalPaise <= money,
    bottles: lines.reduce((sum, line) => sum + line.quantity, 0),
    drinks: Math.round(lines.reduce((sum, line) => sum + line.quantity * line.bottle.sizeMl / SERVING_ML[line.chip], 0)),
    missing: CHIPS.filter(chip => input.chips.includes(chip) && !stocked.includes(chip)),
  }
}

// Which bottles we changed between two lists, leaving out the one the host just touched.
export const movedLines = (before: PartyList, after: PartyList, touched: Chip | null) =>
  after.lines.filter(line => line.chip !== touched && !line.kept && before.lines.some(old => old.chip === line.chip && old.bottle.id !== line.bottle.id))
export const kindNames = (lines: readonly { chip: Chip }[]) => {
  const names = lines.map(({ chip }) => CHIP_LABELS[chip].toLowerCase())
  const text = names.length < 2 ? names.join('') : names.slice(0, -1).join(', ') + ' and ' + names.at(-1)
  return text.charAt(0).toUpperCase() + text.slice(1)
}
export function movedText(moved: readonly ListLine[]): string {
  if (!moved.length) return ''
  if (moved.every(line => line.bottle.id === line.first.id)) return `${kindNames(moved)} ${moved.length === 1 ? 'is' : 'are'} back to our first pick.`
  return `${kindNames(moved)} changed to match your budget.`
}

// The same list as calculatePlan() expects, so Share, Copy and Print are checked on the server.
export function toPlannerInput(list: PartyList, guests: number, budgetPaise: number, categoryOf: (id: string) => string | undefined): PlannerInput {
  return {
    guests, budgetPaise,
    categories: [...new Set(list.lines.map(item => categoryOf(item.bottle.id) ?? ''))],
    lines: list.lines.map(item => ({ productId: item.bottle.id, quantity: item.quantity })),
  }
}
