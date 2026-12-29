'use client'

import Link from 'next/link'
import { useEffect, useRef, useState, type Ref } from 'react'
import styles from './age-check.module.css'
import { AlertIcon } from './icons'

// The age check card for Party Planner and Find My Drink. Presentation only: each tool keeps its own confirm call and what happens after it.
// Continue stays enabled. Pressing it unticked shows the inline error and moves focus to the checkbox.
export default function AgeCheck({ title, checked, onCheckedChange, onContinue, continueLabel, busy, busyLabel, message, headingRef, form }: {
  title: string
  checked: boolean
  onCheckedChange: (checked: boolean) => void
  onContinue?: () => void
  continueLabel: string
  busy: boolean
  busyLabel: string
  message?: string
  headingRef?: Ref<HTMLHeadingElement>
  // Plain-form mode: the page posts to a server action, so the check also works without JavaScript. `next` is where the action sends the visitor after.
  form?: { action: (formData: FormData) => void | Promise<void>; next: string }
}) {
  const [missing, setMissing] = useState(false)
  const box = useRef<HTMLInputElement>(null)
  // A tick made before this code loaded (a slow phone) shows in the box but not in `checked`: take it over once.
  useEffect(() => {
    if (box.current?.checked) onCheckedChange(true)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  const showError = missing && !checked
  const fields = <>
    <label className={`sf-choice ${showError ? styles.invalid : ''}`.trim()}>
      <input ref={box} type="checkbox" name={form ? 'eligible' : undefined} checked={checked} aria-labelledby="age-check-label" aria-describedby={showError ? 'age-check-error' : undefined} aria-invalid={showError || undefined} onChange={event => { onCheckedChange(event.target.checked); if (event.target.checked) setMissing(false) }} />
      <span><b id="age-check-label">I meet the legal drinking-age requirements for Jaipur</b>{showError && <small id="age-check-error" role="alert" className={styles.error}><AlertIcon size={18} />Tick the box to continue</small>}</span>
    </label>
    <div className={styles.actions}>
      <button type={form ? 'submit' : 'button'} className="sf-btn sf-btn--primary sf-btn--block" aria-busy={busy || undefined} onClick={form ? undefined : () => {
        if (busy) return
        if (!checked) { setMissing(true); box.current?.focus(); return }
        onContinue?.()
      }}>{busy && <span className="sf-spinner" aria-hidden="true" />}{continueLabel}{busy && <span className={styles.sr}> ({busyLabel})</span>}</button>
      <Link href="/" className="sf-btn sf-btn--ghost sf-btn--block">No thanks, take me home</Link>
    </div>
  </>
  return <div className={styles.stage}><div className={`sf-age ${styles.card}`}>
    <p className="mark" aria-hidden="true">{title}</p>
    <h2 ref={headingRef} tabIndex={-1} className={styles.lead}>One quick check first.</h2>
    {message && <p className={styles.notice} role="status">{message}</p>}
    {form
      ? <form action={form.action} onSubmit={event => { if (!checked) { event.preventDefault(); setMissing(true); box.current?.focus() } }}><input type="hidden" name="next" value={form.next} />{fields}</form>
      : fields}
    <p className={styles.note}>We’ll remember this for 30 days.</p>
  </div></div>
}
