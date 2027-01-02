import 'server-only'

import { createHmac, randomBytes } from 'node:crypto'
import { isIP } from 'node:net'
import { headers } from 'next/headers'

// Extra per-instance protection behind Vercel's shared POST rule. Each window lasts five minutes.
// All entries have the same lifetime, so insertion order is also expiration order.
const limits = { send: 10, verify: 20, venue: 5, waitlist: 5, review: 20, refresh: 30 }
const buckets = new Map<string, { expires: number; count: number }>()
const secret = randomBytes(32)

function take(scope: string, value: string, limit: number) {
  const now = Date.now()
  for (const [key, bucket] of buckets) {
    if (bucket.expires > now) break
    buckets.delete(key)
  }
  const key = createHmac('sha256', secret).update(scope + ':' + value).digest('hex')
  const bucket = buckets.get(key)
  if (bucket) return ++bucket.count <= limit
  if (buckets.size >= 10000) return false
  buckets.set(key, { expires: now + 300_000, count: 1 })
  return true
}

export async function allowRequest(action: keyof typeof limits, address?: string) {
  // Local development has no trusted proxy. Never take an IP from form data.
  if (process.env.VERCEL !== '1') return true
  const ip = (await headers()).get('x-vercel-forwarded-for')?.trim()
  if (!ip || !isIP(ip) || !take(action, ip, limits[action])) return false
  return !address || take(action + '-address', address, action === 'send' ? 5 : 10)
}
