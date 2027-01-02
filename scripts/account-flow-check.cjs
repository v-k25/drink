// Sign in, create account, refresh and sign out (app/account/actions.ts and session.ts) against a fake Supabase Auth.
// No network, no database, no browser: node scripts/account-flow-check.cjs
const assert = require('node:assert/strict')

const ORIGIN = 'https://ojptrukzildmkilwponx.supabase.co'
Object.assign(process.env, { SUPABASE_URL: ORIGIN, SUPABASE_ANON_KEY: 'anon-test', SUPABASE_SECRET_KEY: 'sb_secret_test' })
console.error = () => {}

const jar = new Map()
const cookies = async () => ({
  get: name => jar.get(name)?.value ? { name, value: jar.get(name).value } : undefined,
  set: (name, value, options) => jar.set(name, { value, options }),
  delete: name => jar.delete(name),
})
const redirect = to => { throw Object.assign(new Error('redirect'), { to }) }
const load = require('./fixtures/load-ts.cjs')({ 'next/headers': { cookies }, 'next/navigation': { redirect } })
const { authStep, signOut } = load('app/account/actions.ts')
const { GET } = load('app/account/refresh/route.ts')
const { currentAccount, actionToken, refreshSession } = load('app/account/session.ts')

let calls = [], replies = {}
global.fetch = async (url, init = {}) => {
  const { pathname, search, origin } = new URL(url)
  assert.equal(origin, ORIGIN)
  assert.ok(init.signal, 'every call has a timeout')
  assert.equal(init.cache, 'no-store', 'account calls are never cached')
  const path = pathname + search
  calls.push({ path, method: init.method ?? 'GET', headers: init.headers, body: init.body ? JSON.parse(init.body) : undefined })
  const reply = replies[path]
  assert.ok(reply, 'unexpected call ' + path)
  if (reply === 'offline') throw new Error('offline')
  const [status, body] = reply
  return new Response(status === 204 ? null : JSON.stringify(body ?? {}), { status })
}
const start = (next = {}) => { calls = []; replies = next }
const form = values => { const data = new FormData(); for (const [key, value] of Object.entries(values)) data.append(key, value); return data }
const landing = async run => { try { await run } catch (error) { if (error.to) return error.to; throw error } return null }
const idle = { step: 'address', method: 'email' }
const EXISTS = '/rest/v1/rpc/socifer_account_exists', OTP = '/auth/v1/otp', VERIFY = '/auth/v1/verify', USER = '/auth/v1/user'
const LOGOUT = '/auth/v1/logout?scope=local', REFRESH = '/auth/v1/token?grant_type=refresh_token'
const tokens = consent => ({ access_token: 'A1', refresh_token: 'R1', user: { id: 'u1', user_metadata: consent ? { consent: 'account-v1' } : {} } })

;(async () => {
  // Nothing leaves the server for a bad address, a missing consent or a filled honeypot.
  start()
  assert.equal((await authStep(idle, form({ mode: 'sign-in', address: 'nope' }))).error, 'invalid_email')
  assert.equal((await authStep(idle, form({ mode: 'sign-up', address: 'a@b.co' }))).error, 'consent_required')
  assert.equal((await authStep(idle, form({ mode: 'sign-in', address: 'a@b.co', company: 'bot' }))).step, 'code')
  assert.equal(calls.length, 0)

  // Sign in sends a code and never creates an account.
  start({ [OTP]: [200] })
  const sent = await authStep(idle, form({ mode: 'sign-in', address: ' A@B.co ' }))
  assert.deepEqual([sent.step, sent.address, sent.masked], ['code', 'a@b.co', 'a•••@b.co'])
  assert.deepEqual(calls.map(call => [call.method, call.path, call.body]), [['POST', OTP, { email: 'a@b.co', create_user: false }]])
  assert.equal(calls[0].headers.apikey, 'anon-test')
  assert.equal(calls[0].headers.Authorization, 'Bearer anon-test')

  // Create account checks first, with the secret key, and records the consent.
  start({ [EXISTS]: [200, false], [OTP]: [200] })
  assert.equal((await authStep(idle, form({ mode: 'sign-up', address: 'a@b.co', consent: 'on' }))).step, 'code')
  assert.deepEqual(calls.map(call => call.path), [EXISTS, OTP])
  assert.deepEqual(calls[0].body, { p_address: 'a@b.co' })
  assert.equal(calls[0].headers.apikey, 'sb_secret_test')
  assert.equal(calls[0].headers.Authorization, undefined)
  assert.equal(calls[1].body.create_user, true)
  assert.equal(calls[1].body.data.consent, 'account-v1')
  for (const [reply, error] of [[[500], 'unavailable'], ['offline', 'unavailable'], [[200, 'yes'], 'unavailable']]) {
    start({ [EXISTS]: reply })
    assert.equal((await authStep(idle, form({ mode: 'sign-up', address: 'a@b.co', consent: 'on' }))).error, error)
    assert.deepEqual(calls.map(call => call.path), [EXISTS], 'no code is sent')
  }

  const neutral = async data => {
    const result = await authStep(sent, form({ address: 'a@b.co', ...data }))
    assert.deepEqual({ ...result, sentAt: sent.sentAt }, sent)
  }
  start({ [EXISTS]: [200, true] })
  await neutral({ mode: 'sign-up', consent: 'on' })
  assert.deepEqual(calls.map(call => call.path), [EXISTS])
  start({ [OTP]: [200] })
  await neutral({ mode: 'sign-up', consent: 'on', intent: 'resend' })
  assert.equal(calls[0].body.create_user, false)
  for (const reply of [[422, { error_code: 'otp_disabled' }], [404, { code: 'user_not_found' }], [429, {}]]) {
    start({ [OTP]: reply })
    await neutral({ mode: 'sign-in' })
    await neutral({ mode: 'sign-in', intent: 'resend' })
  }
  for (const reply of [[500], 'offline']) {
    start({ [OTP]: reply })
    assert.equal((await authStep(idle, form({ mode: 'sign-in', address: 'a@b.co' }))).error, 'unavailable')
  }

  // Codes: five wrong tries, then stop asking Supabase.
  const code = (value = '123456', mode = 'sign-in') => form({ intent: 'verify', mode, address: 'a@b.co', code: value })
  start({ [VERIFY]: [403, { error_code: 'otp_expired' }] })
  assert.equal((await authStep(sent, code('12'))).error, 'invalid_code')
  assert.equal(calls.length, 0)
  for (let i = 0; i < 5; i++) assert.equal((await authStep(sent, code())).error, 'code_expired')
  assert.equal((await authStep(sent, code())).error, 'too_many')
  assert.equal(calls.length, 5)
  start({ [OTP]: [200] })
  await neutral({ mode: 'sign-in', intent: 'resend' })
  assert.equal((await authStep(sent, code())).error, 'too_many')
  assert.equal((await authStep(sent, code('123456', 'sign-up'))).error, 'consent_required')
  jar.clear()

  // A longer code is still checked by the provider.
  start({ [VERIFY]: [403, { error_code: 'otp_expired' }] })
  assert.equal((await authStep(sent, code('1234 5678'))).error, 'code_expired')
  assert.equal(calls[0].body.token, '12345678')
  jar.clear()

  // A right code starts a session in httpOnly cookies.
  start({ [VERIFY]: [200, tokens(true)] })
  assert.equal(await landing(authStep(sent, code('123 456'))), '/account')
  assert.deepEqual(calls[0].body, { type: 'email', email: 'a@b.co', token: '123456' })
  assert.deepEqual(['sf_access', 'sf_refresh', 'sf_signed_in'].map(name => [jar.get(name).value, jar.get(name).options.httpOnly]), [['A1', true], ['R1', true], ['1', false]])

  // Someone who came from a drink to review it goes back there; any other address leads to the account page.
  for (const [next, to] of [['/find-my-drink/bottle/JPR_001?review=1', '/find-my-drink/bottle/JPR_001?review=1'], ['https://evil.example', '/account']]) {
    start({ [VERIFY]: [200, tokens(true)] })
    const back = code(); back.append('next', next)
    assert.equal(await landing(authStep(sent, back)), to)
  }

  // An EkQuarter login is not a Socifer account: sign in ends that session, create account adds the consent.
  jar.clear(); start({ [VERIFY]: [200, tokens(false)], [LOGOUT]: [204] })
  assert.equal((await authStep(sent, code())).error, 'no_account')
  assert.deepEqual(calls.map(call => call.path), [VERIFY, LOGOUT])
  assert.equal(calls[1].headers.Authorization, 'Bearer A1')
  assert.equal(jar.has('sf_access'), false)
  start({ [VERIFY]: [200, tokens(false)], [USER]: [200, {}] })
  assert.equal(await landing(authStep(sent, form({ intent: 'verify', mode: 'sign-up', address: 'a@b.co', code: '123456', consent: 'on' }))), '/account')
  assert.deepEqual([calls[1].method, calls[1].path, calls[1].body.data.consent, calls[1].headers.Authorization], ['PUT', USER, 'account-v1', 'Bearer A1'])

  // Reading the account, refreshing and signing out.
  start({ [USER]: [200, { id: 'u1', email: 'a@b.co', phone: '' }] })
  assert.deepEqual(await currentAccount(), { id: 'u1', email: 'a@b.co', phone: null })
  assert.equal(calls[0].headers.Authorization, 'Bearer A1')
  for (const [reply, expected] of [[[401, {}], 'refresh'], [[500, {}], null], ['offline', null]]) { start({ [USER]: reply }); assert.equal(await currentAccount(), expected) }
  start({ [REFRESH]: [200, { access_token: 'A2', refresh_token: 'R2' }] })
  assert.equal(await refreshSession(), 'ok')
  assert.deepEqual([calls[0].body, jar.get('sf_access').value, jar.get('sf_refresh').value], [{ refresh_token: 'R1' }, 'A2', 'R2'])
  for (const reply of ['offline', [429], [503], [400, {}], [200, {}]]) {
    start({ [USER]: [401], [REFRESH]: reply })
    assert.equal((await GET()).status, 503)
    await assert.rejects(actionToken(), /refresh failed/)
    assert.equal(jar.get('sf_refresh').value, 'R2')
    assert.equal(jar.get('sf_access').value, 'A2')
  }
  const saved = new Map(jar)
  start({ [REFRESH]: [400, { error_code: 'refresh_token_not_found' }] })
  assert.equal(await landing(GET()), '/sign-in')
  assert.equal(jar.get('sf_refresh').value, '')
  for (const [key, value] of saved) jar.set(key, value)
  start({ [LOGOUT]: 'offline' })
  assert.equal(await landing(signOut()), '/', 'signing out works even when Supabase is down')
  assert.equal(calls[0].headers.Authorization, 'Bearer A2')
  assert.deepEqual(['sf_access', 'sf_refresh', 'sf_signed_in'].map(name => jar.get(name).value), ['', '', ''])
  start(); assert.equal(await currentAccount(), null)
  assert.equal(calls.length, 0)
  console.log('account-flow-check: PASS')
})().catch(error => { console.log(error); process.exitCode = 1 })
