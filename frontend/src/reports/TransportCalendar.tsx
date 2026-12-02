import { useEffect, useRef } from 'react'
import { ArrowRight, CalendarDays, ChevronLeft, ChevronRight, MapPin, RefreshCw, Truck } from 'lucide-react'
import { Link, useSearchParams } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { api, apiMode } from '../api/client'
import { useAuth } from '../auth/AuthProvider'
import { useConnection } from '../offline/SyncPanel'
import { Button, Notice } from '../components/ui'
import { hasMovement, limaToday, mondayOffset, monthLabel, monthRange, sumMetric, type TransferMetrics } from './calendar'
import './transport-calendar.css'

const dateLabel = new Intl.DateTimeFormat('es-PE', { dateStyle: 'full', timeZone: 'UTC' })
const dayName = new Intl.DateTimeFormat('es-PE', { weekday: 'short', timeZone: 'UTC' })
const cutoffLabel = new Intl.DateTimeFormat('es-PE', { dateStyle: 'short', timeStyle: 'short', timeZone: 'America/Lima' })
const quantity = new Intl.NumberFormat('es-PE', { maximumFractionDigits: 3 })
const weekdays = [['Lun', 'Lunes'], ['Mar', 'Martes'], ['Mié', 'Miércoles'], ['Jue', 'Jueves'], ['Vie', 'Viernes'], ['Sáb', 'Sábado'], ['Dom', 'Domingo']]
const states: Record<string, string> = { EN_CAMINO: 'En camino', RECIBIDO: 'Recibido', RECIBIDA: 'Recibida', PENDIENTE_RECOGIDA: 'Pendiente de recogida', CANCELADO: 'Cancelado', BORRADOR: 'Borrador' }
const dateAt = (date: string) => new Date(`${date}T00:00:00Z`)
const liters = (value: string) => `${quantity.format(Number(value))} L`

export function TransportCalendar() {
  const { account } = useAuth()
  const online = useConnection()
  const today = limaToday()
  const [params, setParams] = useSearchParams()
  const monthParam = params.get('mes') ?? ''
  const month = /^[1-9]\d{3}-(0[1-9]|1[0-2])$/.test(monthParam) ? monthParam : today.slice(0, 7)
  const current = { year: Number(month.slice(0, 4)), month: Number(month.slice(5, 7)) - 1 }
  const detailTitle = useRef<HTMLHeadingElement>(null)
  const range = monthRange(current.year, current.month)
  const dayParam = params.get('dia') ?? ''
  const selected = /^\d{4}-\d{2}-\d{2}$/.test(dayParam) && dayParam >= range.from && dayParam <= range.to ? dayParam : null
  const query = useQuery({
    queryKey: ['transport-calendar', account?.id, range.from, range.to],
    queryFn: () => api.request<TransferMetrics>(`/metrics/transfers?from=${range.from}&to=${range.to}`),
    enabled: !!account && online,
    refetchInterval: () => navigator.onLine && document.visibilityState === 'visible' ? 10000 : false,
    refetchOnWindowFocus: true,
  })
  const days = query.data?.days ?? []
  const byDate = new Map(days.map(day => [day.date, day]))
  const activeDays = days.filter(hasMovement).sort((a, b) => b.date.localeCompare(a.date))
  const trips = selected ? byDate.get(selected)?.transfers ?? [] : []
  const hasData = !!query.data
  useEffect(() => { if (selected && hasData) detailTitle.current?.focus() }, [selected, hasData])

  function move(offset: number) {
    const date = new Date(Date.UTC(current.year, current.month + offset, 1))
    setParams({ mes: date.toISOString().slice(0, 7) }, { replace: true })
  }

  function selectDay(date: string) {
    if (date === selected) detailTitle.current?.focus()
    else setParams({ mes: month, dia: date }, { replace: true })
  }

  return <section className="stack transport-journal" aria-labelledby="transport-journal-title">
    <div className="card transport-journal__hero">
      <span className="transport-journal__icon"><CalendarDays size={24} aria-hidden="true" /></span>
      <div><p>Transporte · Registro mensual</p><h1 id="transport-journal-title">Diario de transporte</h1><span>Consulta los movimientos confirmados y el detalle de cada viaje.</span></div>
    </div>
    {apiMode === 'mock' && <Notice tone="warning">Calendario de demostración. No representa viajes confirmados en el servidor.</Notice>}
    {!online && <Notice tone="warning">{query.data ? 'Sin conexión. Se muestra el último corte disponible.' : 'Conéctate para consultar el diario.'}</Notice>}
    <section className="card transport-journal__calendar" aria-labelledby="transport-month">
      <div className="transport-journal__toolbar">
        <div className="transport-journal__month">
          <Button type="button" variant="secondary" onClick={() => move(-1)} aria-label="Mes anterior"><ChevronLeft size={20} aria-hidden="true" /></Button>
          <h2 id="transport-month" aria-live="polite">{monthLabel(current.year, current.month)}</h2>
          <Button type="button" variant="secondary" onClick={() => move(1)} aria-label="Mes siguiente"><ChevronRight size={20} aria-hidden="true" /></Button>
        </div>
        <Button type="button" variant="secondary" disabled={!online || query.isFetching} onClick={() => void query.refetch()}><RefreshCw size={17} aria-hidden="true" /> Actualizar calendario</Button>
      </div>
      {query.isPending && online && <Notice>Cargando período…</Notice>}
      {query.isError && <Notice tone="error">No se pudo actualizar el diario. Usa Actualizar calendario para reintentar.</Notice>}
      {query.data && <>
        <div className="transport-journal__metrics">
          <div><Truck size={19} aria-hidden="true" /><span>Recogidos en origen</span><strong>{sumMetric(days, 'picked_litres')} L</strong></div>
          <div><MapPin size={19} aria-hidden="true" /><span>Recibidos en destino</span><strong>{sumMetric(days, 'received_litres')} L</strong></div>
        </div>
        <p className="help">Son dos etapas del traslado; no sumes sus litros.</p>
        <div className="transport-journal__grid" role="group" aria-label="Días del mes">
          {weekdays.map(([short, full]) => <span className="transport-journal__weekday" key={full}><abbr title={full}>{short}</abbr></span>)}
          {Array.from({ length: mondayOffset(current.year, current.month) }, (_, index) => <span key={`blank-${index}`} aria-hidden="true" />)}
          {Array.from({ length: range.days }, (_, index) => {
            const date = `${range.from.slice(0, 8)}${String(index + 1).padStart(2, '0')}`
            const active = hasMovement(byDate.get(date))
            return <button type="button" className="transport-journal__day" key={date}
              aria-label={`${dateLabel.format(dateAt(date))}, ${active ? 'con movimientos' : 'sin movimientos'}`}
              aria-current={date === today ? 'date' : undefined} aria-pressed={selected === date} onClick={() => selectDay(date)}>
              {index + 1}{active && <span className="transport-journal__dot" aria-hidden="true" />}
            </button>
          })}
        </div>
        <p className="transport-journal__legend help"><span className="transport-journal__dot" aria-hidden="true" /> Día con movimientos</p>
        <p className="help transport-journal__cutoff">Último corte: {cutoffLabel.format(new Date(query.data.cutoff_at))} · Hora de Perú</p>
      </>}
    </section>
    {query.data && <>
      <section className="card transport-journal__section" aria-labelledby="transport-day-list">
        <h2 id="transport-day-list">Listado por día</h2>
        <p className="help">Solo se muestran días con movimientos. Selecciona una fecha para ver sus viajes.</p>
        {!activeDays.length ? <p>No hay movimientos registrados este mes.</p> : <table className="transport-journal__table" aria-labelledby="transport-day-list">
          <thead><tr><th scope="col">Fecha</th><th scope="col">Recogidos</th><th scope="col">Recibidos</th></tr></thead>
          <tbody>{activeDays.map(day => <tr key={day.date} data-selected={day.date === selected || undefined}>
            <th scope="row"><button type="button" className="transport-journal__date-link" aria-pressed={day.date === selected} onClick={() => selectDay(day.date)}>
              <time dateTime={day.date}><span>{dayName.format(dateAt(day.date))}</span> {day.date.slice(8)}/{day.date.slice(5, 7)}</time><ArrowRight size={14} aria-hidden="true" />
            </button></th>
            <td>{liters(day.picked_litres)}</td><td>{liters(day.received_litres)}</td>
          </tr>)}</tbody>
        </table>}
      </section>
      {selected && <section className="card transport-journal__section" aria-labelledby="transport-trip-list">
        <h2 id="transport-trip-list" ref={detailTitle} tabIndex={-1}>Viajes del día</h2>
        <p className="help"><time dateTime={selected}>{dateLabel.format(dateAt(selected))}</time> · {trips.length} {trips.length === 1 ? 'viaje' : 'viajes'}</p>
        {!trips.length ? <p>No hay viajes documentados en esta fecha.</p> : <table className="transport-journal__table transport-journal__table--trips" aria-labelledby="transport-trip-list">
          <thead><tr><th scope="col">Viaje</th><th scope="col">Recogidos</th><th scope="col">Recibidos</th></tr></thead>
          <tbody>{trips.map(trip => <tr key={trip.id}>
            <th scope="row"><Link to={`/entregas/${trip.id}`}>{trip.code}</Link>
              {trip.origin_name && trip.destination_name && <small>{trip.origin_name} → {trip.destination_name}</small>}
              <span className="badge">{states[trip.state] ?? trip.state.toLowerCase().replaceAll('_', ' ')}</span>
            </th><td>{liters(trip.picked_litres)}</td><td>{liters(trip.received_litres)}</td>
          </tr>)}</tbody>
        </table>}
      </section>}
    </>}
  </section>
}
