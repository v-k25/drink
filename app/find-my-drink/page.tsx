import type { Metadata } from 'next'
import { eligibilityAccepted } from '../../server/age-gate'
import { readCatalogue } from '../../server/catalogue'
import { loadRecipes } from '../../server/recipes'
import Catalogue from './components/catalogue'
import { Saved } from './components/saved'
import Gate from './gate'
import Browse from './components/browse'
import Finder from './components/finder'
import Guided from './components/guided'
import Shell from './components/shell'
import { TASTES, parseDiscovery, discoveryHref } from './discovery'
import { parseSip } from './sip'
import { searchBottles } from './bottles'
import { buildListingData, type ListingFilters } from './listing'
import { toBottles, type Bottle } from '../catalogue/bottle'
import styles from './finder.module.css'

export async function generateMetadata({ searchParams }: { searchParams: Promise<SearchParams> }): Promise<Metadata> {
  const mode = first((await searchParams).mode)
  if (mode === 'saved') return { title: 'Saved drinks | Socifer', robots: { index: false } }
  if (mode === 'bottles') return { title: 'Explore bottles | Socifer', description: 'Compare estimated Jaipur prices by brand, size and category.' }
  if (mode === 'browse') return { title: 'Cocktail and mocktail recipes | Socifer', description: 'Search by ingredient or drink, filter recipes and follow the steps.' }
  return {
    title: 'Find a Drink by taste and budget in Jaipur | Socifer',
    description: 'Answer five quick questions and get up to five bottles that fit your taste and budget, with estimated Jaipur prices.',
  }
}

type SearchParams = { [key: string]: string | string[] | undefined }

const first = (value: string | string[] | undefined): string | undefined => (Array.isArray(value) ? value[0] : value)

function parseInput(params: SearchParams): { filters: ListingFilters; cursor: { name: string; id: string } | null } {
  const q = (first(params.q) ?? '').slice(0, 120)
  const legacyTypes = (Array.isArray(params.type) ? params.type : params.type !== undefined ? [params.type] : [])
    .filter(type => typeof type === 'string' && type.length > 0 && type.length <= 60)
    .slice(0, 12)
  const types = legacyTypes.filter(type => type !== 'mocktail')
  const rawDrink = first(params.drink)
  const drinkType = rawDrink === 'cocktail' || rawDrink === 'mocktail' ? rawDrink : legacyTypes.includes('mocktail') && types.length === 0 ? 'mocktail' : 'all'
  const rawMethod = first(params.method)
  const method = rawMethod && ['shake', 'stir', 'blend', 'build', 'batch', 'hot'].includes(rawMethod) ? rawMethod as ListingFilters['method'] : null
  const rawMax = first(params.max)
  const maxIngredients = rawMax === '3' ? 3 : rawMax === '5' ? 5 : null
  const rawTastes = (first(params.taste) ?? '').slice(0, 100).split(',')
  const tastes = TASTES.filter(taste => rawTastes.includes(taste))
  const picks = (first(params.pick) ?? '').split(',').filter(id => /^[A-Za-z0-9._~-]{1,200}$/.test(id)).slice(0, 3)
  let cursor: { name: string; id: string } | null = null
  const rawCursor = first(params.cursor)
  if (rawCursor !== undefined) {
    try {
      const decoded = decodeURIComponent(rawCursor)
      const separator = decoded.lastIndexOf('::')
      if (separator > 0 && separator < decoded.length - 2) {
        const name = decoded.slice(0, separator)
        const id = decoded.slice(separator + 2)
        if (name && id) cursor = { name, id }
      }
    } catch { cursor = null }
  }
  return { filters: { q, types, drinkType, method, maxIngredients, tastes, picks, unlisted: first(params.unlisted) === '1' }, cursor }
}

async function readBottles(): Promise<Bottle[] | null> {
  try { return toBottles(await readCatalogue()) } catch { return null }
}

// Gate first (both list and detail); the eligible-only listing renders after.
export default async function FindMyDrinkPage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const eligible = await eligibilityAccepted()
  if (!eligible) return <Gate />
  const params = await searchParams
  const mode = first(params.mode)
  if (mode === 'bottles') {
    const [bottles, recipes] = await Promise.all([readBottles(), loadRecipes()])
    // The recipes are only for reviewing one from here, so the page works without them.
    const rows = recipes.state === 'ok' ? recipes.data.map(({ id, name, imageUrl, imageAlt, baseSpirit, alcoholType }) => ({ id, name, imageUrl, imageAlt, baseSpirit, alcoholType })) : []
    return <Shell current="bottles"><Catalogue bottles={bottles} recipes={rows} initial={{ query: (first(params.q) ?? '').slice(0, 120), kind: first(params.kind) ?? '', flavour: first(params.flavour) ?? '', strength: first(params.strength) ?? '', upTo: first(params.upto) ?? '' }} /></Shell>
  }
  if (mode === 'saved') {
    const [recipes, bottles] = await Promise.all([loadRecipes(), readBottles()])
    const rows = recipes.state === 'ok' ? recipes.data.map(({ id, name, imageUrl, imageAlt, baseSpirit }) => ({ id, name, imageUrl, imageAlt, baseSpirit })) : null
    return <Shell current="saved"><Saved rows={rows} bottles={bottles} /></Shell>
  }
  const { filters, cursor } = parseInput(params)
  const discovery = parseDiscovery(params)
  // Find a Drink is bottles only, so it doesn't wait for the recipes. Without the bottles, it says so.
  if (discovery.mode === 'entry' || discovery.mode === 'guided') {
    const bottles = await readBottles()
    return <Shell>{bottles?.length ? <Finder bottles={bottles} initial={parseSip(params)} /> : <div className={styles.finder}>
      <h1>Find a Drink</h1>
      <p>Bottle prices aren’t loading right now. <a href="/find-my-drink">Try again</a>, or <a href="/find-my-drink?mode=browse">browse the recipes</a>.</p>
    </div>}</Shell>
  }
  const [outcome, bottles] = await Promise.all([loadRecipes(), discovery.mode === 'random' || (filters.q && !cursor) ? readBottles() : null])
  if (discovery.mode === 'random' && outcome.state === 'ok' && outcome.data.length > 0) {
    return <Shell><Guided key={discoveryHref(discovery)} rows={outcome.data} bottles={bottles} initial={discovery} /></Shell>
  }
  const data = outcome.state === 'ok' ? buildListingData(outcome.data, filters, cursor) : null
  return <Browse eligibleRows={outcome.state === 'ok' ? outcome.data : []} state={outcome.state} data={data} filters={filters} cursor={cursor} bottles={bottles && filters.q ? searchBottles(bottles, filters.q).items : []} />
}
