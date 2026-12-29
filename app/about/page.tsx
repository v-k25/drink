import type { Metadata } from 'next'
import InfoPage from '../info-page'

export const metadata: Metadata = { title: 'About | Socifer', description: 'Socifer helps adults in Jaipur choose a drink, make cocktails and mocktails, and estimate a party budget.' }

export default function AboutPage() {
  return <InfoPage title="About Socifer">
    <p>Socifer helps adults in Jaipur choose a drink, make cocktails and mocktails, and estimate a party budget. The tools are free. No sign-up needed.</p>
    <h2 id="contact">Contact</h2>
    <p>Run a venue in Jaipur? See <a href="/venues">Partner with Socifer</a>.</p>
    <p>Have feedback or a privacy question? Email <a href="mailto:partners@socifer.com">partners@socifer.com</a>.</p>
  </InfoPage>
}
