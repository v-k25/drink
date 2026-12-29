import Planner from './planner'
import type { Metadata } from 'next'

export const metadata: Metadata = { title: 'Party Planner: drinks list and budget in Jaipur | Socifer', description: 'Enter your guests and total budget. Get a drinks shopping list with estimated Jaipur prices, ready to share.' }

export default function PartyPlannerPage() {
  return <Planner />
}
