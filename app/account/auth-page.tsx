import Link from 'next/link'
import { redirect } from 'next/navigation'
import { ToolFooter, ToolHeader, toolRoot } from '../tool-shell'
import AuthForm from './auth-form'
import { afterSignIn, type Mode } from './rules'
import { currentAccount } from './session'
import styles from './account.module.css'

// /sign-in and /sign-up. Someone already signed in goes straight to their account. `next` is the drink they came from to review.
export default async function AuthPage({ mode, searchParams }: { mode: Mode; searchParams: Promise<{ next?: string | string[] }> }) {
  if (await currentAccount()) redirect('/account')
  const signUp = mode === 'sign-up', next = afterSignIn((await searchParams).next)
  const keep = next === '/account' ? '' : '?next=' + encodeURIComponent(next)
  return <div className={toolRoot} data-theme="tools">
    <a href="#main" className="skip-link">Skip to content</a>
    <ToolHeader />
    <main id="main" tabIndex={-1} className={styles.stage}>
      <div className={styles.panel}>
        <h1 className={styles.title}>{signUp ? 'Create an account' : 'Sign in'}</h1>
        <p className={styles.copy}>We’ll send you a one-time code. No password.</p>
        <AuthForm mode={mode} next={next} keep={keep} />
        <p className={styles.switch}>
          {signUp ? <>Have an account? <Link href={'/sign-in' + keep}>Sign in</Link></> : <>New here? <Link href={'/sign-up' + keep}>Create an account</Link></>}
        </p>
      </div>
    </main>
    <ToolFooter />
  </div>
}
