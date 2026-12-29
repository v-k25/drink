import type { Metadata } from 'next'
import InfoPage from '../info-page'

export const metadata: Metadata = { title: 'Privacy | Socifer', description: 'What Socifer stores, where, and how to have it removed.' }

export default function PrivacyPage() {
  return <InfoPage title="Privacy">
    <h2>Booking updates</h2>
    <p>Joining the launch list sends us your email and city (Jaipur) for booking updates. It doesn’t create an account.</p>
    <h2>If you run a venue</h2>
    <p>The form for venues sends us your venue’s name and area, your name and role, your phone number and your question. We use them only to contact you about partnering.</p>
    <h2>On this browser</h2>
    <p>This browser remembers your age confirmation for 30 days, stores saved drinks and your planner draft, and keeps pantry choices and recent suggestions during the session. Clear site data to remove local copies.</p>
    <p>Shared links may include searches and preferences.</p>
    <h2>If you sign in</h2>
    <p>We use your email for verification and cookies to keep you signed in. Supabase provides authentication and database storage.</p>
    <h2>If you write a review</h2>
    <p>We store your name, stars and comment with your account. Once we approve a review, everyone can see it, but not your email. You can change or delete it on the drink’s page.</p>
    <h2>Removing your details</h2>
    <p>Email <a href="mailto:partners@socifer.com">partners@socifer.com</a> to request removal.</p>
  </InfoPage>
}
