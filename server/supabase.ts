import 'server-only'

// The one place that knows how to reach Supabase. The other files in server/ ask it for a request.
//   public: the anon key. Row Level Security decides, as for any visitor.
//   secret: the service key. It skips Row Level Security, so it is used only for tables closed to the public,
//           and is only ever sent to our own project.

const PROJECT_ORIGIN = 'https://ojptrukzildmkilwponx.supabase.co'
const TIMEOUT_MS = 10_000

type Access = 'public' | 'secret'
type Options = Omit<RequestInit, 'headers'> & {
  headers?: Record<string, string>
  // A signed-in person's access token, sent instead of the anon key.
  token?: string
}

function connection(access: Access): { url: string; key: string } | null {
  const url = process.env.SUPABASE_URL?.replace(/\/+$/, '')
  const key = access === 'secret' ? process.env.SUPABASE_SECRET_KEY : process.env.SUPABASE_ANON_KEY
  if (!url || !key) return null
  if (access === 'secret' && (url !== PROJECT_ORIGIN || !key.startsWith('sb_secret_'))) return null
  return { url, key }
}

export const supabaseReady = (access: Access) => connection(access) !== null

// Throws when the settings are missing, the network fails or 10 seconds pass. Callers decide what the visitor sees.
export async function supabase(access: Access, path: string, { token, headers, ...init }: Options = {}): Promise<Response> {
  const target = connection(access)
  if (!target) throw new Error(`Supabase ${access} access is not configured`)
  return fetch(target.url + path, {
    ...init,
    headers: {
      apikey: target.key,
      // The secret key is not a token, so it goes in apikey only.
      ...(access === 'public' ? { Authorization: `Bearer ${token ?? target.key}` } : {}),
      ...(init.body ? { 'Content-Type': 'application/json' } : {}),
      ...headers,
    },
    redirect: 'error',
    signal: AbortSignal.timeout(TIMEOUT_MS),
  })
}

// Shared by the catalogue and the recipes. After the window the next visitor still gets the saved copy at once, and
// it refreshes behind them, so a short window costs no speed. Next saves 200 responses only: a paged read (206) is
// never saved, which is why these reads ask for everything in one request.
export const cached = (tag: string) => ({ next: { revalidate: 300, tags: [tag] } })

// Supabase returns at most this many rows a request.
export const MAX_ROWS = 1000
export const COUNTED = { Prefer: 'count=exact' }

// All the rows of a counted read, or null when any are missing: part of a list would be shown as if it were all of it.
export async function completeRows(response: Response): Promise<unknown[] | null> {
  const rows: unknown = await response.json()
  const total = /\/(\d+)$/.exec(response.headers.get('content-range') ?? '')?.[1]
  return Array.isArray(rows) && total !== undefined && Number(total) === rows.length ? rows : null
}
