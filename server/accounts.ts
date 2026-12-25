import 'server-only'

import { supabase } from './supabase'

// Supabase Auth, one function per call. Cookies are app/account/session.ts; rules and messages are app/account/rules.ts.
// These return the raw response, or throw when Supabase can't be reached.

export type AuthUser = { id?: string; email?: string; phone?: string; user_metadata?: unknown }
export type Tokens = { access_token?: string; refresh_token?: string; user?: AuthUser }
export type Contact = { email: string } | { phone: string }

const auth = (method: 'GET' | 'POST' | 'PUT', path: string, body?: object, token?: string) =>
  supabase('public', `/auth/v1${path}`, { method, token, body: body && JSON.stringify(body), cache: 'no-store' })

// With `newAccount` Supabase creates the login if there isn't one, and saves that data on it.
export const sendCode = (contact: Contact, newAccount: object | null) =>
  auth('POST', '/otp', { ...contact, ...('phone' in contact ? { channel: 'sms' } : {}), create_user: newAccount !== null, ...(newAccount ? { data: newAccount } : {}) })

export const verifyCode = (contact: Contact, token: string) =>
  auth('POST', '/verify', { type: 'phone' in contact ? 'sms' : 'email', ...contact, token })

export const getUser = (token: string) => auth('GET', '/user', undefined, token)
export const saveUserData = (token: string, data: object) => auth('PUT', '/user', { data }, token)
export const refreshTokens = (refreshToken: string) => auth('POST', '/token?grant_type=refresh_token', { refresh_token: refreshToken })
// Ends the session on this device only.
export const revokeSession = (token: string) => auth('POST', '/logout?scope=local', undefined, token)

// Whether this email or phone already has a Socifer account (migration 20261104_socifer_account_exists).
// Only the secret key may call the function. Null means the check couldn't run.
export async function accountExists(address: string): Promise<boolean | null> {
  try {
    const response = await supabase('secret', '/rest/v1/rpc/socifer_account_exists', {
      method: 'POST', body: JSON.stringify({ p_address: address }), cache: 'no-store',
    })
    if (!response.ok) { console.error(`account: exists check status ${response.status}`); return null }
    const found: unknown = await response.json()
    return typeof found === 'boolean' ? found : null
  } catch {
    return null
  }
}
