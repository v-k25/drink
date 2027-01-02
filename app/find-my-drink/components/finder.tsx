'use client'

import { useEffect, useLayoutEffect, useMemo, useRef, useState, type FormEvent, type ReactNode } from 'react'
import Link from 'next/link'
import type { Bottle } from '../../catalogue/bottle'
import {
  ArrowLeftIcon, BoltIcon, ChillIcon, DropIcon, FeatherIcon, HeartIcon, MoonIcon, PartyIcon, ScalesIcon, SnowIcon, SunsetIcon, WaveIcon,
} from '../../icons'
import { PRICE_LABEL } from '../../party-planner/model'
import { PriceSlider } from '../../price-slider'
import { inStock, toggleChip } from '../../party-planner/list'
import { capitalize } from '../recipe'
import {
  BUDGETS, KEYWORD_KEYS, MAX_BUDGET, NO_ANSWERS, NO_LIMIT, START_BUDGET, STEPS, TASTE_KEYS, VIBES, VIBE_KEYS, budgetLabel, drinkLabel, itemsFor,
  nextStep, parseSip, recommend, sipHref, type Answers, type Drink, type Keyword, type Step, type Taste, type Vibe,
} from '../sip'
import { BottleCard } from './bottle-card'
import styles from '../finder.module.css'

// Find a Drink: the owner's "Find My Sip" flowchart, one step at a time, then the top 5. The options and the sorting are in sip.ts.
// Answers live in the address and every question is a step in the browser's history, so Back goes to the question before.

const VIBE_ICONS: Record<Vibe, ReactNode> = { chill: <ChillIcon size={26} />, house: <PartyIcon size={26} />, golden: <SunsetIcon size={26} />, night: <MoonIcon size={26} />, date: <HeartIcon size={26} /> }
const TASTE_ICONS: Record<Taste, ReactNode> = { strong: <BoltIcon size={26} />, mild: <FeatherIcon size={26} />, smooth: <WaveIcon size={26} />, crisp: <SnowIcon size={26} />, rich: <DropIcon size={26} />, balanced: <ScalesIcon size={26} /> }

function Choices<T extends string>({ list, label, picture, chosen, onPick, three = false }: { list: readonly T[]; label: (value: T) => string; picture: (value: T) => ReactNode; chosen: readonly (T | null)[]; onPick: (value: T) => void; three?: boolean }) {
  return <div className={`${styles.howChoices} ${three ? styles.three : ''}`.trim()}>{list.map(value => <button type="button" key={value} className={styles.choiceCard} aria-pressed={chosen.includes(value)} onClick={() => onPick(value)}>{picture(value)}<b>{label(value)}</b></button>)}</div>
}

export default function Finder({ bottles, initial }: { bottles: Bottle[]; initial: { answers: Answers; step: Step | null } }) {
  const [view, setView] = useState(initial)
  const [amount, setAmount] = useState(String(START_BUDGET))
  const [amountError, setAmountError] = useState(false)
  // Drink types wait here until Next, and keywords until Search. No keyword is Skip.
  const [picked, setPicked] = useState<Drink[]>([])
  const [pickError, setPickError] = useState(false)
  const [draft, setDraft] = useState<Keyword[]>([])
  const heading = useRef<HTMLHeadingElement>(null)
  const moved = useRef(false)

  const answers = view.answers, { vibe, drinks, taste, budget, notes } = answers
  const items = useMemo(() => (drinks ?? []).flatMap(drink => itemsFor(drink, bottles)), [drinks, bottles])
  const stock = useMemo(() => inStock(bottles), [bottles])
  const next = nextStep(answers)
  // A question can only be reopened once the ones before it are answered.
  const step = view.step && (next === null || STEPS.indexOf(view.step) <= STEPS.indexOf(next)) ? view.step : next

  // Also on arrival: on Back, Next reuses the page as it first loaded, so `initial` can be out of date. The address is right.
  useLayoutEffect(() => {
    const back = () => {
      const params = new URLSearchParams(window.location.search)
      setView(parseSip(Object.fromEntries([...new Set(params.keys())].map(key => [key, params.getAll(key)]))))
    }
    back()
    const onBack = () => { moved.current = true; back() }
    window.addEventListener('popstate', onBack)
    return () => window.removeEventListener('popstate', onBack)
  }, [])
  // A new question starts at the top, and a screen reader hears it.
  useEffect(() => {
    setPicked(answers.drinks ?? [])
    setPickError(false)
    setDraft(answers.notes ?? [])
    setAmount(String(answers.budget ?? START_BUDGET))
    setAmountError(false)
    if (!moved.current) return
    window.scrollTo(0, 0)
    heading.current?.focus({ preventScroll: true })
  }, [step])

  function go(next: Answers, reopen: Step | null = null) {
    moved.current = true
    window.history.pushState(null, '', sipHref(next, reopen))
    setView({ answers: next, step: reopen })
  }
  const answer = (patch: Partial<Answers>) => go({ ...answers, ...patch })
  const typed = Number(amount)
  function submitAmount(event: FormEvent) {
    event.preventDefault()
    if (!(typed >= 1 && typed <= MAX_BUDGET)) {
      setAmountError(true)
      document.getElementById('sip-amount')?.focus()
      return
    }
    answer({ budget: typed })
  }

  const given: [Step, string, string][] = []
  if (vibe) given.push(['vibe', 'vibe', VIBES[vibe].label])
  if (drinks) given.push(['drinks', 'drink type', drinks.length > 3 ? `${drinks.length} drink types` : drinks.map(drinkLabel).join(', ')])
  if (taste) given.push(['taste', 'taste profile', capitalize(taste)])
  if (budget !== null) given.push(['budget', 'budget', budgetLabel(budget)])
  given.push(['notes', 'sensory keywords', notes?.length ? notes.map(capitalize).join(', ') : 'No keywords'])

  const question = (title: string, hint: string | null, children: ReactNode) => <section className={styles.sipQuestion} aria-labelledby="question-title">
    <h2 id="question-title" aria-describedby="quiz-progress" ref={heading} tabIndex={-1}>{title}</h2>
    {hint && <p className={styles.hint}>{hint}</p>}
    {children}
  </section>
  const number = step ? STEPS.indexOf(step) + 1 : 0
  const result = useMemo(() => step === null ? recommend(items, answers) : null, [step, items, answers])
  const top = result?.picks.length ?? 0
  const none = result?.none.map(drink => drinkLabel(drink).toLowerCase()).join(', ').replace(/, ([^,]*)$/, ' or $1')

  return <div className={`${styles.finder} ${styles.sip}`}>
    <noscript><p className={styles.notice}>Enable JavaScript to take the quiz, or <a href="/find-my-drink?mode=browse">search recipes by ingredient</a>.</p></noscript>
    <header className={styles.finderHead}>
      {step ? <h1 className={styles.srOnly}>Find a Drink</h1> : <>
        <div className={styles.sipTop}><h1 ref={heading} tabIndex={-1}>{top === 1 ? 'Your top pick' : top ? `Your top ${top}` : 'No matching bottles'}</h1><button type="button" className={styles.backLink} onClick={() => go(NO_ANSWERS)}>Start again</button></div>
        <p className={styles.hint}>Choose an answer to change your picks.</p>
        <section className={styles.sipRow} aria-label="Your answers. Tap one to change it.">{given.map(([key, name, label]) =>
          <button type="button" key={key} className={styles.filter} onClick={() => go(answers, key)}><span className={styles.srOnly}>Change {name}: </span>{label}</button>)}</section>
      </>}
      {step && <div className={styles.sipProgress}>
        {number > 1 && <button type="button" className={styles.backLink} onClick={() => go(answers, STEPS[number - 2])}><ArrowLeftIcon size={18} />Back</button>}
        <p id="quiz-progress" className={styles.stepCount}>Step {number} of {STEPS.length}</p>
        <span className={styles.sipBar} aria-hidden="true">{STEPS.map((item, index) => <span key={item} data-on={index < number || undefined} />)}</span>
      </div>}
    </header>

    {step === 'vibe' && question('Choose your vibe', 'Find bottles by taste and budget in five questions.', <Choices list={VIBE_KEYS} label={key => VIBES[key].label} picture={key => VIBE_ICONS[key]} chosen={[vibe]} onPick={vibe => answer({ vibe })} />)}
    {step === 'drinks' && question('Choose your drink type', picked.length ? `${picked.length} selected` : 'Choose one or more.', <form className={styles.sipBudget} onSubmit={event => { event.preventDefault(); if (picked.length) answer({ drinks: picked }); else { setPickError(true); event.currentTarget.querySelector('button')?.focus() } }}>
      <Choices three list={stock} label={drinkLabel} picture={drink => <img src={`/images/drinks/${drink}.svg`} alt="" width={34} height={38} />} chosen={picked} onPick={drink => { setPickError(false); setPicked(toggleChip(picked, drink)) }} />
      {pickError && <p className={styles.fieldError} role="alert">Pick at least one.</p>}
      <button type="submit" className={styles.primary}>Next</button>
    </form>)}
    {step === 'taste' && question('Select a taste profile', null, <Choices list={TASTE_KEYS} label={capitalize} picture={taste => TASTE_ICONS[taste]} chosen={[taste]} onPick={taste => answer({ taste })} />)}
    {step === 'budget' && question('Enter your budget', null, <form className={styles.sipBudget} noValidate onSubmit={submitAmount}>
      <PriceSlider id="sip-amount" label="Budget" hideLabel prefix="Up to" stops={BUDGETS} plus open={typed === NO_LIMIT} value={amount} onChange={value => { setAmount(value); setAmountError(false) }}
        error={amountError ? `Enter an amount from ₹1 to ₹${MAX_BUDGET.toLocaleString('en-IN')}.` : null}>per bottle</PriceSlider>
      <button type="submit" className={styles.primary}>Next</button>
    </form>)}
    {step === 'notes' && question('Any sensory keywords?', 'Optional. Choose flavours you like or leave Skip selected.', <form className={styles.sipBudget} onSubmit={event => { event.preventDefault(); answer({ notes: draft }) }}>
      <div className={styles.guideChoices}>
        <button type="button" className={styles.filter} aria-pressed={!draft.length} onClick={() => setDraft([])}>Skip</button>
        {KEYWORD_KEYS.map(key => <button type="button" key={key} className={styles.filter} aria-pressed={draft.includes(key)}
          onClick={() => setDraft(KEYWORD_KEYS.filter(item => item === key ? !draft.includes(key) : draft.includes(item)))}>{capitalize(key)}</button>)}
      </div>
      <button type="submit" className={styles.primary}>Show my picks</button>
    </form>)}

    {result && <>
      {result.matching < result.picks.length && <p className={styles.hint} role="status">{result.matching ? `${result.matching} exact, then the closest` : 'No exact match. The closest:'}</p>}
      {none && <p className={styles.hint} role="status">No {none} fits</p>}
      {!top && <a className={styles.secondary} href="/find-my-drink?mode=bottles">Browse all bottles</a>}
      {top > 0 && <p className={styles.hint}>{PRICE_LABEL}, per bottle.</p>}
      {top > 0 && <ul className={`${styles.bottleGrid} ${styles.sipPicks}`}>{result.picks.map(pick => <BottleCard key={pick.item.id} bottle={pick.bottle} tags={pick.tags} />)}</ul>}
      {top > 0 && <details className={styles.matchHelp}>
        <summary>Why these bottles?</summary>
        <p>We compare bottle prices with your budget, then check taste and any flavours you picked. Matching one flavour is enough. Your vibe helps rank similar options.</p>
        <p>Check the labels for differences, including any amount over budget.</p>
      </details>}
    </>}

    {(!step || step === 'vibe') && <nav className={styles.moreWays} aria-label="More ways to find a drink">
      <Link href="/find-my-drink?mode=browse">Browse all recipes</Link>
      <Link href="/find-my-drink?mode=random">Surprise me</Link>
      <Link href="/find-my-drink?mode=browse#use-what-i-have">Use what I have</Link>
    </nav>}
  </div>
}
