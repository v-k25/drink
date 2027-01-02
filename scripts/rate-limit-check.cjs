// Exercise real server actions with synthetic Vercel headers and no network.
const assert = require('node:assert/strict')
Object.assign(process.env, { VERCEL: '1', SUPABASE_URL: 'https://ojptrukzildmkilwponx.supabase.co', SUPABASE_ANON_KEY: 'public-test', SUPABASE_SECRET_KEY: 'sb_secret_fixture' })
let ip = '192.0.2.1', calls = 0, now = Date.now()
Date.now = () => now
const load = require('./fixtures/load-ts.cjs')({
  'next/headers': {
    headers: async () => new Headers({ 'x-vercel-forwarded-for': ip, 'x-forwarded-for': '192.0.2.42' }),
    cookies: async () => new Map(),
  },
})
global.fetch = async url => {
  calls++
  return new Response(null, { status: url.endsWith('/otp') ? 200 : 201 })
}
const { allowRequest } = load('server/rate-limit.ts')
const { submitVenueEnquiry } = load('app/venues/actions.ts')
const { submitEarlyAccess } = load('app/early-access/actions.ts')
const { authStep } = load('app/account/actions.ts')
const { GET } = load('app/account/refresh/route.ts')
const form = values => {
  const data = new FormData()
  for (const [key, value] of Object.entries(values)) data.set(key, value)
  return data
}

;(async () => {
  const venue = form({ venue: 'Test Bar', area: 'C-Scheme', name: 'Test Manager', phone: '9829012345', consent: 'on' })
  const signup = form({ email: 'person@example.com', interests: 'jaipur', consent: 'on' })
  for (const [submit, data] of [[submitVenueEnquiry, venue], [submitEarlyAccess, signup]]) {
    const before = calls
    const results = await Promise.all(Array.from({ length: 6 }, () => submit({}, data)))
    assert.deepEqual(results.map(r => r.status), [...Array(5).fill('success'), 'limited'])
    assert.equal(calls - before, 5)
  }
  ip = '2001:db8::1'
  assert.equal((await submitVenueEnquiry({}, venue)).status, 'success')
  const send = address => authStep({}, form({ mode: 'sign-in', address }))
  const first = await send('person@example.com')
  assert.equal(first.step, 'code')
  const before = calls
  for (let i = 0; i < 4; i++) await send('person@example.com')
  ip = '192.0.2.2'
  assert.deepEqual(await send(' PERSON@example.com '), first)
  assert.equal(calls - before, 4)
  for (let i = 0; i < 10; i++) assert.ok(await allowRequest('verify', 'person@example.com'))
  assert.equal(await allowRequest('verify', 'person@example.com'), false)
  for (let i = 0; i < 30; i++) assert.ok(await allowRequest('refresh'))
  assert.equal((await GET()).status, 429)
  for (let i = 0; i < 20; i++) assert.ok(await allowRequest('review'))
  assert.equal(await allowRequest('review'), false)
  ip = ''
  assert.equal(await allowRequest('venue'), false)
  ip = '192.0.2.1'
  now += 300_000
  assert.equal((await submitVenueEnquiry({}, venue)).status, 'success')
  assert.ok(await allowRequest('verify', 'person@example.com'))
  console.log('rate-limit-check: PASS')
})().catch(error => { console.error(error); process.exitCode = 1 })
