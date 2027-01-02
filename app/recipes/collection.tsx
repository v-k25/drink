import { notFound } from 'next/navigation'
import { eligibilityAccepted } from '../../server/age-gate'
import { loadRecipes } from '../../server/recipes'
import { AgeWall } from '../find-my-drink/gate'
import { metricIngredients } from '../find-my-drink/metric'
import GuideLinks from '../jaipur/guide-links'
import { guides } from '../jaipur/guides'
import InfoPage from '../info-page'
import styles from './collection.module.css'

export default async function Collection({ type }: { type: 'cocktail' | 'mocktail' }) {
  const [eligible, recipes] = await Promise.all([eligibilityAccepted(), loadRecipes()])
  if (recipes.state !== 'ok') throw new Error('Recipe collection unavailable')
  const drinks = recipes.data.filter(row => row.alcoholType === type && row.ingredients.length <= 3)
    .sort((a, b) => a.name.localeCompare(b.name, 'en-IN'))
  if (!drinks.length) notFound()
  const cocktail = type === 'cocktail'
  const kinds = guides.filter(kind => drinks.some(row => row.baseSpirit === kind))
  const page = <InfoPage title={cocktail ? 'Easy cocktail recipes' : 'Easy mocktail recipes'}>
    <p>Each recipe lists three ingredients or fewer. Check the steps for extras like ice, garnishes or a salted rim.</p>
    <p>{cocktail
      ? 'Have orange juice? Pair it with sparkling wine for a Mimosa or vodka for a Screwdriver.'
      : 'For a fruity blend, try frozen mango with coconut water and lime. No blender? Stir grenadine into cola for a Roy Rogers.'}</p>
    <nav className={styles.links} aria-label="More recipes">
      {cocktail ? <a href="/recipes/mocktails">Easy mocktails →</a> : <a href="/recipes/cocktails">Easy cocktails →</a>}
      <a href="/find-my-drink/directory">All drinks →</a>
    </nav>
    {[1, 2, 3].map(count => {
      const group = drinks.filter(row => row.ingredients.length === count)
      return group.length > 0 && <section key={count} className={styles.group}>
        <h2>{count}-ingredient {type}s</h2>
        <div className={styles.grid}>
          {group.map(row => <a key={row.id} href={'/find-my-drink/' + row.id}>
            <img loading="lazy" src={'/images/discover/' + row.id + '.webp'} width="412" height="390" alt="" />
            <h3>{row.name}</h3>
            <ul>{metricIngredients(row.ingredients).lines.map(({ display }, i) =>
              <li key={i}>{display.replace(' (see notes)', '')}</li>)}</ul>
            <strong>View steps →</strong>
          </a>)}
        </div>
      </section>
    })}
    {cocktail && kinds.length > 0 && <>
      <h2>Compare Jaipur prices for these cocktails’ base drinks</h2>
      <GuideLinks kinds={kinds} />
    </>}
  </InfoPage>
  return eligible ? page : <AgeWall>{page}</AgeWall>
}
