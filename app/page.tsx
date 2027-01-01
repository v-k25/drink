import { guides, guidePath } from './jaipur/guides'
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
  ['Whisky up to ₹1,000', '/find-my-drink?mode=bottles&kind=whisky&upto=1000'],
  ['Surprise me', '/find-my-drink?mode=random'],
]

// Tells search engines the site's name and logo.
const site = {
  '@context': 'https://schema.org', '@type': 'WebSite', name: 'Socifer', url: 'https://www.socifer.com/',
  publisher: { '@type': 'Organization', name: 'Socifer', url: 'https://www.socifer.com/', logo: 'https://www.socifer.com/apple-icon.png', email: 'partners@socifer.com', areaServed: 'Jaipur, Rajasthan, India' },
}

export default function Home() {
  return <div className={toolRoot} data-theme="landing">
    <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(site) }} />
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
      <p className={styles.guide}>Compare Jaipur prices for {guides.map((kind, i) => <span key={kind}>{i === 0 ? "" : i === guides.length - 1 ? " and " : ", "}<Link href={guidePath(kind)} prefetch={false}>{kind}</Link></span>)}. Browse the <Link href="/find-my-drink/directory" prefetch={false}>drink directory</Link> or <Link href="/party-planner">calculate your drinks budget</Link>.</p>
      <Link className={styles.venues} href="/venues"><span>Run a venue in Jaipur?</span><b>Partner with us →</b></Link>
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
    </main>
    <ToolFooter />
  </div>
}
