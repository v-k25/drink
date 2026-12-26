'use client'

import { useLayoutEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { KINDS, type Bottle, type Kind } from '../../catalogue/bottle'
import { PRICE_LABEL } from '../../party-planner/model'
import { STRENGTH_LABELS, countFlavours, countPrices, countStrengths, flavourLabel, kindLabel, priceRangeOf, searchBottles, strengthOf } from '../bottles'
import { BottleCard } from './bottle-card'
import styles from '../finder.module.css'

const PREVIEW = 3 // bottles per kind before See all

export type BottleView = { query: string; kind: string; flavour: string; strength: string; price: string }

// Values from the address are used only if the catalogue has them.
function known(view: BottleView, bottles: readonly Bottle[]): BottleView {
  const ofKind = bottles.filter(b => b.kind === view.kind)
  return {
    query: view.query, kind: ofKind.length ? view.kind : '',
    flavour: ofKind.some(b => b.flavour === view.flavour) ? view.flavour : '',
    strength: ofKind.some(b => strengthOf(b) === view.strength) ? view.strength : '',
    price: countPrices(ofKind).some(range => range.key === view.price) ? view.price : '',
  }
}

export default function Catalogue({ bottles, initial }: { bottles: Bottle[] | null; initial: BottleView }) {
  const [view, setView] = useState(() => known(initial, bottles ?? []))
  const { query, kind, flavour, strength, price } = view
  const [count, setCount] = useState(24)
  const status = useRef<HTMLParagraphElement>(null)
  // The address keeps the search and filters, so Back and shared links return to the same list. On Back, Next reuses the page as
  // it first loaded, so `initial` can be out of date: the address is right.
  useLayoutEffect(() => {
    const p = new URLSearchParams(window.location.search), get = (key: string) => p.get(key) ?? ''
    setView(known({ query: get('q').slice(0, 120), kind: get('kind'), flavour: get('flavour'), strength: get('strength'), price: get('price') }, bottles ?? []))
  }, [bottles])
  function update(patch: Partial<BottleView>) {
    const next = { ...view, ...patch }
    setView(next)
    setCount(24)
    const p = new URLSearchParams({ mode: 'bottles' })
    for (const [key, value] of [['q', next.query.trim()], ['kind', next.kind], ['flavour', next.flavour], ['strength', next.strength], ['price', next.price]]) if (value) p.set(key, value)
    window.history.replaceState(null, '', '/find-my-drink?' + p.toString())
  }
  const needle = query.trim()
  const result = bottles && searchBottles(bottles, query)
  const found = result?.items.filter(b => !kind || b.kind === kind).sort((a,b) => a.pricePaise - b.pricePaise)
  // Price, flavour, and strength for beer, once a kind is picked. A picked value stays listed even when the search leaves none of it.
  const ofKind = kind ? bottles?.filter(b => b.kind === kind) ?? [] : []
  // `pick` replaces one of the picked values, so every count says what choosing that value would show.
  const show = (pick: { flavour?: string; strength?: string; price?: string } = {}) => {
    const want = { flavour, strength, price, ...pick }
    return found?.filter(b => (!want.flavour || b.flavour === want.flavour) && (!want.strength || strengthOf(b) === want.strength) && (!want.price || priceRangeOf(b) === want.price)) ?? []
  }
  const flavours = countFlavours(ofKind).map(item => ({ ...item, count: show({ flavour: item.flavour }).length }))
  const strengths = countStrengths(ofKind).map(item => ({ ...item, count: show({ strength: item.strength }).length }))
  const prices = countPrices(ofKind).map(item => ({ ...item, count: show({ price: item.key }).length }))
  const matches = found && show()
  const pickKind = (next: string) => update({ kind: next, flavour: '', strength: '', price: '' })
  // One group per kind of drink until someone picks a kind or searches; then one plain list.
  const groups = !kind && !needle && matches ? KINDS.map(k => [k, matches.filter(b => b.kind === k)] as const).filter(([, list]) => list.length) : null
  return <section className={styles.finder}>
    <h1>Explore bottles</h1>
    <p>{PRICE_LABEL}, lowest first. Shops may differ. Socifer doesn’t sell or deliver alcohol.</p>
    {!matches ? <p>Prices aren’t loading right now. <a href="/find-my-drink?mode=bottles">Try again</a></p> : <>
      <input type="search" className="sf-input" placeholder="Search by brand or bottle" aria-label="Search by brand or bottle" value={query} onChange={e => update({ query: e.target.value })} />
      <div className={styles.guideChoices}>
        {['', ...KINDS.filter(k => bottles?.some(b => b.kind === k))].map(k =>
          <button key={k} type="button" className={styles.filter} aria-pressed={kind === k} onClick={() => pickKind(k)}>{k ? kindLabel(k as Kind) : 'All'}</button>)}
      </div>
      {kind && (flavours.length > 1 || prices.length > 1) && <div className={styles.bottleTools}>
        {prices.length > 1 && <label className={styles.sortLabel}>Price
          <select value={price} onChange={e => update({ price: e.target.value })}>
            <option value="">Any</option>
            {prices.map(item => <option key={item.key} value={item.key}>{item.label} ({item.count})</option>)}
          </select>
        </label>}
        {flavours.length > 1 && <label className={styles.sortLabel}>Flavour
          <select value={flavour} onChange={e => update({ flavour: e.target.value })}>
            <option value="">Any</option>
            {flavours.map(item => <option key={item.flavour} value={item.flavour}>{flavourLabel(item.flavour, ofKind[0].kind)} ({item.count})</option>)}
          </select>
        </label>}
        {strengths.length > 1 && <label className={styles.sortLabel}>Strength
          <select value={strength} onChange={e => update({ strength: e.target.value })}>
            <option value="">Any</option>
            {strengths.map(item => <option key={item.strength} value={item.strength}>{STRENGTH_LABELS[item.strength]} ({item.count})</option>)}
          </select>
        </label>}
      </div>}
      <p role="status" ref={status} tabIndex={-1}>{matches.length ? `${matches.length} ${matches.length === 1 ? 'bottle' : 'bottles'}${result?.close ? ' with a similar spelling' : ''}` : 'No matches. Try another category or clear a filter.'}</p>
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
