import './production-display.css'

const dates = new Intl.DateTimeFormat('es-PE', { dateStyle: 'long', timeZone: 'UTC' })
const quantities = new Intl.NumberFormat('es-PE', { maximumFractionDigits: 3 })
const states: Record<string, string> = { BORRADOR: 'Borrador', CONFIRMADA: 'Confirmada', ANULADA: 'Anulada' }

export const productionDay = (date: string) => dates.format(new Date(`${date}T00:00:00Z`))
export const productionLitres = (value: string | null | undefined) => value == null || value === '' ? 'Sin dato' : `${quantities.format(Number(value))} L`
export const shiftLabel = (name?: string) => name?.trim() || 'Turno no disponible'
export const cowLabel = (cow: { code?: string; name?: string | null }) => [cow.name, cow.code].filter(Boolean).join(' · ') || 'Vaca sin código disponible'

export function ProductionStatus({ state }: { state: string }) {
  return <span className={`badge milk-record__state${state === 'CONFIRMADA' ? ' milk-record__state--confirmed' : ''}`}>{states[state] ?? 'Estado no disponible'}</span>
}

export function ProductionSummary({ date, shift, center, total }: { date: string; shift?: string; center?: string; total: string }) {
  return <dl className="milk-record__facts">
    <div><dt>Fecha de ordeño</dt><dd><time dateTime={date}>{productionDay(date)}</time></dd></div>
    <div><dt>Turno</dt><dd>{shiftLabel(shift)}</dd></div>
    {center && <div><dt>Centro</dt><dd>{center}</dd></div>}
    <div className="milk-record__total"><dt>Total del ordeño</dt><dd>{total}</dd></div>
  </dl>
}

export function ProductionCows({ entries }: { entries: { id: string; label: string; value: string }[] }) {
  return <ul className="milk-record__cows" aria-label="Litros por vaca">
    {entries.map(item => <li key={item.id}><span>{item.label}</span><strong>{item.value}</strong></li>)}
    {!entries.length && <li>Sin vacas registradas.</li>}
  </ul>
}
