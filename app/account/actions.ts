'use server'

import { allowRequest } from '../../server/rate-limit'
import { cookies } from 'next/headers'
import { redirect } from 'next/navigation'
import { AUTH_MESSAGES, CODE_PATTERN, CONSENT_VERSION, afterSignIn, authErrorFrom, checkAddress, isSociferAccount, maskAddress, type AuthError, type Method, type Mode } from './rules'
import { endSession, setSession } from './session'
import { accountExists, revokeSession, saveUserData, sendCode, verifyCode, type Tokens } from '../../server/accounts'

export type AuthState = {
  step: 'address' | 'code'
  method: Method
  address?: string
  masked?: string
  sentAt?: number
  error?: AuthError
  field?: 'address' | 'consent' | 'code'
  message?: string
}

// Wrong codes allowed per browser until success or cookie expiry, on top of Supabase's own limits (the server's calls share one IP).
const TRIES = 'sf_code_tries'
const MAX_TRIES = 5

const contactFor = (method: Method, address: string) => method === 'phone' ? { phone: address } : { email: address }
const consentRecord = () => ({ consent: CONSENT_VERSION, consented_at: new Date().toISOString() })

const fail = (state: AuthState, error: AuthError, field?: AuthState['field']): AuthState => ({ ...state, error, field, message: AUTH_MESSAGES[error] })

async function supabaseError(response: Response) {
  const body = await response.json().catch(() => ({})) as { error_code?: string; code?: string | number }
  const code = body.error_code ?? (typeof body.code === 'string' ? body.code : undefined)
  const error = authErrorFrom(response.status, code)
  if (error === 'unavailable') console.error(`account: auth status ${response.status} ${code ?? ''}`)
  return error
}

export async function authStep(previous: AuthState, formData: FormData): Promise<AuthState> {
  const intent = String(formData.get('intent') ?? 'send')
  const mode: Mode = formData.get('mode') === 'sign-up' ? 'sign-up' : 'sign-in'
  const method: Method = formData.get('method') === 'phone' ? 'phone' : 'email'
  const base: AuthState = { step: 'address', method }

  if (intent === 'change') return { ...base, address: previous.address }

  if (intent === 'verify') {
    if (mode === 'sign-up' && !formData.get('consent')) return fail(base, 'consent_required', 'consent')
    const codeState: AuthState = { ...previous, step: 'code', method, error: undefined, field: undefined, message: undefined }
    const checked = checkAddress(method, String(formData.get('address') ?? ''))
    if (!checked.ok) return fail(base, checked.error, 'address')
    const token = String(formData.get('code') ?? '').replace(/\s/g, '')
    if (!CODE_PATTERN.test(token)) return fail(codeState, 'invalid_code', 'code')
    const jar = await cookies()
    const tries = Number(jar.get(TRIES)?.value ?? 0)
    if (tries >= MAX_TRIES || !(await allowRequest('verify', checked.address))) return fail(codeState, 'too_many', 'code')
    let tokens: Tokens
    try {
      const response = await verifyCode(contactFor(method, checked.address), token)
      if (!response.ok) {
        jar.set(TRIES, String(tries + 1), { httpOnly: true, sameSite: 'lax', secure: process.env.NODE_ENV === 'production', path: '/', maxAge: 60 * 15 })
        const error = await supabaseError(response)
        return fail(codeState, error === 'no_account' ? 'code_expired' : error, 'code')
      }
      tokens = await response.json() as Tokens
    } catch {
      return fail(codeState, 'unavailable')
    }
    jar.delete(TRIES)
    if (!isSociferAccount(tokens.user?.user_metadata)) {
      // A login from the shared project with no Socifer account: sign in stops here, create account records the consent ticked before the code was sent.
      const added = mode === 'sign-up' && tokens.access_token ? await saveUserData(tokens.access_token, consentRecord()).then(response => response.ok, () => false) : false
      if (!added) {
        if (tokens.access_token) await revokeSession(tokens.access_token).catch(() => null)
        return mode === 'sign-up' ? fail(codeState, 'unavailable') : fail({ ...base, address: checked.address }, 'no_account', 'address')
      }
    }
    if (!(await setSession(tokens))) return fail(codeState, 'unavailable')
    redirect(afterSignIn(formData.get('next')))
  }

  // send or resend. Errors keep what was typed in the field.
  const typed = String(formData.get('address') ?? '').trim().slice(0, 254)
  const checked = checkAddress(method, typed)
  const retry: AuthState = { ...base, address: typed }
  if (!checked.ok) return fail(retry, checked.error, checked.error === 'phone_off' ? undefined : 'address')
  if (mode === 'sign-up' && !formData.get('consent')) return fail(retry, 'consent_required', 'consent')
  const sent: AuthState = { step: 'code', method, address: checked.address, masked: maskAddress(method, checked.address), sentAt: Date.now() }

  // Honeypot: a filled hidden field gets the code screen with no code sent.
  const company = formData.get('company')
  if (typeof company === 'string' && company.trim() !== '') return sent

  if (!(await allowRequest('send', checked.address))) return sent
  try {
    // Supabase's "create" also signs existing accounts in without saying so, so Create account checks first and sends nothing to an existing account.
    if (mode === 'sign-up' && intent !== 'resend') {
      const exists = await accountExists(checked.address)
      if (exists === null) return fail(retry, 'unavailable')
      if (exists) return sent
    }
    const response = await sendCode(contactFor(method, checked.address), mode === 'sign-up' && intent !== 'resend' ? consentRecord() : null)
    if (!response.ok) {
      const error = await supabaseError(response)
      // Delivery and per-address throttling must not reveal membership.
      if (error === 'no_account' || error === 'too_many') return sent
      return intent === 'resend' ? fail({ ...previous, step: 'code' }, error) : fail(retry, error)
    }
  } catch {
    return fail(intent === 'resend' ? { ...previous, step: 'code' } : retry, 'unavailable')
  }
  return sent
}

export async function signOut() {
  await endSession()
  redirect('/')
}
