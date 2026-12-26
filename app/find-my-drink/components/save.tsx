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

export function Save({ id, name }: { id: string; name: string }) {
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
  return <button className={styles.save} type="button" disabled={!saved} aria-pressed={active} aria-label={`Save ${name}`} onClick={toggle}>{active ? '♥ Saved' : '♡ Save'}</button>
}
