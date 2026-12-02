export interface DayMetric { date: string; picked_litres: string; received_litres: string; transfers: { id: string; code: string; picked_litres: string; received_litres: string; state: string; origin_name?: string; destination_name?: string }[] }
export interface TransferMetrics { days: DayMetric[]; cutoff_at: string; time_zone: string }
export function monthRange(year: number, month: number) {
  const first = new Date(Date.UTC(year, month, 1))
  const next = new Date(Date.UTC(year, month + 1, 1))
  return { from: first.toISOString().slice(0, 10), to: new Date(next.getTime() - 86400000).toISOString().slice(0, 10), days: Math.round((next.getTime() - first.getTime()) / 86400000) }
}
export function monthLabel(year: number, month: number) { return new Intl.DateTimeFormat('es-PE', { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(Date.UTC(year, month, 1))) }
export function mondayOffset(year: number, month: number) { return (new Date(Date.UTC(year, month, 1)).getUTCDay() + 6) % 7 }
export function limaToday(date = new Date()) {
  const parts = new Intl.DateTimeFormat('es-PE', { timeZone: 'America/Lima', year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(date)
  return ['year', 'month', 'day'].map(type => parts.find(part => part.type === type)?.value).join('-')
}
export function hasMovement(day?: DayMetric) { return !!day && (day.transfers.length > 0 || Number(day.picked_litres) > 0 || Number(day.received_litres) > 0) }
export function sumMetric(days: DayMetric[], key: 'picked_litres' | 'received_litres') { return (days.reduce((sum, day) => sum + Math.round(Number(day[key]) * 1000), 0) / 1000).toLocaleString('es-PE', { maximumFractionDigits: 3 }) }
