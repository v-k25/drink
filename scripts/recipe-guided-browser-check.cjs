// Find a Drink and Surprise me, fixture-only production check (recipes and scripts/fixtures/catalogue.json). Run after pnpm build, with the existing
// PLAYWRIGHT_MODULE and PLAYWRIGHT_CHROMIUM_EXECUTABLE environment settings.
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const os = require('node:os')
const { spawn } = require('node:child_process')
// Next saves reads in .next/cache by URL and headers, so a new key each run starts from an empty cache.
const run = '-' + Date.now()
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright')

async function main() {
  const root = path.resolve(__dirname, '..')
  const fixture = require('./fixtures/guided-discovery/recipes.json')
  const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'socifer-guided-'))
  const input = path.join(temp, 'recipes.json')
  const rejected = path.join(temp, 'rejected.txt')
  const preload = path.join(temp, 'upstream.cjs')
  const output = path.join(root, 'output/playwright/finder-guided')
  fs.mkdirSync(output, { recursive: true })
  fs.writeFileSync(input, JSON.stringify(fixture))
  function mockUpstream() {
    const fs = require('node:fs')
    const fields = {baseSpirit:'base_spirit',alcoholType:'alcohol_type',ingredientDetails:'ingredient_details',recipeYield:'recipe_yield',preparationMethod:'preparation_method',prepTimeMin:'prep_time_min',iceType:'ice_type',hasCaffeine:'has_caffeine',sourceName:'source_name',sourceUrl:'source_url',sourceRetrievedAt:'source_retrieved_at',contentOrigin:'content_origin',imageUrl:'image_url',imageAlt:'image_alt'}
    global.fetch = async (url,init={}) => {
      const u = new URL(typeof url === 'string' ? url : url.url)
      if (u.origin === 'https://ojptrukzildmkilwponx.supabase.co' && u.pathname === '/rest/v1/drinks' && (!init.method || init.method === 'GET')) {
        let rows = JSON.parse(fs.readFileSync(process.env.SOCIFER_TEST_RECIPES,'utf8')).map(r=>Object.fromEntries(Object.entries({status:'published',editorial_ready:true,recipe_quality_issues:[],...r}).map(([key,value])=>[fields[key]||key,value])))
        for (const [key,value] of u.searchParams) {
          if (key === 'id' && value.startsWith('eq.')) rows = rows.filter(r=>r.id===value.slice(3))
          if (key === 'id' && value.startsWith('neq.')) rows = rows.filter(r=>r.id!==value.slice(4))
          if ((key === 'base_spirit' || key === 'alcohol_type') && value.startsWith('eq.')) rows = rows.filter(r=>r[key]===value.slice(3))
        }
        // 203, not 200: Next saves only 200s, and this check changes the recipes while the server runs.
        return new Response(JSON.stringify(rows),{status:203,headers:{'content-type':'application/json','content-range':rows.length?'0-'+(rows.length-1)+'/'+rows.length:'*/0'}})
      }
      if (u.origin === 'https://ojptrukzildmkilwponx.supabase.co' && u.pathname === '/rest/v1/catalogue' && (!init.method || init.method === 'GET')) {
        const all = require(process.env.SOCIFER_TEST_CATALOGUE).map(p=>({id:p.id,category:p.category,name:p.name,brand:p.brand,size_ml:p.sizeMl,price_paise:p.pricePaise,flavour:p.flavour,abv:p.abv,taste:p.taste})).sort((a,b)=>a.id<b.id?-1:a.id>b.id?1:0)
        return new Response(JSON.stringify(all),{status:200,headers:{'content-type':'application/json','content-range':'0-'+(all.length-1)+'/'+all.length}})
      }
      // No reviews here: scripts/reviews-browser-check.cjs covers them.
      if (u.origin === 'https://ojptrukzildmkilwponx.supabase.co' && u.pathname === '/rest/v1/reviews' && (!init.method || init.method === 'GET')) return new Response('[]',{status:200,headers:{'content-type':'application/json','content-range':'*/0'}})
      fs.appendFileSync(process.env.SOCIFER_TEST_REJECTED,u.origin+u.pathname+' '+(init.method||'GET')+'\n')
      throw Error('Unexpected upstream request')
    }
  }
  fs.writeFileSync(preload, '(' + mockUpstream.toString() + ')()')
  const origin = 'http://127.0.0.1:3146'
  const server = spawn(process.execPath,['node_modules/next/dist/bin/next','start','--hostname','127.0.0.1','--port','3146'],{
    cwd:root,env:{...process.env,NODE_OPTIONS:'--require='+preload,SOCIFER_TEST_RECIPES:input,SOCIFER_TEST_REJECTED:rejected,SOCIFER_TEST_CATALOGUE:path.join(root,'scripts/fixtures/catalogue.json'),SUPABASE_URL:'https://ojptrukzildmkilwponx.supabase.co',SUPABASE_ANON_KEY:'test-only' + run,SUPABASE_SECRET_KEY:'sb_secret_test-only' + run},stdio:'ignore',
  })
  let browser
  try {
    let ready=false
    for(let n=0;n<60;n++){try{await fetch(origin);ready=true;break}catch{await new Promise(r=>setTimeout(r,250))}}
    assert.ok(ready,'production server ready')
    browser=await chromium.launch({headless:true,executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE})
    const context=await browser.newContext({viewport:{width:390,height:844},reducedMotion:'reduce'})
    await context.addCookies([{name:'allcheers_eligible',value:'1',url:origin}])
    await context.route('**/*',route=>new URL(route.request().url()).origin===origin?route.continue():route.abort())
    const page=await context.newPage(), errors=[]
    page.on('pageerror',error=>errors.push(error.message))
    async function layout(label) {
      assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),label+' overflow')
      const small=await page.locator('main button, main a, main summary').evaluateAll(nodes=>nodes.filter(n=>{const card=getComputedStyle(n,'::after').position==='absolute'&&n.closest('article, li');const r=(card||n).getBoundingClientRect();return r.width>0&&r.height>0&&r.height<43.5}).map(n=>n.textContent.trim()))
      assert.deepEqual(small,[],label+' targets')
    }
    // Find a Drink, the owner's "Find My Sip" flowchart: vibe, drink type, taste profile, budget, optional keywords, Search, top 5.
    const asks=async text=>{await page.getByRole('heading',{level:2,name:text,exact:true}).waitFor();await page.waitForTimeout(50)}
    const options=()=>page.locator('main [class*="howChoices"] button').allTextContents()
    const pick=label=>page.locator('main [class*="howChoices"]').getByRole('button',{name:label,exact:true}).click()
    const keyword=label=>page.locator('main [class*="guideChoices"]').getByRole('button',{name:label,exact:true})
    const param=key=>new URL(page.url()).searchParams.get(key)
    const cards=page.locator('main li'), title=page.locator('main h1'), search=page.getByRole('button',{name:'Show my picks',exact:true})
    const top5=()=>title.filter({hasText:'Your top 5'}).waitFor()
    const prices=async()=>(await cards.locator('b').allTextContents()).map(text=>Number(text.replace(/ for .*/,'').replace(/[^\d.]/g,'')))
    const TASTES=['Strong','Mild','Smooth','Crisp','Rich','Balanced']
    await page.goto(origin+'/find-my-drink')
    await page.getByRole('heading',{name:'Find a Drink',level:1}).waitFor()
    await page.waitForTimeout(1500) // let the answers hydrate before clicking
    await asks('Choose your vibe')
    await page.getByText('Step 1 of 5',{exact:true}).waitFor({state:'attached'})
    assert.deepEqual(await options(),['Chill Scenes','House Party','Golden Hour','Night Out','Date Night'])
    await pick('Golden Hour')
    await asks('Choose your drink type')
    assert.ok(await page.evaluate(()=>document.activeElement?.id==='question-title'&&scrollY===0),'focus moves to the new question')
    assert.deepEqual(await options(),['Beer','Rum','Whisky','Vodka','Gin','Wine','Brandy','Tequila','Ready to drink'])
    assert.doesNotMatch(await page.locator('main').innerText(),/cocktail|mocktail/i,'bottles only')
    assert.ok(await page.getByRole('button',{name:'Next',exact:true}).evaluate(button=>button.getBoundingClientRect().bottom<=innerHeight),'all nine types and Next fit one phone screen')
    // One or more drink types, then Next. None picked says so.
    const next=page.getByRole('button',{name:'Next',exact:true}), pressed=()=>page.locator('main [class*="howChoices"] button[aria-pressed="true"]').allTextContents()
    await next.click()
    await page.getByText('Pick at least one.',{exact:true}).waitFor()
    await pick('Gin')
    await pick('Beer')
    assert.deepEqual(await pressed(),['Beer','Gin'])
    await pick('Beer')
    assert.deepEqual(await pressed(),['Gin'],'a second tap takes it off')
    await next.click()
    await asks('Select a taste profile')
    assert.deepEqual(await options(),TASTES)
    await pick('Crisp')
    await asks('Enter your budget')
    // The slider runs from ₹250 to ₹2,000+; any amount can be typed, and one that can't work says so.
    const amount=page.getByRole('textbox',{name:'Budget',exact:true}), slider=page.getByRole('slider',{name:'Budget slider'})
    assert.equal(await amount.inputValue(),'1,000')
    await page.getByRole('button',{name:'Lower',exact:true}).click()
    assert.equal(await amount.inputValue(),'750')
    await slider.press('Home')
    assert.equal(await amount.inputValue(),'250')
    await amount.fill('0')
    await next.click()
    await page.getByText('Enter an amount from ₹1 to ₹1,00,000.',{exact:true}).waitFor()
    await slider.press('End')
    assert.equal(await amount.inputValue(),'2,000')
    assert.equal(await slider.getAttribute('aria-valuetext'),'₹2,000 or more','the top is ₹2,000+')
    await next.click()
    // Sensory keywords are optional: Skip is already chosen, and both ways go through Search.
    await asks('Any sensory keywords?')
    assert.deepEqual(await page.locator('main [class*="guideChoices"] button').allTextContents(),['Skip','Sweet','Bold','Smoky','Fruity','Spicy'])
    assert.equal(await keyword('Skip').getAttribute('aria-pressed'),'true')
    await keyword('Fruity').click()
    assert.equal(await keyword('Skip').getAttribute('aria-pressed'),'false')
    await keyword('Skip').click()
    assert.equal(await keyword('Fruity').getAttribute('aria-pressed'),'false','Skip clears the keywords')
    await search.click()
    await top5()
    for(const [key,value]of [['vibe','golden'],['drink','gin'],['taste','crisp'],['budget','2000'],['note','']])assert.equal(param(key),value,'url '+key)
    assert.equal(await cards.count(),5)
    for(const text of await cards.allTextContents())assert.match(text,/₹\d,\d{3}CrispGolden Hour$/,'price and match reason: '+text)
    const ginPrices=await prices()
    assert.deepEqual(ginPrices,[...ginPrices].sort((a,b)=>a-b),'price low to high')
    assert.ok(ginPrices.at(-1)>2000,'₹2,000+ has no upper limit')

    // Back is one step at a time. Changing the drink keeps every other answer, and the tastes offered never change.
    await page.goBack()
    await asks('Any sensory keywords?')
    await page.goForward()
    await top5()
    await page.getByRole('button',{name:'Change drink type: Gin',exact:true}).click()
    await asks('Choose your drink type')
    assert.deepEqual(await pressed(),['Gin'],'the last answer is still on')
    await pick('Gin')
    await pick('Whisky')
    await next.click()
    await top5()
    assert.deepEqual([param('vibe'),param('drink'),param('taste'),param('budget')],['golden','whisky','crisp','2000'])
    await page.getByText('No exact match. The closest:',{exact:true}).waitFor()
    await page.getByText('Why these bottles?').press('Enter')
    await page.getByText(/We compare bottle prices/).waitFor()
    await page.getByText('Why these bottles?').press('Enter')
    assert.match(await cards.first().textContent(),/Not crisp/,'no whiskey is crisp, and the card says so')
    await page.getByRole('button',{name:'Change taste profile: Crisp',exact:true}).click()
    await asks('Select a taste profile')
    assert.deepEqual(await options(),TASTES)
    await page.getByRole('button',{name:'Back',exact:true}).click()
    await asks('Choose your drink type')
    await page.goBack()
    await asks('Select a taste profile')
    await pick('Rich')
    await top5()
    for(const text of await cards.allTextContents())assert.match(text,/Rich \(bold\)/,'the sheet’s own word')

    // Enter works in place of Next and Search.
    await page.getByRole('button',{name:/^Change budget: /}).click()
    await asks('Enter your budget')
    await amount.fill('1500')
    await page.keyboard.press('Enter')
    await top5()
    assert.equal(param('budget'),'1500')
    for(const price of await prices())assert.ok(price<=1500,'inside the budget')
    await page.getByRole('button',{name:'Change sensory keywords: No keywords',exact:true}).click()
    await asks('Any sensory keywords?')
    await keyword('Smoky').click()
    await keyword('Sweet').click()
    await search.press('Enter')
    await top5()
    assert.equal(param('note'),'sweet,smoky')
    await page.reload()
    await top5()
    const names=await cards.locator('strong').allTextContents()
    await cards.first().getByRole('link').click()
    await page.waitForURL(/\/bottle\//)
    await page.goBack()
    await top5()
    assert.deepEqual(await cards.locator('strong').allTextContents(),names,'Back from a bottle keeps the five')

    // Several drink types: both are in the five, each card names its drink, and a type with nothing that fits is named.
    await page.goto(origin+'/find-my-drink?mode=guided&vibe=golden&drink=gin&taste=crisp&budget=2000&note=')
    await top5()
    await page.waitForTimeout(1000)
    await page.getByRole('button',{name:'Change drink type: Gin',exact:true}).click()
    await asks('Choose your drink type')
    await pick('Beer')
    await next.click()
    await top5()
    assert.equal(param('drink'),'beer,gin')
    const both=await cards.allTextContents()
    assert.ok(both.filter(text=>/Crisp beer/.test(text)).length>=2&&both.filter(text=>/Crisp gin/.test(text)).length>=2,'beer and gin share the five')
    await page.getByRole('button',{name:'Change drink type: Beer, Gin',exact:true}).waitFor()
    await page.goto(origin+'/find-my-drink?mode=guided&vibe=chill&drink=whisky,gin&taste=smooth&budget=1000&note=')
    await page.getByText('No gin fits',{exact:true}).waitFor()

    // The other types: wine and ready to drink share the five, and tequila has one bottle, so the page doesn't promise five.
    await page.goto(origin+'/find-my-drink?mode=guided&vibe=house&drink=wine,rtd&taste=balanced&budget=2000&note=')
    await top5()
    const others=await cards.allTextContents()
    assert.ok(others.filter(text=>/Balanced \(light\) wine/.test(text)).length>=2&&others.filter(text=>/Balanced \(light\) ready to drink/.test(text)).length>=2,'wine and ready to drink share the five')
    await page.goto(origin+'/find-my-drink?mode=guided&vibe=date&drink=tequila&taste=smooth&budget=2000&note=')
    await title.filter({hasText:'Your top pick'}).waitFor()
    assert.equal(await cards.count(),1)
    // Many types become a count, and no result links to a cocktail. A link with only Cocktail asks for the drink type.
    await page.goto(origin+'/find-my-drink?mode=guided&vibe=golden&drink=beer,rum,whisky,vodka,gin,wine,brandy,tequila,rtd&taste=crisp&budget=2000&note=')
    await top5()
    await page.getByRole('button',{name:'Change drink type: 9 drink types',exact:true}).waitFor()
    assert.ok((await cards.locator('strong a').evaluateAll(links=>links.map(a=>a.getAttribute('href')))).every(href=>/^\/find-my-drink\/bottle\//.test(href)),'bottles only')
    await page.goto(origin+'/find-my-drink?mode=guided&vibe=night&drink=cocktail&taste=smooth&budget=1500&note=fruity')
    await asks('Choose your drink type')

    // Nothing in the budget: say so and show the nearest, each with how far over it is.
    await page.goto(origin+'/find-my-drink?mode=guided&vibe=chill&drink=gin&taste=crisp&budget=100&note=')
    await page.getByText('No exact match. The closest:',{exact:true}).waitFor()
    await page.getByText('Why these bottles?').press('Enter')
    await page.getByText(/We compare bottle prices/).waitFor()
    await page.getByText('Why these bottles?').press('Enter')
    assert.equal(await cards.count(),5)
    for(const text of await cards.allTextContents())assert.match(text,/₹[\d,]+ over$/)
    await page.waitForTimeout(1000)
    await page.getByRole('button',{name:'Start again',exact:true}).click()
    await asks('Choose your vibe')
    assert.equal(param('drink'),null)
    // Links from the old quiz still open, on the first step they don't answer.
    await page.goto(origin+'/find-my-drink?mode=guided&drink=cocktail&taste=herbal,citrusy&feel=light&budget=b2&serve=neat&spirit=gin')
    await asks('Choose your vibe')

    // Surprise me starts with a bottle, never repeats one, and Back from its page shows the same bottle.
    await page.goto(origin+'/find-my-drink?mode=random')
    const randomBottle=page.getByRole('region',{name:'Random bottle'}), drawn=new Set()
    for(let i=0;i<12;i++){
      const name=await randomBottle.locator('h2').textContent(), id=new URL(page.url()).searchParams.get('pick')
      assert.ok(id&&!drawn.has(id),'a new bottle each time: '+name)
      drawn.add(id)
      if(i<11){await page.getByRole('button',{name:'Pick for me',exact:true}).click();await page.waitForFunction(old=>new URL(location.href).searchParams.get('pick')!==old,id)}
    }
    const lastBottle=await randomBottle.locator('h2').textContent()
    await page.getByRole('link',{name:'View bottle',exact:true}).click()
    await page.waitForURL(/\/bottle\//)
    assert.equal(await page.locator('h1').textContent(),lastBottle)
    await page.goBack()
    await randomBottle.locator('h2').waitFor()
    assert.equal(await randomBottle.locator('h2').textContent(),lastBottle,'Back keeps the bottle')
    await page.evaluate(()=>sessionStorage.clear())
    await page.goto(origin+'/find-my-drink?mode=random&randomDrink=mocktail&drink=cocktail&base=gin&q=no-such-recipe&pick=dn-negroni')
    const seen=new Set(), unresolved=['mm-blood-orange-mocktail','mm-fig-mocktail','mm-quick-cranberry-mocktail','mm-vodka-mocktail']
    for(let i=0;i<11;i++){
      const article=page.getByRole('region',{name:'Random recipe'}).locator('article')
      await article.waitFor()
      const id=(await article.getAttribute('id')).slice(7)
      assert.ok(id.startsWith('mm-')&&!unresolved.includes(id)&&!seen.has(id),'reviewed type-only draw without repeat')
      seen.add(id)
      if(i<10)await page.getByRole('button',{name:'Pick for me',exact:true}).click()
    }
    await page.getByRole('button',{name:'Start again',exact:true}).click()
    assert.equal(await page.getByRole('region',{name:'Random recipe'}).locator('article').count(),1)
    await page.getByRole('link',{name:/Back to Find a Drink/}).click()
    await page.getByRole('heading',{name:'Find a Drink',level:1}).waitFor()

    const screens={vibe:'',drink:'?mode=guided&vibe=chill',taste:'?mode=guided&vibe=chill&drink=beer',budget:'?mode=guided&vibe=chill&drink=whisky&taste=smooth',
      notes:'?mode=guided&vibe=chill&drink=whisky&taste=smooth&budget=2000',results:'?mode=guided&vibe=date&drink=whisky&taste=smooth&budget=2000&note=smoky',closest:'?mode=guided&vibe=chill&drink=vodka&taste=balanced&budget=500&note=',several:'?mode=guided&vibe=golden&drink=beer,gin,wine&taste=crisp&budget=2000&note=',ready:'?mode=guided&vibe=house&drink=wine,rtd&taste=balanced&budget=500&note=smoky',one:'?mode=guided&vibe=date&drink=tequila&taste=crisp&budget=2000&note='}
    for(const width of [320,390,768,1440]){
      await page.setViewportSize({width,height:844})
      for(const [name,url]of Object.entries(screens)){
        await page.goto(origin+'/find-my-drink'+url)
        await page.locator('h1').waitFor()
        await layout(name+' '+width)
        if(width!==768)await page.screenshot({path:path.join(output,name+'-'+width+'.png'),fullPage:true})
      }
    }
    for(const width of [390,1440]){
      await page.setViewportSize({width,height:500})
      for(const name of ['drink','budget','results','ready']){
        await page.goto(origin+'/find-my-drink'+screens[name])
        await page.locator('h1').waitFor()
        await page.evaluate(()=>document.documentElement.style.fontSize='200%')
        await layout('expanded text '+name+' '+width)
        await page.screenshot({path:path.join(output,'text-200-'+name+'-'+width+'.png'),fullPage:true})
        await page.evaluate(()=>document.documentElement.style.fontSize='')
      }
    }
    fs.writeFileSync(input,JSON.stringify(fixture.filter(r=>r.id==='dn-mimosa')))
    await page.goto(origin+'/find-my-drink?mode=random&randomDrink=mocktail')
    await page.getByText('No mocktail recipes are available for Surprise me.',{exact:true}).waitFor()
    await page.goto(origin+'/find-my-drink?mode=random&randomDrink=cocktail')
    await page.getByText('This is the only cocktail recipe.',{exact:true}).waitFor()
    await page.getByRole('region',{name:'Random recipe'}).getByRole('link',{name:'Mimosa'}).waitFor()
    fs.writeFileSync(input,JSON.stringify([{...fixture[0],status:'draft'}]))
    await page.goto(origin+'/find-my-drink?mode=browse')
    await page.getByText('Recipes are temporarily unavailable',{exact:true}).waitFor()
    await page.goto(origin+'/find-my-drink') // bottles only, so it works without the recipes
    await asks('Choose your vibe')
    fs.writeFileSync(input,JSON.stringify(fixture))

    const blocked=await browser.newContext({viewport:{width:390,height:844}})
    await blocked.addCookies([{name:'allcheers_eligible',value:'1',url:origin}])
    await blocked.addInitScript(()=>Object.defineProperty(window,'sessionStorage',{get(){throw Error('blocked')}}))
    await blocked.route('**/*',route=>new URL(route.request().url()).origin===origin?route.continue():route.abort())
    const blockedPage=await blocked.newPage()
    blockedPage.on('pageerror',e=>errors.push(e.message))
    await blockedPage.goto(origin+'/find-my-drink?mode=random&randomDrink=mocktail')
    await blockedPage.getByRole('region',{name:'Random recipe'}).locator('article').waitFor()
    await blockedPage.getByRole('button',{name:'Pick for me'}).click()
    await blocked.close()
    const nojs=await browser.newContext({javaScriptEnabled:false,viewport:{width:390,height:844}})
    await nojs.addCookies([{name:'allcheers_eligible',value:'1',url:origin}])
    await nojs.route('**/*',route=>new URL(route.request().url()).origin===origin?route.continue():route.abort())
    const plain=await nojs.newPage()
    await plain.goto(origin+'/find-my-drink')
    await plain.getByRole('link',{name:'Browse all recipes',exact:true}).click()
    await plain.getByLabel('Search by name or ingredient').fill('grapefruit')
    await plain.getByRole('button',{name:'Search',exact:true}).click()
    const plainCards=await plain.locator('article').allTextContents() // names render in capitals; read the source text
    const grapefruitNames=fixture.filter(r=>/grapefruit/i.test(r.name)||r.ingredients.some(i=>/grapefruit/i.test(i))).map(r=>r.name)
    assert.ok(plainCards.length>0&&plainCards.every(t=>grapefruitNames.some(name=>t.includes(name))))
    await nojs.close()
    await context.clearCookies()
    await page.goto(origin+'/find-my-drink?mode=random&randomDrink=mocktail')
    assert.equal(await page.getByRole('heading',{name:'Surprise me'}).count(),0,'eligibility gate')
    assert.deepEqual(errors,[],'no page errors')
    assert.ok(!fs.existsSync(rejected),'fixture rejects unexpected requests and all writes')
    console.log('PASS: Find a Drink (the five steps with the flowchart options, several drink types, slider and own amount, Skip, Search and Enter, top 5 with price and reason, nine bottle types and no cocktails, closest matches, Back, old links), detail return, random, gate, invalid, no-JS, storage; four widths, 200% text. Screenshots: '+output)
  } finally {
    await browser?.close()
    server.kill()
    server.unref()
    for(const file of [input,preload,rejected])if(fs.existsSync(file))fs.unlinkSync(file)
    fs.rmdirSync(temp)
  }
}
main().catch(error=>{console.error(error);process.exitCode=1})
