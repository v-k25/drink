import './globals.css'
import './tokens.css'
import './ui.css'
import type { Metadata, Viewport } from 'next'

export const metadata: Metadata = {
  title: 'Socifer | Drinks, recipes and party planning in Jaipur',
  description: 'Discover cocktails and mocktails, find bottles in your budget and build a party shopping list with estimated Jaipur prices. Free, no sign-up.',
  robots: { index: false, follow: false },
}
export const viewport: Viewport = { themeColor: '#101010', colorScheme: 'dark' }

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return <html lang="en"><body>{children}</body></html>
}
