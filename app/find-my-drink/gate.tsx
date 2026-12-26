'use client'

import { usePathname, useSearchParams } from 'next/navigation'
import { useState } from 'react'
import AgeCheck from '../age-check'
import { ToolFooter, ToolHeader, toolRoot } from '../tool-shell'
import { acceptEligibilityForm } from '../party-planner/actions'
import styles from './finder.module.css'

export default function Gate() {
  const [checked, setChecked] = useState(false)
  const params = useSearchParams()
  const pathname = usePathname()
  const mode = params.get('mode')
  const current = mode === 'saved' || mode === 'bottles' ? mode : mode === 'browse' || pathname !== '/find-my-drink' ? 'recipes' : 'finder'
  const next = pathname + (params.get('age') ? '' : params.toString() ? '?' + params.toString() : '')
  const message = params.get('age') === 'needed' ? 'Tick the box to continue.' : ''

  return <div className={`${styles.shell} ${toolRoot}`} data-theme="tools">
    <a href="#main" className="skip-link">Skip to content</a>
    <ToolHeader current={current} />
    <main id="main" tabIndex={-1}>
      <h1 className={styles.srOnly}>Find a Drink</h1>
      <AgeCheck lines={current === 'saved' ? ['Saved', 'drinks'] : current === 'bottles' ? ['Explore', 'bottles'] : current === 'recipes' ? ['Drink', 'recipes'] : ['Find', 'My Drink']} checked={checked} onCheckedChange={setChecked} continueLabel="Continue" busy={false} busyLabel="confirming…" message={message} form={{ action: acceptEligibilityForm, next }} />
    </main>
    <ToolFooter />
  </div>
}
