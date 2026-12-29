'use client'

import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import { CloseIcon } from './icons'
import styles from './sheet.module.css'

// A panel over the page: it slides up from the bottom on a phone and sits in the middle on wider screens.
// Opening one adds a step to the browser's history, so Back closes it, the way apps do.

export function useSheet<T = true>() {
  const [open, setOpen] = useState<T | null>(null)
  useEffect(() => {
    const back = () => setOpen(null)
    window.addEventListener('popstate', back)
    return () => window.removeEventListener('popstate', back)
  }, [])
  const show = useCallback((value: T) => { window.history.pushState(null, '', window.location.href); setOpen(value) }, [])
  const close = useCallback(() => window.history.back(), [])
  return { open, show, close }
}

export function Sheet({ title, onClose, children, footer }: { title: string; onClose: () => void; children: ReactNode; footer?: ReactNode }) {
  const dialog = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const from = document.activeElement
    dialog.current?.showModal()
    return () => { if (from instanceof HTMLElement) from.focus({ preventScroll: true }) }
  }, [])
  return <dialog ref={dialog} className={styles.sheet} aria-labelledby="sheet-title" onCancel={event => { event.preventDefault(); onClose() }} onClick={event => { if (event.target === event.currentTarget) onClose() }}>
    <div className={styles.inner}>
      <div className={styles.head}><h2 id="sheet-title" tabIndex={-1} autoFocus>{title}</h2><button type="button" aria-label="Close" onClick={onClose}><CloseIcon size={22} /></button></div>
      <div className={styles.body}>{children}</div>
      {footer && <div className={styles.foot}>{footer}</div>}
    </div>
  </dialog>
}
