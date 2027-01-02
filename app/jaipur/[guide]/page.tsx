import type { Metadata } from 'next'
import { eligibilityAccepted } from '../../../server/age-gate'
import { readCatalogue } from '../../../server/catalogue'
import { toBottles } from '../../catalogue/bottle'
import { notFound } from 'next/navigation'
import { guideFor, guidePath, guideLabel } from '../guides'
import { sizeLabel } from '../../find-my-drink/bottles'
import { AgeWall } from '../../find-my-drink/gate'
import InfoPage from '../../info-page'
import { formatMoney } from '../../party-planner/model'
import styles from './prices.module.css'

type Props = { params: Promise<{ guide: string }> }

async function readGuide({ params }: Props) {
  const kind = guideFor('/jaipur/' + (await params).guide)
  if (!kind) notFound()
  const limit = kind === 'rtd' ? 15_000 : kind === 'beer' ? 20_000 : kind === 'gin' ? 250_000 : 100_000
  return { kind, title: guideLabel(kind), limit, budget: formatMoney(limit).replace('.00', '') }
}

export async function generateMetadata(props: Props): Promise<Metadata> {
  const { kind, title, budget } = await readGuide(props)
  return {
    title: `${title} prices in Jaipur by brand and size | Socifer`,
    description: kind === 'tequila'
      ? 'Check estimated Jaipur prices and bottle sizes for tequila and agave spirits. See the current agave spirit selection and plan your party budget.'
      : `Compare estimated Jaipur ${title.toLowerCase()} prices by size, lowest price first. Find options under ${budget} and plan a party within your budget.`,
  }
}

export default async function PriceGuide(props: Props) {
  const { kind, title, limit, budget } = await readGuide(props)
  const [eligible, products] = await Promise.all([eligibilityAccepted(), readCatalogue().catch(() => null)])
  const bottles = toBottles(products ?? []).filter(bottle => bottle.kind === kind)
  const sizes = [...new Set(bottles.map(bottle => bottle.sizeMl))].sort((a, b) => b - a)
  const under = bottles.filter(bottle => bottle.pricePaise < limit).length
  const prices = bottles.map(item => item.pricePaise)
  const page = <InfoPage title={`${title} prices in Jaipur`}>
    {bottles.length ? <>
      <p>{bottles.length === 1 ? 'One option is currently listed.' : `Compare ${bottles.length} options by size, lowest price first.`} Prices are estimates from Socifer’s Jaipur catalogue. Shops may differ in price and availability.</p>
      <details className={styles.local}>
        <summary lang="hi-Latn">Jaipur mein {title.toLowerCase()} ki keemat kya hai?</summary>
        <p lang="hi">जयपुर में {bottles.length === 1
          ? `${bottles[0].name} की ${sizeLabel(bottles[0].sizeMl)} बोतल की अनुमानित कीमत ${formatMoney(bottles[0].pricePaise)} है।`
          : `अलग-अलग ब्रांड और साइज़ की अनुमानित कीमतें ${formatMoney(Math.min(...prices))} से ${formatMoney(Math.max(...prices))} तक हैं। सही तुलना के लिए एक ही साइज़ चुनें।`} दुकान पर दाम अलग हो सकते हैं।</p>
      </details>
      <nav className={styles.links} aria-label="Bottle sizes">
        {sizes.map(size => <a key={size} href={'#size-' + size}>{sizeLabel(size)}</a>)}
        <a href="/party-planner">Plan a party →</a>
      </nav>
      {under > 0 && under < bottles.length && <label className={styles.filter}>
        <input type="checkbox" /> Only show prices under {budget} ({under})
      </label>}
      {sizes.map(size => <section className={styles.group} key={size}>
        <h2 id={'size-' + size}>{sizeLabel(size)} {title.toLowerCase()}</h2>
        <ul>
          {bottles.filter(bottle => bottle.sizeMl === size).map(bottle =>
            <li key={bottle.id} className={bottle.pricePaise >= limit ? styles.higher : undefined}>
              <a href={'/find-my-drink/bottle/' + bottle.id}>
                <span>{bottle.name}</span><strong>{formatMoney(bottle.pricePaise)}</strong>
              </a>
            </li>)}
        </ul>
        <p>No options under {budget} in this size.</p>
      </section>)}
    </> : <p>{title} prices are temporarily unavailable. <a href={guidePath(kind)}>Try again</a></p>}
    <p><a href="/find-my-drink/directory">Browse all drinks →</a></p>
  </InfoPage>
  return eligible ? page : <AgeWall>{page}</AgeWall>
}
