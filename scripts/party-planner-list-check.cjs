// Party Planner list check: app/party-planner/list.ts on the catalogue snapshot.
// Runs without a browser or database: node scripts/party-planner-list-check.cjs
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const ts = require('typescript')
const Module = require('node:module')
const root = path.resolve(__dirname, '..')
const cache = new Map()
function load(file) {
  const filename = path.resolve(root, file)
  if (cache.has(filename)) return cache.get(filename)
  const mod = new Module(filename, module)
  mod.filename = filename
  mod.paths = Module._nodeModulePaths(path.dirname(filename))
  mod.require = name => name === 'server-only' ? {} : name.startsWith('.') && !path.extname(name)
    ? load(path.relative(root, path.resolve(path.dirname(filename), name + '.ts')))
    : Module.createRequire(filename)(name)
  cache.set(filename, mod.exports)
  mod._compile(ts.transpileModule(fs.readFileSync(filename, 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, esModuleInterop: true, resolveJsonModule: true } }).outputText, filename)
  cache.set(filename, mod.exports)
  return mod.exports
}
const l = load('app/party-planner/list.ts')
const m = load('app/party-planner/model.ts')
const catalogue = require('./fixtures/catalogue.json')
const bottles = load('app/catalogue/bottle.ts').toBottles(catalogue)
const categoryOf = id => catalogue.find(p => p.id === id)?.category
const rupees = n => n * 100

// Every type in the catalogue can be picked, the flowchart's five first, and there is no "Mix" (user, 2026-12-29).
assert.deepEqual(l.CHIPS.map(chip => l.CHIP_LABELS[chip]), ['Beer', 'Rum', 'Whiskey', 'Vodka', 'Gin', 'Wine', 'Brandy', 'Tequila', 'Ready to drink'])
assert.deepEqual(l.inStock(bottles), [...l.CHIPS])
assert.deepEqual(new Set(bottles.map(bottle => bottle.kind)), new Set(l.CHIPS), 'nothing in the catalogue is left out')
assert.deepEqual(l.inStock(bottles.filter(bottle => bottle.kind !== 'tequila')).includes('tequila'), false, 'only what is in stock')
assert.deepEqual(l.toggleChip([], 'whisky'), ['whisky'])
assert.deepEqual(l.toggleChip(['whisky'], 'beer'), ['beer', 'whisky'])
assert.deepEqual(l.toggleChip(['beer', 'whisky'], 'beer'), ['whisky'])

// Bottles: the host can swap to every bottle of a kind, cheapest first. Ours come from the usual size, plain, never a strong beer.
for (const chip of l.CHIPS) {
  const swaps = l.swapsFor(bottles, chip), pool = l.poolFor(bottles, chip)
  assert.deepEqual(new Set(swaps), new Set(bottles.filter(bottle => bottle.kind === chip)), chip + ' swaps')
  assert.ok(swaps.every((bottle, i) => i === 0 || swaps[i - 1].pricePaise <= bottle.pricePaise), chip + ' cheaper first')
  assert.ok(pool.length >= 1 && pool.every(bottle => swaps.includes(bottle)), chip + ' pool')
}
assert.ok(l.poolFor(bottles, 'rum').every(bottle => bottle.sizeMl === 750))
assert.ok(l.poolFor(bottles, 'vodka').every(bottle => !/infused|flavou?r/i.test(bottle.name)), 'plain vodkas for a party')
assert.ok(l.poolFor(bottles, 'beer').every(bottle => bottle.abv <= 5), 'mild beer')
assert.ok(l.swapsFor(bottles, 'beer').some(bottle => bottle.abv >= 7), 'a strong beer is there for the host to pick')
assert.deepEqual([l.poolFor([], 'gin'), l.swapsFor([], 'gin')], [[], []])

// The list: line total = bottles × price, total = sum of lines.
const party = { guests: 20, budgetPaise: rupees(10000), chips: ['beer', 'rum', 'vodka'] }
const list = l.buildList(party, bottles)
const line = (from, chip) => from.lines.find(item => item.chip === chip)
assert.deepEqual(list.lines.map(item => item.chip), ['beer', 'rum', 'vodka'])
for (const item of list.lines) {
  assert.ok(!item.kept && item.bottle === item.first && l.poolFor(bottles, item.chip).includes(item.bottle), item.chip + ' is our pick')
  assert.equal(item.quantity, item.suggested)
  assert.equal(item.subtotalPaise, item.quantity * item.bottle.pricePaise, item.chip + ' line total')
}
assert.equal(list.totalPaise, list.lines.reduce((sum, item) => sum + item.subtotalPaise, 0), 'total is the sum of line totals')
assert.equal(list.remainingPaise, party.budgetPaise - list.totalPaise)
assert.equal(list.perGuestPaise, Math.round(list.totalPaise / 20))
assert.equal(list.bottles, list.lines.reduce((sum, item) => sum + item.quantity, 0))
assert.deepEqual(l.buildList(party, bottles), list, 'deterministic')
assert.deepEqual(l.buildList({ ...party, chips: ['vodka', 'beer', 'rum', 'vodka'] }, bottles).lines.map(item => item.chip), ['beer', 'rum', 'vodka'], 'chip order and duplicates do not matter')

// The budget: every combination of types, many party sizes and budgets. Never over it when one bottle of each fits. As much of it used
// as our bottles allow: what is left is less than 4%, or the plan is already near three drinks a guest or its dearest bottles.
const ML = { beer: 330, wine: 150, rtd: 275 }, needed = (chip, guests, each, bottle) => Math.max(1, Math.ceil(guests * each * (ML[chip] ?? 60) / bottle.sizeMl - 1e-9))
const combinations = Array.from({ length: 511 }, (_, i) => l.CHIPS.filter((_, bit) => (i + 1) & 1 << bit))
let plans = 0, tooLow = 0; const used = []
for (const [index, chips] of combinations.entries()) for (const guests of [2, 8, 20, 60]) for (const budget of [2000, 5000, 10000, 25000, 50000]) {
  if (chips.length > 2 && (index + guests + budget / 1000) % 4) continue // a quarter of the bigger mixes
  const input = { guests, budgetPaise: rupees(budget), chips }, first = l.firstPlan(input, bottles), result = l.buildList(input, bottles, first), where = JSON.stringify(input)
  const least = chips.reduce((sum, chip) => sum + Math.min(...l.poolFor(bottles, chip).map(bottle => bottle.pricePaise)), 0)
  assert.equal(l.leastPaise(input, bottles), least)
  if (least > input.budgetPaise) { tooLow++; assert.equal(result.totalPaise, least, 'one of each, shown as over: ' + where); assert.ok(!result.withinBudget); continue }
  plans++; used.push(result.totalPaise / input.budgetPaise)
  assert.ok(result.withinBudget && result.totalPaise <= input.budgetPaise, 'never over the budget: ' + where)
  assert.ok(first.perGuest <= 3, 'at most three drinks a guest: ' + where)
  for (const item of result.lines) assert.equal(item.quantity, needed(item.chip, guests, first.perGuest / chips.length, item.bottle), 'enough bottles, no more: ' + where)
  // For one or two types, count out every pair of bottles at each number of drinks by hand: nothing spends much more.
  if (chips.length <= 2) {
    let most = 0
    for (let each = 20; each <= 30; each++) {
      const costs = chips.map(chip => l.poolFor(bottles, chip).map(bottle => bottle.pricePaise * needed(chip, guests, each / 10 / chips.length, bottle)))
      for (const a of costs[0]) for (const b of costs[1] ?? [0]) if (a + b <= input.budgetPaise) most = Math.max(most, a + b)
    }
    if (most) assert.ok(result.totalPaise >= Math.min(most - input.budgetPaise * 0.025, input.budgetPaise * 0.965), `uses the budget: ${where} spent ${result.totalPaise}, could spend ${most}`)
  }
}
used.sort((a, b) => a - b)
const middle = used[used.length >> 1]
assert.ok(middle > 0.95, 'the middle plan uses ' + middle)
// A small budget buys fewer drinks instead of going over.
const tight = l.buildList({ guests: 20, budgetPaise: rupees(2000), chips: ['beer'] }, bottles)
assert.ok(tight.withinBudget && tight.drinks < 40 && tight.totalPaise > rupees(1900))

// The host's own bottles and counts stay, whatever they cost.
const dearRum = l.swapsFor(bottles, 'rum').at(-1), strongBeer = l.swapsFor(bottles, 'beer').find(bottle => bottle.sizeMl === 650 && bottle.abv >= 7)
const chosen = l.buildList({ ...party, picks: { rum: dearRum.id }, quantities: { beer: 30 } }, bottles)
assert.ok(line(chosen, 'rum').bottle === dearRum && line(chosen, 'rum').kept)
assert.equal(line(chosen, 'beer').quantity, 30)
for (const id of ['no-such-bottle', strongBeer.id]) assert.deepEqual(l.buildList({ ...party, picks: { rum: id } }, bottles), list, 'a pick that is not a rum is ignored')
assert.equal(line(l.buildList({ ...party, quantities: { beer: 0 } }, bottles), 'beer').quantity, 1, 'at least one bottle')

// The host picks another bottle: ours move to match the budget when it no longer fits, or leaves too much, and stay when it does fit.
let movedOnce = 0, stayed = 0, neverFits = 0
for (const budget of [3000, 5000, 8000, 15000]) for (const chip of party.chips) for (const pick of l.swapsFor(bottles, chip)) {
  const input = { ...party, budgetPaise: rupees(budget) }, first = l.firstPlan(input, bottles), before = l.buildList(input, bottles, first), after = l.buildList({ ...input, picks: { [chip]: pick.id } }, bottles, first), where = `${pick.id} at ${budget}`
  assert.ok(line(after, chip).bottle === pick && line(after, chip).kept, where + ' stays')
  const others = party.chips.filter(other => other !== chip)
  for (const other of others) assert.ok(!line(after, other).kept && line(after, other).first === line(before, other).bottle, where)
  // Every pair of bottles for the other two kinds, counted out by hand.
  const [a, b] = others.map(other => l.poolFor(bottles, other).map(bottle => bottle.pricePaise * needed(other, 20, first.perGuest / 3, bottle)))
  const possible = a.some(x => b.some(y => x + y + line(after, chip).subtotalPaise <= input.budgetPaise))
  assert.equal(after.withinBudget, possible, where + ' fits when anything does')
  const moved = l.movedLines(before, after, chip)
  assert.equal(moved.length > 0, others.some(other => line(before, other).bottle !== line(after, other).bottle))
  if (moved.length) { movedOnce++; assert.match(l.movedText(moved), / changed to match your budget\.$/) } else { stayed++; assert.equal(l.movedText(moved), '') }
  const kept = others.reduce((sum, other) => sum + line(before, other).subtotalPaise, line(after, chip).subtotalPaise)
  if (kept <= input.budgetPaise && kept >= before.totalPaise * 0.9) assert.equal(moved.length, 0, where + ': a small change moves nothing else')
  if (!possible) neverFits++
  assert.deepEqual(l.buildList({ ...input, picks: {} }, bottles), before, where + ' undone brings the first list back')
}
assert.ok(movedOnce > 10 && stayed > 5, 'both happen: ' + movedOnce + ', ' + stayed)
assert.equal(l.kindNames([{ chip: 'beer' }, { chip: 'rum' }, { chip: 'vodka' }]), 'Beer, rum and vodka')

// Empty and missing.
assert.deepEqual(l.buildList({ ...party, chips: [] }, bottles).lines, [])
const none = l.buildList(party, [])
assert.deepEqual([none.lines.length, none.totalPaise, none.missing], [0, 0, ['beer', 'rum', 'vodka']])

// The server accepts every type, with the same totals, and what is copied has bottles only: no mixers, water or ice (user, 2026-12-29).
for (const chips of [...l.CHIPS.map(chip => [chip]), ['beer', 'whisky'], [...l.CHIPS]]) for (const guests of [1, 20, 250]) {
  const result = l.buildList({ guests, budgetPaise: rupees(50000), chips }, bottles)
  const plan = m.calculatePlan(l.toPlannerInput(result, guests, rupees(50000), categoryOf), catalogue)
  assert.ok(plan.ok, 'server accepts ' + chips.join(',') + ' for ' + guests + ': ' + (plan.error ?? ''))
  assert.equal(plan.plan.totalPaise, result.totalPaise, 'server total matches')
  assert.equal(plan.plan.remainingPaise, result.remainingPaise)
  assert.doesNotMatch(m.planText(plan.plan), /mixer|water|\bice\b|soda|juice/i)
}

console.log(`party-planner-list-check: PASS, ${plans} plans inside the budget, the middle one uses ${Math.round(middle * 100)}%, ${tooLow} budgets too low for one of each; ${movedOnce} swaps moved another bottle, ${stayed} moved nothing, ${neverFits} could not fit`)
