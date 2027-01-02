// Run: node scripts/early-access-check.cjs. No network or real credentials.
const assert = require('node:assert/strict')
Object.assign(process.env, { SUPABASE_URL: 'https://ojptrukzildmkilwponx.supabase.co', SUPABASE_ANON_KEY: 'public-test', SUPABASE_SECRET_KEY: 'sb_secret_fixture' })
const { submitEarlyAccess: submit } = require('./fixtures/load-ts.cjs')()('app/early-access/actions.ts')

let calls = []
let logged = []
let responseStatus = 201
let reject = false
console.error = (...parts) => logged.push(parts.join(' '))
global.fetch = async (url, options) => {
  calls.push({ url, options })
  if (reject) throw new Error('offline')
  return new Response(responseStatus === 201 ? null : JSON.stringify({ code: '23514', message: 'Failing row contains (person@example.com)' }), { status: responseStatus })
}
const form = () => {
  const data = new FormData()
  for (const [key, value] of Object.entries({ email: ' PERSON@example.com ', interests: 'jaipur', consent: 'on', preference: 'both', cta_source: 'homepage' })) data.append(key, value)
  return data
}

async function check() {
  const invalid = await submit({}, new FormData())
  assert.equal(invalid.status, 'invalid')
  assert.ok(invalid.fieldErrors.email && invalid.fieldErrors.interests && invalid.fieldErrors.consent)
  const long = form()
  long.set('email', 'a'.repeat(250) + '@b.co')
  assert.ok((await submit({}, long)).fieldErrors.email, 'an address over 254 characters is refused')
  assert.equal(calls.length, 0)
  const bot = form()
  bot.set('company', 'bot')
  assert.equal((await submit({}, bot)).status, 'success')
  assert.equal(calls.length, 0)
  assert.equal((await submit({}, form())).status, 'success')
  assert.equal(calls.length, 1)
  const { url, options } = calls[0]
  assert.equal(options.headers.Authorization, undefined)
  assert.equal(options.redirect, 'error')
  assert.equal(url, 'https://ojptrukzildmkilwponx.supabase.co/rest/v1/waitlist_subscribers')
  assert.equal(options.method, 'POST')
  assert.equal(options.headers.Prefer, 'return=minimal')
  assert.equal(options.headers.apikey, 'sb_secret_fixture')
  assert.equal(options.cache, 'no-store')
  assert.deepEqual(JSON.parse(options.body), { email: 'person@example.com', source: 'early-access', cta_source: 'homepage', interests: ['jaipur'], preference: 'both', consent_version: 'early-access-v1' })
  for (const [status, expected] of [[409, 'duplicate'], [500, 'error']]) {
    responseStatus = status
    assert.equal((await submit({}, form())).status, expected)
  }
  reject = true
  assert.equal((await submit({}, form())).status, 'error')
  assert.ok(logged.length >= 2 && logged.every(line => !line.includes('@')), 'no email address reaches the logs')
  const noConsent = form()
  noConsent.delete('consent')
  calls = []
  assert.equal((await submit({}, noConsent)).status, 'invalid')
  const before = calls.length
  delete process.env.SUPABASE_SECRET_KEY
  assert.equal((await submit({}, form())).status, 'error')
  assert.equal(calls.length, before, 'no fallback to anonymous inserts')
  delete process.env.SUPABASE_URL
  assert.equal((await submit({}, form())).status, 'error')
  assert.equal(calls.length, 0)
  console.log('PASS: validation, consent, honeypot, insert-only payload, success, duplicate, server error, network error and clean logs; no live requests.')
}
check().catch(error => { console.log(error); process.exitCode = 1 })
