'use client'

import { useLayoutEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { KINDS, type Bottle, type Kind } from '../../catalogue/bottle'
import { PRICE_LABEL } from '../../party-planner/model'
import { PriceSlider } from '../../price-slider'
import { priceStops } from '../../price-stops'
import { Sheet, useSheet } from '../../sheet'
import { CloseIcon } from '../../icons'
import { FilterIcon } from './icons'
import { STRENGTH_LABELS, countFlavours, countStrengths, flavourLabel, kindLabel, searchBottles, strengthOf, type Strength } from '../bottles'
import { ReviewADrink, type ReviewRecipe } from '../../reviews/review-form'
import { BottleCard } from './bottle-card'
import styles from '../finder.module.css'

const PREVIEW = 3 // bottles per kind before See all

export type BottleView = { query: string; kind: string; flavour: string; strength: string; upTo: string } // upTo: the most to pay for one, in rupees

// Values from the address are used only if the catalogue has them.
function known(view: BottleView, bottles: readonly Bottle[]): BottleView {
  const ofKind = bottles.filter(b => b.kind === view.kind)
  return {
    query: view.query, kind: ofKind.length ? view.kind : '',
    flavour: ofKind.some(b => b.flavour === view.flavour) ? view.flavour : '',
    strength: ofKind.some(b => strengthOf(b) === view.strength) ? view.strength : '',
    upTo: ofKind.length && /^[1-9]\d{0,5}$/.test(view.upTo) ? view.upTo : '',
  }
}

export default function Catalogue({ bottles, recipes, initial }: { bottles: Bottle[] | null; recipes: ReviewRecipe[]; initial: BottleView }) {
  const [view, setView] = useState(() => known(initial, bottles ?? []))
  const { query, kind, flavour, strength, upTo } = view
  const [count, setCount] = useState(24)
  const status = useRef<HTMLParagraphElement>(null)
  // The address keeps the search and filters, so Back and shared links return to the same list. On Back, Next reuses the page as
  // it first loaded, so `initial` can be out of date: the address is right.
  useLayoutEffect(() => {
    const p = new URLSearchParams(window.location.search), get = (key: string) => p.get(key) ?? ''
    setView(known({ query: get('q').slice(0, 120), kind: get('kind'), flavour: get('flavour'), strength: get('strength'), upTo: get('upto') }, bottles ?? []))
  }, [bottles])
  function update(patch: Partial<BottleView>) {
    const next = { ...view, ...patch }
    setView(next)
    setCount(24)
    const p = new URLSearchParams({ mode: 'bottles' })
    for (const [key, value] of [['q', next.query.trim()], ['kind', next.kind], ['flavour', next.flavour], ['strength', next.strength], ['upto', next.upTo]]) if (value) p.set(key, value)
    window.history.replaceState(null, '', '/find-my-drink?' + p.toString())
  }
  const categories = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    const strip = categories.current
    const selected = strip?.querySelector<HTMLElement>('[aria-pressed="true"]')
    if (strip && selected && strip.scrollWidth > strip.clientWidth) {
      strip.scrollLeft = selected.offsetLeft - (strip.clientWidth - selected.offsetWidth) / 2
    }
  }, [kind])
  const needle = query.trim()
  const result = bottles && searchBottles(bottles, query)
  const found = result?.items.filter(b => !kind || b.kind === kind).sort((a,b) => a.pricePaise - b.pricePaise)
  // Price, flavour, and strength for beer, once a kind is picked. A picked value stays listed even when the search leaves none of it.
  const ofKind = kind ? bottles?.filter(b => b.kind === kind) ?? [] : []
  // `pick` replaces one of the picked values, so every count says what choosing that value would show.
  const show = (pick: { flavour?: string; strength?: string } = {}) => {
    const want = { flavour, strength, ...pick }
    return found?.filter(b => (!want.flavour || b.flavour === want.flavour) && (!want.strength || strengthOf(b) === want.strength) && (!upTo || b.pricePaise <= Number(upTo) * 100)) ?? []
  }
  const flavours = countFlavours(ofKind).map(item => ({ ...item, count: show({ flavour: item.flavour }).length }))
  const strengths = countStrengths(ofKind).map(item => ({ ...item, count: show({ strength: item.strength }).length }))
  const stops = priceStops(ofKind.map(b => b.pricePaise)), top = stops.at(-1) ?? 0
  const sheet = useSheet()
  const picked: [string, Partial<BottleView>][] = []
  if (upTo) picked.push([`Up to ₹${Number(upTo).toLocaleString('en-IN')}`, { upTo: '' }])
  if (flavour) picked.push([flavourLabel(flavour, kind as Kind), { flavour: '' }])
  if (strength) picked.push([STRENGTH_LABELS[strength as Strength], { strength: '' }])
  const matches = found && show()
  const pickKind = (next: string) => update({ kind: next, flavour: '', strength: '', upTo: '' })
  // One group per kind of drink until someone picks a kind or searches; then one plain list.
  const groups = !kind && !needle && matches ? KINDS.map(k => [k, matches.filter(b => b.kind === k)] as const).filter(([, list]) => list.length) : null
  return <section className={`${styles.finder} ${styles.catalogue}`}>
    <div className={styles.titleRow}><h1>Bottles</h1>{bottles && <ReviewADrink bottles={bottles} recipes={recipes} />}</div>
    <p className={styles.priceNote}>{PRICE_LABEL}. Shops may differ. Socifer doesn’t sell or deliver alcohol.</p>
    {!matches ? <p>Prices aren’t loading right now. <a href="/find-my-drink?mode=bottles">Try again</a></p> : <>
      <input type="search" className="sf-input" placeholder="Search by brand or bottle" aria-label="Search by brand or bottle" value={query} onChange={e => update({ query: e.target.value })} />
      <div ref={categories} role="group" aria-label="Bottle category" className={`${styles.guideChoices} ${styles.kindRow}`}>
        {['', ...KINDS.filter(k => bottles?.some(b => b.kind === k))].map(k =>
          <button key={k} type="button" className={styles.filter} aria-pressed={kind === k} onClick={() => pickKind(k)}>{k ? kindLabel(k as Kind) : 'All'}</button>)}
      </div>
      {kind && (flavours.length > 1 || stops.length > 1) && <div className={styles.bottleTools}>
        <button type="button" className={styles.filter} aria-haspopup="dialog" onClick={() => sheet.show(true)}><FilterIcon />Filters{picked.length ? ` · ${picked.length}` : ''}</button>
        {picked.map(([label, clear]) => <button type="button" key={label} className={styles.filterActive} onClick={() => update(clear)}>{label}<CloseIcon size={16} /><span className={styles.srOnly}> Remove</span></button>)}
      </div>}
      {sheet.open && <Sheet title={`${kindLabel(kind as Kind)} filters`} onClose={sheet.close} footer={<>
        <button type="button" className={styles.secondary} disabled={!picked.length} onClick={() => update({ flavour: '', strength: '', upTo: '' })}>Clear</button>
        <button type="button" className={styles.primary} onClick={sheet.close}>Show {matches?.length} {matches?.length === 1 ? 'bottle' : 'bottles'}</button>
      </>}>
        {stops.length > 1 && <PriceSlider id="bottle-price" label="Price" prefix="Up to" stops={stops} value={upTo || String(top)} onChange={value => update({ upTo: Number(value) >= top ? '' : value })}>{matches?.length} {matches?.length === 1 ? 'bottle' : 'bottles'}</PriceSlider>}
        {strengths.length > 1 && <fieldset className={styles.sheetGroup}><legend>Strength</legend><div className={styles.guideChoices}>
          {strengths.map(item => <button type="button" key={item.strength} className={styles.filter} aria-pressed={strength === item.strength} onClick={() => update({ strength: strength === item.strength ? '' : item.strength })}>{STRENGTH_LABELS[item.strength]} <span className={styles.count}>{item.count}</span></button>)}
        </div></fieldset>}
        {flavours.length > 1 && <fieldset className={styles.sheetGroup}><legend>Flavour</legend><div className={styles.guideChoices}>
          {flavours.map(item => <button type="button" key={item.flavour} className={styles.filter} aria-pressed={flavour === item.flavour} onClick={() => update({ flavour: flavour === item.flavour ? '' : item.flavour })}>{flavourLabel(item.flavour, ofKind[0].kind)} <span className={styles.count}>{item.count}</span></button>)}
        </div></fieldset>}
      </Sheet>}
      <p role="status" ref={status} tabIndex={-1}><span>{matches.length ? `${matches.length} ${matches.length === 1 ? 'bottle' : 'bottles'}${result?.close ? ' with a similar spelling' : ''}` : 'No matches. Try another category or clear a filter.'}</span>{matches.length > 0 && (groups ? ' · Lowest first by category' : ' · Lowest price first')}</p>
      {!matches.length && <button type="button" className={styles.secondary} onClick={() => { update({ query: '', kind: '', flavour: '', strength: '', upTo: '' }); status.current?.focus() }}>Clear search and filters</button>}
      {!matches.length && needle && <p><Link href={'/find-my-drink?mode=browse&q=' + encodeURIComponent(needle)}>Search recipes for “{needle}”</Link></p>}
      {groups ? groups.map(([k, list]) => <section key={k} className={styles.kindGroup} aria-labelledby={'kind-' + k}>
        <div className={styles.kindHead}>
          <h2 id={'kind-' + k}>{kindLabel(k)}</h2>
          {list.length > PREVIEW && <button type="button" onClick={() => { pickKind(k); status.current?.focus() }}>See all {list.length}<span className={styles.srOnly}> {kindLabel(k).toLowerCase()}</span></button>}
        </div>
        <ul className={styles.bottleGrid}>{list.slice(0, PREVIEW).map(bottle => <BottleCard key={bottle.id} bottle={bottle} />)}</ul>
      </section>) : matches.length > 0 && <>
        <ul className={styles.bottleGrid}>{matches.slice(0, count).map(bottle => <BottleCard key={bottle.id} bottle={bottle} />)}</ul>
        {matches.length > count && <button type="button" className={styles.secondary} onClick={() => setCount(count + 24)}>Show more bottles</button>}
      </>}
    </>}
  </section>
}
