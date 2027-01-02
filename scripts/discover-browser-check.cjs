// Run against the local production server on port 3189 with the guided-discovery fixtures.
const assert = require('node:assert/strict')
const fs = require('node:fs')
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright')

async function check() {
  const browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE })
  const origin = 'http://127.0.0.1:' + (process.env.SOCIFER_PORT || '3189')
  const output = 'output/playwright/discover'
  fs.mkdirSync(output, { recursive: true })
  const errors = []
  try {
    const page = await browser.newPage({ hasTouch: true, reducedMotion: 'reduce' })
    page.setDefaultTimeout(7000)
    page.on('pageerror', e => errors.push(e.message))
    const link = name => page.getByRole('link', { name, exact: true })
    const shot = async name => {
      await page.evaluate(() => Promise.all([document.fonts.ready,...Array.from(document.images).filter(i => i.checkVisibility() && i.getBoundingClientRect().top < innerHeight).map(i => i.decode().catch(() => {throw Error(i.src)}))]))
      await page.screenshot({ path: output + '/' + name + '.png' })
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), name)
    }
    for (const width of [390, 320, 1320]) {
      await page.setViewportSize({ width, height: 844 })
      await page.goto(origin)
      await shot('home-' + width)
      const tools = page.getByRole('region', { name: 'Free tools, no sign-up' }).getByRole('link')
      assert.equal(await tools.count(), 2)
      for (const tool of await tools.all()) {
        const box = await tool.boundingBox()
        assert.ok(box.x >= 0 && box.x + box.width <= width && box.y + box.height <= 600, 'both tools visible at ' + width)
      }
      for (const tab of await page.locator('header nav a').all()) {
        const box = await tab.boundingBox()
        assert.ok(box.width >= 44 && box.height >= 44, 'navigation target at ' + width)
      }
      await page.locator('a[href*="dn-mojito"]').first().click()
      if (width === 390) {
        await page.locator('[name="eligible"]').check()
        await page.getByRole('button', { name: 'Continue' }).click()
        // The recipe is already there, under the age check.
        await page.getByRole('dialog', { name: 'Age check' }).waitFor({ state: 'detached' })
      }
      const save = page.getByRole('button', { name: 'Save Mojito' })
      await save.waitFor()
      await shot('recipe-' + width)
      if (width === 390) await save.click()
      await link('Bottles').click()
      const firstBottle = page.locator('main li:has(button[aria-label^="Save "])').first()
      await page.getByPlaceholder('Search by brand or bottle').waitFor()
      await firstBottle.waitFor()
      if (width <= 390) assert.ok((await firstBottle.boundingBox()).y < 510, 'bottles visible without scrolling')
      await page.getByPlaceholder('Search by brand or bottle').fill('Smirnoff')
      const bottle = page.locator('main button[aria-label^="Save "]').first()
      await bottle.waitFor()
      if (width === 390) await bottle.click()
      await shot('bottles-' + width)
      await link('Saved drinks').click()
      await page.waitForURL('**mode=saved')
      await page.reload()
      await link('Mojito').waitFor()
      await page.locator('main li button[aria-pressed=true]').first().waitFor()
      await shot('saved-' + width)
      await link('For you').click()
      await page.getByRole('searchbox').fill('lime')
      await page.getByRole('searchbox').press('Enter')
      await page.locator('#recipe-search').waitFor()
      assert.equal(await page.locator('#recipe-search').inputValue(), 'lime')
      await shot('browse-' + width)
      await link('Find a drink').click()
      // After the search's full page load, the answers show a moment before they work.
      await page.waitForFunction(() => [...document.querySelectorAll('main button')].some(n => n.textContent.startsWith('Golden Hour') && Object.keys(n).some(key => key.startsWith('__reactProps'))))
      await page.getByRole('button', { name: /^Golden Hour/ }).click()
      await page.getByRole('button', { name: /^Gin/ }).click()
      await page.getByRole('button', { name: 'Next', exact: true }).click()
      await page.getByRole('heading', { name: 'Select a taste profile' }).waitFor()
      await shot('quiz-' + width)
      await link('Planner').click()
      if (width === 390) { // the draft keeps the list for the next widths
        await page.locator('#planner-guests').fill('12')
        await page.locator('#planner-budget').fill('8000')
        for (const name of ['Beer', 'Rum', 'Vodka']) await page.getByRole('button', { name, exact: true }).click()
        await page.getByRole('button', { name: 'Build my list', exact: true }).click()
      }
      await page.getByRole('heading', { name: 'Your drink plan', level: 1 }).waitFor()
      await page.locator('main li', { hasText: /^12 people$/ }).waitFor()
      await shot('planner-' + width)
      console.log('Passed', width)
    }
    await link('Saved drinks').click()
    await page.getByRole('button', { name: 'Save Mojito' }).click()
    await page.locator('main li button[aria-pressed=true]').first().click()
    await page.getByText('Tap the heart', { exact: false }).waitFor()
    await page.reload()
    await page.getByText('Tap the heart', { exact: false }).waitFor()
    // Home's whisky link opens the bottles with its price already set, and the filter panel agrees.
    await page.goto(origin)
    await link('Whisky up to ₹1,000').click()
    await page.getByRole('button', { name: 'Up to ₹1,000 Remove' }).waitFor()
    const cheap = require('./fixtures/catalogue.json').filter(p => /whisk/i.test(p.category) && p.pricePaise <= 100000).length
    await page.getByText(cheap + ' bottles', { exact: true }).waitFor()
    await page.getByRole('button', { name: 'Filters · 1', exact: true }).click()
    assert.equal(await page.getByRole('dialog', { name: 'Whisky filters' }).getByRole('textbox', { name: 'Price' }).inputValue(), '1,000')
    await page.getByRole('button', { name: 'Show ' + cheap + ' bottles', exact: true }).click()
    await page.getByRole('dialog').waitFor({ state: 'detached' })
    await page.getByPlaceholder('Search by brand or bottle').fill('zz-no-such-bottle')
    await page.getByText(/No matches/).waitFor()
    await page.getByRole('button', { name: 'Clear search and filters' }).click()
    assert.equal(await page.getByPlaceholder('Search by brand or bottle').inputValue(), '')
    assert.equal(new URL(page.url()).search, '?mode=bottles')
    await page.locator('main li').first().waitFor()
    const sharp = require('sharp')
    for (const row of require('./fixtures/guided-discovery/recipes.json')) {
      const image = await sharp('public/images/discover/' + row.id + '.webp').metadata()
      assert.ok(image.width >= 270 && image.height >= 270, row.id)
    }
    assert.deepEqual(errors, [])
  } finally { await browser.close() }
}
check().catch(e => { console.error(e); process.exitCode = 1 })
