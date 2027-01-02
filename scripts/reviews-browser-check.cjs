// Reviews in a real browser against a fake Supabase that keeps rows in a file and applies the table's rules: sign in from a drink,
// write, change and delete a review, the "Review a drink" box on Bottles, and what everyone sees. Run after a build, with the existing
// PLAYWRIGHT_MODULE and PLAYWRIGHT_CHROMIUM_EXECUTABLE settings.
const assert = require('node:assert/strict')
const fs = require('node:fs')
const os = require('node:os')
const path = require('node:path')
const { spawn } = require('node:child_process')
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright')

const run = '-' + Date.now(), root = path.resolve(__dirname, '..'), PORT = 3151, origin = 'http://127.0.0.1:' + PORT
const catalogue = require('./fixtures/catalogue.json'), recipes = require('./fixtures/guided-discovery/recipes.json')
const same = (a, b) => a.brand === b.brand && a.name === b.name
const pair = catalogue.map(p => [p, catalogue.find(o => o.id !== p.id && same(o, p))]).find(([, other]) => other) // one drink, two sizes
const plain = catalogue.find(p => p.category === 'Gin' && !catalogue.some(o => o.id !== p.id && same(o, p)))

function upstream() {
  const fs = require('node:fs'), store = process.env.SOCIFER_TEST_REVIEWS, HOST = 'https://ojptrukzildmkilwponx.supabase.co'
  const fields = { baseSpirit: 'base_spirit', alcoholType: 'alcohol_type', ingredientDetails: 'ingredient_details', recipeYield: 'recipe_yield', preparationMethod: 'preparation_method', prepTimeMin: 'prep_time_min', iceType: 'ice_type', hasCaffeine: 'has_caffeine', sourceName: 'source_name', sourceUrl: 'source_url', sourceRetrievedAt: 'source_retrieved_at', contentOrigin: 'content_origin', imageUrl: 'image_url', imageAlt: 'image_alt' }
  const drinks = require(process.env.SOCIFER_TEST_RECIPES).map(r => Object.fromEntries(Object.entries({ status: 'published', editorial_ready: true, recipe_quality_issues: [], ...r }).map(([key, value]) => [fields[key] || key, value])))
  const packs = require(process.env.SOCIFER_TEST_CATALOGUE).map(p => ({ id: p.id, category: p.category, name: p.name, brand: p.brand, size_ml: p.sizeMl, price_paise: p.pricePaise, flavour: p.flavour, abv: p.abv, taste: p.taste }))
  const send = (value, status = 200) => new Response(status === 204 ? null : JSON.stringify(value), { status, headers: { 'content-type': 'application/json', ...(Array.isArray(value) ? { 'content-range': value.length ? `0-${value.length - 1}/${value.length}` : '*/0' } : {}) } })
  global.fetch = async (url, init = {}) => {
    const u = new URL(typeof url === 'string' ? url : url.url), method = init.method || 'GET', body = init.body ? JSON.parse(init.body) : null
    const token = /^Bearer (.*)$/.exec(init.headers?.Authorization ?? '')?.[1]
    if (u.origin !== HOST) throw new Error('unexpected request')
    if (u.pathname === '/rest/v1/catalogue') return send(packs)
    if (u.pathname === '/rest/v1/drinks') return send(drinks)
    if (u.pathname === '/auth/v1/otp') return send({})
    if (u.pathname === '/auth/v1/verify') return body.token === '123456' ? send({ access_token: 'person-1', refresh_token: 'R1', user: { id: 'u1', user_metadata: { consent: 'account-v1' } } }) : send({ error_code: 'otp_expired' }, 403)
    if (u.pathname === '/auth/v1/user') return token?.startsWith('person-') ? send({ id: 'u1', email: 'a@example.com' }) : send({}, 401)
    if (u.pathname === '/auth/v1/token') return body.refresh_token === 'R1' ? send({ access_token: 'person-2', refresh_token: 'R1' }) : send({}, 400)
    if (u.pathname !== '/rest/v1/reviews') throw new Error('unexpected request')
    const all = JSON.parse(fs.readFileSync(store, 'utf8')), person = token?.startsWith('person-') ? 'u1' : null
    const wanted = row => ['bottle_id', 'recipe_id'].every(key => { const ids = u.searchParams.get(key); return !ids || JSON.parse('[' + ids.slice(4, -1) + ']').includes(row[key]) })
    const mine = row => row.user_id === person && wanted(row), save = rows => fs.writeFileSync(store, JSON.stringify(rows))
    if (method === 'GET') return send(all.filter(row => person ? mine(row) : row.status === 'approved' && wanted(row)).reverse())
    if (!person) return send({ code: '42501' }, 401)
    if (method === 'PATCH') { const changed = all.filter(mine); for (const row of changed) Object.assign(row, body, { status: 'pending' }); save(all); return send(changed.map(row => ({ id: row.id }))) }
    if (method === 'DELETE') { save(all.filter(row => !mine(row))); return send(null, 204) }
    save([...all, { id: 'new-' + all.length, bottle_id: null, recipe_id: null, ...body, user_id: person, status: 'pending', created_at: new Date().toISOString() }])
    return new Response(null, { status: 201 })
  }
}

async function main() {
  const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'socifer-reviews-')), store = path.join(temp, 'reviews.json'), preload = path.join(temp, 'upstream.cjs')
  const output = path.join(root, 'output/playwright/reviews')
  fs.mkdirSync(output, { recursive: true })
  fs.writeFileSync(preload, `(${upstream})()`)
  // Seven approved reviews of one drink, written for its smaller size, and two that must never show.
  const seed = (id, more) => ({ id, user_id: 'other', bottle_id: pair[1].id, recipe_id: null, name: 'Person ' + id, rating: 4, comment: 'Good with soda.', status: 'approved', created_at: `2026-12-${10 + Number(id)}T10:00:00+00:00`, ...more })
  const seeded = [1, 2, 3, 4, 5, 6].map(n => seed(String(n), n === 2 ? { comment: null } : {})).concat(seed('7', { rating: 5, name: 'Asha', comment: 'A long comment that has to wrap on a small phone. '.repeat(9).trim() }),
    seed('8', { status: 'pending', name: 'Waiting' }), seed('9', { status: 'rejected', name: 'Refused' }), seed('10', { bottle_id: null, recipe_id: 'dn-negroni', name: 'Ravi', comment: 'Bitter, in a good way.' }))
  fs.writeFileSync(store, JSON.stringify(seeded))
  const rows = () => JSON.parse(fs.readFileSync(store, 'utf8')).filter(row => row.user_id === 'u1')
  const server = spawn(process.execPath, ['node_modules/next/dist/bin/next', 'start', '--hostname', '127.0.0.1', '--port', String(PORT)], { cwd: root, stdio: 'ignore', env: { ...process.env, NODE_OPTIONS: '--require=' + preload.replaceAll('\\', '/'),
    SOCIFER_TEST_REVIEWS: store, SOCIFER_TEST_RECIPES: path.join(root, 'scripts/fixtures/guided-discovery/recipes.json'), SOCIFER_TEST_CATALOGUE: path.join(root, 'scripts/fixtures/catalogue.json'),
    SUPABASE_URL: 'https://ojptrukzildmkilwponx.supabase.co', SUPABASE_ANON_KEY: 'test-only' + run, SUPABASE_SECRET_KEY: 'sb_secret_test-only' + run } })
  let browser
  try {
    for (let n = 0; n < 60; n++) { try { await fetch(origin); break } catch { await new Promise(resolve => setTimeout(resolve, 250)) } }
    browser = await chromium.launch({ headless: true, executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE })
    const context = await browser.newContext({ viewport: { width: 390, height: 844 }, reducedMotion: 'reduce', hasTouch: true })
    // `secure` cookies can't be kept on http, so the check stores the session itself after a real sign-in.
    const cookie = (name, value) => ({ name, value, url: origin })
    await context.addCookies([cookie('allcheers_eligible', '1')])
    const page = await context.newPage(), errors = []
    page.setDefaultTimeout(10_000)
    page.on('pageerror', error => errors.push(error.message))
    const sheet = page.locator('dialog[open]'), button = (name, within = page) => within.getByRole('button', { name, exact: true })
    const says = (text, within = sheet) => within.getByText(text, { exact: true }).waitFor()
    const star = n => sheet.getByRole('radio', { name: n === 1 ? '1 star' : n + ' stars', exact: true })
    const bottle = id => origin + '/find-my-drink/bottle/' + id
    async function layout(label) {
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), label + ': sideways scroll')
      const small = await page.locator('dialog[open] button, dialog[open] a, dialog[open] label:has(input), #reviews button, #reviews summary').evaluateAll(nodes => nodes.filter(node => { const box = node.getBoundingClientRect(); return box.width && (box.height < 43.5 || box.width < 43.5) }).map(node => node.textContent))
      assert.deepEqual(small, [], label + ': targets')
      const cut = await page.locator('dialog[open] button, dialog[open] input, dialog[open] textarea').evaluateAll(nodes => nodes.filter(node => { const box = node.getBoundingClientRect(); return box.width && (box.left < 0 || box.right > innerWidth + 1) }).length)
      assert.equal(cut, 0, label + ': cut off')
    }

    // Signed out, from a drink with no reviews: sign in, and come back to it with the form open.
    await page.goto(bottle(plain.id))
    await says('No reviews yet.', page.locator('#reviews'))
    await page.waitForTimeout(800)
    await button('Write a review').click()
    await says('Sign in to write a review.')
    await sheet.getByRole('link', { name: 'Sign in', exact: true }).click()
    await page.waitForURL(/\/sign-in\?next=/)
    assert.equal(new URL(page.url()).searchParams.get('next'), `/find-my-drink/bottle/${plain.id}?review=1`)
    assert.match(await page.locator('main').getByRole('link', { name: 'Create an account' }).getAttribute('href'), /^\/sign-up\?next=/, 'a new person comes back too')
    await page.waitForTimeout(500)
    await page.getByLabel('Email').fill('a@example.com')
    await button('Send code').click()
    await page.getByLabel('One-time code').fill('123456')
    // Before the redirect is followed the session cookies are marked secure; put them back as plain ones for http.
    await context.addCookies([cookie('sf_access', 'person-1'), cookie('sf_refresh', 'R1'), cookie('sf_signed_in', '1')])
    await button('Continue').click()
    await page.waitForURL(url => url.pathname === '/find-my-drink/bottle/' + plain.id)
    await sheet.waitFor()
    if (await sheet.getByText('Sign in to write a review.').count()) { await context.addCookies([cookie('sf_access', 'person-1'), cookie('sf_refresh', 'R1'), cookie('sf_signed_in', '1')]); await page.goto(bottle(plain.id) + '?review=1') }
    await sheet.getByRole('group', { name: 'Your rating' }).waitFor()
    assert.equal(new URL(page.url()).search, '', 'the address is clean again')

    // Mistakes are named; then it is sent, waits, and nobody else sees it.
    await button('Send', sheet).click()
    await says('Pick 1 to 5 stars.')
    await says('Enter your name.')
    assert.equal(rows().length, 0)
    await star(4).check()
    await sheet.getByLabel('Comment').fill('Crisp and clean.')
    await sheet.getByLabel('Name').fill('Meera')
    await layout('form 390')
    await page.screenshot({ path: path.join(output, 'form-390.png') })
    await button('Send', sheet).click()
    await says('Thanks. It shows once we approve it.')
    await page.screenshot({ path: path.join(output, 'sent-390.png') })
    assert.deepEqual(rows().map(({ bottle_id, recipe_id, rating, comment, name, status }) => [bottle_id, recipe_id, rating, comment, name, status]), [[plain.id, null, 4, 'Crisp and clean.', 'Meera', 'pending']])
    await button('Done', sheet).click()
    await sheet.waitFor({ state: 'detached' })
    await page.reload()
    await says('No reviews yet.', page.locator('#reviews'))
    // Opening it again shows their review, to change; Back closes the panel, not the page.
    await page.waitForTimeout(800)
    await button('Write a review').click()
    await says('Waiting for approval')
    assert.equal(await star(4).isChecked(), true)
    assert.equal(await sheet.getByLabel('Comment').inputValue(), 'Crisp and clean.')
    await page.goBack()
    await sheet.waitFor({ state: 'detached' })
    assert.equal(new URL(page.url()).pathname, '/find-my-drink/bottle/' + plain.id)
    // An expired session is refreshed without asking.
    await context.addCookies([cookie('sf_access', 'expired')])
    await button('Write a review').click()
    await star(2).check()
    await button('Save', sheet).click()
    await says('Thanks. It shows once we approve it.')
    assert.deepEqual(rows().map(row => row.rating), [2], 'changed, not added')
    await button('Done', sheet).click()
    await context.addCookies([cookie('sf_access', 'person-1'), cookie('sf_refresh', 'R1'), cookie('sf_signed_in', '1')])

    // Bottles: "Review a drink", type a name, pick a bottle, a cocktail or a mocktail.
    await page.goto(origin + '/find-my-drink?mode=bottles')
    await page.waitForTimeout(800)
    await page.screenshot({ path: path.join(output, 'bottles-390.png') })
    await button('Review a drink').click()
    const what = sheet.getByRole('searchbox', { name: 'What did you drink?' }), found = sheet.locator('ul button')
    await what.fill('zzzzzz')
    await says('No match. Check the spelling.')
    const mocktail = recipes.find(row => row.alcoholType === 'mocktail')
    for (const [text, name, type] of [['negroni', 'Negroni', 'Cocktail'], [mocktail.name, mocktail.name, 'Mocktail'], [plain.name, plain.name, 'Gin']]) { await what.fill(text); await found.filter({ hasText: name }).filter({ hasText: type }).first().waitFor() }
    await what.fill(pair[0].name)
    assert.equal(await found.filter({ hasText: pair[0].name }).count(), 1, 'two sizes are one drink')
    await what.fill('king')
    await layout('search 390')
    await page.screenshot({ path: path.join(output, 'search-390.png') })
    await what.fill(mocktail.name)
    await found.filter({ hasText: mocktail.name }).first().click()
    await star(5).check()
    assert.equal(await sheet.getByLabel('Name').inputValue(), 'Meera', 'the last name is filled in')
    await button('Send', sheet).click()
    await says('Thanks. It shows once we approve it.')
    assert.deepEqual(rows().map(row => [row.bottle_id, row.recipe_id, row.comment]).at(-1), [null, mocktail.id, null])
    await button('Done', sheet).click()

    // Delete asks once more.
    await page.goto(origin + '/find-my-drink/' + mocktail.id)
    await page.waitForTimeout(800)
    await button('Write a review').click()
    await button('Delete', sheet).click()
    assert.equal(rows().length, 2)
    await button('Tap again to delete', sheet).click()
    await says('Your review is deleted.')
    assert.deepEqual(rows().map(row => row.bottle_id), [plain.id])
    await button('Done', sheet).click()

    // What everyone sees, on either size: the average, five reviews and the rest behind a tap. Never a waiting or refused one.
    const section = page.locator('#reviews')
    for (const { id } of pair) {
      await page.goto(bottle(id))
      assert.match(await section.innerText(), /4\.1/)
      assert.equal(await section.locator('li:visible').count(), 5)
      assert.doesNotMatch(await section.textContent(), /Waiting|Refused/)
    }
    await section.getByText('2 more', { exact: true }).click()
    assert.equal(await section.locator('li:visible').count(), 7)
    for (const width of [320, 390, 768, 1440]) for (const [name, url] of [['bottle', bottle(pair[0].id)], ['recipe', origin + '/find-my-drink/dn-negroni'], ['bottles', origin + '/find-my-drink?mode=bottles']]) {
      await page.setViewportSize({ width, height: 844 })
      await page.goto(url)
      await layout(name + ' ' + width)
      if (name === 'bottles') continue
      await section.scrollIntoViewIfNeeded()
      await section.screenshot({ path: path.join(output, `${name}-${width}.png`) })
    }
    // Text at twice the size.
    await page.setViewportSize({ width: 320, height: 700 })
    await page.goto(bottle(pair[0].id))
    await page.waitForTimeout(800)
    await page.evaluate(() => { document.documentElement.style.fontSize = '200%' })
    await layout('200% page')
    await button('Write a review').click()
    await star(1).waitFor({ state: 'attached' })
    await layout('200% form')
    await page.screenshot({ path: path.join(output, 'text-200-form-320.png') })
    assert.deepEqual(errors, [], 'no page errors')
    console.log('reviews-browser-check: PASS (sign in from a drink and back, mistakes, send, waiting, change, expired session, delete, Bottles search for bottles, cocktails and mocktails, average, sizes share, hidden until approved; 320/390/768/1440 and 200% text). Screenshots: ' + output)
  } finally {
    await browser?.close()
    server.kill()
    for (const file of [store, preload]) fs.rmSync(file, { force: true })
    fs.rmdirSync(temp)
  }
}
main().catch(error => { console.error(error); process.exitCode = 1 })
