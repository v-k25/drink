// What search engines and link previews get, on every page of the sitemap: robots, title, description, address, share picture and
// main heading, and the recipe or bottle itself under the age check. Starts the built site on fixtures: node scripts/seo-check.cjs
const assert = require('node:assert/strict')
const path = require('node:path')
const { spawn } = require('node:child_process')

const PORT = 3152, origin = 'http://127.0.0.1:' + PORT, SITE = 'https://www.socifer.com', root = path.resolve(__dirname, '..')
const bottles = require('./fixtures/catalogue.json'), recipes = require('./fixtures/guided-discovery/recipes.json')
const text = value => value?.replace(/&#x27;/g, "'").replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&')
async function page(address) {
  const response = await fetch(origin + address, { headers: { 'user-agent': 'Mozilla/5.0 (compatible; Googlebot/2.1)' } }), html = await response.text()
  const meta = (key, name) => text(new RegExp(`<meta ${key}="${name}" content="([^"]*)"`).exec(html)?.[1])
  return { status: response.status, html, title: text(/<title>([^<]*)</.exec(html)?.[1]), description: meta('name', 'description'), robots: meta('name', 'robots') ?? '',
    canonical: /<link rel="canonical" href="([^"]*)"/.exec(html)?.[1], og: name => meta('property', 'og:' + name), card: meta('name', 'twitter:card'),
    h1: [...html.matchAll(/<h1[^>]*>(.*?)<\/h1>/g)].map(match => text(match[1])), data: [...html.matchAll(/<script type="application\/ld\+json">(.*?)<\/script>/g)].map(match => JSON.parse(match[1])) }
}
const same = (a, b) => a?.replace(/\/$/, '') === b.replace(/\/$/, '')

;(async () => {
  const preload = path.join(__dirname, 'fixtures/public-upstream.cjs').replaceAll('\\', '/')
  const server = spawn(process.execPath, ['node_modules/next/dist/bin/next', 'start', '--hostname', '127.0.0.1', '--port', String(PORT)], { cwd: root, stdio: 'ignore',
    env: { ...process.env, NODE_OPTIONS: '--require=' + preload, SUPABASE_URL: 'https://ojptrukzildmkilwponx.supabase.co', SUPABASE_ANON_KEY: 'seo' + Date.now(), SUPABASE_SECRET_KEY: 'sb_secret_seo' + Date.now() } })
  try {
    for (let n = 0; n < 60; n++) { try { await fetch(origin + '/robots.txt'); break } catch { await new Promise(resolve => setTimeout(resolve, 250)) } }
    const robots = await (await fetch(origin + '/robots.txt')).text()
    assert.match(robots, /Allow: \/\s/)
    assert.doesNotMatch(robots, /Disallow: \//)
    assert.ok(robots.includes(`Sitemap: ${SITE}/sitemap.xml`))

    const listed = [...(await (await fetch(origin + '/sitemap.xml')).text()).matchAll(/<loc>([^<]+)</g)].map(match => match[1])
    const guides = ['whisky', 'beer', 'vodka', 'rum', 'gin', 'wine', 'brandy', 'tequila', 'ready-to-drink']
    const slug = row => ({ 'Agave Spirit': 'tequila', RTD: 'ready-to-drink' }[row.category] ?? row.category.toLowerCase())
    const wanted = ['', '/find-my-drink', '/party-planner', '/recipes/cocktails', '/recipes/mocktails', ...guides.map(kind => '/jaipur/' + kind + '-prices'), '/find-my-drink/directory', '/venues', '/about', '/privacy', '/terms', ...recipes.map(row => '/find-my-drink/' + row.id), ...bottles.map(row => '/find-my-drink/bottle/' + row.id)]
    assert.deepEqual([...listed].sort(), wanted.map(address => SITE + address).sort(), 'the sitemap lists every page')

    const titles = new Map(), descriptions = new Map()
    const relatedSources = new Map(recipes.map(row => [row.id, new Set()]))
    async function check(address) {
      const found = await page(address.slice(SITE.length) || '/'), id = address.split('/').at(-1), own = address.split('/').length === 4
      const recipe = recipes.find(row => row.id === id), bottle = bottles.find(row => row.id === id)
      assert.equal(found.status, 200, address)
      assert.doesNotMatch(found.robots, /noindex/, address)
      assert.ok(same(found.canonical, address), `${address}: canonical ${found.canonical}`)
      assert.ok(found.title.endsWith('| Socifer') || found.title.startsWith('Socifer |'), address)
      assert.ok(found.description.length >= 40 && found.description.length <= (own || address === SITE ? 160 : 260), `${address}: description ${found.description.length}`)
      assert.equal(found.h1.length, 1, address + ': one main heading')
      assert.deepEqual([found.og('title'), found.og('description'), found.og('site_name'), found.card], [found.title, found.description, 'Socifer', 'summary_large_image'], address)
      assert.ok(same(found.og('url'), address), `${address}: og:url ${found.og('url')}`)
      assert.ok(found.og('image')?.startsWith(SITE + '/opengraph-image'), `${address}: ${found.og('image')}`)
      for (const [map, value] of [[titles, found.title], [descriptions, found.description]]) { assert.ok(!map.has(value), `${address} repeats ${map.get(value)}: ${value}`); map.set(value, address) }
      if (!recipe && !bottle) return
      // The page is there to be read, out of reach under the age check.
      assert.equal(found.h1[0], (recipe ?? bottle).name, address)
      assert.ok(found.title.startsWith((recipe ?? bottle).name), address)
      assert.match(found.html, /<div class="[^"]*behindWall[^"]*" inert=""/, address)
      assert.match(found.html, /role="dialog" aria-modal="true" aria-label="Age check"/, address)
      if (bottle && guides.includes(slug(bottle))) assert.ok(found.html.includes('href="/jaipur/' + slug(bottle) + '-prices"'))
      if (bottle) {
        const rupees = value => '₹' + value.toLocaleString('en-IN', { minimumFractionDigits: Number.isInteger(value) ? 0 : 2, maximumFractionDigits: 2 })
        const unit = rupees(bottle.pricePaise / bottle.sizeMl) + ' per 100 ml'
        assert.equal(found.title, bottle.name + ' ' + bottle.sizeMl + ' ml price in Jaipur | Socifer')
        assert.ok(found.description.includes(rupees(bottle.pricePaise / 100) + ' in Jaipur (estimate)') && found.description.includes(unit), address)
        assert.ok(found.html.includes(unit) && found.html.includes('id="price-questions"'), address)
        const others = bottles.filter(row => row.id !== id && row.brand === bottle.brand && row.name === bottle.name)
        assert.equal(found.html.includes('id="sizes"'), others.length > 0, address)
        for (const row of others) assert.ok(found.html.includes('href="/find-my-drink/bottle/' + row.id + '"'), address)
        return
      }
      for (const row of recipes) {
        if (!found.html.includes('href="/find-my-drink/' + row.id + '"')) continue
        assert.notEqual(row.id, recipe.id)
        assert.equal(row.alcoholType, recipe.alcoholType)
        assert.equal(row.baseSpirit, recipe.baseSpirit)
        relatedSources.get(row.id).add(recipe.id)
      }
      if (recipe.alcoholType === 'mocktail') assert.doesNotMatch(found.html, /href="\/(jaipur\/|find-my-drink\/bottle\/)/)
      else if (found.html.includes('href="/find-my-drink/bottle/')) assert.ok(found.html.includes('href="/jaipur/' + recipe.baseSpirit + '-prices"'), address)
      assert.ok(found.description.length <= 160 && found.description.includes(recipe.description), address)
      if (recipe.name.includes('3 Ingredients')) assert.match(found.description, /Optional extras included/)
      assert.match(found.html, /lang="hi-Latn">[^<]+\?<\/span>/, address)
      assert.match(found.html, /<p lang="hi">[^<]*[\u0900-\u097f]/, address)
      const [data] = found.data
      assert.deepEqual(data.recipeInstructions.map(step => step.text), recipe.preparation, address)
      assert.equal(data.prepTime, recipe.prepTimeMin ? 'PT' + recipe.prepTimeMin + 'M' : undefined, address)
      assert.equal(data.recipeYield, recipe.recipeYield ?? undefined, address)
      assert.deepEqual([data['@type'], data.name, data.recipeInstructions.length, data.recipeIngredient.length], ['Recipe', recipe.name, recipe.preparation.length, recipe.ingredients.length], address)
      const picture = await fetch(origin + new URL(data.image).pathname, { method: 'HEAD' })
      assert.equal(picture.status, 200, data.image)
    }
    const queue = [...listed]
    await Promise.all(Array.from({ length: 6 }, async () => { while (queue.length) await check(queue.shift()) }))

    for (const [id, sources] of relatedSources) assert.ok(sources.size, id + ' missing related recipe links')
    // A filtered copy counts as the page itself, and so does a page opened from a list.
    for (const query of ['?mode=browse&q=lime', '?mode=bottles&kind=gin']) assert.ok(same((await page('/find-my-drink' + query)).canonical, SITE + '/find-my-drink'), query)
    assert.ok(same((await page('/find-my-drink/dn-negroni?from=%2Ffind-my-drink')).canonical, SITE + '/find-my-drink/dn-negroni'))
    // Private and missing pages stay out. The lists still show the age check and nothing else.
    for (const address of ['/find-my-drink?mode=saved', '/sign-in', '/sign-up', '/nope', '/find-my-drink/nope', '/find-my-drink/bottle/JPR_99999']) assert.match((await page(address)).robots, /noindex/, address)
    for (const address of ['/find-my-drink/nope', '/find-my-drink/bottle/JPR_99999']) assert.equal((await page(address)).status, 404, address)
    for (const query of ['?mode=browse', '?mode=bottles', '?q=negroni']) assert.doesNotMatch((await page('/find-my-drink' + query)).html, /Campari|Royal Ranthambore/, query)

    const home = await page('/'), picture = await fetch(origin + new URL(home.og('image')).pathname)
    assert.ok(home.html.includes('href="/find-my-drink/directory"'))
    const directory = await page('/find-my-drink/directory')
    assert.equal((await page('/jaipur/unknown-prices')).status, 404)
    for (const type of ['cocktail', 'mocktail']) {
      const path = '/recipes/' + type + 's'
      const collection = await page(path)
      for (const kind of guides) assert.equal(collection.html.includes('href="/jaipur/' + kind + '-prices"'),
        recipes.some(row => row.alcoholType === type && row.ingredients.length <= 3 && row.baseSpirit === kind), path + ' ' + kind)
      for (const source of [home, directory]) assert.ok(source.html.includes('href="' + path + '"'))
      for (const row of recipes) assert.equal(collection.html.includes('href="/find-my-drink/' + row.id + '"'), row.alcoholType === type && row.ingredients.length <= 3, row.id)
    }
    for (const kind of guides) {
      const path = '/jaipur/' + kind + '-prices'
      const guide = await page(path)
      assert.match(guide.html, /<summary lang="hi-Latn">Jaipur mein/, path)
      assert.match(guide.html, /<p lang="hi">जयपुर/, path)
      for (const source of [home, directory]) assert.ok(source.html.includes('href="' + path + '"'))
      for (const row of bottles) assert.equal(guide.html.includes('href="/find-my-drink/bottle/' + row.id + '"'), slug(row) === kind)
    }
    const planner = await page('/party-planner')
    assert.match(planner.html, /₹500 per person/)
    assert.match(planner.html, /House party drinks budgets/)
    assert.match(planner.html, /<p lang="hi">कुल बजट/)
    assert.match(planner.html, /₹9,600 list for 20 guests/)
    assert.ok(planner.html.includes('href="/recipes/mocktails"'))
    assert.match(directory.html, /role="dialog" aria-modal="true" aria-label="Age check"/)
    for (const path of wanted.filter(path => path.startsWith('/find-my-drink/') && path !== '/find-my-drink/directory')) {
      assert.ok(directory.html.includes('href="' + path + '"'), path)
    }
    assert.deepEqual([picture.status, picture.headers.get('content-type')], [200, 'image/png'])
    assert.deepEqual([home.data[0]['@type'], home.data[0].name, home.data[0].url], ['WebSite', 'Socifer', SITE + '/'])
    assert.equal((await fetch(origin + new URL(home.data[0].publisher.logo).pathname)).status, 200)
    console.log(`seo-check: PASS (${listed.length} pages)`)
    for (const address of ['/find-my-drink/dn-negroni', '/find-my-drink/bottle/JPR_001', '/find-my-drink/bottle/' + bottles.find((a, i) => bottles.findIndex(b => b.brand === a.brand && b.name === a.name) < i).id]) { const { title, description } = await page(address); console.log(`  ${title}\n    ${description}`) }
  } finally { server.kill() }
})().catch(error => { console.log(error.message.slice(0, 600)); process.exitCode = 1 })
