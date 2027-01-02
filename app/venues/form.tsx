'use client'

import { useActionState, useState, type FormEvent } from 'react'
import { AlertIcon, CheckIcon } from '../icons'
import styles from '../early-access/form.module.css'
import { submitVenueEnquiry, type VenueState } from './actions'
import { MAX_LENGTH, checkEnquiry, type Errors, type Field, type Values } from './enquiry'

const INPUTS: { field: Field; label: string; type?: string; autoComplete?: string }[] = [
  { field: 'venue', label: 'Venue name', autoComplete: 'organization' },
  { field: 'area', label: 'Area in Jaipur' },
  { field: 'name', label: 'Your name and role', autoComplete: 'name' },
  { field: 'phone', label: 'Phone or WhatsApp', type: 'tel', autoComplete: 'tel' },
]

// The same rules run here first, so mistakes show before a round trip. The server still checks everything.
export default function VenueForm() {
  const [clientErrors, setClientErrors] = useState<Errors | null>(null)
  const [state, action, pending] = useActionState<VenueState, FormData>(async (previous, data) => {
    try { return await submitVenueEnquiry(previous, data) } catch { return { status: 'error' } }
  }, { status: 'idle' })
  const errors = clientErrors ?? state.errors ?? {}

  function check(event: FormEvent<HTMLFormElement>) {
    const form = event.currentTarget, data = new FormData(form)
    const values = Object.fromEntries(['venue', 'area', 'name', 'phone', 'note'].map(field => [field, String(data.get(field) ?? '')])) as Values
    const found = checkEnquiry(values, data.get('consent') !== null)
    setClientErrors(found)
    const first = Object.keys(found)[0]
    if (!first) return
    event.preventDefault()
    form.querySelector<HTMLElement>(`#venue-${first}`)?.focus()
  }
  const clear = (field: Field | 'consent') => { if (errors[field]) setClientErrors({ ...errors, [field]: undefined }) }
  const message = (field: Field | 'consent') => errors[field] && <p id={`venue-${field}-error`} className={styles.error}><AlertIcon size={18} />{errors[field]}</p>
  const described = (field: Field | 'consent') => ({ 'aria-invalid': Boolean(errors[field]), 'aria-describedby': errors[field] ? `venue-${field}-error` : undefined })

  return <div className={styles.wrap}>
    <div role="status" aria-live="polite" aria-atomic="true">
      {state.status === 'success' && <div className={styles.done}><span className={styles.tick}><CheckIcon size={40} /></span><h3>Thank you</h3><p>We have your details and will be in touch.</p></div>}
      {state.status === 'limited' && <p className={styles.note}>Too many submissions. Please try again in five minutes.</p>}
      {state.status === 'error' && <div className={`${styles.note} ${styles.noteError}`}><b><AlertIcon size={18} />That didn’t go through</b>Your details are still here. Try again, or email us.</div>}
    </div>
    {state.status !== 'success' && <form action={action} onSubmit={check} onReset={event => event.preventDefault()} noValidate className={styles.form} aria-busy={pending}>
      {INPUTS.map(({ field, label, type = 'text', autoComplete }) => <div key={field} className={`sf-field${errors[field] ? ' sf-field--error' : ''}`}>
        <label htmlFor={`venue-${field}`}>{label}</label>
        <input id={`venue-${field}`} className="sf-input" name={field} type={type} autoComplete={autoComplete} maxLength={MAX_LENGTH[field]} defaultValue={state.values?.[field]} required onChange={() => clear(field)} {...described(field)} />
        {message(field)}
      </div>)}
      <div className={`sf-field${errors.note ? ' sf-field--error' : ''}`}>
        <label htmlFor="venue-note">Anything you’d like to ask? Optional</label>
        <textarea id="venue-note" className="sf-input" name="note" rows={3} maxLength={MAX_LENGTH.note} defaultValue={state.values?.note} onChange={() => clear('note')} {...described('note')} />
        {message('note')}
      </div>
      <div className={styles.choices}>
        <label className={`sf-choice${errors.consent ? ` ${styles.invalid}` : ''}`}>
          <input id="venue-consent" type="checkbox" name="consent" required onChange={() => clear('consent')} {...described('consent')} />
          <span><b>Socifer can contact me about partnering.</b><small>See the <a href="/privacy">privacy note</a>.</small></span>
        </label>
        {message('consent')}
      </div>
      <input name="company" tabIndex={-1} autoComplete="off" className="honeypot" aria-hidden="true" />
      <button className={`sf-btn sf-btn--primary sf-btn--block ${styles.submit}`} type="submit" disabled={pending}>
        {pending ? <><span className="sf-spinner" aria-hidden="true" />Sending</> : state.status === 'error' ? 'Try again' : 'Send'}
      </button>
    </form>}
  </div>
}
