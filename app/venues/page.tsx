import type { Metadata } from 'next'
import InfoPage from '../info-page'

export const metadata: Metadata = { title: 'For venues | Socifer', description: 'Run a bar, club, lounge or restaurant in Jaipur? Partner with Socifer.' }

const email = 'partners@socifer.com'
const message = ['Venue name:', 'Area in Jaipur:', 'Your name and role:', 'Phone or WhatsApp:', 'Anything you’d like to ask:'].join('\r\n')
const mailto = `mailto:${email}?subject=${encodeURIComponent('Partnering with Socifer')}&body=${encodeURIComponent(message)}`

export default function VenuesPage() {
  return <InfoPage title="Partner with Socifer">
    <p>Run a bar, club, lounge or restaurant in Jaipur? We’d like to hear from you.</p>
    <p>Socifer helps adults in Jaipur choose a drink and plan a party. Table bookings are next, and we’re looking for our first venues. Listing is free for now.</p>
    <h2>Get in touch</h2>
    <p>Send your venue’s name and area, your name and role, and the best number to reach you.</p>
    <p><a className="sf-btn sf-btn--primary" href={mailto}>Email us</a></p>
    <p>Or write to <a href={`mailto:${email}`}>{email}</a>.</p>
  </InfoPage>
}
