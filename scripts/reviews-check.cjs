// Reviews: the form's rules, what each call sends to Supabase and with whose token, and failing closed. A fake Supabase, no network,
// no browser: node scripts/reviews-check.cjs. The table's own rules are in migration 20261229000001_reviews.
const assert = require('node:assert/strict')
const ORIGIN = 'https://ojptrukzildmkilwponx.supabase.co'
Object.assign(process.env, { SUPABASE_URL: ORIGIN, SUPABASE_ANON_KEY: 'anon-test', SUPABASE_SECRET_KEY: 'sb_secret_test' })
const logged = []
console.error = (...parts) => logged.push(parts.join(' '))

const jar = new Map([['allcheers_eligible', '1']])
const cookies = async () => ({ get: name => jar.get(name) ? { name, value: jar.get(name) } : undefined, set: (name, value) => jar.set(name, value), delete: name => jar.delete(name) })
const load = require('./fixtures/load-ts.cjs')({ 'next/headers': { cookies } })
const r = load('app/reviews/rules.ts'), { afterSignIn } = load('app/account/rules.ts')
const { openReview, sendReview, removeReview } = load('app/reviews/actions.ts'), { readReviews } = load('server/reviews.ts')
const catalogue = require('./fixtures/catalogue.json')
const packs = catalogue.map(p => ({ id: p.id, category: p.category, name: p.name, brand: p.brand, size_ml: p.sizeMl, price_paise: p.pricePaise, flavour: p.flavour, abv: p.abv, taste: p.taste }))
const sizes = catalogue.find((p, i) => catalogue.findIndex(o => o.brand === p.brand && o.name === p.name) < i), twin = catalogue.find(p => p.brand === sizes.brand && p.name === sizes.name && p.id !== sizes.id)
const alone = catalogue.find(p => catalogue.filter(o => o.brand === p.brand && o.name === p.name).length === 1)

let calls = [], replies = {}
const list = rows => new Response(JSON.stringify(rows), { status: 200, headers: { 'content-range': rows.length ? `0-${rows.length - 1}/${rows.length}` : '*/0' } })
global.fetch = async (url, init = {}) => {
  const { pathname, search } = new URL(url), method = init.method ?? 'GET'
  if (pathname === '/rest/v1/catalogue') return list(packs)
  calls.push({ method, pathname, query: decodeURIComponent(search), headers: init.headers, body: init.body && JSON.parse(init.body), cache: init.cache, next: init.next })
  const reply = replies[method + ' ' + pathname]
  if (!reply) throw new Error('offline')
  return reply()
}
const USER = 'GET /auth/v1/user', REFRESH = 'POST /auth/v1/token', json = (value, status = 200) => () => new Response(status === 204 ? null : JSON.stringify(value), { status })
const start = next => { calls = []; replies = { [USER]: json({ id: 'u1' }), ...next } }
const signIn = () => { jar.set('sf_access', 'A1'); jar.set('sf_refresh', 'R1') }
const good = { rating: 4, name: ' Asha  R ', comment: ' Easy to drink. ' }

;(async () => {
  // Rules.
  assert.deepEqual(r.parseKey('bottle:JPR_012'), { kind: 'bottle', id: 'JPR_012' })
  for (const bad of ['JPR_012', 'user:1', 'bottle:', 'bottle:a b', 'recipe:"),x', null, 4]) assert.equal(r.parseKey(bad), null, String(bad))
  assert.deepEqual(r.checkReview(r.cleanValues(good)), {})
  assert.deepEqual(r.cleanValues(good), { rating: 4, name: 'Asha R', comment: 'Easy to drink.' })
  for (const [bad, field] of [[{ rating: 0 }, 'rating'], [{ rating: 6 }, 'rating'], [{ rating: 2.5 }, 'rating'], [{ rating: '4' }, 'rating'], [{ name: '  ' }, 'name'], [{ name: 'x'.repeat(41) }, 'name'], [{ comment: 'x'.repeat(501) }, 'comment']])
    assert.deepEqual(Object.keys(r.checkReview(r.cleanValues({ ...good, ...bad }))), [field], JSON.stringify(bad).slice(0, 40))
  assert.deepEqual(Object.keys(r.checkReview(r.cleanValues(null))), ['rating', 'name'], 'a comment is optional')
  assert.equal(r.average([{ rating: 5 }, { rating: 4 }, { rating: 4 }]), '4.3')
  // After signing in: back to the drink, and nowhere else.
  for (const id of [...catalogue.map(p => ({ kind: 'bottle', id: p.id })), ...require('./fixtures/guided-discovery/recipes.json').map(row => ({ kind: 'recipe', id: row.id }))]) assert.equal(afterSignIn(r.reviewHref(id)), r.reviewHref(id))
  for (const bad of [undefined, null, 5, '', '/account', 'https://evil.example', '//evil.example/find-my-drink/a?review=1', '/find-my-drink/../x?review=1', '/find-my-drink/a?review=1&x=//evil', '/find-my-drink/a?review=1\n', ['/find-my-drink/a?review=1']]) assert.equal(afterSignIn(bad), '/account', String(bad))

  // Reading: the public key, saved for five minutes, every size of the bottle, and never the writer or the status.
  const row = { id: '1', name: 'Asha', rating: 5, comment: null, created_at: '2026-12-29T10:00:00+00:00' }
  start({ 'GET /rest/v1/reviews': () => list([row]) })
  assert.deepEqual(await readReviews('bottle', [sizes.id, twin.id]), [{ id: '1', name: 'Asha', rating: 5, comment: null, date: row.created_at }])
  assert.equal(calls[0].headers.Authorization, 'Bearer anon-test')
  assert.deepEqual(calls[0].next, { revalidate: 300, tags: ['reviews'] })
  assert.ok(calls[0].query.includes(`bottle_id=in.("${sizes.id}","${twin.id}")`) && !/user_id|status/.test(calls[0].query), calls[0].query)
  start({ 'GET /rest/v1/reviews': () => list([]) })
  assert.deepEqual(await readReviews('recipe', ['dn-negroni']), [], 'none yet')
  for (const bad of [json([row]), json({}, 404), () => list([{ ...row, rating: '5' }]), () => list([{ ...row, name: null }])]) { start({ 'GET /rest/v1/reviews': bad }); assert.equal(await readReviews('recipe', ['x']), null, 'fails closed') }
  start({}); assert.equal(await readReviews('recipe', ['x']), null, 'offline')

  // Nothing is written for a bad review, an unknown drink, someone signed out, or before the age check.
  start({})
  assert.equal((await sendReview('bottle:' + alone.id, { ...good, rating: 0 })).status, 'invalid')
  for (const key of ['bottle:JPR_99999', 'nope', 'recipe:x']) assert.equal((await sendReview(key, good)).status, 'error', key)
  assert.equal((await sendReview('bottle:' + alone.id, good)).status, 'signed-out')
  signIn(); jar.delete('allcheers_eligible')
  assert.equal((await sendReview('bottle:' + alone.id, good)).status, 'error')
  jar.set('allcheers_eligible', '1')
  assert.ok(calls.every(call => call.pathname !== '/rest/v1/reviews'), 'nothing reached the table')

  // A first review is added with the person's own token and only the form's columns.
  start({ 'PATCH /rest/v1/reviews': json([]), 'POST /rest/v1/reviews': json(null, 201) })
  assert.deepEqual(await sendReview('bottle:' + sizes.id, good), { status: 'sent' })
  const [, patch, post] = calls
  assert.ok(patch.method === 'PATCH' && patch.query.includes(sizes.id) && patch.query.includes(twin.id), 'one review for every size')
  assert.deepEqual(post.body, { bottle_id: sizes.id, rating: 4, name: 'Asha R', comment: 'Easy to drink.' })
  for (const call of [patch, post]) assert.deepEqual([call.headers.Authorization, call.headers.apikey, call.cache], ['Bearer A1', 'anon-test', 'no-store'])
  // A second one changes the first.
  start({ 'PATCH /rest/v1/reviews': json([{ id: '1' }]) })
  assert.deepEqual(await sendReview('bottle:' + alone.id, { ...good, comment: '' }), { status: 'sent' })
  assert.deepEqual([calls.length, calls[1].body], [2, { rating: 4, name: 'Asha R', comment: null }])

  // Opening the form: their review of this drink, or the name they used last.
  const own = [{ bottle_id: null, recipe_id: 'dn-negroni', name: 'Asha', rating: 2, comment: 'Bitter', status: 'approved' }, { bottle_id: twin.id, recipe_id: null, name: 'A', rating: 5, comment: null, status: 'pending' }]
  start({ 'GET /rest/v1/reviews': json(own) })
  assert.deepEqual(await openReview('bottle:' + sizes.id), { status: 'ready', own: { name: 'A', rating: 5, comment: null, status: 'pending' }, name: 'Asha' }, 'written for another size')
  assert.deepEqual(await openReview('bottle:' + alone.id), { status: 'ready', own: null, name: 'Asha' })
  start({ 'DELETE /rest/v1/reviews': json(null, 204) })
  assert.deepEqual(await removeReview('bottle:' + sizes.id), { status: 'removed' })
  assert.ok(calls[1].method === 'DELETE' && calls[1].query.includes(`in.("`) && calls[1].headers.Authorization === 'Bearer A1', 'never a delete without a drink')

  // An expired session is refreshed first; a dead one signs out; Supabase being down is an error, not "signed out".
  start({ [USER]: json({}, 401), [REFRESH]: json({ access_token: 'A2', refresh_token: 'R2' }), 'GET /rest/v1/reviews': json([]) })
  assert.equal((await openReview('bottle:' + alone.id)).status, 'ready')
  assert.equal(calls.at(-1).headers.Authorization, 'Bearer A2')
  start({ [USER]: () => { throw new Error('offline') } })
  assert.equal((await openReview('bottle:' + alone.id)).status, 'error')
  start({ [USER]: json({}, 401), [REFRESH]: json({}, 503) })
  assert.equal((await openReview('bottle:' + alone.id)).status, 'error')
  assert.ok(jar.get('sf_refresh') && jar.get('sf_signed_in'))
  start({ [USER]: json({}, 401), [REFRESH]: json({ error_code: 'refresh_token_not_found' }, 400) })
  assert.equal((await openReview('bottle:' + alone.id)).status, 'signed-out')
  assert.ok(!jar.get('sf_access') && !jar.get('sf_signed_in'))
  // A refused write says so, and no name or comment reaches the logs.
  signIn(); start({ 'PATCH /rest/v1/reviews': json({ code: '42501', message: 'Failing row contains (Asha R, Easy to drink.)' }, 403) })
  assert.equal((await sendReview('bottle:' + alone.id, good)).status, 'error')
  assert.ok(logged.length > 4 && logged.every(line => !/Asha|Easy/.test(line)))
  console.log('reviews-check: PASS')
})().catch(error => { console.log(error); process.exitCode = 1 })
