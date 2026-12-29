import type { MetadataRoute } from 'next'

// The pages anyone can open. Recipe and bottle pages are left out: a search engine only gets the age check there.
export default function sitemap(): MetadataRoute.Sitemap {
  return ['', '/find-my-drink', '/party-planner', '/venues', '/about', '/privacy', '/terms'].map(path => ({ url: 'https://www.socifer.com' + path }))
}
