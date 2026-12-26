'use client'

import { useState } from 'react'
import { KINDS, type Bottle } from '../../catalogue/bottle'
import { PRICE_LABEL } from '../../party-planner/model'
import { capitalize } from '../recipe'
import { BottleCard } from './bottle-card'
import styles from '../finder.module.css'

export default function Catalogue({ bottles, under }: { bottles: Bottle[] | null; under: boolean }) {
  const [kind, setKind] = useState('')
  const [query, setQuery] = useState('')
  const [limited, setLimited] = useState(under)
  const [count, setCount] = useState(24)
  const needle = query.trim().toLowerCase()
  const matches = bottles?.filter(b => (!limited || b.pricePaise < 150000) && (!kind || b.kind === kind) &&
    (b.brand + ' ' + b.name).toLowerCase().includes(needle)).sort((a,b) => a.pricePaise - b.pricePaise)
  return <section className={styles.finder}>
    <h1>Explore bottles</h1>
    <p>{PRICE_LABEL}, lowest first. Shops may differ. Socifer doesn’t sell or deliver alcohol.</p>
    {!matches ? <p>Prices aren’t loading right now. <a href="/find-my-drink?mode=bottles">Try again</a></p> : <>
      <input type="search" className="sf-input" placeholder="Search by brand or bottle" aria-label="Search by brand or bottle" value={query} onChange={e => { setQuery(e.target.value); setCount(24) }} />
      <div className={styles.guideChoices}>
        {['', ...KINDS.filter(k => bottles?.some(b => b.kind === k))].map(k =>
          <button key={k} type="button" className={styles.filter} aria-pressed={kind === k} onClick={() => { setKind(k); setCount(24) }}>{k ? capitalize(k) : 'All'}</button>)}
      </div>
      <label className="sf-choice"><input type="checkbox" checked={limited} onChange={e => { setLimited(e.target.checked); setCount(24) }} />Under ₹1,500 per bottle</label>
      <p role="status">{matches.length ? `${matches.length} ${matches.length === 1 ? 'bottle' : 'bottles'}` : 'No matches. Try another category or clear the price limit.'}</p>
      <ul className={styles.bottleGrid}>{matches.slice(0,count).map(bottle => <BottleCard key={bottle.id} bottle={bottle} />)}</ul>
      {matches.length > count && <button type="button" className={styles.secondary} onClick={() => setCount(count + 24)}>Show more bottles</button>}
    </>}
  </section>
}
