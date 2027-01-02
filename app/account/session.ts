import 'server-only'

import { cookies } from 'next/headers'
import { cache } from 'react'
import { getUser, refreshTokens, revokeSession, type AuthUser, type Tokens } from '../../server/accounts'

// The signed-in session (docs/accounts-plan.md). Tokens live only in httpOnly cookies; server/accounts.ts talks to Supabase.
// Cookies can only be written in server actions and route handlers, so a page that finds an expired access token
// sends the browser to /account/refresh instead of refreshing during render (a refresh rotates the refresh token).

const ACCESS = 'sf_access'
const REFRESH = 'sf_refresh'
// Not httpOnly and not a credential: it only tells the static tool header to show "Account" instead of "Sign in".
export const SIGNED_IN_HINT = 'sf_signed_in'
const MONTH = 60 * 60 * 24 * 30
const secure = process.env.NODE_ENV === 'production'

export type Account = { id: string; email: string | null; phone: string | null }

export async function setSession(tokens: Tokens) {
  if (!tokens.access_token || !tokens.refresh_token) return false
  const jar = await cookies()
  const options = { httpOnly: true, sameSite: 'lax' as const, secure, path: '/', maxAge: MONTH }
  jar.set(ACCESS, tokens.access_token, options)
  jar.set(REFRESH, tokens.refresh_token, options)
  jar.set(SIGNED_IN_HINT, '1', { ...options, httpOnly: false })
  return true
}

export async function clearSession() {
  const jar = await cookies()
  for (const name of [ACCESS, REFRESH, SIGNED_IN_HINT]) jar.set(name, '', { httpOnly: name !== SIGNED_IN_HINT, sameSite: 'lax', secure, path: '/', maxAge: 0 })
}

const toAccount = (user: AuthUser): Account | null =>
  user.id ? { id: user.id, email: user.email || null, phone: user.phone ? `+${user.phone.replace(/^\+/, '')}` : null } : null

// 'refresh' means the access token has expired but a refresh token is there: send the browser to /account/refresh.
export const currentAccount = cache(async (): Promise<Account | 'refresh' | null> => {
  const jar = await cookies()
  const access = jar.get(ACCESS)?.value
  const refresh = jar.get(REFRESH)?.value
  if (!refresh) return null
  if (!access) return 'refresh'
  try {
    const response = await getUser(access)
    if (response.ok) return toAccount(await response.json() as AuthUser)
    return response.status === 401 || response.status === 403 ? 'refresh' : null
  } catch {
    return null
  }
})

// Server actions and route handlers only.
export async function refreshSession(): Promise<'ok' | 'invalid' | 'retry'> {
  const refresh = (await cookies()).get(REFRESH)?.value
  if (!refresh) return 'invalid'
  try {
    const response = await refreshTokens(refresh)
    if (!response.ok) {
      if (![400, 401, 403].includes(response.status)) return 'retry'
      const body = await response.json()
      const code = body.error_code ?? body.code
      return ['refresh_token_not_found', 'refresh_token_already_used', 'session_not_found', 'session_expired', 'user_not_found', 'user_banned'].includes(code) ? 'invalid' : 'retry'
    }
    return await setSession(await response.json() as Tokens) ? 'ok' : 'retry'
  } catch {
    return 'retry'
  }
}

// A working access token for a server action, or null when nobody is signed in. Throws when Supabase can't be reached.
export async function actionToken(): Promise<string | null> {
  const account = await currentAccount(), jar = await cookies()
  if (account === 'refresh') {
    const result = await refreshSession()
    if (result === 'retry') throw new Error('the account refresh failed')
    if (result === 'invalid') { await clearSession(); return null }
  } else if (!account) {
    if (jar.get(REFRESH)?.value) throw new Error('the account check failed')
    return null
  }
  return (await cookies()).get(ACCESS)?.value ?? null
}

export async function endSession() {
  const access = (await cookies()).get(ACCESS)?.value
  // A failure still clears the cookies.
  if (access) await revokeSession(access).catch(() => null)
  await clearSession()
}
