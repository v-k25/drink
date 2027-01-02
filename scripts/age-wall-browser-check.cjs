// The age check on top of a recipe or bottle: nothing behind it can be read or reached, and confirming leads to the same page. Run
// after a build, with the existing PLAYWRIGHT_MODULE and PLAYWRIGHT_CHROMIUM_EXECUTABLE settings.
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const { spawn } = require('node:child_process')
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright')
const PORT = 3153, origin = 'http://127.0.0.1:' + PORT, root = path.resolve(__dirname, '..'), output = path.join(root, 'output/playwright/age-wall')

;(async () => {
  fs.mkdirSync(output, { recursive: true })
  const server = spawn(process.execPath, ['node_modules/next/dist/bin/next', 'start', '--hostname', '127.0.0.1', '--port', String(PORT)], { cwd: root, stdio: 'ignore',
    env: { ...process.env, NODE_OPTIONS: '--require=' + path.join(__dirname, 'fixtures/public-upstream.cjs').replaceAll('\\', '/'), SUPABASE_URL: 'https://ojptrukzildmkilwponx.supabase.co', SUPABASE_ANON_KEY: 'wall' + Date.now(), SUPABASE_SECRET_KEY: 'sb_secret_wall' + Date.now() } })
  let browser
  try {
    for (let n = 0; n < 60; n++) { try { await fetch(origin); break } catch { await new Promise(resolve => setTimeout(resolve, 250)) } }
    browser = await chromium.launch({ headless: true, executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE })
    const errors = [], open = async (address, options = {}) => {
      const context = await browser.newContext({ viewport: { width: 390, height: 844 }, reducedMotion: 'reduce', ...options }), page = await context.newPage()
      page.setDefaultTimeout(10_000); page.on('pageerror', error => errors.push(error.message))
      await page.goto(origin + address)
      return { context, page, wall: page.getByRole('dialog', { name: 'Age check' }) }
    }
    const pages = [['bottle', '/find-my-drink/bottle/JPR_001', 'Royal Ranthambore Heritage Collection Reserve'], ['recipe', '/find-my-drink/dn-negroni', 'Negroni']]
    pages.push(['cocktails', '/recipes/cocktails', 'Easy cocktail recipes'], ['mocktails', '/recipes/mocktails', 'Easy mocktail recipes'])
    pages.push(['directory', '/find-my-drink/directory', 'Drink directory'])
    for (const category of ['Whisky', 'Beer', 'Vodka', 'Rum', 'Gin', 'Wine', 'Brandy']) {
      const kind = category.toLowerCase()
      pages.push([kind, '/jaipur/' + kind + '-prices', category + ' prices in Jaipur'])
    }
    pages.push(['tequila', '/jaipur/tequila-prices', 'Tequila and agave spirits prices in Jaipur'])
    pages.push(['rtd', '/jaipur/ready-to-drink-prices', 'Ready to drink prices in Jaipur'])
    for (const [kind, address, name] of pages) {
      const { context, page, wall } = await open(address)
      await wall.waitFor()
      // Out of reach: no heading for a screen reader, no focus by keyboard, no click, no scrolling.
      // Chrome's own accessibility tree: Playwright's role lookup does not take `inert` into account.
      const cdp = await context.newCDPSession(page)
      const spoken = async () => (await cdp.send('Accessibility.getFullAXTree')).nodes.filter(node => !node.ignored).map(node => node.name?.value ?? '')
      const before = await spoken()
      assert.ok(before.some(text => text.includes('One quick check')), kind + ': the age check is read out')
      assert.deepEqual(before.filter(text => text === name), [], kind + ': hidden from screen readers')
      for (let n = 0; n < 8; n++) { await page.keyboard.press('Tab'); assert.ok(await page.evaluate(() => !document.activeElement.closest('[inert]')), kind + ': focus stays on the age check') }
      assert.ok(await page.evaluate(() => { for (let y = 5; y < innerHeight; y += 40) for (let x = 5; x < innerWidth; x += 40) if (document.elementFromPoint(x, y)?.closest('[inert]')) return false; return true }), kind + ': nothing behind can be tapped')
      assert.match(await wall.evaluate(node => getComputedStyle(node).backgroundColor), /^rgb\(/, kind + ': a solid background')
      assert.deepEqual(await wall.evaluate(node => { const box = node.getBoundingClientRect(); return [box.top, box.left, innerHeight - box.bottom] }), [0, 0, 0], kind + ': covers the screen')
      await page.mouse.wheel(0, 900)
      assert.equal(await page.evaluate(() => scrollY), 0, kind + ': the page behind stays put')
      for (const width of [320, 390, 768, 1440]) {
        await page.setViewportSize({ width, height: 844 })
        assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth && document.querySelector('[role=dialog]').scrollWidth <= innerWidth), `${kind} ${width}: sideways scroll`)
        const small = await wall.locator('button, a, label').evaluateAll(nodes => nodes.filter(node => node.getBoundingClientRect().height < 43.5).map(node => node.textContent))
        assert.deepEqual(small, [], `${kind} ${width}: targets`)
        await page.screenshot({ path: path.join(output, `${kind}-${width}.png`) })
      }
      // Text at twice the size still fits, by scrolling.
      await page.setViewportSize({ width: 320, height: 600 })
      await page.evaluate(() => { document.documentElement.style.fontSize = '200%' })
      await wall.getByRole('button', { name: 'Continue' }).scrollIntoViewIfNeeded()
      assert.ok(await page.evaluate(() => document.querySelector('[role=dialog]').scrollWidth <= innerWidth), kind + ' 200%: sideways scroll')
      await page.evaluate(() => { document.documentElement.style.fontSize = '' })
      await page.setViewportSize({ width: 390, height: 844 })
      // Unticked: an error, still closed. Ticked: this same page.
      await wall.getByRole('button', { name: 'Continue' }).click()
      await wall.getByText('Tick the box to continue').waitFor()
      await wall.getByRole('checkbox').check()
      await wall.getByRole('button', { name: 'Continue' }).click()
      await page.locator('main:not([inert] *) h1', { hasText: name }).waitFor()
      assert.ok((await spoken()).includes(name), kind + ': read out once open')
      assert.deepEqual([await wall.count(), await page.locator('[inert]').count(), new URL(page.url()).pathname], [0, 0, address], kind + ': open, on the same page')
      if (address.startsWith('/jaipur/')) {
        const expected = require('./fixtures/catalogue.json').filter(row => row.category.toLowerCase() === (kind === 'tequila' ? 'agave spirit' : kind))
        const links = page.locator('main li a')
        assert.equal(await links.count(), expected.length)
        for (const group of await page.locator('main section').all()) {
          const prices = (await group.locator('strong').allTextContents()).map(s => Number(s.replace(/[^0-9.]/g, '')))
          assert.deepEqual(prices, [...prices].sort((a, b) => a - b))
        }
        assert.equal(await links.first().evaluate(a => getComputedStyle(a).textDecorationLine), 'none')
        const filter = page.getByRole('checkbox', { name: /under/ })
        if (kind === 'tequila') assert.equal(await filter.count(), 0)
        else {
          await filter.check()
          const shown = await page.locator('main li a:visible').evaluateAll(rows => rows.map(a => a.pathname.split('/').pop()))
          const limit = { beer: 200, gin: 2500, rtd: 150 }[kind] ?? 1000
          assert.deepEqual(shown.sort(), expected.filter(row => row.pricePaise < limit * 100).map(row => row.id).sort())
        }
        await page.setViewportSize({ width: 320, height: 680 })
        assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
        await page.screenshot({ path: path.join(output, kind + '-comparison.png') })
      }
      if (address.startsWith('/jaipur/') && kind !== 'tequila') await page.getByRole('checkbox', { name: /under/ }).uncheck()
      await page.mouse.wheel(0, 500)
      await page.waitForFunction(() => document.documentElement.scrollHeight <= innerHeight || scrollY > 0)
      await context.close()
    }
    // Someone back from sign-in to review a drink: the form waits for the age check, then opens.
    const review = await open(pages[0][1] + '?review=1')
    await review.wall.waitFor()
    await review.page.waitForTimeout(500)
    assert.equal(await review.page.locator('dialog[open]').count(), 0)
    await review.wall.getByRole('checkbox').check()
    await review.wall.getByRole('button', { name: 'Continue' }).click()
    await review.page.locator('dialog[open]').getByText('Sign in to write a review.').waitFor()
    await review.context.close()
    // On a slow phone the box is ticked before the page's code arrives: the tick counts. (The planner shows its age check only once its code is there.)
    await Promise.all([pages[0][1], pages[1][1], '/find-my-drink?mode=bottles'].map(async address => {
      const context = await browser.newContext({ viewport: { width: 390, height: 844 } }), page = await context.newPage()
      page.setDefaultTimeout(10_000); page.on('pageerror', error => errors.push(error.message))
      let arrive; const code = new Promise(resolve => { arrive = resolve })
      await page.route('**/_next/static/**/*.js*', async route => { await code; await route.continue() })
      await page.goto(origin + address, { waitUntil: 'commit' })
      const box = page.getByRole('checkbox', { name: 'I meet the legal drinking-age requirements for Jaipur' })
      await box.check()
      arrive()
      await page.waitForLoadState('networkidle')
      await page.waitForTimeout(500)
      assert.equal(await box.isChecked(), true, address + ': still ticked')
      await page.getByRole('button', { name: 'Continue' }).click()
      await box.waitFor({ state: 'detached' })
      await context.close()
    }))
    // Both links used to share the same grid cell even when the page had no overflow.
    const recipes = require('./fixtures/guided-discovery/recipes.json')
    const { page, context, wall } = await open(pages[1][1])
    await wall.getByRole('checkbox').check()
    await wall.getByRole('button', { name: 'Continue' }).click()
    await wall.waitFor({ state: 'detached' })
    for (const recipe of recipes) {
      await page.goto(origin + '/find-my-drink/' + recipe.id, { waitUntil: 'domcontentloaded' })
      const back = page.getByRole('link', { name: /Back to results/ })
      const collection = page.locator('article > a[href="/recipes/' + recipe.alcoholType + 's"]')
      await back.waitFor()
      await collection.waitFor()
      await page.evaluate(() => document.fonts.ready)
      for (const width of [320, 390, 768, 1440]) {
        await page.setViewportSize({ width, height: 844 })
        const a = await back.boundingBox(), b = await collection.boundingBox()
        assert.ok(a && b && a.y + a.height <= b.y && b.x >= 0 && b.x + b.width <= width + 1, recipe.id + ' at ' + width)
      }
    }
    console.log(recipes.length + ' recipes passed at four widths')
    await context.close()
    // No thanks goes home. Without JavaScript the check works too.
    const leave = await open(pages[1][1])
    await leave.wall.getByRole('link', { name: 'No thanks, take me home' }).click()
    await leave.page.waitForURL(origin + '/')
    assert.equal(await leave.page.evaluate(() => getComputedStyle(document.documentElement).overflowY), 'visible', 'the home page scrolls')
    await leave.context.close()
    for (const [, address, name] of [pages[0], ...pages.slice(2)]) {
      const plain = await open(address, { javaScriptEnabled: false })
      await plain.wall.getByRole('checkbox').check()
      await plain.wall.getByRole('button', { name: 'Continue' }).click()
      await plain.wall.waitFor({ state: 'detached' })
      assert.equal(await plain.page.locator('h1').textContent(), name)
      await plain.context.close()
    }
    assert.deepEqual(errors, [])
    console.log('age-wall-browser-check: PASS. Screenshots: ' + output)
  } finally { await browser?.close(); server.kill() }
})().catch(error => { console.log(error.stack.slice(0, 900)); process.exitCode = 1 })
