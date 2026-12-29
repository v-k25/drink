// Bottle and recipe links, standard drinks and the price slider on the real catalogue and recipes. No browser or database: node scripts/pairing-check.cjs
const assert = require('node:assert/strict')
const load = require('./fixtures/load-ts.cjs')()
const p = load('app/find-my-drink/pairing.ts')
const { strengthOf } = load('app/find-my-drink/bottles.ts')
const { priceStops } = load('app/price-stops.ts')
const { toBottles, KINDS } = load('app/catalogue/bottle.ts')
const { needsUnlistedBottle } = load('app/find-my-drink/recipe.ts')
const bottles = toBottles(require('./fixtures/catalogue.json'))
const rows = require('./fixtures/guided-discovery/recipes.json')
const bottle = id => bottles.find(b => b.id === id), row = id => rows.find(r => r.id === id)
const perMl = b => b.pricePaise / b.sizeMl

for (const b of bottles) {
  const { less, similar, nearby, sizes } = p.similarBottles(bottles, b)
  const all = [...less, ...similar, ...nearby, ...sizes]
  assert.equal(new Set([b, ...all]).size, all.length + 1, b.id + ' shows each bottle once')
  assert.ok(all.every(o => o.kind === b.kind))
  for (const o of [...less, ...similar]) assert.ok(o.flavour === b.flavour && strengthOf(o) === strengthOf(b) && !(o.name === b.name && o.brand === b.brand)
    && perMl(o) >= perMl(b) * 0.4 && perMl(o) <= perMl(b) * 2.5, b.id + ' ' + o.id)
  assert.ok(!nearby.length || !less.length && !similar.length)
  for (const o of less) assert.ok(perMl(o) <= perMl(b) * 0.9 && o.pricePaise < b.pricePaise, b.id + ' really costs less')
  for (const r of p.recipesFor(b, rows)) assert.ok(r.alcoholType === 'cocktail' && !needsUnlistedBottle(r))
  assert.equal(p.recipesFor(b, rows).length === 0, b.kind === 'rtd', b.id + ' recipes')
}
assert.equal(p.similarBottles(bottles, bottle('JPR_054')).sizes[0].id, 'JPR_053', 'the 650 ml Kingfisher Strong')
assert.ok(p.bottlesFor(row('od-monaco'), bottles).every(b => b.abv <= 5), 'a lager is a mild beer')
assert.deepEqual(p.similarBottles(bottles, bottle('JPR_126')).similar, [], 'sparkling wine never suggests a red')
assert.deepEqual(p.similarBottles(bottles, bottle('JPR_085')).nearby.map(b => b.id), ['JPR_088', 'JPR_089', 'JPR_095'], 'dark rums near Old Monk')
// Red, white and sparkling wine are never swapped.
assert.deepEqual(p.recipesFor(bottle('JPR_124'), rows).map(r => r.id).sort(), ['od-kalimotxo', 'od-mulled-wine'])
assert.deepEqual(p.recipesFor(bottle('JPR_126'), rows).map(r => r.id).sort(), ['dn-mimosa', 'od-bellini', 'od-hugo'])
assert.deepEqual(p.bottlesFor(row('od-clericot'), bottles).map(b => b.id), ['JPR_153', 'JPR_125'].sort((a, b) => bottle(a).price750Paise - bottle(b).price750Paise))
assert.deepEqual(p.bottlesFor(row('od-irish-coffee'), bottles).map(b => b.id), ['JPR_047'])
assert.deepEqual(p.bottlesFor(row('dn-boulevardier'), bottles).map(b => b.id), ['JPR_049', 'JPR_048'])
for (const r of rows) {
  const list = p.bottlesFor(r, bottles)
  assert.equal(list.length === 0, r.alcoholType === 'mocktail', r.id)
  assert.ok(list.length <= 3 && new Set(list).size === list.length)
  assert.equal(p.unlistedNames(r).length > 0, needsUnlistedBottle(r), r.id + ' names what it also needs')
}
assert.deepEqual(p.unlistedNames(row('dn-negroni')), ['Campari', 'Sweet Vermouth'])

// 60 ml at 40% is 18.9 g: 2 drinks. Negroni: 30 ml each of gin, Campari and vermouth is 19 g.
assert.equal(p.standardDrinks(row('od-gimlet')), 2)
assert.equal(p.standardDrinks(row('dn-negroni')), 2)
assert.equal(p.standardDrinks(row('od-monaco')), 0.5)
for (const id of ['dn-mimosa', 'dn-black-russian', 'dn-screwdriver', 'od-mulled-wine', 'od-clericot', 'od-colombian-michelada']) assert.equal(p.standardDrinks(row(id)), null, id + ' is unclear or too little, so no number')
for (const r of rows) { const n = p.standardDrinks(r); assert.ok(n === null || r.alcoholType === 'cocktail' && n >= 0.5 && n <= 4.5, r.id + ' ' + n) }
assert.equal(rows.filter(r => p.standardDrinks(r) !== null).length, 58)

// The price slider in Explore bottles: round amounts, each stop adds bottles, and the top one covers them all.
for (const kind of KINDS) {
  const prices = bottles.filter(b => b.kind === kind).map(b => b.pricePaise), stops = priceStops(prices)
  if (!prices.length) { assert.deepEqual(stops, [], kind); continue }
  const counts = stops.map(stop => prices.filter(price => price <= stop * 100).length)
  assert.ok(counts[0] > 0 && counts.every((count, i) => i === 0 || count > counts[i - 1]), kind + ' every stop adds a bottle')
  assert.equal(counts.at(-1), prices.length, kind + ' the top leaves nothing out')
}
console.log('pairing-check: PASS')
