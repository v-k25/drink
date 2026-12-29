// The drinks catalogue as the tools use it: app/catalogue/bottle.ts on the 141-row fixture (a copy of the live `catalogue`
// view, 2026-12-25). No browser or database: node scripts/catalogue-check.cjs
const assert = require('node:assert/strict')
const load = require('./fixtures/load-ts.cjs')()
const { KINDS, kindOf, toBottles } = load('app/catalogue/bottle.ts')
const catalogue = require('./fixtures/catalogue.json')

// Kinds by pattern, so a new or renamed category still lands in the right place.
for (const [category, kind] of [['Whisky', 'whisky'], ['Beer', 'beer'], ['Agave Spirit', 'tequila'], ['RTD', 'rtd'], ['Ready to Drink', 'rtd'], ['Single Malts', 'whisky'],
  ['Cognac', 'brandy'], ['Sparkling Wine', 'wine'], ['Liqueur', 'liqueur'], ['Original', null], ['Country Liquor', null]]) assert.equal(kindOf(category), kind, category)

// Nothing in the sheet is hidden, renamed or merged.
const bottles = toBottles(catalogue)
assert.equal(catalogue.length, 141)
assert.deepEqual(bottles.map(b => b.id).sort(), catalogue.map(p => p.id).sort(), 'every product shows')
for (const b of bottles) {
  const p = catalogue.find(row => row.id === b.id)
  assert.deepEqual([b.name, b.brand, b.sizeMl, b.pricePaise], [p.name, p.brand, p.sizeMl, p.pricePaise])
  assert.ok(b.name.startsWith(b.brand), b.name + ' starts with its brand')
  assert.ok(Number.isSafeInteger(b.price750Paise) && b.price750Paise > 0)
}
assert.equal(new Set(bottles.map(b => b.name + b.sizeMl)).size, 141, 'no two cards look the same')
const count = Object.fromEntries(KINDS.map(kind => [kind, bottles.filter(b => b.kind === kind).length]))
assert.deepEqual(count, { gin: 13, vodka: 18, rum: 15, whisky: 52, tequila: 1, brandy: 5, wine: 9, beer: 21, liqueur: 0, rtd: 7 })

// Cheapest first, the same way every time.
for (let i = 1; i < bottles.length; i++) assert.ok(bottles[i - 1].pricePaise <= bottles[i].pricePaise)
assert.deepEqual(toBottles([...catalogue].reverse()), bottles)

// Budget bands compare 750 ml prices; beer and ready to drink keep their own.
const one = (category, sizeMl, rupees) => toBottles([{ id: 'x', category, name: 'x', brand: 'x', sizeMl, pricePaise: rupees * 100 }])[0].price750Paise
assert.deepEqual([one('Gin', 700, 1660), one('Beer', 650, 180), one('RTD', 275, 137), one('Wine', 250, 190)], [177857, 18000, 13700, 57000])
assert.deepEqual(toBottles([{ id: 'x', category: 'Country Liquor', name: 'x', brand: 'x', sizeMl: 750, pricePaise: 1 }]), [])

// Taste, flavour and strength come through as the sheet has them.
const b = load('app/find-my-drink/bottles.ts')
for (const x of bottles) { const p = catalogue.find(row => row.id === x.id); assert.deepEqual([x.taste, x.flavour, x.abv], [p.taste, p.flavour, p.abv]) }
assert.deepEqual([['grain', 'rum'], ['grain', 'whisky'], ['oak', 'gin'], ['smoke', 'whisky'], ['spice', 'gin']].map(([f, k]) => b.flavourLabel(f, k)), ['Clean', 'Grain', 'Oak', 'Smoky', 'Spicy'])
const beers = bottles.filter(x => x.kind === 'beer')
assert.ok(beers.every(x => b.strengthOf(x) === 'mild' ? x.abv <= 5 : x.abv >= 7), 'the labels hold: up to 5%, 7% and up')
assert.deepEqual([b.sizeLabel(1000), b.sizeLabel(700)], ['1 litre', '700 ml'])

console.log('catalogue-check: PASS', JSON.stringify(count))
