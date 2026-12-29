import 'server-only'

import { cache } from 'react'
import type { Product } from '../app/party-planner/model'
import { cached, completeRows, COUNTED, MAX_ROWS, supabase } from './supabase'

// The Jaipur drinks catalogue: the `catalogue` view over products and product_packs, closed to the public.
// Any problem fails the whole read, so the tools say "unavailable" instead of showing part of a list or a wrong price.

const COLUMNS = ['id', 'category', 'name', 'brand', 'size_ml', 'price_paise', 'flavour', 'abv', 'taste'] as const
const PATH = `/rest/v1/catalogue?select=${COLUMNS.join(',')}&order=id.asc&limit=${MAX_ROWS}`

const isText = (value: unknown): value is string => typeof value === 'string' && value.length > 0
const isPositiveInteger = (value: unknown): value is number => Number.isSafeInteger(value) && (value as number) > 0

function toProduct(row: unknown): Product {
  const r = (row ?? {}) as Record<typeof COLUMNS[number], unknown>
  if (!isText(r.id) || !isText(r.category) || !isText(r.name) || !isText(r.brand)
    || !isPositiveInteger(r.size_ml) || !isPositiveInteger(r.price_paise)
    || !isText(r.flavour) || !isText(r.taste) || typeof r.abv !== 'number' || !(r.abv > 0 && r.abv <= 75)) throw new Error('unexpected row')
  return { id: r.id, category: r.category, name: r.name, brand: r.brand, sizeMl: r.size_ml, pricePaise: r.price_paise, flavour: r.flavour, abv: r.abv, taste: r.taste }
}

export const readCatalogue = cache(async (): Promise<Product[]> => {
  try {
    const response = await supabase('secret', PATH, { ...cached('catalogue'), headers: COUNTED })
    if (response.status !== 200) throw new Error(`HTTP ${response.status}`)
    const rows = await completeRows(response)
    if (!rows?.length) throw new Error('empty or incomplete')
    return rows.map(toProduct)
  } catch (error) {
    console.error('catalogue: read failed:', error instanceof Error ? error.message : error)
    throw new Error('Unable to load the Jaipur catalogue.')
  }
})
