const { spawn } = require('node:child_process')
const assert = require('node:assert/strict')
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright')
const origin = 'http://127.0.0.1:3156'
const server = spawn(process.execPath, ['node_modules/next/dist/bin/next', 'start', '--hostname', '127.0.0.1', '--port', '3156'], { env: { ...process.env, SUPABASE_URL: 'http://127.0.0.1:9', SUPABASE_SECRET_KEY: 'sb_secret_unreachable_fixture' }, stdio: 'ignore' })
async function ready() { for (let i = 0; i < 100; i++) { try { if ((await fetch(origin + '/party-planner')).ok) return } catch {} await new Promise(r => setTimeout(r, 200)) } throw Error('server did not start') }
async function run() {
  await ready()
  const browser = await chromium.launch({ headless: true, executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE })
  try {
    for (const width of [390, 1280]) {
      const context = await browser.newContext({ viewport: { width, height: 844 } })
      await context.addCookies([{ name: 'allcheers_eligible', value: '1', url: origin }])
      const page = await context.newPage()
      await context.route('**/*', route => new URL(route.request().url()).origin === origin ? route.continue() : route.abort())
      let release
      const paused = new Promise(resolve => { release = resolve })
      await page.route('**/party-planner', async route => {
        if (route.request().method() === 'POST') await paused
        await route.fallback()
      })
      await page.goto(origin + '/party-planner', { waitUntil: 'domcontentloaded' })
      await page.getByText('Loading planner', { exact: false }).waitFor()
      if (width === 390) await page.getByRole('link', { name: 'Reload the planner' }).waitFor({ timeout: 12000 })
      release()
      const heading = page.getByRole('heading', { name: 'Drinks are temporarily unavailable' })
      await heading.waitFor()
      await page.getByRole('button', { name: 'Try again' }).click()
      await page.getByText('Still unavailable. Please try again in a moment.').waitFor()
      assert.equal(await heading.evaluate(el => document.activeElement === el), true)
      for (const query of ['?mode=guided&vibe=chill', '?mode=bottles&q=gin']) {
        const url = origin + '/find-my-drink' + query
        await page.goto(url)
        const retry = page.getByRole('link', { name: 'Try again' })
        await Promise.all([page.waitForEvent('domcontentloaded'), retry.click()])
        assert.equal(page.url(), url)
        await retry.waitFor()
      }
      await context.close()
      const plain = await browser.newPage({ javaScriptEnabled: false, viewport: { width, height: 844 } })
      await plain.goto(origin + '/party-planner')
      await plain.getByRole('link', { name: 'browse Jaipur prices' }).waitFor()
      assert.equal(await plain.getByText('Loading planner', { exact: false }).isVisible(), false)
      await plain.close()
    }
    console.log('PASS: slow loading, catalogue failure, Retry, focus, preserved Finder queries and no-JS planner at 390/1280')
  } finally { await browser.close() }
}
run().catch(e => { console.error(e); process.exitCode = 1 }).finally(() => server.kill())
