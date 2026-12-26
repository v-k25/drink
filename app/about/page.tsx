import type { Metadata } from 'next'
import InfoPage from '../info-page'

export const metadata: Metadata = { title: 'About | Socifer', description: 'What Socifer does, and how to reach us.' }

export default function AboutPage() {
  return <InfoPage title="About Socifer">
    <p>Socifer helps adults in Jaipur choose a drink, make cocktails and mocktails, and estimate a party budget. The tools are free. No sign-up needed.</p>
    <h2 id="contact">Contact and venues</h2>
    <p>Have feedback, a privacy question or a venue in Jaipur? Email <a href="mailto:partners@socifer.com">partners@socifer.com</a>.</p>
  </InfoPage>
}
