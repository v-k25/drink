import type { Metadata } from 'next'
import AuthPage from '../account/auth-page'

export const metadata: Metadata = { title: 'Sign in | Socifer', robots: { index: false } }

export default function SignInPage({ searchParams }: { searchParams: Promise<{ next?: string | string[] }> }) {
  return <AuthPage mode="sign-in" searchParams={searchParams} />
}
