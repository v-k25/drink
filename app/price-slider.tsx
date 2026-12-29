'use client'

import type { CSSProperties, ReactNode } from 'react'
import styles from './price-slider.module.css'

// One price, three ways to set it: drag the slider, tap − and +, or type the amount. The slider moves between `stops` (rupees),
// evenly spaced however far apart the prices are. A typed amount stays exactly as typed; the thumb goes to the nearest stop.
// The parent keeps the text, so an empty or impossible amount stays on screen with its error.

const digits = (text: string) => text.replace(/\D/g, '')
const grouped = (text: string) => digits(text) ? Number(digits(text)).toLocaleString('en-IN') : ''

export function PriceSlider({ id, label, hideLabel = false, prefix, icon, stops, plus = false, open = false, value, onChange, children, error }: {
  id: string; label: string; hideLabel?: boolean
  icon?: ReactNode // before the label
  prefix?: string // "Up to", before the amount
  stops: readonly number[]; value: string; onChange: (value: string) => void
  plus?: boolean // the last stop reads "₹2,000+"
  open?: boolean // this amount is that "+": no upper limit, so the "Up to" goes
  children?: ReactNode // what this amount gets you, under the slider
  error?: string | null
}) {
  const amount = Number(digits(value)), last = stops.length - 1
  const nearest = stops.reduce((best, stop, index) => Math.abs(stop - amount) < Math.abs(stops[best] - amount) ? index : best, 0)
  const below = stops.findLast(stop => stop < amount), above = stops.find(stop => stop > amount)
  const rupees = (stop: number) => '₹' + stop.toLocaleString('en-IN')
  const set = (stop: number | undefined) => { if (stop !== undefined) onChange(String(stop)) }
  return <div className={styles.slider}>
    <label htmlFor={id} className={hideLabel ? styles.hidden : styles.label}>{icon}{label}</label>
    <div className={styles.amount}>
      <button type="button" aria-label="Lower" disabled={below === undefined} onClick={() => set(below)}>−</button>
      <span className={styles.value}>
        {prefix && <small>{open ? '\u00a0' : prefix}</small>}
        <span className={styles.money}><span aria-hidden="true">₹</span><input id={id} inputMode="numeric" autoComplete="off" value={grouped(value)} style={{ '--digits': Math.max(1, grouped(value).length) } as CSSProperties}
          aria-invalid={error ? true : undefined} aria-describedby={`${id}-note`} onChange={event => onChange(digits(event.target.value).slice(0, 7))} />{open && <span aria-hidden="true">+</span>}</span>
      </span>
      <button type="button" aria-label="Higher" disabled={above === undefined} onClick={() => set(above)}>+</button>
    </div>
    {last > 0 && <>
      {/* Only the thumb can be dragged, so scrolling past the track can't change the price. A tap on the track still moves it. */}
      <div className={styles.track} style={{ '--at': nearest / last } as CSSProperties} onClick={event => {
        if (event.target !== event.currentTarget) return
        const box = event.currentTarget.getBoundingClientRect(), thumb = 44
        set(stops[Math.round(Math.min(1, Math.max(0, (event.clientX - box.left - thumb / 2) / (box.width - thumb))) * last)])
      }}>
        <input type="range" min={0} max={last} step={1} value={nearest} aria-label={`${label} slider`} aria-valuetext={open ? `${rupees(stops[nearest])} or more` : `${prefix ? prefix + ' ' : ''}${rupees(stops[nearest])}`} onChange={event => set(stops[Number(event.target.value)])} />
      </div>
      <div className={styles.ends} aria-hidden="true"><span>{rupees(stops[0])}</span><span>{rupees(stops[last])}{plus && '+'}</span></div>
    </>}
    <p id={`${id}-note`} className={error ? styles.error : styles.note} role="status">{error || children}</p>
  </div>
}
