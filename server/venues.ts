import 'server-only'

import { supabase, supabaseReady } from './supabase'

// Only the trusted server can submit these columns. Never request the inserted row.

export type VenueEnquiry = {
  venue_name: string
  area: string
  contact_name: string
  phone: string
  note: string | null
  consent_version: string
}

export async function addVenueEnquiry(enquiry: VenueEnquiry): Promise<boolean> {
  if (!supabaseReady('secret')) {
    console.error('venues: missing SUPABASE_URL or SUPABASE_SECRET_KEY')
    return false
  }
  try {
    const response = await supabase('secret', '/rest/v1/venue_enquiries', {
      method: 'POST',
      headers: { Prefer: 'return=minimal' },
      body: JSON.stringify(enquiry),
      cache: 'no-store',
    })
    if (response.status === 201) return true
    // The code only: Postgres puts the rejected row, name and phone included, in the message.
    const { code } = await response.json().catch(() => ({})) as { code?: string }
    console.error(`venues: insert refused: HTTP ${response.status} ${code ?? ''}`)
  } catch {
    console.error('venues: insert failed')
  }
  return false
}
