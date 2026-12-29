// Find a Drink against the owner's "Find My Sip" flowchart, on the catalogue snapshot: the steps, every
// option in the owner's words and order, the filter, the sorting and what each reason claims. No browser or database:
// node scripts/sip-check.cjs
const assert = require('node:assert/strict')
const load = require('./fixtures/load-ts.cjs')()
const s = load('app/find-my-drink/sip.ts')
const { toBottles } = load('app/catalogue/bottle.ts')
const planner = load('app/party-planner/list.ts')
const { capitalize } = load('app/find-my-drink/recipe.ts')
const bottles = toBottles(require('./fixtures/catalogue.json'))

// The flowchart, word for word.
assert.deepEqual([...s.STEPS], ['vibe', 'drinks', 'taste', 'budget', 'notes'])
assert.deepEqual(s.VIBE_KEYS.map(key => s.VIBES[key].label), ['Chill Scenes', 'House Party', 'Golden Hour', 'Night Out', 'Date Night'])
// Every bottle type, as in the planner, and no cocktail or mocktail (user, 2026-12-29).
assert.deepEqual(s.DRINKS.map(s.drinkLabel), ['Beer', 'Rum', 'Whiskey', 'Vodka', 'Gin', 'Wine', 'Brandy', 'Tequila', 'Ready to drink'])
assert.deepEqual(planner.inStock(bottles), [...s.DRINKS])
assert.deepEqual(new Set(bottles.map(b => b.kind)), new Set(s.DRINKS), 'nothing in the catalogue is left out')
assert.deepEqual(s.TASTE_KEYS.map(capitalize), ['Strong', 'Mild', 'Smooth', 'Crisp', 'Rich', 'Balanced'])
assert.deepEqual([s.BUDGETS[0], s.BUDGETS.at(-1), s.budgetLabel(2000), s.budgetLabel(1500)], [250, 2000, '₹2,000+', 'Up to ₹1,500'])
assert.deepEqual(s.KEYWORD_KEYS.map(capitalize), ['Sweet', 'Bold', 'Smoky', 'Fruity', 'Spicy'])

// Every word finds something real: the six tastes cover every taste in the sheet, and each keyword's words are in it.
assert.deepEqual(Object.values(s.TASTES).sort(), [...new Set(bottles.map(b => b.taste))].sort(), 'each sheet taste has one option')
for (const [key, { flavours = [], taste }] of Object.entries(s.KEYWORDS)) assert.ok(flavours.every(f => bottles.some(b => b.flavour === f)) && (!taste || bottles.some(b => b.taste === taste)), key)

const items = Object.fromEntries(s.DRINKS.map(drink => [drink, s.itemsFor(drink, bottles)]))
for (const drink of s.DRINKS) {
  assert.deepEqual(items[drink].flatMap(item => item.bottles.map(b => b.id)).sort(), bottles.filter(b => b.kind === drink).map(b => b.id).sort(), 'every bottle can be recommended')
  assert.equal(new Set(items[drink].map(item => item.bottles[0].brand + item.bottles[0].name)).size, items[drink].length, 'sizes of one drink share a place')
}

// What each keyword means, restated here from the user's answers, apart from the code being checked.
const has = (note, b) => ({ sweet: ['caramel', 'vanilla'].includes(b.flavour), bold: b.taste === 'bold', smoky: b.flavour === 'smoke', fruity: b.flavour === 'fruity', spicy: b.flavour === 'spice' })[note]
const tasteOf = { strong: 'strong', mild: 'mild', smooth: 'smooth', crisp: 'crisp', rich: 'bold', balanced: 'light' }

const tastes = (taste, b) => b.taste === tasteOf[taste] || taste === 'crisp' && b.flavour === 'crisp' // the sheet has Crisp in both columns

// Every route through the steps: always a top 5, or all there are when a type has fewer (tequila has one), the ones that fit every answer first, sorted by vibe then price, and honest reasons.
let routes = 0, full = 0
for (const drink of s.DRINKS) for (const taste of s.TASTE_KEYS) for (const budget of [...s.BUDGETS, 1, 1234, 3500]) for (const notes of [[], ...s.KEYWORD_KEYS.map(key => [key]), ['smoky', 'spicy']]) {
  const limit = budget === 2000 ? Infinity : budget * 100
  const fits = b => b.pricePaise <= limit && tastes(taste, b) && (!notes.length || notes.some(note => has(note, b)))
  const expected = items[drink].filter(item => item.bottles.some(fits)).length, most = Math.min(5, items[drink].length)
  for (const vibe of s.VIBE_KEYS) {
    const answers = { vibe, drinks: [drink], taste, budget, notes }, { picks, matching, none } = s.recommend(items[drink], answers), where = JSON.stringify(answers)
    routes++
    assert.equal(picks.length, most, 'five, or all there are: ' + where)
    assert.equal(new Set(picks.map(pick => pick.item.id)).size, most, 'no repeats: ' + where)
    assert.equal(matching, Math.min(5, expected), 'as many as fit every answer: ' + where)
    if (matching === 5) full++
    const label = s.VIBES[vibe].label, vibed = picks.map(pick => pick.tags.some(tag => tag.text === label))
    picks.forEach(({ bottle, tags }, i) => {
      const says = tags.map(tag => tag.text).join(' · ')
      assert.ok(tags.length && tags.every(tag => tag.text.length <= 31), 'short tags: ' + says)
      assert.equal(tags.every(tag => tag.fits), i < matching, 'a cross for what does not fit: ' + says)
      assert.equal(fits(bottle), i < matching, where + ' ' + bottle.name)
      assert.ok(i === 0 || i >= matching || vibed[i - 1] > vibed[i] || vibed[i - 1] === vibed[i] && picks[i - 1].bottle.pricePaise <= bottle.pricePaise, 'vibe, then price low to high: ' + where)
      assert.equal(new RegExp('^(Not|\\w+, not) ' + taste).test(says), !tastes(taste, bottle), 'says when the taste differs: ' + says)
      assert.equal(/₹[\d,]+ over$/.test(says), bottle.pricePaise > limit, 'says when it is over the budget: ' + says)
      assert.equal(/ · Not /.test(says), notes.length > 0 && !notes.some(note => has(note, bottle)), 'says when a keyword is missing: ' + says)
      if (['rich', 'balanced'].includes(taste) && i < matching) assert.ok(says.startsWith(`${capitalize(taste)} (${tasteOf[taste]})`), 'the sheet’s own word: ' + says)
    })
    // Exactly the right five: sort everything that fits by hand and compare.
    if (matching === 5) {
      const all = items[drink].flatMap(item => item.bottles).filter(fits).sort((a, b) => a.pricePaise - b.pricePaise || (a.id < b.id ? -1 : 1))
      const mid = all[Math.floor((all.length - 1) / 2)].pricePaise, on = b => s.VIBES[vibe].fits({ taste: b.taste, flavour: b.flavour, price: b.pricePaise, mid })
      const found = b => notes.filter(note => has(note, b)).length
      const names = new Set(), byHand = [...all.filter(on), ...all.filter(b => !on(b))].filter(b => !names.has(b.brand + b.name) && names.add(b.brand + b.name)).slice(0, 5)
      assert.deepEqual(picks.map(pick => [pick.bottle.pricePaise, on(pick.bottle)]), byHand.map(b => [b.pricePaise, on(b)]), where)
      assert.ok(picks.every((pick, i) => !i || picks[i - 1].bottle.pricePaise !== pick.bottle.pricePaise || on(picks[i - 1].bottle) !== on(pick.bottle) || found(picks[i - 1].bottle) >= found(pick.bottle)), 'then flavour: ' + where)
    }
    assert.deepEqual(s.recommend(items[drink], answers), { picks, matching, none }, 'deterministic')
    assert.deepEqual(none, [], 'one type always has a pick')
  }
}
assert.ok(full > 100)
assert.deepEqual(s.recommend(items.gin, s.NO_ANSWERS), { picks: [], matching: 0, none: [] })

// More than one drink type: every pair, some mixes of three and five, and all nine.
let several = 0
const pairs = s.DRINKS.flatMap((a, i) => s.DRINKS.slice(i + 1).map(b => [a, b]))
for (const drinks of [...pairs, ['beer', 'whisky', 'wine'], ['brandy', 'tequila', 'rtd'], ['rum', 'gin', 'wine', 'brandy', 'tequila'], [...s.DRINKS]]) for (const taste of s.TASTE_KEYS) for (const budget of [250, 750, 1500, 2000]) for (const notes of [[], ['smoky']]) for (const vibe of s.VIBE_KEYS) {
  const answers = { vibe, drinks, taste, budget, notes }, { picks, matching, none } = s.recommend(drinks.flatMap(drink => items[drink]), answers), where = JSON.stringify(answers)
  const alone = Object.fromEntries(drinks.map(drink => [drink, s.recommend(items[drink], { ...answers, drinks: [drink] })]))
  const fit = drink => alone[drink].matching, shown = drink => picks.filter(pick => pick.item.drink === drink)
  several++
  assert.equal(picks.length, 5, where) // even tequila and brandy have six between them
  assert.equal(new Set(picks.map(pick => pick.item.id)).size, 5, where)
  assert.equal(matching, Math.min(5, drinks.reduce((sum, drink) => sum + fit(drink), 0)), 'drinks that fit come before the closest: ' + where)
  for (const drink of drinks) {
    // Each type sends its own best, in the order it has on its own.
    assert.deepEqual(shown(drink).map(pick => pick.item.id), alone[drink].picks.slice(0, shown(drink).length).map(pick => pick.item.id), drink + ' ' + where)
    if (drinks.length <= 5 && fit(drink)) assert.ok(shown(drink).length > 0, drink + ' fits, so it is shown: ' + where)
    assert.equal(none.includes(drink), !fit(drink) && !shown(drink).length, 'says which type has nothing: ' + where)
  }
  // Fair turns: among the ones that fit, no type is two ahead of another that still had more to show.
  const full = drink => picks.slice(0, matching).filter(pick => pick.item.drink === drink).length
  for (const a of drinks) for (const b of drinks) assert.ok(full(a) - full(b) <= 1 || full(b) === fit(b), a + ' and ' + b + ' take turns: ' + where)
  // The five are still sorted by vibe, then price, and each says what it is.
  const vibed = picks.map(pick => pick.tags.some(tag => tag.text === s.VIBES[vibe].label))
  for (let i = 1; i < matching; i++) assert.ok(vibed[i - 1] > vibed[i] || vibed[i - 1] === vibed[i] && picks[i - 1].bottle.pricePaise <= picks[i].bottle.pricePaise, 'sorted: ' + where)
  for (const { bottle, tags } of picks) assert.ok(tags[0].text.toLowerCase().includes(s.drinkLabel(bottle.kind).toLowerCase()), 'names the drink: ' + tags[0].text)
}

// The address: every answer survives the round trip, steps come in order, and junk or an old quiz link starts at the first step.
const params = href => Object.fromEntries(new URLSearchParams(href.split('?')[1]))
const answers = { vibe: 'golden', drinks: ['beer', 'gin'], taste: 'rich', budget: 1500, notes: ['sweet', 'smoky'] }
assert.deepEqual(s.parseSip(params(s.sipHref(answers))), { answers, step: null })
assert.deepEqual(s.parseSip(params(s.sipHref(answers, 'taste'))).step, 'taste')
assert.deepEqual(s.parseSip(params(s.sipHref({ ...answers, notes: [] }))).answers.notes, [], 'skipped, not unasked')
for (const [i, step] of s.STEPS.entries()) assert.equal(s.nextStep({ ...answers, ...Object.fromEntries(s.STEPS.slice(i).map(key => [key, null])) }), step)
assert.equal(s.nextStep(answers), null)
for (const junk of [{}, { vibe: 'x', drink: 'cocktail', taste: 'light', budget: 'over', note: undefined }, { budget: '0' }, { budget: '1e9' }, { drink: 'mocktail', taste: 'herbal,citrusy', budget: 'b2' }]) assert.deepEqual(s.parseSip(junk).answers, s.NO_ANSWERS)
assert.deepEqual(s.parseSip({ drink: 'gin' }).answers.drinks, ['gin'], 'links with one drink type still open')
assert.deepEqual(s.parseSip({ drink: 'gin,cocktail' }).answers.drinks, ['gin'], 'an earlier link with Cocktail keeps its bottles')
assert.deepEqual(s.parseSip({ drink: 'gin,tea,beer,gin' }).answers.drinks, ['beer', 'gin'])
assert.deepEqual(s.parseSip({ note: 'citrus,<b>,spicy,sweet' }).answers.notes, ['sweet', 'spicy'])

console.log(`sip-check: PASS, ${routes} routes and ${several} with several drink types, all with five drinks or all there are, ${full} with five that fit every answer`)
