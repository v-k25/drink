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
      await page.locator('a[href*="dn-mojito"]').first().click()
      if (width === 390) {
        await page.locator('[name="eligible"]').check()
        await page.getByRole('button', { name: 'Continue' }).click()
      }
      const save = page.getByRole('button', { name: 'Save Mojito' })
      await save.waitFor()
      await shot('recipe-' + width)
      if (width === 390) await save.click()
      await link('Bottles').click()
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
      await page.getByRole('button', { name: /^citrusy$/i }).click()
      await shot('quiz-' + width)
      await link('Planner').click()
      await page.locator('#planner-guests').fill('12')
      await page.locator('#planner-budget').fill('8000')
      await page.getByText('Estimated total', { exact: true }).first().waitFor()
      await shot('planner-' + width)
      console.log('Passed', width)
    }
    await link('Saved drinks').click()
    await page.getByRole('button', { name: 'Save Mojito' }).click()
    await page.locator('main li button[aria-pressed=true]').first().click()
    await page.getByText('Tap the heart', { exact: false }).waitFor()
    await page.reload()
    await page.getByText('Tap the heart', { exact: false }).waitFor()
    await page.goto(origin + '/find-my-drink?mode=bottles&kind=whisky&price=0')
    assert.equal(await page.getByLabel('Price').inputValue(), '0')
    await page.getByPlaceholder('Search by brand or bottle').fill('zz-no-such-bottle')
    await page.getByText(/No matches/).waitFor()
    const sharp = require('sharp')
    for (const row of require('./fixtures/guided-discovery/recipes.json')) {
      const image = await sharp('public/images/discover/' + row.id + '.webp').metadata()
      assert.ok(image.width >= 270 && image.height >= 270, row.id)
    }
    assert.deepEqual(errors, [])
  } finally { await browser.close() }
}
check().catch(e => { console.error(e); process.exitCode = 1 })
