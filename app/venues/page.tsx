import type { Metadata } from 'next'
import InfoPage from '../info-page'
import VenueForm from './form'

export const metadata: Metadata = { title: 'For bars, clubs and restaurants in Jaipur | Socifer', description: 'Run a bar, club, lounge or restaurant in Jaipur? Partner with Socifer. Listing is free for now.' }

export default function VenuesPage() {
  return <InfoPage title="Partner with Socifer">
    <p>Run a bar, club, lounge or restaurant in Jaipur? We’d like to hear from you.</p>
    <p>Socifer helps adults in Jaipur choose a drink and plan a party. Table bookings are next, and we’re looking for our first venues. Listing is free for now.</p>
    <h2>Get in touch</h2>
    <p>Leave your details, or email <a href="mailto:partners@socifer.com?subject=Partnering%20with%20Socifer">partners@socifer.com</a>.</p>
    <VenueForm />
  </InfoPage>
}
