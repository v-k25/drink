// The venue form's server action and rules. No network or real credentials: node scripts/venue-check.cjs
const assert = require('node:assert/strict')
Object.assign(process.env, { SUPABASE_URL: 'https://ojptrukzildmkilwponx.supabase.co', SUPABASE_ANON_KEY: 'public-test', SUPABASE_SECRET_KEY: 'sb_secret_fixture' })
const load = require('./fixtures/load-ts.cjs')()
const { submitVenueEnquiry: submit } = load('app/venues/actions.ts')
const { cleanPhone, checkEnquiry } = load('app/venues/enquiry.ts')
const calls = [], logged = []
let status = 201, offline = false
console.error = (...parts) => logged.push(parts.join(' '))
global.fetch = async (url, options) => {
  calls.push({ url, options })
  if (offline) throw new Error('offline')
  return new Response(status === 201 ? null : JSON.stringify({ code: '23514', message: 'Failing row contains (Asha, +919829012345)' }), { status })
}
const good = { venue: ' Test Bar ', area: 'C-Scheme', name: 'Asha, manager', phone: '+91 98290-12345', note: '', consent: 'on' }
const form = (changes = {}) => { const data = new FormData(); for (const [key, value] of Object.entries({ ...good, ...changes })) if (value !== null) data.append(key, value); return data }

;(async () => {
  const empty = await submit({}, new FormData())
  assert.equal(empty.status, 'invalid')
  assert.deepEqual(Object.keys(empty.errors), ['venue', 'area', 'name', 'phone', 'consent'])
  for (const bad of [{ venue: '   ' }, { area: '' }, { name: '' }, { phone: '12345' }, { phone: 'call me' }, { phone: '+1234567890123456' }, { venue: 'x'.repeat(121) }, { note: 'x'.repeat(501) }, { consent: null }])
    assert.equal((await submit({}, form(bad))).status, 'invalid', JSON.stringify(bad).slice(0, 40))
  assert.equal((await submit({}, form({ phone: '1' }))).values.venue, 'Test Bar', 'what was typed comes back')
  assert.equal((await submit({}, form({ company: 'bot' }))).status, 'success', 'honeypot')
  assert.equal(calls.length, 0, 'nothing is sent for any of these')
  assert.deepEqual(['098290 12345', '(0141) 222-3333', '+91.98290.12345'].map(cleanPhone), ['09829012345', '01412223333', '+919829012345'])
  assert.deepEqual(checkEnquiry({ ...good, note: 'x'.repeat(500) }, true), {})

  assert.deepEqual(await submit({}, form()), { status: 'success' })
  const { url, options } = calls[0]
  assert.equal(options.headers.Authorization, undefined)
  assert.equal(options.redirect, 'error')
  assert.equal(url, 'https://ojptrukzildmkilwponx.supabase.co/rest/v1/venue_enquiries')
  assert.deepEqual([options.method, options.headers.Prefer, options.headers.apikey, options.cache], ['POST', 'return=minimal', 'sb_secret_fixture', 'no-store'])
  assert.deepEqual(JSON.parse(options.body), { venue_name: 'Test Bar', area: 'C-Scheme', contact_name: 'Asha, manager', phone: '+919829012345', note: null, consent_version: 'venue-v1' })
  status = 400
  assert.equal((await submit({}, form())).status, 'error')
  offline = true
  assert.equal((await submit({}, form())).values.phone, good.phone)
  assert.ok(logged.length === 2 && logged.every(line => !/Asha|98290/.test(line)), 'no name or phone reaches the logs')
  const before = calls.length
  delete process.env.SUPABASE_SECRET_KEY
  assert.equal((await submit({}, form())).status, 'error')
  assert.equal(calls.length, before, 'no fallback to anonymous inserts')
  console.log('venue-check: PASS')
})().catch(error => { console.log(error); process.exitCode = 1 })
