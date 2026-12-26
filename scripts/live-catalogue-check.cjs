// Reads the live catalogue the way the site does and compares it with scripts/fixtures/catalogue.json. Read-only.
// Needs .env.local: node scripts/live-catalogue-check.cjs
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const ROOT = path.resolve(__dirname, '..')

function loadEnvironment() {
  try {
    require('@next/env').loadEnvConfig(ROOT)
    return
  } catch (error) {
    if (error?.code !== 'MODULE_NOT_FOUND') throw error
  }

  const envFile = path.join(ROOT, '.env.local')
  if (!fs.existsSync(envFile)) return
  for (const line of fs.readFileSync(envFile, 'utf8').split(/\r?\n/)) {
    const match = /^(?:export\s+)?([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)$/.exec(line.trim())
    if (!match || process.env[match[1]] !== undefined) continue
    let value = match[2].trim()
    if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'"))) value = value.slice(1, -1)
    process.env[match[1]] = value
  }
}

loadEnvironment()
const { readCatalogue } = require('./fixtures/load-ts.cjs')()('server/catalogue.ts')
const { unstocked } = require('./fixtures/load-ts.cjs')()('app/catalogue/bottle.ts')
const { loadRecipes } = require('./fixtures/load-ts.cjs')()('server/recipes.ts')
;(async () => {
  const [products, recipes] = await Promise.all([readCatalogue(), loadRecipes()])
  assert.deepEqual(products, require('./fixtures/catalogue.json'), 'the live catalogue differs from the fixture')
  assert.equal(recipes.state, 'ok')
  assert.deepEqual(unstocked(recipes.data, products), [], 'cocktails whose base spirit is not in the catalogue')
  console.log(`live-catalogue-check: PASS, ${products.length} drinks match the fixture, ${recipes.data.length} recipes read, every cocktail base stocked`)
})().catch(error => { console.log('FAIL:', error.message); process.exitCode = 1 })
