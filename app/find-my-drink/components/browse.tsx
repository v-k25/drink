import Link from 'next/link'
import FilterSheet, { FilterChoice } from './filter-sheet'
import Discovery from './discovery'
import Pantry from './pantry'
import { NothingPublished, Unavailable } from './states'
import Shell from './shell'
import { SearchIcon } from './icons'
import { ArrowLeftIcon, ArrowRightIcon, CloseIcon } from '../../icons'
import { capitalize, type RecipeRow } from '../recipe'
import type { Bottle } from '../../catalogue/bottle'
import { BottleCard } from './bottle-card'
import type { ListingData, ListingFilters } from '../listing'
import styles from '../finder.module.css'

function hrefWith(filters: ListingFilters, overrides: Partial<ListingFilters> = {}, cursor?: { name: string; id: string } | null): string {
  const selected = { ...filters, ...overrides }
  const search = new URLSearchParams({ mode: 'browse' })
  if (selected.q) search.set('q', selected.q)
  if (selected.drinkType !== 'all') search.set('drink', selected.drinkType)
  for (const type of selected.types) search.append('type', type)
  if (selected.method) search.set('method', selected.method)
  if (selected.maxIngredients !== null) search.set('max', String(selected.maxIngredients))
  if (selected.tastes?.length) search.set('taste', selected.tastes.join(','))
  if (selected.unlisted) search.set('unlisted', '1')
  if (Object.keys(overrides).length === 0 && selected.picks?.length) search.set('pick', selected.picks.join(','))
  if (cursor) search.set('cursor', `${cursor.name}::${cursor.id}`)
  return `/find-my-drink${search.size ? `?${search.toString()}` : ''}`
}

export default function Browse({ state, data, filters, cursor, eligibleRows, bottles }: {
  bottles: Bottle[] // the bottles that match the search
  eligibleRows: RecipeRow[]; state: 'ok' | 'not-ready' | 'unavailable'; data: ListingData | null; filters: ListingFilters; cursor: { name: string; id: string } | null
}) {
  const hasLibrary = state === 'ok' && data !== null && data.eligibleTotal > 0
  const returnTo = hrefWith(filters, {}, cursor)
  const tastes = filters.tastes ?? []
  const bottleSearch = '/find-my-drink?mode=bottles&q=' + encodeURIComponent(filters.q)
  const activeCount = tastes.length + Number(Boolean(filters.q)) + Number(filters.drinkType !== 'all') + filters.types.length + Number(Boolean(filters.method)) + Number(filters.maxIngredients !== null)
  const facets = data && <div className={styles.facetContent}>
    <div className={styles.facetGroup} role="group" aria-label="Base spirit"><p className={styles.chipLabel}>Base spirit</p><div className={styles.categoryStrip}>{data.spiritChips.map(chip => { const active = filters.types.includes(chip.name); return <FilterChoice key={chip.name} href={hrefWith(filters, { types: active ? filters.types.filter(type => type !== chip.name) : [...filters.types, chip.name] })} className={active ? styles.filterActive : styles.filter} current={active}>{capitalize(chip.name)} ({chip.count})</FilterChoice> })}</div></div>
    <div className={styles.facetGroup} role="group" aria-label="Taste"><p className={styles.chipLabel}>Taste</p><div className={styles.categoryStrip}>{data.tasteChips.map(chip => { const active = tastes.includes(chip.name); return <FilterChoice key={chip.name} href={hrefWith(filters, { tastes: active ? tastes.filter(taste => taste !== chip.name) : [...tastes, chip.name] })} className={active ? styles.filterActive : styles.filter} current={active}>{capitalize(chip.name)} ({chip.count})</FilterChoice> })}</div></div>
    {data.methodChips.length > 0 && <div className={styles.facetGroup} role="group" aria-label="Method"><p className={styles.chipLabel}>Method</p><div className={styles.categoryStrip}>{data.methodChips.map(chip => <FilterChoice key={chip.name} href={hrefWith(filters, { method: filters.method === chip.name ? null : chip.name })} className={filters.method === chip.name ? styles.filterActive : styles.filter} current={filters.method === chip.name}>{capitalize(chip.name)} ({chip.count})</FilterChoice>)}</div></div>}
    <div className={styles.facetGroup} role="group" aria-label="Max ingredients"><p className={styles.chipLabel}>Max ingredients</p><div className={styles.categoryStrip}>{data.maxChips.map(chip => <FilterChoice key={chip.value} href={hrefWith(filters, { maxIngredients: filters.maxIngredients === chip.value ? null : chip.value })} className={filters.maxIngredients === chip.value ? styles.filterActive : styles.filter} current={filters.maxIngredients === chip.value}>Up to {chip.value} ({chip.count})</FilterChoice>)}</div></div>
  </div>
  return <Shell current="recipes">
    <div className={styles.listingHead}>
      <Link className={styles.backLink} href="/find-my-drink"><ArrowLeftIcon size={18} />All ways to find a drink</Link>
      <h1>{hasLibrary && data ? `All ${data.eligibleTotal} recipes` : 'All recipes'}</h1>
    </div>
    {state === 'unavailable' && <div className={styles.listingState}><div className={styles.card}><Unavailable /></div></div>}
    {(state === 'not-ready' || (state === 'ok' && data?.eligibleTotal === 0)) && <div className={styles.listingState}><div className={styles.card}><NothingPublished /></div></div>}
    {hasLibrary && data && <div className={styles.listing}>
      <>
        <section className={styles.discoveryControls} aria-label="Search and browse recipes">
          <form method="get" action="/find-my-drink" className={styles.searchForm} role="search">
            <input type="hidden" name="mode" value="browse" />
            {filters.drinkType !== 'all' && <input type="hidden" name="drink" value={filters.drinkType} />}{filters.types.map(type => <input key={type} type="hidden" name="type" value={type} />)}{tastes.length > 0 && <input type="hidden" name="taste" value={tastes.join(',')} />}{filters.method && <input type="hidden" name="method" value={filters.method} />}{filters.maxIngredients !== null && <input type="hidden" name="max" value={String(filters.maxIngredients)} />}
            <label className={styles.srOnly} htmlFor="recipe-search">Search by name or ingredient</label><div className={styles.searchField}><SearchIcon /><input id="recipe-search" type="search" name="q" defaultValue={filters.q} placeholder="Search by name or ingredient" /><button type="submit" className={styles.searchSubmit}><span className={styles.srOnly}>Search</span><ArrowRightIcon size={20} /></button></div>
          </form>
          <nav className={styles.typeControl} aria-label="Drink type">{data.typeChips.map(chip => <FilterChoice key={chip.value} href={hrefWith(filters, { drinkType: chip.value })} className={filters.drinkType === chip.value ? styles.typeActive : styles.typeOption} current={filters.drinkType === chip.value}>{chip.value === 'all' ? 'All' : chip.value === 'mocktail' ? 'Mocktails' : 'Cocktails'} <span className={styles.count} aria-hidden="true">{chip.count}</span><span className={styles.srOnly}>({chip.count})</span></FilterChoice>)}</nav>
        </section>
        {activeCount > 0 && <div className={styles.activeFilters} aria-label="Active filters">{filters.q && <FilterChoice className={styles.filterActive} href={hrefWith(filters, { q: '' })}>Search: {filters.q}<CloseIcon size={16} /></FilterChoice>}{filters.drinkType !== 'all' && <FilterChoice className={styles.filterActive} href={hrefWith(filters, { drinkType: 'all' })}>{filters.drinkType === 'mocktail' ? 'Mocktails' : 'Cocktails'}<CloseIcon size={16} /></FilterChoice>}{filters.types.map(type => <FilterChoice key={type} className={styles.filterActive} href={hrefWith(filters, { types: filters.types.filter(value => value !== type) })}>{capitalize(type)}<CloseIcon size={16} /></FilterChoice>)}{tastes.map(taste => <FilterChoice key={taste} className={styles.filterActive} href={hrefWith(filters, { tastes: tastes.filter(value => value !== taste) })}>{capitalize(taste)}<CloseIcon size={16} /></FilterChoice>)}{filters.method && <FilterChoice className={styles.filterActive} href={hrefWith(filters, { method: null })}>{capitalize(filters.method)}<CloseIcon size={16} /></FilterChoice>}{filters.maxIngredients !== null && <FilterChoice className={styles.filterActive} href={hrefWith(filters, { maxIngredients: null })}>Up to {filters.maxIngredients} ingredients<CloseIcon size={16} /></FilterChoice>}{activeCount > 0 && <FilterChoice className={styles.resetFilters} href="/find-my-drink?mode=browse">Clear all</FilterChoice>}</div>}
        <aside className={styles.filterPanel} aria-label="Recipe refinement"><FilterSheet count={activeCount} resultCount={data.total}>{facets}</FilterSheet>{facets}</aside>
        <div className={styles.resultsPanel}>
          <Pantry eligibleRows={eligibleRows} matchingRows={data.matchingRows} returnTo={returnTo} />
          <div id="ordinary-results"><p className={styles.statusLine} role="status" aria-live="polite" aria-atomic="true">{data.total} {data.total === 1 ? 'recipe' : 'recipes'}{data.close && data.total > 0 ? ' with a similar spelling' : ''}</p>
          {/* The search box covers bottles too: a link when recipes match, the bottles themselves when none do. */}
          {bottles.length > 0 && data.total > 0 && <Link className={styles.bottleHits} href={bottleSearch}>{bottles.length} {bottles.length === 1 ? 'bottle' : 'bottles'} for “{filters.q}” <ArrowRightIcon size={18} /></Link>}
          {bottles.length > 0 && data.total === 0 && <section className={styles.kindGroup} aria-labelledby="bottle-hits">
            <div className={styles.kindHead}><h2 id="bottle-hits">Bottles</h2>{bottles.length > 3 && <Link href={bottleSearch}>See all {bottles.length}</Link>}</div>
            <ul className={styles.bottleGrid}>{bottles.slice(0, 3).map(bottle => <BottleCard key={bottle.id} bottle={bottle} />)}</ul>
          </section>}
          {data.hidden > 0 && !cursor && <p className={styles.hint}><Link href={hrefWith(filters, { unlisted: true })}>Show {data.hidden} more</Link> that {data.hidden === 1 ? 'needs' : 'need'} a liqueur or vermouth we don’t list.</p>}
          {data.total === 0 ? <div className={styles.stateCard}><h2>{bottles.length ? 'No recipes with that name' : 'No matches just yet'}</h2><p>Try fewer filters or another word.</p><Link className={styles.primary} href="/find-my-drink?mode=browse">Clear all</Link></div> : <Discovery key={returnTo} pool={data.matchingRows} initial={data.recommendations} pageRows={data.pageRows} query={filters.q} returnTo={returnTo} />}
          {data.nextCursor && <Link className={styles.moreButton} href={hrefWith(filters, {}, data.nextCursor)}>Next recipes ({data.total - data.shownTotal} more)</Link>}{cursor && <Link className={styles.backLink} href={hrefWith(filters)}>Back to first matches</Link>}</div>
        </div>
      </>
    </div>}
  </Shell>
}
