import Planner from './planner'
import type { Metadata } from 'next'

export const metadata: Metadata = { title: 'Party drinks calculator for Jaipur | Socifer', description: 'Plan a house party in Jaipur for 10, 20 or 50 guests. Set a drinks budget, estimate cost per person and build a shopping list with bottle sizes and prices.' }

export default function PartyPlannerPage() {
  return <Planner />
}
