import type { Metadata } from 'next'
import { eligibilityAccepted } from '../../../server/age-gate'
import { readCatalogue } from '../../../server/catalogue'
import { toBottles } from '../../catalogue/bottle'
import { sizeLabel } from '../../find-my-drink/bottles'
import { AgeWall } from '../../find-my-drink/gate'
import InfoPage from '../../info-page'
import { formatMoney } from '../../party-planner/model'
import styles from './prices.module.css'

export const metadata: Metadata = {
  title: 'Whisky prices in Jaipur by brand and bottle size | Socifer',
  description: 'Compare estimated Jaipur whisky prices by bottle size, from the lowest price up. Find bottles under ₹1,000 and plan a party within your budget.',
}

export default async function WhiskyPrices() {
  const [eligible, products] = await Promise.all([eligibilityAccepted(), readCatalogue().catch(() => null)])
  const bottles = toBottles(products ?? []).filter(bottle => bottle.kind === 'whisky')
  const sizes = [...new Set(bottles.map(bottle => bottle.sizeMl))].sort((a, b) => b - a)
  const under = bottles.filter(bottle => bottle.pricePaise < 100000).length
  const page = <InfoPage title="Whisky prices in Jaipur">
    {bottles.length ? <>
      <p>Compare {bottles.length} bottles by size, lowest price first. Prices are estimates from Socifer’s Jaipur catalogue. Shops may differ in price and availability.</p>
      <nav className={styles.links} aria-label="Bottle sizes">
        {sizes.map(size => <a key={size} href={'#size-' + size}>{sizeLabel(size)}</a>)}
        <a href="/party-planner">Plan a party →</a>
      </nav>
      {under > 0 && <label className={styles.filter}>
        <input type="checkbox" /> Only whisky under ₹1,000 ({under})
      </label>}
      {sizes.map(size => <section className={styles.group} key={size}>
        <h2 id={'size-' + size}>{sizeLabel(size)} whisky</h2>
        <ul>
          {bottles.filter(bottle => bottle.sizeMl === size).map(bottle =>
            <li key={bottle.id} className={bottle.pricePaise >= 100000 ? styles.higher : undefined}>
              <a href={'/find-my-drink/bottle/' + bottle.id}>
                <span>{bottle.name}</span><strong>{formatMoney(bottle.pricePaise)}</strong>
              </a>
            </li>)}
        </ul>
        <p>No bottles under ₹1,000 in this size.</p>
      </section>)}
    </> : <p>Whisky prices are temporarily unavailable. <a href="/jaipur/whisky-prices">Try again</a></p>}
    <p><a href="/find-my-drink/directory">Browse all drinks</a></p>
  </InfoPage>
  return eligible ? page : <AgeWall>{page}</AgeWall>
}
