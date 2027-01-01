import { guides, guidePath } from '../../jaipur/guides'
import type { Metadata } from 'next'
import { eligibilityAccepted } from '../../../server/age-gate'
import { readCatalogue } from '../../../server/catalogue'
import { loadRecipes } from '../../../server/recipes'
import { KINDS, toBottles } from '../../catalogue/bottle'
import InfoPage from '../../info-page'
import { AgeWall } from '../gate'
import styles from './directory.module.css'

export const metadata: Metadata = {
  title: 'Cocktail recipes, mocktails and Jaipur bottle prices | Socifer',
  description: 'Browse cocktails and mocktails by name, or choose a spirit, wine or beer to compare bottle sizes and estimated prices in Jaipur.',
}

export default async function Directory() {
  const [eligible, recipes, products] = await Promise.all([eligibilityAccepted(), loadRecipes(), readCatalogue().catch(() => null)])
  const bottles = toBottles(products ?? [])
  const groups = [
    ...['cocktail', 'mocktail'].map(type => ({
      title: type === 'cocktail' ? 'Cocktail recipes' : 'Mocktail recipes',
      links: (recipes.state === 'ok' ? recipes.data : []).filter(row => row.alcoholType === type)
        .map(row => ({ href: '/find-my-drink/' + row.id, label: row.name })),
    })),
    ...KINDS.map(kind => ({
      title: kind === 'rtd' ? 'Ready to drink' : kind[0].toUpperCase() + kind.slice(1),
      links: bottles.filter(row => row.kind === kind)
        .map(row => ({ href: '/find-my-drink/bottle/' + row.id, label: row.name + ' · ' + row.sizeMl + ' ml' })),
    })),
  ].filter(group => group.links.length)

  const page = <InfoPage title="Drink directory">
    <p>Pick a recipe for ingredients and steps, or a bottle for its estimated price in Jaipur.</p>
    <nav aria-label="Jaipur price comparisons" className={styles.jump}>
      {guides.map(kind => <a key={kind} href={guidePath(kind)}>Compare {kind} prices</a>)}
    </nav>
    {(!products || recipes.state !== 'ok') && <p>Part of the directory couldn’t load. <a href="/find-my-drink/directory">Try again</a></p>}
    <nav aria-label="Jump to a category" className={styles.jump}>
      {groups.map(({ title }) => <a key={title} href={'#' + title.replaceAll(' ', '-')}>{title}</a>)}
    </nav>
    {groups.map(({ title, links }) => <section key={title}>
      <h2 id={title.replaceAll(' ', '-')}>{title}</h2>
      <ul className={styles.list}>
        {links.sort((a, b) => a.label.localeCompare(b.label, 'en-IN')).map(({ href, label }) =>
          <li key={href}><a href={href}>{label}</a></li>)}
      </ul>
    </section>)}
  </InfoPage>
  return eligible ? page : <AgeWall>{page}</AgeWall>
}
