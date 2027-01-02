import { guides, guidePath, guideLabel } from '../../../jaipur/guides'
import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { eligibilityAccepted } from '../../../../server/age-gate'
import { readCatalogue } from '../../../../server/catalogue'
import { loadRecipes } from '../../../../server/recipes'
import { readReviews } from '../../../../server/reviews'
import { toBottles, type Bottle } from '../../../catalogue/bottle'
import { BottlePicture } from '../../../catalogue/bottle-picture'
import { ArrowLeftIcon } from '../../../icons'
import { PRICE_LABEL, formatMoney } from '../../../party-planner/model'
import { Reviews } from '../../../reviews/reviews'
import { flavourLabel, kindLabel, sizeLabel } from '../../bottles'
import { BottleCard } from '../../components/bottle-card'
import RecipeCard from '../../components/recipe-card'
import { Save } from '../../components/save'
import Shell from '../../components/shell'
import { AgeWall } from '../../gate'
import { recipesFor, sameDrink, similarBottles } from '../../pairing'
import styles from '../../finder.module.css'

const RECIPES = 4
type Props = { params: Promise<{ id: string }> }
const money = (paise: number) => formatMoney(paise).replace(/\.00$/, '')
const unitPrice = (item: Bottle) => money(Math.round(item.pricePaise * 100 / item.sizeMl)) + ' per 100 ml'
const readBottles = async (): Promise<Bottle[] | null> => { try { return toBottles(await readCatalogue()) } catch { return null } }

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id } = await params
  const bottles = await readBottles(), bottle = bottles?.find(item => item.id === id)
  if (!bottles || !bottle) return { title: 'Explore bottles | Socifer' }
  const size = sizeLabel(bottle.sizeMl)
  const otherSize = bottles.some(item => item.id !== bottle.id && sameDrink(item, bottle))
  return {
    title: `${bottle.name} ${size} price in Jaipur | Socifer`,
    description: `${bottle.name}, ${size}: about ${money(bottle.pricePaise)} in Jaipur (estimate). ${unitPrice(bottle)}. ${bottle.abv}% alcohol.${otherSize ? ' Compare sizes.' : ''}`,
  }
}

export default async function BottlePage({ params }: Props) {
  const { id } = await params
  const [bottles, recipes] = await Promise.all([readBottles(), loadRecipes()])
  if (!bottles) return <Shell current="bottles"><div className={styles.detailBody}><h1>Bottles</h1><p>Prices aren’t loading right now. <a href={`/find-my-drink/bottle/${encodeURIComponent(id)}`}>Try again</a></p></div></Shell>
  const bottle = bottles.find(item => item.id === id)
  if (!bottle) notFound()
  const { less, similar, nearby, sizes } = similarBottles(bottles, bottle)
  const size = sizeLabel(bottle.sizeMl)
  const cheaper = less.find(item => item.sizeMl === bottle.sizeMl)
  const reviews = await readReviews('bottle', [bottle, ...sizes].map(item => item.id))
  const rows = recipes.state === 'ok' ? recipesFor(bottle, recipes.data) : []
  const kind = kindLabel(bottle.kind), flavour = flavourLabel(bottle.flavour, bottle.kind)
  const facts = [['Flavour', flavour], ['Size', sizeLabel(bottle.sizeMl)], ['Alcohol', `${bottle.abv}%`], ['Brand', bottle.brand]]
  const group = (title: string, slug: string, list: Bottle[], saving = false) => list.length > 0 && <section className={styles.kindGroup} aria-labelledby={slug}>
    <h2 id={slug}>{title}</h2>
    <ul className={styles.bottleGrid}>{list.map(item => <BottleCard key={item.id} bottle={item}
      note={saving && item.sizeMl === bottle.sizeMl ? `${unitPrice(item)} · ${money(bottle.pricePaise - item.pricePaise)} less` : unitPrice(item)} />)}</ul>
  </section>
  const guide = guides.find(item => item === bottle.kind)
  const page = <Shell current="bottles">
    <div className={`${styles.detailBody} ${styles.bottlePage}`}>
      <Link href={`/find-my-drink?mode=bottles&kind=${bottle.kind}`} className={styles.backLink}><ArrowLeftIcon size={18} />{kind} bottles</Link>
      {guide && <p><Link className={styles.backLink} href={guidePath(guide)} prefetch={false}>Compare {guideLabel(guide).toLowerCase()} prices in Jaipur →</Link></p>}
      <div className={styles.bottleHero}>
        <BottlePicture bottle={bottle} className={styles.bottleLarge} />
        <div>
          <p className={styles.typeLine}>{kind} · {size}</p>
          <h1>{bottle.name}</h1>
          <p className={styles.bottleCost}>{money(bottle.pricePaise)}</p>
          <p className={styles.hint}>{PRICE_LABEL} · {unitPrice(bottle)}</p>
          <Save id={'bottle:' + bottle.id} name={`${bottle.name}, ${sizeLabel(bottle.sizeMl)}`} />
        </div>
      </div>
      <ul className={styles.specChips} aria-label="Bottle details">{facts.map(([label, value]) => <li key={label} className={styles.specChip}><small>{label}</small> <span>{value}</span></li>)}</ul>
      <Reviews target={{ kind: 'bottle', id: bottle.id }} name={bottle.name} reviews={reviews} />
      {group('Other sizes', 'sizes', sizes)}
      <section className={styles.priceQuestions} aria-labelledby="price-questions">
        <h2 id="price-questions">Jaipur price questions</h2>
        <details>
          <summary>How much does {bottle.name} cost in Jaipur?</summary>
          <p>Socifer’s Jaipur catalogue estimates {money(bottle.pricePaise)} for {size}. This is a planning estimate. Shop prices and availability can vary.</p>
        </details>
        <details>
          <summary>Which sizes are listed?</summary>
          {sizes.length ? <p>{[bottle, ...sizes].sort((a, b) => a.sizeMl - b.sizeMl)
            .map(item => sizeLabel(item.sizeMl) + ' at ' + money(item.pricePaise)).join(' · ')}</p>
            : <p>Our catalogue lists only the {size} size for this drink. Other sizes may be available in shops.</p>}
        </details>
        {cheaper && <details>
          <summary>Is there a lower-priced option for {size}?</summary>
          <p>{cheaper.name} has a similar flavour profile and costs an estimated {money(cheaper.pricePaise)} for {size}, or {money(bottle.pricePaise - cheaper.pricePaise)} less.</p>
        </details>}
      </section>
      {group('Similar flavour, for less', 'less', less, true)}
      {group('Similar flavour', 'similar', similar)}
      {group('Close in price', 'nearby', nearby)}
      {rows.length > 0 && <section className={styles.kindGroup} aria-labelledby="recipes">
        <div className={styles.kindHead}><h2 id="recipes">{kind} recipes</h2>{rows.length > RECIPES && <Link href={`/find-my-drink?mode=browse&type=${bottle.kind}`}>See all<span className={styles.srOnly}> {kind.toLowerCase()} recipes</span></Link>}</div>
        <div className={styles.relatedGrid}>{rows.slice(0, RECIPES).map(row => <RecipeCard key={row.id} row={row} asHeading showType={false} />)}</div>
        {rows.some(row => row.ingredients.length <= 3) && <Link className={styles.backLink} href="/recipes/cocktails" prefetch={false}>Easy cocktails with 3 ingredients or fewer →</Link>}
      </section>}
    </div>
  </Shell>
  return await eligibilityAccepted() ? page : <AgeWall>{page}</AgeWall>
}
