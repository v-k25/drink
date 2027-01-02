// Party Planner production browser check: the questions, the list in their place, changing a bottle, device draft and exports.
// Starts its own loopback server with the deny-by-default in-memory upstream, which serves the catalogue from
// scripts/fixtures/catalogue.json; it never contacts Supabase. Run after pnpm build, with PLAYWRIGHT_MODULE and
// PLAYWRIGHT_CHROMIUM_EXECUTABLE set. Screenshots: output/playwright/planner-list/.
const assert = require('node:assert/strict')
const fs = require('node:fs')
const net = require('node:net')
const path = require('node:path')
const { spawn } = require('node:child_process')
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright')
const root = path.resolve(__dirname, '..')
const preload = path.resolve(root, 'scripts/fixtures/design-polish/mock-upstream.cjs')
const output = path.join(root, 'output/playwright/planner-list')
const port = 3157, origin = 'http://127.0.0.1:' + port
const rupees = text => Number(text.replace(/[^\d.]/g, ''))
const portBusy = () => new Promise(resolve => { const probe = net.createConnection({ host: '127.0.0.1', port }); probe.once('connect', () => { probe.destroy(); resolve(true) }); probe.once('error', () => resolve(false)) })

async function main() {
  assert.equal(await portBusy(), false, 'port ' + port + ' is free')
  fs.mkdirSync(output, { recursive: true })
  const server = spawn(process.execPath, ['node_modules/next/dist/bin/next', 'start', '--hostname', '127.0.0.1', '--port', String(port)], { cwd: root, env: { ...process.env, NODE_OPTIONS: '--require=' + preload }, stdio: 'ignore' })
  let browser
  try {
    let ready = false
    for (let i = 0; i < 120; i++) { try { if ((await fetch(origin + '/party-planner')).ok) { ready = true; break } } catch { } await new Promise(r => setTimeout(r, 250)) }
    assert.ok(ready, 'production server ready')
    browser = await chromium.launch({ headless: true, executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE })
    const context = await browser.newContext({ viewport: { width: 390, height: 844 }, reducedMotion: 'reduce' })
    await context.grantPermissions(['clipboard-read', 'clipboard-write'], { origin })
    await context.route('**/*', route => new URL(route.request().url()).origin === origin ? route.continue() : route.abort())
    await context.addInitScript(() => { window.__printed = 0; window.print = () => { window.__printed++ }; delete Navigator.prototype.share })
    const page = await context.newPage(), errors = []
    page.setDefaultTimeout(8000)
    page.on('pageerror', error => errors.push(error.message))
    page.on('console', message => { if (message.type() === 'error') errors.push(message.text()) })

    // Age check first, then the owner's three questions; nothing is worked out until Generate.
    await page.goto(origin + '/party-planner')
    const examples = page.getByRole('region', { name: 'House party drinks budgets' })
    await examples.waitFor()
    assert.equal(await examples.getByRole('button').count(), 0)
    await page.getByLabel(/I meet the legal drinking-age/).check()
    await page.getByRole('button', { name: 'Continue to planner', exact: true }).click()
    const title = name => page.getByRole('heading', { name, level: 1, exact: true })
    await title('Party Planner').waitFor()
    const lines = page.locator('main ul[class*="lines"] > li'), bar = page.getByRole('region', { name: 'List total' })
    const make = page.getByRole('button', { name: 'Build my list', exact: true }), edit = page.getByRole('button', { name: 'Edit', exact: true })
    // The questions are on the page, or in the phone's Edit sheet once there is a list.
    const party = page.getByRole('region', { name: 'Your party' }), sheet = page.getByRole('dialog')
    const people = at => at.getByRole('textbox', { name: 'People' }), budget = at => at.getByRole('textbox', { name: 'Total budget' })
    const type = (at, name) => at.getByRole('group', { name: 'Drinks' }).getByRole('button', { name, exact: true })
    const pressed = async locator => (await locator.getAttribute('aria-pressed')) === 'true'
    const closed = () => sheet.waitFor({ state: 'detached' })
    const change = async answer => { await edit.click(); await sheet.waitFor(); await answer(sheet); await sheet.getByRole('button', { name: /^Show plan/ }).click(); await closed() }

    assert.equal(await people(party).inputValue(), '20')
    assert.ok((await people(party).boundingBox()).width > 70, 'the number of guests can be seen')
    assert.equal(await budget(party).inputValue(), '10,000')
    await party.getByText('₹500 a person', { exact: true }).waitFor()
    assert.deepEqual(await party.getByRole('group', { name: 'Drinks' }).getByRole('button').allTextContents(), ['Beer', 'Rum', 'Whisky', 'Vodka', 'Gin', 'Wine', 'Brandy', 'Tequila', 'Ready to drink'])
    await type(party, 'Beer').click()
    for (const [count, total, each] of [[10, '3,000', 300], [50, '20,000', 400], [20, '10,000', 500]]) {
      await examples.getByRole('button', { name: new RegExp(count + ' guests') }).click()
      assert.equal(await people(party).inputValue(), String(count))
      assert.equal(await budget(party).inputValue(), total)
      await party.getByText('₹' + each + ' a person', { exact: true }).waitFor()
      assert.ok(await pressed(type(party, 'Beer')))
    }
    await type(party, 'Beer').click()
    // Exactly the flowchart: nothing else is asked.
    assert.equal(await party.locator('fieldset, details, select, input[type="date"]').count(), 1, 'only the drink type group')
    assert.equal(await party.locator('input').count(), 3, 'people, budget and its slider')
    await make.click()
    await page.getByText('Pick at least one.', { exact: true }).waitFor()
    assert.ok(await type(party, 'Beer').evaluate(el => el === document.activeElement))
    assert.equal(await lines.count(), 0, 'no list yet')
    await type(party, 'Whisky').click()
    assert.equal(await page.getByText('Pick at least one.', { exact: true }).count(), 0)
    // The slider and its buttons move between round amounts; a budget that can't work says so first.
    await party.getByRole('button', { name: 'Higher', exact: true }).click()
    assert.equal(await budget(party).inputValue(), '12,500')
    await party.getByRole('slider', { name: 'Total budget slider' }).press('ArrowLeft')
    assert.equal(await budget(party).inputValue(), '10,000')
    await budget(party).fill('100')
    await party.getByText(/^One of each needs ₹[\d,.]+$/).waitFor()
    await budget(party).fill('10000')
    assert.equal(await lines.count(), 0, 'still none until the button')
    await party.getByRole('slider', { name: 'Total budget slider' }).press('Home')
    assert.equal(await budget(party).inputValue(), '2,000')
    await party.getByRole('slider', { name: 'Total budget slider' }).press('End')
    assert.equal(await budget(party).inputValue(), '50,000')
    assert.deepEqual(await party.getByText('₹50,000+', { exact: true }).count(), 1)
    await budget(party).fill('10000')

    // On a phone the list takes the place of the questions, at the top of the page. Back and Edit both return to them.
    await budget(party).press('Enter')
    await title('Your drink plan').waitFor()
    await page.waitForFunction(() => document.activeElement?.tagName === 'H1' && scrollY === 0)
    assert.equal(new URL(page.url()).search, '?list')
    assert.equal(await party.isVisible(), false, 'the questions give way to the list')
    assert.ok((await lines.first().boundingBox()).y < 844, 'the first bottle is on screen without scrolling')
    assert.equal(await lines.count(), 1)
    await page.goBack()
    await title('Party Planner').waitFor()
    assert.ok(await pressed(type(party, 'Whisky')), 'Back keeps the answers')
    await make.click()
    await title('Your drink plan').waitFor()

    // The sums: line total = bottles × price; the total adds up; left = budget - total. Returns what is on screen.
    async function read(rupeeBudget) {
      const rows = await lines.evaluateAll(nodes => nodes.map(node => {
        const text = selector => node.querySelector(selector).textContent
        return { name: text('[class*="lineText"] > b'), detail: text('[class*="lineText"] > span'), subtotal: text('[class*="linePrice"] > b'), each: text('[class*="linePrice"] > span'), quantity: node.querySelector('[class*="qty"] > span').lastChild.textContent, note: node.querySelector('[class*="lineNote"]')?.textContent ?? '' }
      }))
      const list = rows.map(row => ({ name: row.name, kind: row.detail.split(' · ')[0], price: rupees(row.each), kept: row.detail.endsWith('Your pick'), quantity: Number(row.quantity), subtotal: rupees(row.subtotal), note: row.note }))
      for (const row of list) assert.equal(row.subtotal, row.quantity * row.price, row.name + ' line total')
      const total = rupees(await page.locator('main [class*="total"] > p > b').first().textContent())
      assert.equal(total, list.reduce((sum, row) => sum + row.subtotal, 0), 'total is the sum of the lines')
      const status = '₹' + Math.abs(rupeeBudget - total).toLocaleString('en-IN', { minimumFractionDigits: total % 1 ? 2 : 0 }) + (total > rupeeBudget ? ' over budget' : ' left')
      assert.ok(await page.locator('main [class*="meter"] > span').count() === list.length, 'a part of the bar for each drink')
      assert.equal(await page.locator('main [class*="total"] > span').first().textContent(), status)
      return { total, list, kind: name => list.find(row => row.kind === name) }
    }
    await read(10000)
    const assumptions = page.getByText('How we estimate quantities', { exact: true })
    await assumptions.press('Enter')
    await page.getByText(/For shopping, we count/).waitFor()
    await assumptions.press('Enter')
    // Bottles only: nothing else is suggested. Most of the budget is used.
    const onlyBottles = async () => assert.doesNotMatch(await page.locator('main').innerText(), /mixer|water|\bice\b|soda|juice/i)
    await onlyBottles()
    assert.ok((await read(10000)).total > 9000, 'most of the budget is used')

    // Edit opens the same questions in a sheet; the plan follows. More than one drink type gives bottles for each.
    await change(async at => {
      for (const name of ['Whisky', 'Beer', 'Rum', 'Vodka']) await type(at, name).click()
      assert.equal(await pressed(type(at, 'Whisky')), false, 'a second tap takes it off')
      await page.screenshot({ path: path.join(output, 'edit-390.png') })
    })
    let now = await read(10000)
    assert.deepEqual(now.list.map(row => row.kind), ['Beer', 'Rum', 'Vodka'])
    assert.ok(now.total > 9500, 'most of the budget is used')
    await onlyBottles()
    const stats = () => page.locator('main [class*="stats"] li').allTextContents()
    assert.deepEqual([(await stats())[0], (await stats())[2]], ['20 people', '₹' + Math.round(now.total / 20).toLocaleString('en-IN') + ' each'])
    assert.match((await stats())[1], /^\d+ servings$/)
    // The host's own bottle stays when another type is added, and no type at all says so.
    await lines.filter({ hasText: 'Beer · ' }).getByRole('button', { name: /^Change Beer/ }).click()
    await sheet.locator('ul[class*="swaps"] button').first().click()
    await closed()
    const ownBeer = (await read(10000)).kind('Beer')
    await change(async at => { await type(at, 'Wine').click() })
    now = await read(10000)
    assert.deepEqual(now.list.map(row => row.kind), ['Beer', 'Rum', 'Vodka', 'Wine'])
    assert.ok(now.kind('Beer').kept && now.kind('Beer').name === ownBeer.name, 'another type leaves the host’s beer alone')
    await change(async at => { for (const name of ['Beer', 'Rum', 'Vodka', 'Wine']) await type(at, name).click(); await at.getByText('Pick at least one.', { exact: true }).waitFor() })
    await page.getByText('Pick a drink to see your plan.', { exact: true }).waitFor()
    await change(async at => { for (const name of ['Beer', 'Rum', 'Vodka']) await type(at, name).click() })

    // Change the rum on ₹4,000, where a dearer one moves another bottle: the sheet says what each bottle does first, the pick stays, ours move, Undo puts it all back.
    await change(at => budget(at).fill('4000'))
    const before = await read(4000)
    const swap = async kind => { await lines.filter({ hasText: kind + ' · ' }).getByRole('button', { name: new RegExp('^Change ' + kind) }).click(); await page.getByRole('dialog', { name: 'Change ' + kind.toLowerCase(), exact: true }).waitFor() }
    const choices = sheet.locator('ul[class*="swaps"] button')
    await swap('Rum')
    const all = await choices.count()
    assert.equal(all, require('./fixtures/catalogue.json').filter(p => /rum/i.test(p.category)).length, 'every rum is offered')
    // The only budget is the party's total: no price limit per bottle, and each choice is measured against the total.
    assert.equal(await sheet.locator('input').count(), 0, 'no second budget in the panel')
    assert.equal(await sheet.locator('[class*="ofBudget"]').textContent(), '₹' + before.total.toLocaleString('en-IN', { minimumFractionDigits: before.total % 1 ? 2 : 0 }) + ' of ₹4,000 total budget')
    for (const [effect, cost, sum] of await choices.evaluateAll(nodes => nodes.map(node => [node.querySelector('em').textContent, node.querySelector('[class*="swapPrice"] > b').textContent, node.querySelector('[class*="swapPrice"] > span').textContent]))) {
      assert.match(effect, /^₹[\d,.]+ left$|^₹[\d,.]+ over$| will change$|^On your list$/)
      const [quantity, each] = sum.split(' × ')
      assert.equal(rupees(cost), Number(quantity) * rupees(each), 'the cost is bottles × price: ' + cost + ' ' + sum)
    }
    await page.screenshot({ path: path.join(output, 'swap-390.png') })
    const mover = choices.filter({ hasText: /will change$|will change₹/ }).last()
    const picked = await mover.locator('b').first().textContent()
    await mover.click()
    await closed()
    now = await read(4000)
    assert.ok(now.kind('Rum').kept && now.kind('Rum').name === picked, 'the pick stays')
    assert.ok(now.total <= 4000, 'the rest moved to fit')
    const movedRows = now.list.filter(row => row.kind !== 'Rum' && row.name !== before.kind(row.kind).name)
    assert.ok(movedRows.length && movedRows.every(row => row.note.startsWith('Was ' + before.kind(row.kind).name)), 'each bottle that moved says what it was')
    await bar.getByText(/ changed to match your budget\.$/).waitFor()
    await page.screenshot({ path: path.join(output, 'moved-390.png'), fullPage: true })
    await bar.getByRole('button', { name: 'Undo', exact: true }).click()
    assert.deepEqual((await read(4000)).list, before.list, 'Undo brings the first list back')

    // Back closes a sheet and leaves the list alone.
    await swap('Vodka')
    await page.goBack()
    await closed()
    await title('Your drink plan').waitFor()
    assert.deepEqual((await read(4000)).list, before.list)

    // Counts: one more beer is the host's choice and stays; another party size starts the counts again.
    await page.getByRole('button', { name: 'One more Beer bottle', exact: true }).click()
    now = await read(4000)
    assert.ok(now.kind('Beer').quantity === before.kind('Beer').quantity + 1 && now.kind('Beer').kept)
    await change(async at => { await at.getByRole('button', { name: 'More guests', exact: true }).click(); assert.equal(await people(at).inputValue(), '21') })
    assert.equal((await stats())[0], '21 people')

    // Over budget: honest about it.
    await change(at => budget(at).fill('1000'))
    assert.ok((await read(1000)).total > 1000)
    await page.getByText(/^One of each needs ₹[\d,.]+\.$/).waitFor()
    assert.equal(await page.locator('[class*="meterOver"]').count(), 1)
    await change(at => budget(at).fill('25000'))

    // Draft: survives a reload on this device, picks included.
    await swap('Rum')
    await choices.first().click()
    await closed()
    const saved = await read(25000)
    await page.reload()
    await title('Your drink plan').waitFor()
    assert.deepEqual((await read(25000)).list, saved.list, 'the same list after a reload')
    assert.ok(saved.kind('Rum').kept)

    await context.clearCookies()
    await page.getByRole('button', { name: 'Copy', exact: true }).click()
    await page.getByText('Confirm your age again to continue.').waitFor()
    await page.getByLabel(/I meet the legal drinking-age/).check()
    await page.getByRole('button', { name: 'Continue to planner', exact: true }).click()
    await title('Your drink plan').waitFor()
    assert.deepEqual((await read(25000)).list, saved.list, 'the same list after reconfirming')
    // Exports go through the server check: Copy, Share (falls back to copy without the share sheet) and Print.
    await page.getByRole('button', { name: 'Copy', exact: true }).click()
    await page.getByText('List copied. Paste it into WhatsApp or notes.', { exact: true }).waitFor()
    const copied = (await page.evaluate(() => navigator.clipboard.readText())).replace(/\r\n/g, '\n')
    assert.ok(!/\(quarts\)|ML\)|[A-Z]{6,} [A-Z]{6,}/.test(copied), 'clean bottle names in the copied list')
    assert.match(copied, /^Jaipur party plan for 21 guests\nBudget: ₹25,000\.00\n/)
    assert.doesNotMatch(copied, /mixer|water|\bice\b|soda|juice/i)
    assert.equal(copied.split('\n').filter(text => / × ₹/.test(text)).length, 3)
    assert.ok(await bar.isVisible(), 'sticky bar on phones')
    await bar.getByRole('button', { name: 'Share list', exact: true }).click()
    await page.getByText('List copied. Paste it into WhatsApp or notes.', { exact: true }).waitFor()
    await page.getByRole('button', { name: 'Print', exact: true }).click()
    await page.waitForFunction(() => window.__printed === 1)
    assert.equal(await page.locator('[class*="printOnly"] h3').textContent(), 'Socifer party list')
    await page.emulateMedia({ media: 'print' })
    await page.screenshot({ path: path.join(output, 'print-390.png'), fullPage: true })
    await page.emulateMedia({ media: 'screen' })

    // Invalid state.
    await change(async at => {
      await people(at).fill('')
      await at.getByText('Enter 1 to 1,000 guests.', { exact: true }).waitFor()
    })
    await page.getByText('Add people and a budget to see your plan.', { exact: true }).waitFor()
    assert.equal(await bar.count(), 0, 'no bar without a plan')
    await change(at => people(at).fill('20'))
    await page.getByRole('button', { name: 'Start again', exact: true }).click()
    await title('Party Planner').waitFor()
    assert.equal(await people(party).inputValue(), '20')
    assert.equal(await type(party, 'Beer').getAttribute('aria-pressed'), 'false')

    // Layout: one main (amber) action, no sideways scroll, 44px targets, the bar only on phones, questions beside the list from 1024px; 200% text.
    const fits = async where => {
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), where + ' overflow')
      const small = await page.locator('main button, main input:not([type="range"]), main a, main summary, dialog button, dialog input:not([type="range"]), dialog summary').evaluateAll(nodes => nodes.filter(n => { const r = n.getBoundingClientRect(); return r.width > 0 && r.height > 0 && r.height < 43.5 }).map(n => n.textContent.trim() || n.getAttribute('aria-label') || n.id))
      assert.deepEqual(small, [], where + ' targets')
    }
    for (const width of [320, 390, 768, 834, 1024, 1440]) {
      await page.evaluate(() => localStorage.removeItem('socifer_planner_draft_v2'))
      await page.setViewportSize({ width, height: 900 })
      await page.goto(origin + '/party-planner')
      await title('Party Planner').waitFor()
      for (const name of ['Beer', 'Rum', 'Vodka']) await type(party, name).click()
      await page.mouse.move(0, 0)
      await fits(width + ' questions')
      await page.screenshot({ path: path.join(output, 'questions-' + width + '.png'), fullPage: true })
      await make.click()
      await title('Your drink plan').waitFor()
      await page.mouse.move(0, 0)
      await fits(width + ' list')
      const mainActions = await page.locator('button').evaluateAll(nodes => nodes.filter(n => n.getClientRects().length && n.getAttribute('aria-pressed') !== 'true' && getComputedStyle(n).backgroundColor === 'rgb(255, 186, 89)').length)
      assert.equal(mainActions, 1, width + ' one main action')
      assert.equal(await bar.isVisible(), width < 768, width + ' sticky bar')
      assert.equal(await party.isVisible(), width >= 1024, width + ' questions beside the list')
      assert.equal(await edit.isVisible(), width < 1024, width + ' Edit')
      await page.screenshot({ path: path.join(output, 'planner-' + width + '.png'), fullPage: true })
      if (width < 1024) { await edit.click(); await sheet.waitFor(); await fits(width + ' edit sheet'); await sheet.getByRole('button', { name: 'Close', exact: true }).click(); await closed() }
      await swap('Rum')
      await fits(width + ' swap sheet')
      await page.keyboard.press('Escape')
      await closed()
    }
    for (const width of [390, 1440]) {
      await page.setViewportSize({ width, height: 700 })
      await page.goto(origin + '/party-planner?list')
      await title('Your drink plan').waitFor()
      await page.evaluate(() => document.documentElement.style.fontSize = '200%')
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), '200% text ' + width)
      await page.screenshot({ path: path.join(output, 'text-200-' + width + '.png'), fullPage: true })
    }
    assert.deepEqual(errors, [], 'no page errors')
    console.log('PASS: Party Planner (age check, questions, budget slider, Generate and Enter, Back, Edit sheet, every drink type, use of the budget, line and total sums, bottles only, change a bottle, the others move, Undo, counts, over budget, draft reload, copy, share fallback, print, invalid state, start again) at 320/390/768/834/1024/1440 and 200% text. Screenshots: ' + output)
  } finally {
    await browser?.close()
    server.kill()
  }
}
main().catch(error => { console.error(error); process.exitCode = 1 })
