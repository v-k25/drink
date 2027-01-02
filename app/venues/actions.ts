'use server'

import { allowRequest } from '../../server/rate-limit'
import { addVenueEnquiry } from '../../server/venues'
import { FIELDS, checkEnquiry, cleanPhone, type Errors, type Values } from './enquiry'

export type VenueState = { status: 'idle' | 'limited' | 'invalid' | 'error' | 'success'; errors?: Errors; values?: Values }

export async function submitVenueEnquiry(_previous: VenueState, data: FormData): Promise<VenueState> {
  // Honeypot: bots that fill the hidden field get a silent fake success.
  const company = data.get('company')
  if (typeof company === 'string' && company.trim() !== '') return { status: 'success' }

  const values = Object.fromEntries(FIELDS.map(field => {
    const value = data.get(field)
    return [field, typeof value === 'string' ? value.trim().slice(0, 1000) : '']
  })) as Values
  const errors = checkEnquiry(values, Boolean(data.get('consent')))
  if (Object.keys(errors).length > 0) return { status: 'invalid', errors, values }

  if (!(await allowRequest('venue'))) return { status: 'limited', values }
  const added = await addVenueEnquiry({
    venue_name: values.venue, area: values.area, contact_name: values.name, phone: cleanPhone(values.phone), note: values.note || null, consent_version: 'venue-v1',
  })
  return added ? { status: 'success' } : { status: 'error', values }
}
