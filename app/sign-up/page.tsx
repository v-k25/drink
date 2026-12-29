import type { Metadata } from 'next'
import AuthPage from '../account/auth-page'

export const metadata: Metadata = { title: 'Create an account | Socifer', robots: { index: false } }

export default function SignUpPage({ searchParams }: { searchParams: Promise<{ next?: string | string[] }> }) {
  return <AuthPage mode="sign-up" searchParams={searchParams} />
}
