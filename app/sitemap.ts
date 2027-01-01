import { guides, guidePath } from './jaipur/guides'
import type { MetadataRoute } from 'next'
import { readCatalogue } from '../server/catalogue'
import { loadRecipes } from '../server/recipes'

export const revalidate = 3600

// Every page worth finding: the public ones, each recipe and each bottle. If the database can't be read, the rest still list.
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const [recipes, bottles] = await Promise.all([loadRecipes(), readCatalogue().catch(() => [])])
  const published = recipes.state === 'ok' ? recipes.data : []
  return ['', '/find-my-drink', '/party-planner', ...guides.map(guidePath), '/find-my-drink/directory', '/venues', '/about', '/privacy', '/terms',
    ...['cocktail', 'mocktail'].filter(type => published.some(row => row.alcoholType === type && row.ingredients.length <= 3)).map(type => '/recipes/' + type + 's'),
    ...published.map(({ id }) => '/find-my-drink/' + id),
    ...bottles.map(({ id }) => '/find-my-drink/bottle/' + id),
  ].map(path => ({ url: 'https://www.socifer.com' + path }))
}
