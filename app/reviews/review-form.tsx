'use client'

import { useEffect, useRef, useState, type FormEvent } from 'react'
import Link from 'next/link'
import { signedIn } from '../account/account-link'
import type { Bottle } from '../catalogue/bottle'
import { BottlePicture } from '../catalogue/bottle-picture'
import { kindLabel } from '../find-my-drink/bottles'
import RecipeImage from '../find-my-drink/components/recipe-image'
import finder from '../find-my-drink/finder.module.css'
import { sameDrink } from '../find-my-drink/pairing'
import { capitalize, type RecipeRow } from '../find-my-drink/recipe'
import { AlertIcon, CheckIcon, StarIcon } from '../icons'
import { search } from '../search'
import { Sheet, useSheet } from '../sheet'
import { openReview, removeReview, sendReview } from './actions'
import { MAX_LENGTH, STATUS_LABELS, checkReview, cleanValues, keyOf, reviewHref, type Errors, type Status, type Target, type Values } from './rules'
import styles from './reviews.module.css'

type View = 'loading' | 'signed-out' | 'error' | 'ready' | 'sent' | 'removed'

// Stars, a comment and a name. Someone who has reviewed this drink sees their review, to change or delete.
function ReviewForm({ target, onClose }: { target: Target; onClose: () => void }) {
  const key = keyOf(target), signIn = encodeURIComponent(reviewHref(target))
  const [view, setView] = useState<View>('loading')
  const [status, setStatus] = useState<Status | null>(null)
  const [values, setValues] = useState<Values>({ rating: 0, name: '', comment: '' })
  const [errors, setErrors] = useState<Errors>({})
  const [busy, setBusy] = useState(false), [failed, setFailed] = useState(false), [sure, setSure] = useState(false)
  const form = useRef<HTMLFormElement>(null), done = useRef<HTMLParagraphElement>(null)

  useEffect(() => {
    if (!signedIn()) { setView('signed-out'); return }
    let current = true
    openReview(key).catch(() => ({ status: 'error' as const })).then(result => {
      if (!current) return
      setView(result.status)
      if (result.status !== 'ready') return
      setStatus(result.own?.status ?? null)
      setValues(result.own ? { ...result.own, comment: result.own.comment ?? '' } : { rating: 0, name: result.name, comment: '' })
    })
    return () => { current = false }
  }, [key])
  useEffect(() => { if (view === 'sent' || view === 'removed') done.current?.focus() }, [view])

  const change = (patch: Partial<Values>) => { setValues({ ...values, ...patch }); setErrors({ ...errors, ...Object.fromEntries(Object.keys(patch).map(field => [field, undefined])) }); setFailed(false) }
  async function run(action: () => Promise<{ status: string; errors?: Errors }>) {
    setBusy(true); setFailed(false)
    const result = await action().catch(() => ({ status: 'error' as const, errors: undefined }))
    setBusy(false)
    if (result.status === 'invalid') setErrors(result.errors ?? {})
    else if (result.status === 'error') setFailed(true)
    else setView(result.status as View)
  }
  function submit(event: FormEvent) {
    event.preventDefault()
    const found = checkReview(cleanValues(values)), first = (['rating', 'comment', 'name'] as const).find(field => found[field])
    setErrors(found)
    if (first) form.current?.querySelector<HTMLElement>(`[name="${first}"]`)?.focus()
    else void run(() => sendReview(key, values))
  }
  const message = (field: keyof Values) => errors[field] && <p id={`review-${field}-error`} className="err"><AlertIcon size={18} />{errors[field]}</p>
  const described = (field: keyof Values) => ({ 'aria-invalid': Boolean(errors[field]), 'aria-describedby': errors[field] ? `review-${field}-error` : undefined })

  if (view === 'loading') return <p className={styles.wait} role="status"><span className="sf-spinner" aria-hidden="true" /><span className={finder.srOnly}>Loading</span></p>
  if (view === 'signed-out') return <div className={styles.form}>
    <p>Sign in to write a review.</p>
    <Link href={`/sign-in?next=${signIn}`} className={finder.primary}>Sign in</Link>
    <Link href={`/sign-up?next=${signIn}`} className={finder.secondary}>Create an account</Link>
  </div>
  if (view === 'error') return <p role="alert">This isn’t loading right now. Try again later.</p>
  if (view !== 'ready') return <div className={styles.form}>
    <p className={styles.done} ref={done} tabIndex={-1}><CheckIcon size={24} />{view === 'sent' ? 'Thanks. It shows once we approve it.' : 'Your review is deleted.'}</p>
    <button type="button" className={finder.primary} onClick={onClose}>Done</button>
  </div>
  return <form ref={form} className={styles.form} onSubmit={submit} noValidate aria-busy={busy}>
    {status && <p className={styles.status} data-status={status}>{STATUS_LABELS[status]}</p>}
    <fieldset className={`${styles.stars} sf-field${errors.rating ? ' sf-field--error' : ''}`}>
      <legend>Your rating</legend>
      <div>{[1, 2, 3, 4, 5].map(n => <label key={n} data-on={n <= values.rating || undefined}>
        <input type="radio" name="rating" value={n} checked={values.rating === n} onChange={() => change({ rating: n })} {...described('rating')} />
        <StarIcon size={34} /><span className={finder.srOnly}>{n} {n === 1 ? 'star' : 'stars'}</span>
      </label>)}</div>
      {message('rating')}
    </fieldset>
    <div className={`sf-field${errors.comment ? ' sf-field--error' : ''}`}>
      <label htmlFor="review-comment">Comment <span className={finder.hint}>optional</span></label>
      <textarea id="review-comment" name="comment" className="sf-input" rows={3} maxLength={MAX_LENGTH.comment} value={values.comment} onChange={event => change({ comment: event.target.value })} {...described('comment')} />
      {message('comment')}
    </div>
    <div className={`sf-field${errors.name ? ' sf-field--error' : ''}`}>
      <label htmlFor="review-name">Name <span className={finder.hint}>everyone can see it</span></label>
      <input id="review-name" name="name" className="sf-input" autoComplete="given-name" maxLength={MAX_LENGTH.name} value={values.name} onChange={event => change({ name: event.target.value })} {...described('name')} />
      {message('name')}
    </div>
    {failed && <p className="err" role="alert">That didn’t go through. Try again.</p>}
    <div className={styles.actions}>
      <button type="submit" className={finder.primary} disabled={busy}>{busy && <span className="sf-spinner" aria-hidden="true" />}{status ? 'Save' : 'Send'}</button>
      {status && <button type="button" className={finder.secondary} disabled={busy} onClick={() => sure ? void run(() => removeReview(key)) : setSure(true)}>{sure ? 'Tap again to delete' : 'Delete'}</button>}
    </div>
  </form>
}

// On a drink's page. The form also opens on arrival from sign-in (?review=1).
export function ReviewButton({ target, name }: { target: Target; name: string }) {
  const { open, show, close } = useSheet()
  useEffect(() => {
    const url = new URL(window.location.href)
    // Behind the age check it waits: confirming brings the same address back.
    if (url.searchParams.get('review') !== '1' || document.querySelector('[inert] #reviews')) return
    url.searchParams.delete('review')
    window.history.replaceState(null, '', url)
    show(true)
  }, [show])
  return <>
    <button type="button" className={finder.secondary} aria-haspopup="dialog" onClick={() => show(true)}><StarIcon size={18} />Write a review</button>
    {open && <Sheet title={name} onClose={close}><ReviewForm target={target} onClose={close} /></Sheet>}
  </>
}

export type ReviewRecipe = Pick<RecipeRow, 'id' | 'name' | 'imageUrl' | 'imageAlt' | 'baseSpirit' | 'alcoholType'>
type Drink = { target: Target; name: string; type: string; bottle?: Bottle; recipe?: ReviewRecipe }
const FOUND = 8

// On Bottles: type a name, pick the bottle, cocktail or mocktail, then review it (user, 2026-12-29).
export function ReviewADrink({ bottles, recipes }: { bottles: readonly Bottle[]; recipes: readonly ReviewRecipe[] }) {
  const { open, show, close } = useSheet()
  const [query, setQuery] = useState(''), [picked, setPicked] = useState<Drink | null>(null)
  const drinks: Drink[] = open ? [
    ...bottles.filter((bottle, index) => bottles.findIndex(other => sameDrink(other, bottle)) === index).map(bottle => ({ target: { kind: 'bottle' as const, id: bottle.id }, name: bottle.name, type: kindLabel(bottle.kind), bottle })),
    ...recipes.map(recipe => ({ target: { kind: 'recipe' as const, id: recipe.id }, name: recipe.name, type: capitalize(recipe.alcoholType), recipe })),
  ] : []
  const typed = query.trim(), found = typed ? search(drinks, typed, drink => [drink.name, drink.type]).items : []
  return <>
    <button type="button" className={finder.secondary} aria-haspopup="dialog" onClick={() => { setQuery(''); setPicked(null); show(true) }}><StarIcon size={18} />Review a drink</button>
    {open && <Sheet title={picked ? picked.name : 'Review a drink'} onClose={close}>
      {picked ? <ReviewForm target={picked.target} onClose={close} /> : <>
        <input type="search" className="sf-input" placeholder="What did you drink?" aria-label="What did you drink?" value={query} onChange={event => setQuery(event.target.value)} />
        <p className={found.length || !typed ? finder.srOnly : finder.hint} role="status">{!typed ? '' : found.length ? `${found.length} found` : 'No match. Check the spelling.'}</p>
        {found.length > 0 && <ul className={styles.found}>{found.slice(0, FOUND).map(drink => <li key={keyOf(drink.target)}><button type="button" onClick={() => setPicked(drink)}>
          {drink.bottle ? <BottlePicture bottle={drink.bottle} className={styles.picture} /> : <RecipeImage row={drink.recipe!} width={48} height={56} className={styles.picture} />}
          <span><b>{drink.name}</b><small>{drink.type}</small></span>
        </button></li>)}</ul>}
      </>}
    </Sheet>}
  </>
}
