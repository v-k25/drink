import 'server-only'

import { supabase, supabaseReady } from './supabase'

// Early access sign-ups. Insert only: the anon key can add a row and nothing else, so the list can't be read from the site.

export type Subscriber = {
  email: string
  source: 'early-access'
  cta_source: string | null
  interests: string[]
  preference: string | null
  consent_version: string
}

export async function addSubscriber(subscriber: Subscriber): Promise<'added' | 'duplicate' | 'failed'> {
  if (!supabaseReady('public')) {
    console.error('early-access: missing SUPABASE_URL or SUPABASE_ANON_KEY')
    return 'failed'
  }
  try {
    const response = await supabase('public', '/rest/v1/waitlist_subscribers', {
      method: 'POST',
      headers: { Prefer: 'return=minimal' },
      body: JSON.stringify(subscriber),
      cache: 'no-store',
    })
    if (response.status === 201) return 'added'
    if (response.status === 409) return 'duplicate'
    // The code only: Postgres puts the rejected row, email included, in the message.
    const { code } = await response.json().catch(() => ({})) as { code?: string }
    console.error(`early-access: insert refused: HTTP ${response.status} ${code ?? ''}`)
    return 'failed'
  } catch (error) {
    console.error(`early-access: insert failed: ${error instanceof Error ? error.message : 'unknown error'}`)
    return 'failed'
  }
}
