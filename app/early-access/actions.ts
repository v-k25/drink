'use server'

import { allowRequest } from '../../server/rate-limit'
import { addSubscriber } from '../../server/waitlist'

const ALLOWED_INTERESTS = ['find-my-sip', 'party-planner', 'zero-percent', 'jaipur'] as const
const ALLOWED_PREFERENCES = ['alcoholic', 'zero', 'both', 'undecided'] as const

const EMAIL_PATTERN = /^[^@\s]+@[^@\s]+\.[^@\s]+$/
const MAX_EMAIL_LENGTH = 254
const CTA_SOURCE_PATTERN = /^[a-z0-9-]{1,40}$/

export type EarlyAccessState = {
  status: 'idle' | 'limited' | 'invalid' | 'error' | 'duplicate' | 'success'
  fieldErrors?: { email?: string; interests?: string; consent?: string }
  values?: { email?: string; interests?: string[]; preference?: string }
}

export async function submitEarlyAccess(
  _prevState: EarlyAccessState,
  formData: FormData,
): Promise<EarlyAccessState> {
  // Honeypot: bots that fill the hidden field get a silent fake success.
  const company = formData.get('company')
  if (typeof company === 'string' && company.trim() !== '') {
    return { status: 'success' }
  }

  const email = String(formData.get('email') ?? '').trim().toLowerCase()
  const interests = Array.from(
    new Set(
      formData
        .getAll('interests')
        .filter((value): value is string => typeof value === 'string')
        .filter((value) => (ALLOWED_INTERESTS as readonly string[]).includes(value)),
    ),
  )
  const rawPreference = formData.get('preference')
  const preference =
    typeof rawPreference === 'string' && (ALLOWED_PREFERENCES as readonly string[]).includes(rawPreference)
      ? rawPreference
      : null
  const consented = Boolean(formData.get('consent'))
  const rawCtaSource = formData.get('cta_source')
  const ctaSource = typeof rawCtaSource === 'string' && CTA_SOURCE_PATTERN.test(rawCtaSource) ? rawCtaSource : null

  const fieldErrors: { email?: string; interests?: string; consent?: string } = {}
  if (!EMAIL_PATTERN.test(email) || email.length > MAX_EMAIL_LENGTH) fieldErrors.email = 'Enter a valid email address.'
  if (interests.length === 0) fieldErrors.interests = 'Choose at least one interest.'
  if (!consented) fieldErrors.consent = 'We need your agreement to contact you.'

  if (Object.keys(fieldErrors).length > 0) {
    return {
      status: 'invalid',
      fieldErrors,
      values: { email, interests, preference: preference ?? undefined },
    }
  }

  if (!(await allowRequest('waitlist'))) return { status: 'limited', values: { email, interests, preference: preference ?? undefined } }
  const result = await addSubscriber({ email, source: 'early-access', cta_source: ctaSource, interests, preference, consent_version: 'early-access-v1' })
  return { status: result === 'added' ? 'success' : result === 'duplicate' ? 'duplicate' : 'error' }
}
