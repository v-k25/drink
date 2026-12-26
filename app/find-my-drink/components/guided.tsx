'use client'

import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import Link from 'next/link'
import { BottlePicture } from '../../catalogue/bottle-picture'
import type { Bottle } from '../../catalogue/bottle'
import { formatMoney } from '../../party-planner/model'
import { discoveryHref, parseDiscovery, recommendationPool, reviewedDiscovery, type DiscoveryState } from '../discovery'
import { flavourLabel, kindLabel, sizeLabel } from '../bottles'
import { pickRecipeIds, safeResultsHref, type RecipeRow } from '../recipe'
import { ArrowLeftIcon } from '../../icons'
import RecipeCard from './recipe-card'
import styles from '../finder.module.css'

// Surprise me (mode=random): one bottle at random, or a cocktail or mocktail recipe. No repeats until you start again.
type Kind = 'bottle' | 'cocktail' | 'mocktail'
const drinkLabels: Record<Kind, string> = { bottle: 'Bottle', cocktail: 'Cocktail', mocktail: 'Mocktail' }

function RandomPick({ kind, ids, draw, requested, onPick, show, href, view }: {
  kind: Kind; ids: string[]; draw: (seen: ReadonlySet<string>) => string | undefined
  requested: string | null; onPick: (id: string) => void; show: (id: string) => ReactNode; href: (id: string) => string; view: string
}) {
  const [current, setCurrent] = useState<string | null>(ids.includes(requested ?? '') ? requested : null)
  const [ready, setReady] = useState(false)
  const [exhausted, setExhausted] = useState(false)
  const [blocked, setBlocked] = useState(false)
  const seen = useRef(new Set<string>())
  const initialized = useRef(false)
  const key = 'socifer-surprise-v1:' + kind
  const remember = () => { try { sessionStorage.setItem(key,JSON.stringify([...seen.current])) } catch { setBlocked(true) } }
  function choose(restart = false) {
    if (restart) seen.current.clear()
    const id = draw(seen.current)
    if (!id) { setExhausted(true); return }
    seen.current.add(id)
    setCurrent(id)
    setExhausted(seen.current.size >= ids.length)
    onPick(id)
    remember()
  }
  useEffect(() => {
    if (initialized.current) return
    initialized.current = true
    try {
      const stored: unknown = JSON.parse(sessionStorage.getItem(key) ?? '[]')
      if (Array.isArray(stored)) seen.current = new Set(stored.filter((id): id is string => typeof id === 'string' && ids.includes(id)))
    } catch { setBlocked(true) }
    if (current) {
      seen.current.add(current)
      remember()
      setExhausted(seen.current.size >= ids.length)
    } else choose()
    setReady(true)
  }, [])
  const noun = kind === 'bottle' ? 'bottle' : kind + ' recipe'
  return <section className={styles.guideRandom} aria-label={kind === 'bottle' ? 'Random bottle' : 'Random recipe'}>
    <p className={styles.hint} role="status">{!ids.length ? `No ${noun}s are available for Surprise me.` : ids.length === 1 ? `This is the only ${noun}.` : exhausted ? `You’ve seen all ${ids.length} ${kind}s.` : 'No repeats until you start again.'}</p>
    {current && show(current)}
    <div className={styles.randomActions}>
      {current && <Link className={styles.primary} href={href(current)}>{view}</Link>}
      {ready && ids.length > 0 && <button className={styles.secondary} type="button" onClick={() => choose(exhausted)}>{exhausted ? 'Start again' : 'Pick for me'}</button>}
    </div>
    {blocked && <p className={styles.hint}>Browser storage is off. Repeats are only avoided while this screen stays open.</p>}
  </section>
}

// The kind of drink is drawn first, so gin and rum come up as often as whisky, which is over a third of the catalogue.
function drawBottle(bottles: readonly Bottle[], seen: ReadonlySet<string>): string | undefined {
  const left = bottles.filter(bottle => !seen.has(bottle.id))
  const any = <T,>(list: readonly T[]) => list[Math.floor(Math.random() * list.length)]
  const kind = any([...new Set(left.map(bottle => bottle.kind))])
  return any(left.filter(bottle => bottle.kind === kind))?.id
}

function BottlePick({ bottle }: { bottle: Bottle }) {
  return <article className={styles.bottleHero}>
    <BottlePicture bottle={bottle} className={styles.bottleLarge} />
    <div>
      <p className={styles.typeLine}>{kindLabel(bottle.kind)}</p>
      <h2>{bottle.name}</h2>
      <p className={styles.bottleCost}>{formatMoney(bottle.pricePaise).replace(/\.00$/, '')}</p>
      <p className={styles.hint}>{flavourLabel(bottle.flavour, bottle.kind)} · {sizeLabel(bottle.sizeMl)} · {bottle.abv}% alcohol</p>
    </div>
  </article>
}

export default function Guided({ rows, bottles, initial }: { rows: RecipeRow[]; bottles: Bottle[] | null; initial: DiscoveryState }) {
  const [view, setView] = useState(initial)
  const [arrived, setArrived] = useState(false)
  const heading = useRef<HTMLHeadingElement>(null)
  const returnTo = discoveryHref(view)
  function navigate(next: DiscoveryState, replace = false) {
    setView(next)
    if (replace) window.history.replaceState(null,'',discoveryHref(next))
    else window.history.pushState(null,'',discoveryHref(next))
  }
  // Also on arrival: on Back, Next reuses the page as it first loaded, so `initial` can miss the last pick. The address has it.
  useLayoutEffect(() => {
    const back = () => {
      const params = new URLSearchParams(window.location.search)
      const input = Object.fromEntries([...new Set(params.keys())].map(key => [key, params.getAll(key)]))
      setView(parseDiscovery(input))
    }
    back()
    setArrived(true)
    window.addEventListener('popstate',back)
    return () => window.removeEventListener('popstate',back)
  }, [])
  useEffect(() => { heading.current?.focus() }, [])

  // No recipe type in the address means a bottle.
  const current: Kind = view.randomType ?? 'bottle'
  const pool = view.randomType ? recommendationPool(rows,view.randomType) : []
  const ids = view.randomType ? pool.map(row => row.id) : (bottles ?? []).map(bottle => bottle.id)
  function show(id: string) {
    const bottle = bottles?.find(item => item.id === id), row = pool.find(item => item.id === id)
    if (!row) return bottle ? <BottlePick bottle={bottle} /> : null
    const review = reviewedDiscovery(row)
    return <><RecipeCard row={row} returnTo={returnTo} asHeading reviewedBase={review?.primaryBase} showType={false} />{review?.pathNote && current === 'mocktail' && <p className={styles.hint}>{review.pathNote}</p>}</>
  }
  return <div className={styles.guide}>
    <noscript><p className={styles.notice}>Surprise me needs JavaScript. <a href="/find-my-drink?mode=browse">Browse all</a> works without it.</p></noscript>
    <div className={styles.guideBack}><Link className={styles.backLink} href={discoveryHref({ ...view, mode: 'guided', stage: 'results', pick: null })}><ArrowLeftIcon size={18} />Back to Find a Drink</Link></div>
    {view.mode === 'random' && <section className={styles.guideSetup}>
      <h1 ref={heading} tabIndex={-1}>Surprise me</h1>
      <fieldset className={styles.guideFieldset}><legend>What would you like?</legend><div className={styles.guideChoices}>{(['bottle','cocktail','mocktail'] as const).map(kind => <button type="button" className={styles.filter} aria-pressed={current === kind} key={kind} onClick={() => { if (current !== kind) navigate({...view,randomType:kind === 'bottle' ? null : kind,pick:null}) }}>{drinkLabels[kind]}</button>)}</div></fieldset>
      {current === 'bottle' && !bottles && <p>Bottles aren’t loading right now. Try a cocktail or mocktail.</p>}
      {arrived && (current !== 'bottle' || bottles) && <RandomPick key={current} kind={current} ids={ids} requested={view.pick} onPick={pick => navigate({...view,pick},true)}
        draw={seen => current === 'bottle' ? drawBottle(bottles!,seen) : pickRecipeIds(ids,seen,Math.random,1)[0]}
        view={current === 'bottle' ? 'View bottle' : 'View recipe'}
        href={id => current === 'bottle' ? `/find-my-drink/bottle/${encodeURIComponent(id)}` : `/find-my-drink/${encodeURIComponent(id)}?from=${encodeURIComponent(safeResultsHref(returnTo))}`}
        show={show} />}
    </section>}
  </div>
}
