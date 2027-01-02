'use client'

import { useEffect, useMemo, useRef, useState, type CSSProperties, type FormEvent } from 'react'
import { formatMoney, parseBudget, planText, PRICE_LABEL, type Plan, type Product } from './model'
import {
  CHIPS, CHIP_LABELS, buildList, firstPlan, inStock, kindNames, leastPaise, movedLines, movedText, swapsFor, toggleChip, toPlannerInput,
  type Chip, type ListInput, type ListLine, type PartyList,
} from './list'
import { CheckIcon, CopyIcon, EditIcon, GlassIcon, PeopleIcon, PrintIcon, RestartIcon, ShareIcon, SwapIcon, WalletIcon } from '../icons'
import { confirmEligibility, getCatalogue, validatePlan } from './actions'
import { toBottles, type Bottle } from '../catalogue/bottle'
import { BottlePicture } from '../catalogue/bottle-picture'
import { sizeLabel } from '../find-my-drink/bottles'
import { PriceSlider } from '../price-slider'
import { Sheet, useSheet } from '../sheet'
import AgeCheck from '../age-check'
import { ToolFooter, ToolHeader, toolFonts, toolRoot } from '../tool-shell'
import { Wordmark } from '../logo'
import styles from './planner.module.css'

// Party Planner, from the owner's flowchart (2026-12-28): number of people, total budget, drink type, build the list. On a phone the plan takes
// the place of the questions, so it is on screen at once; Edit brings them back in a sheet. From 1024px both show side by side.
// The host's own bottles and counts stay put; ours move to keep the total inside the budget, and the page says which and lets the
// host undo it. The list itself is list.ts; Share, Copy and Print are checked on the server (validatePlan).
// The draft stays on this device; there is no account save.

const shortMoney = (paise: number) => formatMoney(paise).replace(/\.00$/, '')
const perGuestMoney = (paise: number) => shortMoney(Math.round(paise / 100) * 100)
const onList = () => new URLSearchParams(window.location.search).has('list')
const validCount = (value: string) => /^\d+$/.test(value) && Number(value) >= 1 && Number(value) <= 1000
const budgetValue = (value: string) => parseBudget(value.replace(/[,\s₹]/g, ''))
const draftKey = 'socifer_planner_draft_v2'
// The pre-redesign draft: only its guests and budget carry over.
const oldDraftKey = 'allcheers_planner_draft'
const eligibilityError = 'Confirm eligibility to continue.'
const copiedMessage = 'List copied. Paste it into WhatsApp or notes.'
const DEFAULT_GUESTS = '20', DEFAULT_BUDGET = '10000'
// Each type's part of the budget bar, and the dot on its bottle. The words beside them say the same.
const COLOURS: Record<Chip, string> = { beer: '#ffba59', rum: '#d9694a', whisky: '#e8912f', vodka: '#8fc3f2', gin: '#86d6ab', wine: '#d8567f', brandy: '#c08a5a', tequila: '#cfd66b', rtd: '#a99bf0' }
const colour = (chip: Chip) => ({ '--kind': COLOURS[chip] }) as CSSProperties

// Rupees. Small steps where most parties are, bigger ones above; any amount can be typed.
const BUDGETS = [2000, 3000, 4000, 5000, 6000, 8000, 10000, 12500, 15000, 20000, 25000, 30000, 40000, 50000]

type Draft = {
  guests: string; budget: string; types: Chip[]; made: boolean
  // Bottle ids, so a catalogue change can't point a pick at the wrong bottle.
  picks: Partial<Record<Chip, string>>; quantities: Partial<Record<Chip, number>>
}
const emptyDraft: Draft = { guests: DEFAULT_GUESTS, budget: DEFAULT_BUDGET, types: [], made: false, picks: {}, quantities: {} }

function readDraft(): Draft {
  const draft = { ...emptyDraft }
  try {
    const raw = localStorage.getItem(draftKey)
    const value: unknown = raw ? JSON.parse(raw) : null
    if (value && typeof value === 'object' && !Array.isArray(value)) {
      const d = value as Record<string, unknown>
      if (typeof d.guests === 'string' && (d.guests === '' || validCount(d.guests))) draft.guests = d.guests
      if (typeof d.budget === 'string' && (d.budget === '' || budgetValue(d.budget) !== null)) draft.budget = d.budget
      // An older draft has one `type`, and "mix" was beer, rum and vodka.
      const types: unknown[] = (Array.isArray(d.types) ? d.types : [d.type]).flatMap((type: unknown) => type === 'mix' ? ['beer', 'rum', 'vodka'] : [type])
      draft.types = CHIPS.filter(chip => types.includes(chip))
      draft.made = d.made === true && draft.types.length > 0
      const record = (input: unknown, ok: (value: unknown) => boolean) => input && typeof input === 'object' && !Array.isArray(input)
        ? Object.fromEntries(Object.entries(input).filter(([key, item]) => CHIPS.includes(key as Chip) && ok(item))) : {}
      draft.picks = record(d.picks, item => typeof item === 'string' && item.length <= 200)
      draft.quantities = record(d.quantities, item => Number.isSafeInteger(item) && (item as number) >= 1 && (item as number) <= 1000)
      return draft
    }
    const old: unknown = JSON.parse(localStorage.getItem(oldDraftKey) ?? 'null')
    if (old && typeof old === 'object') {
      const o = old as Record<string, unknown>
      if (typeof o.guests === 'string' && validCount(o.guests)) draft.guests = o.guests
      if (typeof o.budget === 'string' && budgetValue(o.budget) !== null) draft.budget = o.budget
    }
  } catch { }
  return draft
}

function PlannerLoading() {
  return <>
    <div className={styles.loading}>
      <p role="status"><span className="sf-spinner" aria-hidden="true" /> Loading planner…</p>
      <p className={styles.slow}>Taking longer than expected? <a href="">Reload the planner</a></p>
    </div>
    <noscript><p className={styles.notice}>Enable JavaScript to build and edit a list. You can still use the budget examples below or <a href="/find-my-drink/directory">browse Jaipur prices</a>.</p></noscript>
  </>
}

function Receipt({ plan }: { plan: Plan }) {
  const groups = [...new Set(plan.lines.map(line => line.category))]
  return <div className={styles.receipt}>
    <p className={styles.printBrand}><Wordmark /></p>
    <h3 className={styles.printTitle}>Socifer party list</h3>
    <p className={styles.receiptMeta}>{plan.guests} guests · budget {shortMoney(plan.budgetPaise)}</p>
    {groups.map(category => <div className={styles.receiptGroup} key={category}><h4>{category}</h4>{plan.lines.filter(line => line.category === category).map(line => <div className={styles.receiptLine} key={line.id}>
      <span><strong>{line.quantity}× {line.name}</strong><small>{line.sizeMl} ml · {shortMoney(line.pricePaise)} each</small></span><b>{shortMoney(line.subtotalPaise)}</b>
    </div>)}</div>)}
    <div className={styles.receiptTotal}><span>Estimated total</span><b>{shortMoney(plan.totalPaise)}</b></div>
    <p className={styles.receiptStatus}>{plan.remainingPaise < 0 ? `Over budget by ${shortMoney(-plan.remainingPaise)}` : 'Within budget'} · {perGuestMoney(plan.totalPaise / plan.guests)} per person</p>
    <p className={styles.disclaimer}>{PRICE_LABEL}; shops may differ. Alcohol only. For adults. Drink responsibly and never drink and drive.</p>
  </div>
}

// The total budget as one bar, split by drink type. Decorative: the amounts are beside it.
function BudgetBar({ list }: { list: PartyList }) {
  const whole = Math.max(list.totalPaise, list.totalPaise + list.remainingPaise, 1)
  return <div className={`${styles.meter} ${list.remainingPaise < 0 ? styles.meterOver : ''}`.trim()} aria-hidden="true">
    {list.lines.map(line => <span key={line.chip} style={{ ...colour(line.chip), width: `${line.subtotalPaise / whole * 100}%` }} />)}
  </div>
}

// Swap one bottle. Each choice says what it does to the total and the rest of the list before it's tapped. The only budget here is the
// party's total: there is no price limit per bottle (user, 2026-12-29).
function SwapList({ line, options, preview, onPick }: { line: ListLine; options: Bottle[]; preview: (id: string | null) => PartyList; onPick: (id: string | null) => void }) {
  const tastes = [...new Set(options.map(bottle => bottle.taste))]
  const [taste, setTaste] = useState('')
  const now = preview(line.kept ? line.bottle.id : null)
  const effects = useMemo(() => new Map(options.map(bottle => {
    const after = preview(bottle.id), moved = movedLines(now, after, line.chip), mine = after.lines.find(item => item.chip === line.chip)!
    return [bottle.id, { quantity: mine.quantity, costs: mine.subtotalPaise, over: after.remainingPaise < 0, text: after.remainingPaise < 0 ? `${shortMoney(-after.remainingPaise)} over` : moved.length ? `${kindNames(moved)} will change` : `${shortMoney(after.remainingPaise)} left`, moves: after.remainingPaise >= 0 && moved.length > 0 }]
  // The sheet is made afresh each time it opens, and nothing behind it changes while it is open.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  })), [])
  const shown = options.filter(bottle => !taste || bottle.taste === taste)
  return <>
    <div className={styles.swapFilter}>
      <p className={styles.ofBudget}><b>{shortMoney(now.totalPaise)}</b> of {shortMoney(now.totalPaise + now.remainingPaise)} total budget</p>
      <BudgetBar list={now} />
      {options.length > 6 && tastes.length > 1 && <div className={styles.segments} role="group" aria-label="Taste">
        {['', ...tastes].map(item => <button type="button" key={item} aria-pressed={taste === item} onClick={() => setTaste(item)}>{item ? item.charAt(0).toUpperCase() + item.slice(1) : 'Any taste'}</button>)}
      </div>}
    </div>
    {line.kept && <button type="button" className={styles.secondary} onClick={() => onPick(null)}>Go back to our pick</button>}
    <ul className={styles.swaps}>{shown.map(bottle => {
      const effect = effects.get(bottle.id)!
      return <li key={bottle.id}><button type="button" className={styles.swap} aria-pressed={bottle.id === line.bottle.id} onClick={() => onPick(bottle.id)}>
        <BottlePicture bottle={bottle} className={styles.linePicture} />
        <span className={styles.lineText}><b>{bottle.name}</b><span>{sizeLabel(bottle.sizeMl)} · {bottle.abv}% · {bottle.taste.charAt(0).toUpperCase() + bottle.taste.slice(1)}</span><em className={effect.over ? styles.swapOver : undefined}>{bottle.id === line.bottle.id ? <><CheckIcon size={14} />On your list</> : <>{effect.moves ? <SwapIcon size={14} /> : !effect.over && <CheckIcon size={14} />}{effect.text}</>}</em></span>
        <span className={styles.swapPrice}><b>{shortMoney(effect.costs)}</b><span>{effect.quantity} × {shortMoney(bottle.pricePaise)}</span></span>
      </button></li>
    })}</ul>
  </>
}

export default function Planner() {
  const [products, setProducts] = useState<Product[] | null>(null)
  const [checkingGate, setCheckingGate] = useState(true)
  const [eligible, setEligible] = useState(false)
  const [unavailable, setUnavailable] = useState(false)
  const [retrying, setRetrying] = useState(false)
  const [retryFailures, setRetryFailures] = useState(0)
  const [draft, setDraft] = useState<Draft>(emptyDraft)
  const [hydrated, setHydrated] = useState(false)
  const [busy, setBusy] = useState(false)
  const pending = useRef(false)
  const [message, setMessage] = useState('')
  const [copyText, setCopyText] = useState('')
  const [printPlan, setPrintPlan] = useState<Plan | null>(null)
  const [typeMissing, setTypeMissing] = useState(false)
  // What the last change did, and the draft before it, for Undo.
  const [note, setNote] = useState<{ text: string; before: Draft } | null>(null)
  const [moved, setMoved] = useState(false)
  const title = useRef<HTMLHeadingElement>(null)
  const edit = useSheet(), swap = useSheet<Chip>()
  const heading = useRef<HTMLHeadingElement>(null)
  const unavailableHeading = useRef<HTMLHeadingElement>(null)

  // ?list in the address is the list; without it, the questions. So the phone's Back button goes from one to the other.
  useEffect(() => {
    const saved = readDraft()
    setDraft(saved); setHydrated(true)
    if (saved.made !== onList()) window.history.replaceState(null, '', saved.made ? '/party-planner?list' : '/party-planner')
    const back = () => { setDraft(current => { const made = onList() && (current.made || current.types.length > 0); return made === current.made ? current : { ...current, made } }); if (!onList()) setNote(null) }
    window.addEventListener('popstate', back)
    return () => window.removeEventListener('popstate', back)
  }, [])
  useEffect(() => {
    if (!hydrated) return
    try { localStorage.setItem(draftKey, JSON.stringify(draft)) } catch { }
  }, [draft, hydrated])
  // Skip the age check when the eligibility cookie is already set (the server action checks it).
  useEffect(() => {
    let live = true
    loadCatalogue(() => live).finally(() => { if (live) setCheckingGate(false) })
    return () => { live = false }
  }, [])
  useEffect(() => { if (retryFailures) unavailableHeading.current?.focus() }, [retryFailures])
  // The list and the questions each start at the top, and a screen reader hears which one it is.
  useEffect(() => {
    if (!moved) return
    setMoved(false)
    window.scrollTo(0, 0)
    title.current?.focus({ preventScroll: true })
  }, [moved])
  // Print once the server-checked list has rendered into the print-only receipt.
  useEffect(() => {
    if (!printPlan) return
    const timer = window.setTimeout(() => window.print(), 0)
    return () => window.clearTimeout(timer)
  }, [printPlan])

  // Only the exact eligibility error shows the gate; any other failure means the catalogue read failed.
  async function loadCatalogue(live: () => boolean = () => true) {
    try {
      const result = await getCatalogue()
      if (!live()) return true
      if (result.ok) { setUnavailable(false); setProducts(result.products); return true }
      const failed = result.error !== eligibilityError
      setUnavailable(failed)
      return !failed
    } catch {
      if (live()) setUnavailable(true)
      return false
    }
  }
  async function retryCatalogue() {
    if (retrying) return
    setRetrying(true)
    const loaded = await loadCatalogue()
    setRetrying(false)
    if (!loaded) setRetryFailures(count => count + 1)
    else requestAnimationFrame(() => (title.current ?? heading.current)?.focus())
  }
  async function run(action: () => Promise<void>) {
    if (pending.current) return
    pending.current = true; setBusy(true); setMessage(''); setCopyText('')
    try { await action() }
    catch { setMessage('Connection interrupted. Please try again. Your choices are still here.') }
    finally { pending.current = false; setBusy(false) }
  }

  const bottles = useMemo(() => products ? toBottles(products) : [], [products])
  const categoryOf = useMemo(() => { const map = new Map((products ?? []).map(product => [product.id, product.category])); return (id: string) => map.get(id) }, [products])
  const guestsValid = validCount(draft.guests)
  const budgetPaise = budgetValue(draft.budget)
  const guests = guestsValid ? Number(draft.guests) : 0
  const chips = draft.types, stock = useMemo(() => inStock(bottles), [bottles])
  const inputFor = (from: Draft): ListInput => ({
    guests: Number(from.guests), budgetPaise: budgetValue(from.budget) ?? 0, chips: from.types, picks: from.picks, quantities: from.quantities,
  })
  const ok = guestsValid && budgetPaise !== null && products !== null
  const input = inputFor(draft)
  // The same for every bottle the host tries, so it is worked out once.
  const first = useMemo(() => ok && chips.length ? firstPlan({ guests, budgetPaise, chips }, bottles) : null, [ok, guests, budgetPaise, chips, bottles])
  const list = draft.made && first ? buildList(input, bottles, first) : null
  // One bottle of each type, so a budget that can't work says so before the plan is made.
  const least = chips.length ? leastPaise(input, bottles) : 0
  const over = list ? list.remainingPaise < 0 : false
  const status = list ? (over ? `${shortMoney(-list.remainingPaise)} over budget` : `${shortMoney(list.remainingPaise)} left`) : ''

  const patch = (next: Partial<Draft>) => { setDraft(current => ({ ...current, ...next })); setMessage(''); setCopyText(''); setNote(null) }
  // The host's bottles stay for the types still chosen. The counts go back to the suggestion, as they do for a different number of people.
  const setType = (type: Chip) => {
    const types = toggleChip(draft.types, type)
    setTypeMissing(false)
    patch({ types, picks: Object.fromEntries(Object.entries(draft.picks).filter(([chip]) => types.includes(chip as Chip))), quantities: {} })
  }
  function generate(event: FormEvent) {
    event.preventDefault()
    if (draft.made) return
    if (!guestsValid || budgetPaise === null) {
      document.getElementById(!guestsValid ? 'planner-guests' : 'planner-budget')?.focus()
      return
    }
    if (!chips.length) {
      setTypeMissing(true)
      event.currentTarget.querySelector<HTMLButtonElement>('fieldset button')?.focus()
      return
    }
    window.history.pushState(null, '', '/party-planner?list')
    patch({ made: true })
    setMoved(true)
  }
  function startAgain() {
    window.history.pushState(null, '', '/party-planner')
    patch(emptyDraft)
    setMoved(true)
  }
  // The host changed one line. It stays as they set it; anything of ours that moved to fit is named, with an Undo.
  function change(chip: Chip, next: Partial<Draft>, otherwise = '') {
    if (!list || !first) return
    const text = movedText(movedLines(list, buildList(inputFor({ ...draft, ...next }), bottles, first), chip)) || otherwise, before = draft
    patch(next)
    if (text) setNote({ text, before })
  }
  const without = <T,>(record: Partial<Record<Chip, T>>, chip: Chip) => Object.fromEntries(Object.entries(record).filter(([key]) => key !== chip)) as Partial<Record<Chip, T>>
  // Null goes back to our own pick. A count the host set stays unless the new bottle is another size.
  const picksWith = (line: ListLine, id: string | null): Partial<Draft> => ({
    picks: id ? { ...draft.picks, [line.chip]: id } : without(draft.picks, line.chip),
    quantities: id && bottles.find(bottle => bottle.id === id)?.sizeMl === line.bottle.sizeMl ? draft.quantities : without(draft.quantities, line.chip),
  })
  const setQuantity = (line: ListLine, quantity: number) => change(line.chip, { picks: { ...draft.picks, [line.chip]: line.bottle.id }, quantities: { ...draft.quantities, [line.chip]: Math.min(1000, Math.max(1, quantity)) } }, `${line.label}: ${quantity} ${quantity === 1 ? 'bottle' : 'bottles'}.`)
  const setGuests = (value: string) => patch({ guests: value, quantities: {} })
  const stepGuests = (by: number) => setGuests(String(Math.min(1000, Math.max(1, (guestsValid ? guests : 0) + by))))

  async function checkedPlan(): Promise<Plan | null> {
    if (!list || !list.lines.length || budgetPaise === null) return null
    const result = await validatePlan(toPlannerInput(list, guests, budgetPaise, categoryOf))
    if (!result.ok) {
      if (result.error === eligibilityError) {
        setProducts(null)
        setEligible(false)
        setMessage('Confirm your age again to continue.')
        requestAnimationFrame(() => heading.current?.focus())
      } else setMessage('We could not check this list. Please try again.')
      return null
    }
    return result.plan
  }
  async function copyPlan(plan: Plan) {
    try { await navigator.clipboard.writeText(planText(plan)); setMessage(copiedMessage) }
    catch { setCopyText(planText(plan)); setMessage('Select and copy the list below.') }
  }
  const share = () => run(async () => {
    const plan = await checkedPlan()
    if (!plan) return
    if (!navigator.share) return copyPlan(plan)
    try { await navigator.share({ title: 'My Socifer list', text: planText(plan) }) }
    catch (error) { if (!(error instanceof DOMException && error.name === 'AbortError')) await copyPlan(plan) }
  })
  const copy = () => run(async () => { const plan = await checkedPlan(); if (plan) await copyPlan(plan) })
  const print = () => run(async () => { const plan = await checkedPlan(); if (plan) setPrintPlan({ ...plan }) })

  const shareButton = (className: string) => <button type="button" className={`${styles.primary} ${className}`} disabled={busy || !list?.lines.length} aria-busy={busy} aria-label="Share list" onClick={() => void share()}><ShareIcon />Share</button>

  // One line, only when the numbers above need a reason.
  const own = list?.lines.some(line => line.kept)
  const remark = !list ? '' : over ? (least > (budgetPaise ?? 0) ? `One of each needs ${shortMoney(least)}.` : 'Your picks cost more than the budget.')
    : !own && list.totalPaise < (budgetPaise ?? 0) * 0.9 ? 'The suggested bottles cost less than your budget.' : ''
  const noType = !chips.length && (typeMissing || draft.made)
  const undo = note && <button type="button" className={styles.link} onClick={() => { patch(note.before); title.current?.focus() }}>Undo</button>
  const swapping = swap.open && list?.lines.find(line => line.chip === swap.open)
  // The same questions sit on the page, in the desktop side panel and in the phone's Edit sheet; `at` keeps their ids apart.
  const questions = (at: string) => <>
    <div className={`${styles.field} ${styles.people}`}>
      <label htmlFor={at + '-guests'}><PeopleIcon />People</label>
      <div className={styles.stepper}>
        <button type="button" aria-label="Fewer guests" disabled={guestsValid && guests <= 1} onClick={() => stepGuests(-1)}>−</button>
        <input id={at + '-guests'} inputMode="numeric" autoComplete="off" value={draft.guests} aria-invalid={!guestsValid || undefined} aria-describedby={!guestsValid ? at + '-guests-error' : undefined} onChange={event => setGuests(event.target.value.replace(/\D/g, '').slice(0, 4))} />
        <button type="button" aria-label="More guests" disabled={guestsValid && guests >= 1000} onClick={() => stepGuests(1)}>+</button>
      </div>
      {!guestsValid && <p id={at + '-guests-error'} className={styles.fieldError}>Enter 1 to 1,000 guests.</p>}
    </div>
    <PriceSlider id={at + '-budget'} label="Total budget" icon={<WalletIcon />} stops={BUDGETS} plus value={draft.budget} onChange={value => patch({ budget: value })} error={budgetPaise === null ? 'Enter a budget in rupees.' : null}>
      {!guestsValid || budgetPaise === null ? '' : least > budgetPaise ? `One of each needs ${shortMoney(least)}` : `${perGuestMoney(budgetPaise / guests)} a person`}
    </PriceSlider>
    <fieldset className={styles.group} aria-describedby={noType ? at + '-type-error' : undefined}>
      <legend><GlassIcon />Drinks <span className={styles.hint}>{chips.length ? `${chips.length} selected` : 'Choose one or more'}</span></legend>
      <div className={styles.types}>
        {stock.map(chip => <button type="button" key={chip} className={styles.type} aria-pressed={chips.includes(chip)} onClick={() => setType(chip)}>
          <img src={`/images/drinks/${chip}.svg`} alt="" width={34} height={38} />{CHIP_LABELS[chip]}
        </button>)}
      </div>
      {noType && <p id={at + '-type-error'} className={styles.fieldError} role="alert">Pick at least one.</p>}
    </fieldset>
  </>

  const ready = !checkingGate && !unavailable && products
  const examples = <section className={styles.examples} aria-labelledby="budget-examples">
    <h2 id="budget-examples">House party drinks budgets</h2>
    <p className={styles.hint}>{ready ? 'Choose an example to fill in People and Total budget. You can edit both.' : 'Divide your drinks budget by the number of guests. These examples use estimated budgets, not shop quotes.'}</p>
    <ul>{[[10, 3000], [20, 10000], [50, 20000]].map(([count, total]) => {
      const amounts = <><strong>{count} guests</strong><span>{shortMoney(total * 100)} total</span><span>{shortMoney(total * 100 / count)} each</span></>
      return <li key={count}>{ready
        ? <button type="button" onClick={() => {
          patch({ guests: String(count), budget: String(total), quantities: {} })
          title.current?.focus()
        }}>{amounts}<b>Use →</b></button>
        : <div>{amounts}</div>}</li>
    })}</ul>
    <details>
      <summary>How much should I budget for 20 guests?</summary>
      <p>At ₹500 per person, set aside ₹10,000 for drinks. If ₹2,000 of that is for snacks, ice and mixers, enter ₹8,000 in the calculator. That leaves ₹400 per guest for bottles.</p>
    </details>
    <details>
      <summary>How does the calculator estimate quantities?</summary>
      <p>It splits the estimate across your chosen drink types and fits whole bottles or packs to your budget using Jaipur prices. Quantities are shopping estimates. Adjust them for your guests and check the revised total.</p>
    </details>
    <details>
      <summary>What if the shopping list costs less than my budget?</summary>
      <p>Divide the list total by your guest count to get the estimated cost per person. A ₹9,600 list for 20 guests comes to ₹480 each, leaving ₹400 from a ₹10,000 budget.</p>
    </details>
    <details>
      <summary lang="hi-Latn">20 logon ki house party ka drinks budget kaise nikalein?</summary>
      <p lang="hi">कुल बजट में से पहले खाने, बर्फ़ और मिक्सर का खर्च घटाएँ। अगर ₹10,000 में से ₹2,000 इन पर खर्च होंगे, तो ड्रिंक्स के लिए ₹8,000 बचेंगे। इसे 20 से बाँटें तो प्रति व्यक्ति ₹400 का बजट बनता है।</p>
    </details>
    <a href="/recipes/mocktails">Explore easy mocktails for the party →</a>
  </section>
  return <>
    <div className={`${styles.shell} ${toolRoot}`} data-theme="tools">
      <a href="#planner-content" className="skip-link">Skip to planner</a>
      <ToolHeader current="planner" />
      <main id="planner-content" className={styles.page}>
        {!ready && <header>
          <h1>Party drinks calculator for Jaipur</h1>
          <p className={styles.hint}>₹10,000 for 20 guests gives you ₹500 per person. Choose your drinks to see estimated bottle costs and how much of your budget is left.</p>
        </header>}
        {checkingGate && <PlannerLoading />}
        {!checkingGate && unavailable && <div className={styles.gateCard}>
          <h2 ref={unavailableHeading} tabIndex={-1}>Drinks are temporarily unavailable</h2>
          <p className={`${styles.hint} ${retrying ? styles.srOnly : ''}`.trim()} role="status">{retrying ? 'Trying again…' : retryFailures ? 'Still unavailable. Please try again in a moment.' : 'Check your connection and try again.'}</p>
          <div className={styles.actions}><button type="button" className={styles.primary} disabled={retrying} aria-busy={retrying} onClick={() => void retryCatalogue()}>{retrying && <span className="sf-spinner" aria-hidden="true" />}Try again{retrying && <span className={styles.srOnly}> (trying again…)</span>}</button></div>
        </div>}
        {!checkingGate && !unavailable && !products && <div className={styles.gate}>
          <AgeCheck title="Party planner" headingRef={heading} checked={eligible} onCheckedChange={setEligible} continueLabel="Continue to planner" busy={busy} busyLabel="loading…" message={message || undefined} onContinue={() => void run(async () => {
            const confirmation = await confirmEligibility(eligible)
            if (!confirmation.ok) { setMessage(confirmation.error || 'Please confirm eligibility.'); return }
            if (await loadCatalogue()) setMoved(true)
          })} />
        </div>}

        {!ready && examples}
        {ready && <>
          <header className={styles.intro}>
            <h1 ref={title} tabIndex={-1}>{draft.made ? 'Your drink plan' : 'Party Planner'}</h1>
            {draft.made && <div className={styles.introTools}>
              <button type="button" className={styles.iconButton} aria-label="Start again" title="Start again" onClick={startAgain}><RestartIcon /></button>
              <button type="button" className={`${styles.iconButton} ${styles.edit}`} aria-label="Edit" title="Edit guests, budget and drinks" aria-haspopup="dialog" onClick={() => edit.show(true)}><EditIcon />Edit</button>
            </div>}
          </header>
          <div className={`${styles.layout} ${draft.made ? styles.made : ''}`.trim()}>
            <section className={styles.party} aria-labelledby="party-title">
              <h2 id="party-title" className={styles.srOnly}>Your party</h2>
              <form className={styles.form} noValidate onSubmit={generate}>
                {questions('planner')}
                {!draft.made && <button type="submit" className={`${styles.primary} ${styles.make}`}>Build my list</button>}
              </form>
            </section>

            {!draft.made ? examples : <div className={styles.results}>
              <section className={styles.listPanel} aria-labelledby="list-title">
                <h2 id="list-title" className={styles.srOnly}>Bottles, quantities and cost</h2>
                {!list && <p className={styles.empty}>{!chips.length ? 'Pick a drink to see your plan.' : 'Add people and a budget to see your plan.'}</p>}
                {list && !list.lines.length && <p className={styles.empty}>Out of stock. Pick another drink.</p>}
                {list && list.lines.length > 0 && <>
                  <div className={styles.totals}>
                    <div className={styles.total}><p><b>{shortMoney(list.totalPaise)}</b> of {shortMoney(budgetPaise ?? 0)}</p><span className={over ? styles.overBudget : styles.goodBudget}>{status}</span></div>
                    <BudgetBar list={list} />
                    <ul className={styles.stats}>
                      <li><PeopleIcon /><b>{guests}</b> {guests === 1 ? 'person' : 'people'}</li>
                      <li><GlassIcon /><b>{list.drinks}</b> {list.drinks === 1 ? 'serving' : 'servings'}</li>
                      <li><WalletIcon /><b>{perGuestMoney(list.perGuestPaise)}</b> each</li>
                    </ul>
                  </div>
                  <details className={styles.assumptions}>
                    <summary>How we estimate quantities</summary>
                    <p>We split the estimate evenly across your drink types. We start with two servings per guest and adjust for your budget, up to three before rounding to whole bottles.</p>
                    <p>For shopping, we count 330 ml of beer, 150 ml of wine, 60 ml of spirits or 275 ml of a ready-to-drink beverage as one serving. These are planning units, not drinking advice.</p>
                    <p>Changing a quantity keeps that bottle and count. Other suggestions can change to fit your budget. Changing guests or drink types resets quantities.</p>
                  </details>
                  {remark && <p className={styles.hint}>{remark}</p>}
                  {note && <p className={`${styles.changed} ${styles.changedWide}`}><span>{note.text}</span>{undo}</p>}
                  <p className={styles.srOnly} role="status" aria-atomic="true">{note?.text} Total {shortMoney(list.totalPaise)}, {status}.</p>
                  <ul className={styles.lines}>{list.lines.map(line => {
                    const swapped = !line.kept && line.bottle.id !== line.first.id
                    return <li key={line.chip} className={styles.line} style={colour(line.chip)} data-swapped={swapped || undefined}>
                      <BottlePicture bottle={line.bottle} className={styles.linePicture} />
                      <div className={styles.lineText}><b>{line.bottle.name}</b><span><i className={styles.dot} aria-hidden="true" />{line.label} · {sizeLabel(line.bottle.sizeMl)}{line.kept && <strong><CheckIcon size={14} />Your pick</strong>}</span></div>
                      <div className={styles.linePrice}><b>{shortMoney(line.subtotalPaise)}</b><span>{shortMoney(line.bottle.pricePaise)} each</span></div>
                      <div className={styles.lineTools}>
                        <div className={styles.qty}>
                          <button type="button" aria-label={`One fewer ${line.label} bottle`} disabled={line.quantity <= 1} onClick={() => setQuantity(line, line.quantity - 1)}>−</button>
                          <span><span className={styles.srOnly}>{line.label}: </span>{line.quantity}</span>
                          <button type="button" aria-label={`One more ${line.label} bottle`} disabled={line.quantity >= 1000} onClick={() => setQuantity(line, line.quantity + 1)}>+</button>
                        </div>
                        <button type="button" className={styles.iconButton} aria-label={`Change ${line.label}, now ${line.bottle.name}`} title="Change" aria-haspopup="dialog" onClick={() => swap.show(line.chip)}><SwapIcon /></button>
                      </div>
                      {swapped && <p className={styles.lineNote}><SwapIcon size={14} />Was {line.first.name} <button type="button" className={styles.link} onClick={() => change(line.chip, picksWith(line, line.first.id), `${line.first.name} is back.`)}>Put it back</button></p>}
                    </li>
                  })}</ul>
                  {list.missing.length > 0 && <p className={styles.hint}>Not in our catalogue right now: {list.missing.map(chip => CHIP_LABELS[chip]).join(', ')}.</p>}
                  <div className={styles.exportRow}>
                    {shareButton(styles.shareWide)}
                    <button type="button" className={styles.iconButton} aria-label="Copy" title="Copy" disabled={busy} onClick={() => void copy()}><CopyIcon /></button>
                    <button type="button" className={styles.iconButton} aria-label="Print" title="Print" disabled={busy} onClick={() => void print()}><PrintIcon /></button>
                    <span className={styles.hint}>{PRICE_LABEL}</span>
                  </div>
                </>}
                {message && <p className={`${styles.notice} ${message === copiedMessage ? styles.noticeOk : ''}`.trim()} role="status">{message}</p>}
                {copyText && <textarea className={styles.copyBox} aria-label="Your list" readOnly value={copyText} rows={8} onFocus={event => event.currentTarget.select()} />}
              </section>
            </div>}
          </div>
        </>}
      </main>
      {ready && list && list.lines.length > 0 && <section className={styles.bar} aria-label="List total">
        {note && <p className={styles.changed}><span>{note.text}</span>{undo}</p>}
        <div><strong>{shortMoney(list.totalPaise)}</strong><span className={over ? styles.overBudget : styles.goodBudget}>{status}</span></div>
        {shareButton('')}
      </section>}
      {edit.open && <Sheet title="Your party" onClose={edit.close} footer={<button type="button" className={styles.primary} onClick={edit.close}>{list?.lines.length ? `Show plan · ${shortMoney(list.totalPaise)}` : 'Show plan'}</button>}>{questions('edit')}</Sheet>}
      {swapping && <Sheet title={`Change ${swapping.label.toLowerCase()}`} onClose={swap.close}>
        <SwapList line={swapping} options={swapsFor(bottles, swapping.chip)} preview={id => buildList(inputFor({ ...draft, ...picksWith(swapping, id) }), bottles, first!)}
          onPick={id => { change(swapping.chip, picksWith(swapping, id), `${swapping.label} changed.`); swap.close() }} />
      </Sheet>}
      <ToolFooter />
    </div>
    <div className={`${styles.printOnly} ${toolFonts}`} data-theme="tools">{printPlan && <Receipt plan={printPlan} />}</div>
  </>
}
