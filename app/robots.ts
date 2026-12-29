import type { MetadataRoute } from 'next'

// Open to search engines since 2026-12-29. Pages that don't belong in results say so themselves (`robots` in their metadata):
// a page blocked here could still be listed by its address, because the crawler never gets to read that.
export default function robots(): MetadataRoute.Robots {
  return { rules: { userAgent: '*', allow: '/' }, sitemap: 'https://www.socifer.com/sitemap.xml' }
}
