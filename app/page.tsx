import Link from 'next/link'
import EarlyAccessForm from './early-access/form'
import { picks } from './find-my-drink/picks'
import { ToolFooter, ToolHeader, toolRoot } from './tool-shell'
import styles from './home.module.css'

const browse = '/find-my-drink?mode=browse'
const collections = [
  ['Mocktails', browse + '&drink=mocktail'],
  ['Three ingredients or fewer', browse + '&max=3'],
  ['Blended drinks', browse + '&method=blend'],
  ['Bottles under ₹1,500', '/find-my-drink?mode=bottles&under=1500'],
  ['Surprise me', '/find-my-drink?mode=random'],
]

export default function Home() {
  return <div className={toolRoot} data-theme="landing">
    <a className="skip-link" href="#main">Skip to content</a>
    <ToolHeader current="home" />
    <main id="main" className={styles.home}>
      <h1 className={styles.srOnly}>Discover drinks and plan a party in Jaipur</h1>
      <section className={styles.hero} aria-label="Free tools, no sign-up">
        <Link href="/party-planner">
          <small>Party planner</small><strong>Hosting<br />in Jaipur?</strong><b>Build a shopping list　→</b>
        </Link>
        <Link href="/find-my-drink">
          <small>Find a drink</small><strong>What’s your<br />drink?</strong><b>Take the quiz　→</b>
        </Link>
      </section>
      <section aria-labelledby="picks">
        <div className={styles.heading}><h2 id="picks">Cocktail picks</h2><Link href={browse + '&drink=cocktail'}>See all →</Link></div>
        <div className={styles.shelf}>
          {picks.map(([id, name, base]) => <Link key={id} href={`/find-my-drink/${id}?from=${encodeURIComponent(browse)}`} prefetch={false}>
            <img src={`/images/discover/${id}.webp`} alt="" width="412" height="390" />
            <strong>{name}</strong><small>{base} · Cocktail</small>
          </Link>)}
        </div>
      </section>
      <section aria-labelledby="ingredients">
        <div className={styles.heading}><h2 id="ingredients">What do you have?</h2><Link href={browse + '&pantry=open#use-what-i-have'}>Pantry →</Link></div>
        <div className={styles.fruit}>
          {['Lime', 'Orange', 'Pineapple', 'Strawberry', 'Lemon', 'Watermelon'].map(name =>
            <Link key={name} prefetch={false} href={browse + '&q=' + name}>
              <img src={`/images/discover/${name.toLowerCase()}.webp`} alt="" width="180" height="180" loading="lazy" />{name}
            </Link>)}
        </div>
      </section>
      <section aria-labelledby="collections">
        <div className={styles.heading}><h2 id="collections">Explore more</h2></div>
        <div className={styles.collections}>{collections.map(([name, href]) => <Link className="sf-btn sf-btn--secondary" key={name} href={href}>{name}</Link>)}</div>
      </section>
      <section className={styles.join} id="early-access" aria-labelledby="early-title">
        <div><h2 id="early-title">Jaipur table bookings</h2><p>Bookings aren’t open yet. Get one email when they launch.</p></div>
        <EarlyAccessForm />
      </section>
      <section className={styles.info} aria-label="About Socifer">
        <div id="about"><h2>About Socifer</h2><p>Socifer helps adults in Jaipur choose a drink, make cocktails and mocktails, and estimate a party budget. The tools are free. No sign-up needed.</p></div>
        <div id="for-venues"><h2>Contact &amp; venue partnerships</h2><p>Have feedback, a privacy question or a venue in Jaipur? Email <a href="mailto:partners@socifer.com">partners@socifer.com</a>.</p></div>
        <div id="privacy"><h2>Privacy</h2><p>Joining the launch list sends us your email and city (Jaipur) for booking updates. It doesn’t create an account. Contact us to request removal.</p>
          <p>This browser remembers your age confirmation for 30 days, stores saved drinks and your planner draft, and keeps pantry choices and recent suggestions during the session. Clear site data to remove local copies. Shared links may include searches and preferences.</p>
          <p>If you use email sign-in, we use your email for verification and cookies to keep you signed in. Supabase provides authentication and database storage.</p></div>
        <div id="responsible-use"><h2>Terms &amp; responsible use</h2><p>Socifer doesn’t sell or deliver alcohol. Jaipur prices and quantities are estimates. Confirm availability and prices independently. Check ingredients and allergens before serving.</p>
          <p>Follow local drinking-age requirements. A shopping estimate is not a drinking target. Never drink and drive.</p>
          <p>Drink images are illustrative. Photo credits are on the recipe pages. Ingredient photos from Burst. The rooftop image does not identify a partner venue.</p></div>
      </section>
    </main>
    <ToolFooter />
  </div>
}
