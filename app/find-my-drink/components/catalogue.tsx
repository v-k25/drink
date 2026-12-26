'use client'

import { useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { KINDS, type Bottle, type Kind } from '../../catalogue/bottle'
import { PRICE_LABEL } from '../../party-planner/model'
import { STRENGTH_LABELS, countFlavours, countStrengths, flavourLabel, kindLabel, searchBottles, strengthOf } from '../bottles'
import { BottleCard } from './bottle-card'
import styles from '../finder.module.css'

const PREVIEW = 3 // bottles per kind before See all

export type BottleView = { query: string; kind: string; flavour: string; strength: string; under: boolean }

export default function Catalogue({ bottles, initial }: { bottles: Bottle[] | null; initial: BottleView }) {
  // Values from the address are used only if the catalogue has them.
  const startKind = bottles?.some(b => b.kind === initial.kind) ? initial.kind : ''
  const [kind, setKind] = useState(startKind)
  const [query, setQuery] = useState(initial.query)
  const [limited, setLimited] = useState(initial.under)
  const [flavour, setFlavour] = useState(bottles?.some(b => b.kind === startKind && b.flavour === initial.flavour) ? initial.flavour : '')
  const [strength, setStrength] = useState(bottles?.some(b => b.kind === startKind && strengthOf(b) === initial.strength) ? initial.strength : '')
  const [count, setCount] = useState(24)
  const status = useRef<HTMLParagraphElement>(null)
  // The address keeps the search and filters, so Back and shared links return to the same list.
  useEffect(() => {
    const p = new URLSearchParams({ mode: 'bottles' })
    if (query.trim()) p.set('q', query.trim())
    if (kind) p.set('kind', kind)
    if (flavour) p.set('flavour', flavour)
    if (strength) p.set('strength', strength)
    if (limited) p.set('under', '1500')
    window.history.replaceState(null, '', '/find-my-drink?' + p.toString())
  }, [query, kind, flavour, strength, limited])
  const needle = query.trim()
  const result = bottles && searchBottles(bottles, query)
  const found = result?.items.filter(b => (!limited || b.pricePaise < 150000) && (!kind || b.kind === kind)).sort((a,b) => a.pricePaise - b.pricePaise)
  // Flavour, and strength for beer, once a kind is picked. A picked value stays listed even when the search leaves none of it.
  const ofKind = kind ? bottles?.filter(b => b.kind === kind) ?? [] : []
  const flavours = countFlavours(ofKind).map(item => ({ ...item, count: found?.filter(b => b.flavour === item.flavour && (!strength || strengthOf(b) === strength)).length ?? 0 }))
  const strengths = countStrengths(ofKind).map(item => ({ ...item, count: found?.filter(b => strengthOf(b) === item.strength && (!flavour || b.flavour === flavour)).length ?? 0 }))
  const matches = found?.filter(b => (!flavour || b.flavour === flavour) && (!strength || strengthOf(b) === strength))
  const pickKind = (next: string) => { setKind(next); setFlavour(''); setStrength(''); setCount(24) }
  // One group per kind of drink until someone picks a kind or searches; then one plain list.
  const groups = !kind && !needle && matches ? KINDS.map(k => [k, matches.filter(b => b.kind === k)] as const).filter(([, list]) => list.length) : null
  return <section className={styles.finder}>
    <h1>Explore bottles</h1>
    <p>{PRICE_LABEL}, lowest first. Shops may differ. Socifer doesn’t sell or deliver alcohol.</p>
    {!matches ? <p>Prices aren’t loading right now. <a href="/find-my-drink?mode=bottles">Try again</a></p> : <>
      <input type="search" className="sf-input" placeholder="Search by brand or bottle" aria-label="Search by brand or bottle" value={query} onChange={e => { setQuery(e.target.value); setCount(24) }} />
      <div className={styles.guideChoices}>
        {['', ...KINDS.filter(k => bottles?.some(b => b.kind === k))].map(k =>
          <button key={k} type="button" className={styles.filter} aria-pressed={kind === k} onClick={() => pickKind(k)}>{k ? kindLabel(k as Kind) : 'All'}</button>)}
      </div>
      {kind && (flavours.length > 1 || strengths.length > 1) && <div className={styles.bottleTools}>
        {flavours.length > 1 && <label className={styles.sortLabel}>Flavour
          <select value={flavour} onChange={e => { setFlavour(e.target.value); setCount(24) }}>
            <option value="">Any</option>
            {flavours.map(item => <option key={item.flavour} value={item.flavour}>{flavourLabel(item.flavour, ofKind[0].kind)} ({item.count})</option>)}
          </select>
        </label>}
        {strengths.length > 1 && <label className={styles.sortLabel}>Strength
          <select value={strength} onChange={e => { setStrength(e.target.value); setCount(24) }}>
            <option value="">Any</option>
            {strengths.map(item => <option key={item.strength} value={item.strength}>{STRENGTH_LABELS[item.strength]} ({item.count})</option>)}
          </select>
        </label>}
      </div>}
      <label className="sf-choice"><input type="checkbox" checked={limited} onChange={e => { setLimited(e.target.checked); setCount(24) }} />Under ₹1,500 per bottle</label>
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
