// Test-only upstream for production browser checks. Never connects to Supabase.
// Satisfies server/supabase.ts (our own origin + an "sb_secret_" key) and serves
// the catalogue view from scripts/fixtures/catalogue.json. Phone sign-in and saved plans
// are retired, so every other upstream call is refused.
const EXPECTED_ORIGIN = 'https://ojptrukzildmkilwponx.supabase.co'
process.env.SUPABASE_URL = EXPECTED_ORIGIN
// A new key each run: Next saves reads in .next/cache by URL and headers.
process.env.SUPABASE_ANON_KEY = 'test-only'
process.env.SUPABASE_SECRET_KEY = 'sb_secret_test-' + Date.now()
const originalFetch = global.fetch
const respond = (value, status = 200, headers = {}) => new Response(JSON.stringify(value), { status, headers: { 'content-type': 'application/json', ...headers } })
let rows
const catalogueRows = () => rows ??= require('../catalogue.json')
  .map(p => ({ id: p.id, category: p.category, name: p.name, brand: p.brand, size_ml: p.sizeMl, price_paise: p.pricePaise, flavour: p.flavour, abv: p.abv, taste: p.taste }))
  .sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0))
global.fetch = async (url, options = {}) => {
  const address = String(url)
  if (!address.startsWith(EXPECTED_ORIGIN)) {
    if (address.includes('.supabase.co')) throw new Error('Real Supabase blocked in browser test')
    return originalFetch(url, options)
  }
  const method = (options.method || 'GET').toUpperCase()
  if (method === 'GET' && new URL(address).pathname === '/rest/v1/catalogue') {
    const all = catalogueRows()
    return respond(all, 200, { 'content-range': `0-${all.length - 1}/${all.length}` })
  }
  if (method === 'GET' && new URL(address).pathname === '/rest/v1/reviews') return respond([], 200, { 'content-range': '*/0' })
  return respond({}, 403)
}
