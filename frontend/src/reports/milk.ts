import type { components } from '../api/backend.generated'

export type CowMetric = components['schemas']['AnimalMetric']
export interface MilkMetrics {
  animals: CowMetric[]
  days_registered: number
  expected_days: number
  total_litres: string
  average_per_registered_day: string | null
  cutoff_at: string
  time_zone: string
}

export function cowTotals(animals: CowMetric[]) {
  return animals.map(cow => ({
    ...cow,
    name: cow.name.trim(),
    total: cow.recorded_days > 0 ? Number(cow.liters) : null,
  })).sort((a, b) => (b.total ?? -1) - (a.total ?? -1) || a.code.localeCompare(b.code, 'es', { numeric: true }))
}
