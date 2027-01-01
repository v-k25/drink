import Link from 'next/link'
import { archivo, manrope } from './fonts'
import { Wordmark } from './logo'
import { SearchIcon } from './find-my-drink/components/icons'
import AccountLink from './account/account-link'
import NavPending from './nav-pending'
import styles from './tool-shell.module.css'

export const toolFonts = `${archivo.variable} ${manrope.variable}`
export const toolRoot = `sf ${styles.root} ${toolFonts}`

const tabs = [
  ['home', '/', 'For you', 'M3 10 12 3l9 7v10H15v-7H9v7H3z'],
  ['finder', '/find-my-drink', 'Find a drink', 'M3 4h18L12 14 3 4M12 14v7m-5 0h10M7 8h10'],
  ['planner', '/party-planner', 'Planner', 'M4 6h16v15H4zM8 3v6m8-6v6M4 11h16m-12 5 2 2 5-4'],
  ['recipes', '/find-my-drink?mode=browse', 'Recipes', 'M12 6Q7 3 2 5v14q5-2 10 1 5-3 10-1V5q-5-2-10 1v14'],
  ['bottles', '/find-my-drink?mode=bottles', 'Bottles', 'M10 3h4v6l3 4v8H7v-8l3-4V3M7 15h10'],
] as const
export type ToolName = typeof tabs[number][0]

function Icon({ path }: { path: string }) {
  return <svg aria-hidden="true" width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" strokeLinecap="round"><path d={path} /></svg>
}

export function ToolHeader({ current }: { current?: ToolName | 'saved' }) {
  return <header className={styles.header} data-tool-header>
    <div className={styles.top}>
      <Link href="/" className={styles.wordmark} aria-label="Socifer home"><Wordmark label={null} /><NavPending /></Link>
      <div className={styles.city}><Icon path="M12 22S4 14 4 9a8 8 0 0 1 16 0q0 5-8 13ZM15 9a3 3 0 1 1-6 0 3 3 0 1 1 6 0" /><span>Jaipur<small>Rajasthan</small></span></div>
      {current === 'home' && <form className={styles.search} role="search" action="/find-my-drink">
        <input type="hidden" name="mode" value="browse" />
        <input type="search" name="q" maxLength={80} placeholder="Search drinks or ingredients" aria-label="Search drinks or ingredients" />
        <button aria-label="Search"><SearchIcon /></button>
      </form>}
      <AccountLink className={styles.account} />
      <Link href="/find-my-drink?mode=saved" className={styles.saved} aria-label="Saved drinks" aria-current={current === 'saved' ? 'page' : undefined}><Icon path="M12 21 3.5 12C-2 5 7 0 12 7c5-7 14-2 8.5 5Z" /><NavPending /></Link>
    </div>
    <nav className={styles.nav} aria-label="Explore">
      {tabs.map(([id, href, label, path]) => <Link key={id} href={href} aria-current={current === id ? 'page' : undefined}><Icon path={path} />{label}<NavPending /></Link>)}
    </nav>
  </header>
}

export function ToolFooter() {
  return <footer className={styles.footer} data-tool-footer>
    <nav aria-label="Footer navigation">
      <Link href="/">Home</Link>
      <Link href="/find-my-drink/directory" prefetch={false}>Drink directory</Link>
      <Link href="/about">About</Link>
      <Link href="/#early-access">Booking updates</Link>
      <Link href="/privacy">Privacy</Link>
      <Link href="/terms">Terms &amp; responsible use</Link>
      <Link href="/venues">For venues</Link>
      <Link href="/about#contact">Contact</Link>
    </nav>
    <p>For adults. Drink responsibly and never drink and drive.</p>
  </footer>
}
