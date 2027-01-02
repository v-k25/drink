import { recipeNotes } from '../recipe-notes'
import { guides, guideLabel, guidePath } from '../../jaipur/guides'
import type { Bottle } from '../../catalogue/bottle'
import { bottlesFor, standardDrinks, unlistedNames } from '../pairing'
import { BottleCard } from './bottle-card'
import { Save } from './save'
import { ListingPending } from './pending-overlay'
import Link from 'next/link'
import Description from './description'
import Making from './making'
import StartButton from './start-button'
import RecipeCard from './recipe-card'
import Shell from './shell'
import { capitalize, typeLabel, safeResultsHref, type RecipeRow } from '../recipe'
import RecipeImage from './recipe-image'
import { ArrowLeftIcon } from '../../icons'
import { metricIngredients } from '../metric'
import { Unavailable } from './states'
import { Reviews } from '../../reviews/reviews'
import type { Review } from '../../reviews/rules'
import credits from '../photo-credits.json'
import styles from '../finder.module.css'

type PhotoCredit = { title: string; author: string; licence: string; licenceUrl: string; page: string; shows?: string }

export function DetailUnavailable() {
  return <Shell current="recipes">
    <div className={styles.detailBody}>
      <Link href="/find-my-drink" className={styles.backLink}><ArrowLeftIcon size={18} />All ways to find a drink</Link>
      <Unavailable />
    </div>
  </Shell>
}

export default function Detail({ recipe, related, bottles, reviews, returnTo }: { bottles: Bottle[]; reviews: Review[] | null; recipe: RecipeRow; related: RecipeRow[] | null; returnTo?: string }) {
  const note = recipeNotes[recipe.id]
  const resultsHref = safeResultsHref(returnTo)
  const pairs = bottlesFor(recipe, bottles), missing = unlistedNames(recipe), drinks = standardDrinks(recipe)
  const guide = guides.find(kind => kind === pairs[0]?.kind)
  // Licensed photos must name the photographer and the licence.
  const photo = (credits as Record<string, PhotoCredit>)[recipe.id]
  // Metric display lines: each source line rewritten metric-first where it can be safely converted; stored quantities are never rewritten.
  const metric = metricIngredients(recipe.ingredients)
  const allergens = recipe.allergens === null ? 'not specified' : recipe.allergens.length > 0 ? recipe.allergens.join(', ') : 'none listed'
  const caffeine = recipe.hasCaffeine === null ? 'not specified' : recipe.hasCaffeine ? 'contains' : 'none reported'
  // Spec chips: tiny label over the value. The plain "Label: value" string stays
  // in the DOM (visually hidden) as the chip's accessible text.
  const specs: { label: string; value: string; shown?: string }[] = []
  if (recipe.glassware !== null) specs.push({ label: 'Glass', value: recipe.glassware })
  if (recipe.preparationMethod !== null) specs.push({ label: 'Method', value: recipe.preparationMethod, shown: capitalize(recipe.preparationMethod) })
  if (recipe.iceType !== null) specs.push({ label: 'Ice', value: recipe.iceType, shown: recipe.iceType === 'Ice' ? 'Yes' : undefined })
  if (recipe.garnish !== null) specs.push({ label: 'Garnish', value: recipe.garnish })
  if (recipe.recipeYield !== null) specs.push({ label: 'Yield', value: recipe.recipeYield })
  if (recipe.prepTimeMin !== null) specs.push({ label: 'Prep', value: `${recipe.prepTimeMin} min` })
  if (recipe.abv !== null) specs.push({ label: 'ABV', value: `${String(recipe.abv)}%` })
  if (drinks !== null) specs.push({ label: 'Alcohol', value: `About ${drinks} standard ${drinks <= 1 ? 'drink' : 'drinks'}` })
  specs.push({ label: 'Allergens', value: allergens }, { label: 'Caffeine', value: caffeine })
  return <Shell current="recipes">
    <div className={styles.detailBody}>
      <article className={styles.detailPage}>
        <Link href={resultsHref} className={styles.backLink}><ArrowLeftIcon size={18} />Back to results<ListingPending /></Link>
        <div className={styles.titleBlock}>
          <p className={styles.typeLine}>{typeLabel(recipe.alcoholType, recipe.baseSpirit)}</p>
          <h1>{recipe.name}</h1>
          {recipe.description !== null && <Description text={recipe.description} />}
          <ul className={styles.specChips} aria-label="Recipe details">
            {specs.map(spec => <li key={spec.label} className={spec.value === 'not specified' ? styles.srOnly : styles.specChip}>
              {spec.value !== 'not specified' && <span aria-hidden="true"><small>{spec.label}</small>{spec.shown ?? spec.value}</span>}
              <span className={styles.srOnly}>{spec.label}: {spec.value}</span>
            </li>)}
          </ul>
          <div className={styles.detailJumps}><StartButton hasSteps={recipe.preparation.length > 0} /><Save id={'recipe:' + recipe.id} name={recipe.name} /><a href="#ingredients" className={styles.filter}>Ingredients</a></div>
        </div>
        <section className={styles.makeSection} aria-labelledby="making-title">
          <h2 id="making-title" className={styles.srOnly}>Make it</h2>
          {note && <details className={styles.recipeTip}>
            <summary><span lang="hi-Latn">{note[0]}</span> <span lang="hi">हिंदी में</span></summary>
            <p lang="hi">{note[1]}</p>
          </details>}
          <Making name={recipe.name} ingredients={metric.lines.map(line => line.display)} steps={recipe.preparation} />
        </section>
        <RecipeImage key={`${recipe.id}:${recipe.imageUrl}`} row={recipe} width={1200} height={750} className={styles.heroImage} />
        {(pairs.length > 0 || missing.length > 0) && <section className={`${styles.pairing} ${styles.kindGroup}`} aria-labelledby="pairing-title">
          <div className={styles.kindHead}><h2 id="pairing-title">Bottles that work</h2>{pairs.length > 0 && <Link href={`/find-my-drink?mode=bottles&kind=${pairs[0].kind}`}>See all</Link>}</div>
          {missing.length > 0 && <p className={styles.hint}>You also need {new Intl.ListFormat('en', { type: 'conjunction' }).format(missing)}, which we don’t list.</p>}
          {pairs.length > 0 && <ul className={styles.bottleGrid}>{pairs.map(bottle => <BottleCard key={bottle.id} bottle={bottle} />)}</ul>}
          {guide && <Link className={styles.backLink} href={guidePath(guide)} prefetch={false}>Compare {guideLabel(guide).toLowerCase()} prices in Jaipur →</Link>}
        </section>}
        <Reviews target={{ kind: 'recipe', id: recipe.id }} name={recipe.name} reviews={reviews} />
        <details className={styles.sourceContext}>
          <summary>Source &amp; recipe context</summary>
          <p>Source: <a href={recipe.sourceUrl} target="_blank" rel="noreferrer">{recipe.sourceName}</a>.</p>
          {photo && <p>Photo{photo.shows ? ` (${photo.shows})` : ''}: <a href={photo.page} target="_blank" rel="noreferrer">{photo.author}</a>, <a href={photo.licenceUrl} target="_blank" rel="noreferrer">{photo.licence}</a>, cropped.</p>}
          {drinks !== null && <p>A standard drink is 10 g of alcohol, about 30 ml of spirit. The count is an estimate from typical strengths.</p>}
          <p>Allergens and caffeine may not be listed.</p>
        </details>
        <a className={styles.collectionLink} href={`/recipes/${recipe.alcoholType}s`}>Easy {recipe.alcoholType}s with 3 ingredients or fewer →</a>
        {related !== null && related.length > 0 && <section className={styles.related} aria-labelledby="related-title">
          <h2 id="related-title">More like this</h2>
          <div className={styles.relatedGrid}>{related.map(row => <RecipeCard key={row.id} row={row} returnTo={returnTo ? resultsHref : undefined} preserveAnchor />)}</div>
        </section>}
      </article>
    </div>
  </Shell>
}
