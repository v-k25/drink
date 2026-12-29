const assert = require('node:assert/strict')
const fs = require('node:fs')
const Module = require('node:module')
const ts = require('typescript')
process.env.SUPABASE_URL = 'https://ojptrukzildmkilwponx.supabase.co'
process.env.SUPABASE_ANON_KEY = 'test-anon-key'
process.env.SUPABASE_SECRET_KEY = 'sb_secret_test-key'
process.env.NODE_ENV = 'production'

const original = Module._extensions['.ts']
const cookies = new Map()
let requests = []
const cookieJar = { get: (name) => cookies.has(name) ? { name, value: cookies.get(name) } : undefined, set: (name, value, options) => { cookies.set(name, value); cookieJar.last = { name, value, options } } }
const originalRequire = Module.prototype.require
Module.prototype.require = function (id) {
  if (id === 'next/headers') return { cookies: async () => cookieJar }
  if (id === 'server-only') return {}
  return originalRequire.apply(this, arguments)
}
Module._extensions['.ts'] = (mod, filename) => {
  const source = fs.readFileSync(filename, 'utf8')
  mod._compile(ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020, esModuleInterop: true } }).outputText, filename)
}
const actions = require('../app/party-planner/actions.ts')
const ageGate = require('../server/age-gate.ts')
Module._extensions['.ts'] = original
Module.prototype.require = originalRequire

const catalogue = require('./fixtures/catalogue.json')
const first = [...new Map(catalogue.map((product) => [product.category, product])).values()].slice(0, 2)
const input = { guests: 4, budgetPaise: 1000000, categories: first.map((p) => p.category), lines: first.map((p) => ({ productId: p.id, quantity: 1 })) };
const mockedPricePaise = first[0].pricePaise + 1
assert.ok(Number.isSafeInteger(mockedPricePaise))
assert.equal(mockedPricePaise, first[0].pricePaise + 1, 'mocked database price differs safely from the prepared fixture')
const catalogueRows = catalogue.map(({ id, category, name, brand, sizeMl, pricePaise, flavour, abv, taste }) => ({ id, category, name, brand, size_ml: sizeMl, price_paise: id === first[0].id ? mockedPricePaise : pricePaise, flavour, abv, taste }))
let handler = async () => ({ ok: true, status: 200, json: async () => [] })
const catalogueResponse = (url, init) => {
  if (!String(url).includes('/rest/v1/catalogue?')) return null
  return { ok: true, status: 200, headers: { get: (name) => name === 'content-range' ? `0-${catalogueRows.length - 1}/${catalogueRows.length}` : null }, json: async () => catalogueRows }
}
global.fetch = async (url, init = {}) => {
  requests.push({ url, init })
  return catalogueResponse(url, init) ?? handler(url, init)
}

(async () => {
  requests = []
  assert.equal((await actions.getCatalogue()).ok, false)
  assert.equal(requests.length, 0, 'eligibility gate reads no catalogue')
  assert.deepEqual(await actions.confirmEligibility(true), { ok: true })
  const loaded = await actions.getCatalogue()
  assert.equal(loaded.ok, true)
  assert.equal(loaded.products.find((product) => product.id === first[0].id).pricePaise, mockedPricePaise, 'getCatalogue uses the mocked database price')
  const calculated = await actions.validatePlan({ ...input, lines: input.lines.map((line) => ({ ...line, pricePaise: 1 })) })
  assert.equal(calculated.ok, true)
  assert.equal(requests.filter(({ url }) => String(url).includes('/rest/v1/catalogue?')).length, 2, 'one catalogue read per action')
  assert.equal(calculated.plan.lines[0].pricePaise, mockedPricePaise, 'validatePlan uses the mocked database price')
  const retired = await actions.validatePlan({ ...input, lines: [{ productId: 'retired-product', quantity: 1 }] })
  assert.deepEqual(retired, { ok: false, error: 'Choose distinct known products and include every selected category.' }, 'missing historical product ID is unavailable for a new plan')
  assert.equal(cookieJar.last.name, 'allcheers_eligible')
  assert.equal(cookieJar.last.options.httpOnly, true)
  assert.equal(cookieJar.last.options.secure, true)
  assert.deepEqual(Object.keys(actions).sort(), ['acceptEligibilityForm', 'confirmEligibility', 'getCatalogue', 'validatePlan'], 'no sign-in actions remain')
  assert.deepEqual(Object.keys(ageGate).sort(), ['eligibilityAccepted', 'setEligibility'], 'the age check holds no session tokens')
  const failedRead = catalogueRows[catalogueRows.length - 1]
  catalogueRows[catalogueRows.length - 1] = { ...failedRead, price_paise: 0 } // malformed row: catalogue must fail closed
  assert.deepEqual(await actions.getCatalogue(), { ok: false, error: 'Unable to complete that request.' })
  catalogueRows[catalogueRows.length - 1] = failedRead
  console.log('PASS: eligibility gate, trusted calculation path, catalogue fails closed, secure eligibility cookie, no sign-in surface.')
})().catch((error) => { console.error(error); process.exitCode = 1 })
