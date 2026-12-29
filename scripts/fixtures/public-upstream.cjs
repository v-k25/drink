// Preloaded into a built site (NODE_OPTIONS=--require): the catalogue and recipes from the fixtures, no reviews, and nothing else.
const fields = { baseSpirit: 'base_spirit', alcoholType: 'alcohol_type', ingredientDetails: 'ingredient_details', recipeYield: 'recipe_yield', preparationMethod: 'preparation_method', prepTimeMin: 'prep_time_min', iceType: 'ice_type', hasCaffeine: 'has_caffeine', sourceName: 'source_name', sourceUrl: 'source_url', sourceRetrievedAt: 'source_retrieved_at', contentOrigin: 'content_origin', imageUrl: 'image_url', imageAlt: 'image_alt' }
const drinks = require('./guided-discovery/recipes.json').map(r => Object.fromEntries(Object.entries({ status: 'published', editorial_ready: true, recipe_quality_issues: [], ...r }).map(([key, value]) => [fields[key] || key, value])))
const packs = require('./catalogue.json').map(p => ({ id: p.id, category: p.category, name: p.name, brand: p.brand, size_ml: p.sizeMl, price_paise: p.pricePaise, flavour: p.flavour, abv: p.abv, taste: p.taste }))
const rows = { '/rest/v1/catalogue': packs, '/rest/v1/drinks': drinks, '/rest/v1/reviews': [] }
global.fetch = async (url, init = {}) => {
  const found = rows[new URL(typeof url === 'string' ? url : url.url).pathname]
  if (!found || (init.method ?? 'GET') !== 'GET') throw new Error('unexpected request')
  return new Response(JSON.stringify(found), { status: 200, headers: { 'content-type': 'application/json', 'content-range': found.length ? `0-${found.length - 1}/${found.length}` : '*/0' } })
}
