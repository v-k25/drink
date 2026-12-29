// Where a price slider stops. Prices bunch up: half the bottles cost ₹1,000 or less and the dearest is ₹7,850, so an even scale
// would squeeze half of them into the first tenth of the track. Each stop here adds a similar number of drinks instead.
// Pure: scripts/pairing-check.cjs runs it directly.

const ROUND = [100, 125, 150, 175, 200, 225, 250, 275, 300, 350, 400, 500, 600, 700, 800, 900, 1000, 1250, 1500, 1750, 2000, 2250, 2500, 2750, 3000, 3500, 4000, 4500, 5000, 5500, 6000, 7000, 8000, 10_000, 15_000, 20_000, 30_000, 50_000, 100_000]
const MOST = 12

// Round rupee amounts, lowest first. The last one covers every price.
export function priceStops(prices: readonly number[]): number[] {
  if (!prices.length) return []
  const upTo = (rupees: number) => prices.filter(price => price <= rupees * 100).length
  const step = Math.max(1, Math.ceil(prices.length / MOST)), last = ROUND.find(rupees => upTo(rupees) === prices.length) ?? ROUND.at(-1)!
  const stops: number[] = []
  let covered = 0
  for (const rupees of ROUND) {
    if (rupees >= last) break
    if (upTo(rupees) - covered >= step) { stops.push(rupees); covered = upTo(rupees) }
  }
  return [...stops, last]
}
