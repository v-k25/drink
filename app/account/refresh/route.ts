import { allowRequest } from '../../../server/rate-limit'
import { redirect } from 'next/navigation'
import { clearSession, refreshSession } from '../session'

// Pages can't write cookies, so /account sends an expired session here; a route handler can rotate the tokens.
export async function GET() {
  if (!(await allowRequest('refresh'))) {
    return new Response('Please wait five minutes before retrying.', {
      status: 429, headers: { 'Cache-Control': 'private, no-store', 'Retry-After': '300' },
    })
  }
  const result = await refreshSession()
  if (result === 'ok') redirect('/account')
  if (result === 'retry') {
    return new Response('We couldn’t refresh your session. Reload this page to try again.', {
      status: 503, headers: { 'Cache-Control': 'private, no-store', 'Retry-After': '10' },
    })
  }
  await clearSession()
  redirect('/sign-in')
}
