'use client'

import { guideFor } from '../jaipur/guides'
import { usePathname, useSearchParams } from 'next/navigation'
import { useState, type ReactNode } from 'react'
import AgeCheck from '../age-check'
import { ToolFooter, ToolHeader, toolRoot } from '../tool-shell'
import { acceptEligibilityForm } from '../party-planner/actions'
import styles from './finder.module.css'

// The age check on top of a recipe or a bottle, instead of in its place (approved by the user, 2026-12-29). Search engines can read
// the page; a visitor can't see it, or reach it with a keyboard or a screen reader, until they confirm. Google asks for this
// over sending everyone to a separate page: developers.google.com/search/docs/appearance/avoid-intrusive-interstitials
export function AgeWall({ children }: { children: ReactNode }) {
  const [checked, setChecked] = useState(false)
  const params = useSearchParams(), pathname = usePathname()
  const guide = guideFor(pathname)
  return <>
    <div className={styles.behindWall} inert>{children}</div>
    <div className={`${styles.ageWall} ${toolRoot}`} data-theme="tools" role="dialog" aria-modal="true" aria-label="Age check">
      <AgeCheck title={guide ? 'Jaipur prices' : pathname === '/find-my-drink/directory' ? 'Drink directory' : pathname.startsWith('/find-my-drink/bottle/') ? 'Bottles' : 'Recipes'} checked={checked} onCheckedChange={setChecked} continueLabel="Continue" busy={false} busyLabel="confirming…" form={{ action: acceptEligibilityForm, next: pathname + (!guide && !pathname.startsWith('/recipes/') && params.size ? '?' + params.toString() : '') }} />
    </div>
  </>
}

// The age check in place of the page, for the lists and tools.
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
      <AgeCheck title={current === 'saved' ? 'Saved drinks' : current === 'bottles' ? 'Bottles' : current === 'recipes' ? 'Recipes' : 'Find a drink'} checked={checked} onCheckedChange={setChecked} continueLabel="Continue" busy={false} busyLabel="confirming…" message={message} form={{ action: acceptEligibilityForm, next }} />
    </main>
    <ToolFooter />
  </div>
}
