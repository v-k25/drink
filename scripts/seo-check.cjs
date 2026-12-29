// What search engines and link previews get: robots, sitemap, and each page's title, description, address and share picture.
// Starts the built site with no database, so it needs a build first and nothing else: node scripts/seo-check.cjs
const assert = require('node:assert/strict')
const path = require('node:path')
const { spawn } = require('node:child_process')

const PORT = 3152, origin = 'http://127.0.0.1:' + PORT, SITE = 'https://www.socifer.com', root = path.resolve(__dirname, '..')
const text = value => value?.replace(/&#x27;/g, "'").replace(/&amp;/g, '&')
async function page(address) {
  const response = await fetch(origin + address), html = await response.text()
  const meta = (key, name) => text(new RegExp(`<meta ${key}="${name}" content="([^"]*)"`).exec(html)?.[1])
  return { status: response.status, html, title: text(/<title>([^<]*)</.exec(html)?.[1]), description: meta('name', 'description'), robots: meta('name', 'robots') ?? '',
    canonical: /<link rel="canonical" href="([^"]*)"/.exec(html)?.[1], og: name => meta('property', 'og:' + name), card: meta('name', 'twitter:card'), h1: (html.match(/<h1/g) ?? []).length }
}
const same = (a, b) => a?.replace(/\/$/, '') === b.replace(/\/$/, '')

;(async () => {
  const server = spawn(process.execPath, ['node_modules/next/dist/bin/next', 'start', '--hostname', '127.0.0.1', '--port', String(PORT)], { cwd: root, stdio: 'ignore', env: { ...process.env, SUPABASE_URL: 'http://127.0.0.1:9', SUPABASE_ANON_KEY: 'test', SUPABASE_SECRET_KEY: 'test' } })
  try {
    for (let n = 0; n < 60; n++) { try { await fetch(origin + '/robots.txt'); break } catch { await new Promise(resolve => setTimeout(resolve, 250)) } }
    const robots = await (await fetch(origin + '/robots.txt')).text()
    assert.match(robots, /Allow: \/\s/)
    assert.doesNotMatch(robots, /Disallow: \//)
    assert.ok(robots.includes(`Sitemap: ${SITE}/sitemap.xml`))

    const listed = [...(await (await fetch(origin + '/sitemap.xml')).text()).matchAll(/<loc>([^<]+)</g)].map(match => match[1])
    assert.equal(listed.length, 7)
    const titles = new Set(), descriptions = new Set()
    for (const address of listed) {
      assert.ok(address.startsWith(SITE), address)
      const found = await page(address.slice(SITE.length) || '/')
      assert.equal(found.status, 200, address)
      assert.doesNotMatch(found.robots, /noindex/, address)
      assert.ok(same(found.canonical, address), `${address}: canonical ${found.canonical}`)
      assert.ok(found.title.includes('Socifer') && found.title.length <= 65, `${address}: title ${found.title.length}`)
      assert.ok(found.description.length >= 40 && found.description.length <= 160, `${address}: description ${found.description.length}`)
      assert.equal(found.h1, 1, address + ': one main heading')
      assert.deepEqual([found.og('title'), found.og('description'), found.og('site_name'), found.card], [found.title, found.description, 'Socifer', 'summary_large_image'], address)
      assert.ok(same(found.og('url'), address), `${address}: og:url ${found.og('url')}`)
      assert.ok(found.og('image')?.startsWith(SITE + '/opengraph-image'), `${address}: ${found.og('image')}`)
      titles.add(found.title); descriptions.add(found.description)
    }
    assert.deepEqual([titles.size, descriptions.size], [7, 7], 'each page has its own title and description')

    // A filtered copy counts as the page itself.
    for (const query of ['?mode=browse&q=lime', '?mode=bottles&kind=gin']) assert.ok(same((await page('/find-my-drink' + query)).canonical, SITE + '/find-my-drink'), query)
    // Private pages, and the ones where a search engine only gets the age check, stay out. No drink's name leaks before that check.
    for (const address of ['/sign-in', '/sign-up', '/find-my-drink/dn-negroni', '/find-my-drink/bottle/JPR_001', '/nope']) assert.match((await page(address)).robots, /noindex/, address)
    assert.doesNotMatch((await page('/find-my-drink/dn-negroni')).html, /<title>[^<]*Negroni|(?:title|description|alt)" content="[^"]*Negroni/i)

    // The picture people see when a link is shared.
    const picture = await fetch(origin + new URL((await page('/')).og('image')).pathname)
    assert.deepEqual([picture.status, picture.headers.get('content-type')], [200, 'image/png'])
    const data = JSON.parse(/<script type="application\/ld\+json">(.*?)<\/script>/.exec((await page('/')).html)[1])
    assert.deepEqual([data['@type'], data.name, data.url], ['WebSite', 'Socifer', SITE + '/'])
    assert.equal((await fetch(origin + new URL(data.publisher.logo).pathname)).status, 200)
    console.log('seo-check: PASS')
  } finally { server.kill() }
})().catch(error => { console.log(error.message); process.exitCode = 1 })
