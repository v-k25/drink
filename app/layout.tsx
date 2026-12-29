import './globals.css'
import './tokens.css'
import './ui.css'
import type { Metadata, Viewport } from 'next'

// Every page inherits these. './' is the page's own address without its query, so filtered copies count as one page.
export const metadata: Metadata = {
  metadataBase: new URL('https://www.socifer.com'),
  title: 'Socifer | Drinks, recipes and party planning in Jaipur',
  description: 'Discover cocktails and mocktails, find bottles in your budget and build a party shopping list with estimated Jaipur prices. Free, no sign-up.',
  alternates: { canonical: './' },
  openGraph: { type: 'website', siteName: 'Socifer', locale: 'en_IN', url: './' },
  twitter: { card: 'summary_large_image' },
}
export const viewport: Viewport = { themeColor: '#101010', colorScheme: 'dark' }

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return <html lang="en"><body>{children}</body></html>
}
