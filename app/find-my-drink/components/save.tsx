'use client'

import { useEffect, useState } from 'react'
import styles from '../finder.module.css'

const storageKey = 'socifer:saved:v1'
const changed = 'socifer:saved-change'

function readSaved(): string[] {
  const ids: unknown = JSON.parse(localStorage.getItem(storageKey) ?? '[]')
  if (!Array.isArray(ids) || ids.some(id => typeof id !== 'string')) throw new Error('Invalid saved list')
  return ids
}

export function useSaved() {
  const [saved, setSaved] = useState<string[] | null>(null)
  const [error, setError] = useState(false)
  useEffect(() => {
    function refresh() {
      try { setSaved(readSaved()); setError(false) } catch { setError(true) }
    }
    refresh()
    window.addEventListener(changed, refresh)
    window.addEventListener('storage', refresh)
    return () => {
      window.removeEventListener(changed, refresh)
      window.removeEventListener('storage', refresh)
    }
  }, [])
  return { saved, error, setError }
}

// Compact is the heart alone, for lists.
export function Save({ id, name, compact = false }: { id: string; name: string; compact?: boolean }) {
  const { saved, error, setError } = useSaved()
  if (error) return <small role="status">Can’t save in this browser.</small>
  const active = saved?.includes(id) ?? false
  function toggle() {
    try {
      const ids = readSaved()
      localStorage.setItem(storageKey, JSON.stringify(ids.includes(id) ? ids.filter(key => key !== id) : [...ids, id]))
      window.dispatchEvent(new Event(changed))
    } catch { setError(true) }
  }
  return <button className={`${styles.save} ${compact ? styles.saveCompact : ''}`.trim()} type="button" disabled={!saved} aria-pressed={active} aria-label={`Save ${name}`} onClick={toggle}><svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill={active ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="2" strokeLinejoin="round"><path d="M12 21 3.5 12C-2 5 7 0 12 7c5-7 14-2 8.5 5Z" /></svg>{!compact && (active ? 'Saved' : 'Save')}</button>
}
