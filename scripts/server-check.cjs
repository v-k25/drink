// The server's Supabase layer (server/supabase.ts, catalogue.ts): keys, caching, and failing closed.
// No network or real keys: node scripts/server-check.cjs
const assert = require('node:assert/strict')
const fs = require('node:fs')
const ORIGIN = 'https://ojptrukzildmkilwponx.supabase.co'
const settings = () => Object.assign(process.env, { SUPABASE_URL: ORIGIN + '/', SUPABASE_ANON_KEY: 'anon-test', SUPABASE_SECRET_KEY: 'sb_secret_test' })
console.error = () => {}

const load = require('./fixtures/load-ts.cjs')()
const { supabase, supabaseReady } = load('server/supabase.ts')
const { readCatalogue } = load('server/catalogue.ts')
const rows = require('./fixtures/catalogue.json').map(p => ({ id: p.id, category: p.category, name: p.name, brand: p.brand, size_ml: p.sizeMl, price_paise: p.pricePaise, flavour: p.flavour, abv: p.abv, taste: p.taste }))
let calls = []
const reply = (body, { status = 200, range = `0-${body.length - 1}/${body.length}` } = {}) => async (url, init) => {
  calls.push({ url, init })
  return new Response(JSON.stringify(body), { status, headers: range ? { 'content-range': range } : {} })
}

;(async () => {
  // The secret key goes to our own project only, in apikey only, and never follows a redirect.
  settings()
  global.fetch = reply([])
  await supabase('secret', '/x')
  assert.equal(calls[0].url, ORIGIN + '/x')
  assert.deepEqual(calls[0].init.headers, { apikey: 'sb_secret_test' })
  assert.equal(calls[0].init.redirect, 'error')
  assert.ok(calls[0].init.signal instanceof AbortSignal)
  await supabase('public', '/x', { method: 'POST', body: '{}', token: 'person' })
  assert.deepEqual(calls[1].init.headers, { apikey: 'anon-test', Authorization: 'Bearer person', 'Content-Type': 'application/json' })
  calls = []
  for (const bad of [{ SUPABASE_URL: 'https://attacker.example' }, { SUPABASE_URL: ORIGIN + '.attacker.example' }, { SUPABASE_URL: ORIGIN + '/path' }, { SUPABASE_URL: '' }, { SUPABASE_SECRET_KEY: '' }, { SUPABASE_SECRET_KEY: 'anon-by-mistake' }]) {
    settings(); Object.assign(process.env, bad)
    assert.equal(supabaseReady('secret'), false, JSON.stringify(bad))
    await assert.rejects(supabase('secret', '/x'))
    await assert.rejects(readCatalogue(), /Unable to load the Jaipur catalogue/)
  }
  assert.equal(calls.length, 0, 'nothing is sent with the wrong settings')
  settings()

  // The catalogue: one request, saved for five minutes, all 141 rows.
  global.fetch = reply(rows)
  const products = await readCatalogue()
  assert.equal(products.length, 141)
  assert.deepEqual(products, require('./fixtures/catalogue.json'))
  assert.equal(calls.length, 1)
  assert.equal(new URL(calls[0].url).pathname, '/rest/v1/catalogue')
  assert.deepEqual(calls[0].init.next, { revalidate: 300, tags: ['catalogue'] })
  assert.equal(calls[0].init.headers.Prefer, 'count=exact')
  assert.equal(calls[0].init.headers.Range, undefined, 'a paged read is never saved by Next')

  // Anything wrong fails the whole read.
  for (const [why, fake] of Object.entries({
    offline: async () => { throw new Error('offline') }, 'server error': reply([], { status: 500 }), refused: reply([], { status: 401 }),
    empty: reply([], { range: '*/0' }), 'cut short': reply(rows, { range: '0-140/900' }), 'part of the list': reply(rows, { status: 206 }), 'no count': reply(rows, { range: null }),
    'not a list': reply({ message: 'x' }, { range: '0-0/1' }), 'no price': reply([{ ...rows[0], price_paise: 0 }, ...rows.slice(1)]), 'price as text': reply([{ ...rows[0], price_paise: '100' }]),
    'no name': reply([{ ...rows[0], name: '' }]), 'null row': reply([null]),
  })) { global.fetch = fake; await assert.rejects(readCatalogue(), /Unable to load the Jaipur catalogue/, why) }

  // Only server/ talks to Supabase, only server/supabase.ts reads the keys, and no client file imports server/.
  const files = fs.readdirSync('.', { recursive: true, withFileTypes: false }).map(f => f.replaceAll('\\', '/')).filter(f => /^(app|server)\/.*\.tsx?$/.test(f))
  assert.ok(files.length > 40)
  for (const file of files) {
    const source = fs.readFileSync(file, 'utf8')
    if (file !== 'server/supabase.ts') assert.doesNotMatch(source, /process\.env\.SUPABASE|\/rest\/v1\/?['"`]|supabase\.co/, file)
    if (file.startsWith('server/')) assert.ok(source.startsWith("import 'server-only'"), file + ' is server only')
    if (/^['"]use client['"]/.test(source)) for (const line of source.match(/^import .*server\/.*$/gm) ?? []) assert.match(line, /^import type /, file)
  }
  console.log('server-check: PASS')
})().catch(error => { console.log(error); process.exitCode = 1 })
