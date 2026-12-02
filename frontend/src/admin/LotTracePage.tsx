import { useState } from 'react'
import { ArrowLeft, ArrowRight, Milk, Route, Search } from 'lucide-react'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { api, apiMode } from '../api/client'
import type { Page } from '../api/types'
import { useAuth } from '../auth/AuthProvider'
import { useConnection } from '../offline/SyncPanel'
import { Button, Notice } from '../components/ui'

interface LotItem { id: string; date: string; quantity: string; production_state: string; center_name?: string; turn_name?: string }
interface Milestone { at: string; registered_at: string; actor_name: string }
interface Journey {
  id: string; code: string; state: string; quantity: string | null
  origin_name: string; destination_name: string; driver_name: string; receiver_name: string
  request_at: string | null; pickup: Milestone | null; reception: Milestone | null
  travel_minutes: number | null; inconsistent_time: boolean; has_history: boolean
}
interface Trace {
  lot: { id: string; code: string; production_id: string; state: string; date: string; confirmed_at: string | null; center_name: string; turn_name: string; responsible_name: string; quantity: string }
  transfers: Journey[]; count: number; draft_count: number; next_offset: number | null
}
const dateTime = (value: string | null) => value ? new Intl.DateTimeFormat('es-PE', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'America/Lima' }).format(new Date(value)) : 'Aún no registrado'
const duration = (minutes: number) => minutes >= 60 ? `${Math.floor(minutes / 60)} h ${minutes % 60} min` : `${minutes} min`
const stateLabels: Record<string, string> = { BORRADOR: 'Borrador', PENDIENTE_RECOGIDA: 'Pendiente de recogida', EN_CAMINO: 'En camino', RECIBIDO: 'Recibido', CANCELADO: 'Cancelado' }
const lotStates: Record<string, string> = { CONFIRMADA: 'Confirmado', BORRADOR: 'Borrador', ANULADA: 'Anulado' }
const dateLabel = new Intl.DateTimeFormat('es-PE', { dateStyle: 'long', timeZone: 'UTC' })
const dateOf = (value: string) => dateLabel.format(new Date(`${value}T00:00:00Z`))
const volume = new Intl.NumberFormat('es-PE', { maximumFractionDigits: 3 })
const liters = (value: string) => volume.format(Number(value))

function TraceHero({ title, description, label }: { title: string; description: string; label: string }) {
  return <div className="card trace-hero"><span className="trace-lot-card__icon"><Route size={24} aria-hidden="true" /></span>
    <div><span className="trace-eyebrow">{label}</span><h1>{title}</h1><p>{description}</p></div>
  </div>
}

function TrackingReference({ code, label = 'Referencia de seguimiento' }: { code: string; label?: string }) {
  return <details className="transfer-reference"><summary>{label}</summary><p><code>{code}</code></p></details>
}

function MilestoneCard({ number, title, at, actor, muted = false }: { number: string; title: string; at: string | null; actor?: string; muted?: boolean }) {
  return <li className={`trace-step${muted ? ' trace-step--muted' : ''}`}><span className="trace-step__number" aria-hidden="true">{number}</span>
    <div><strong>{title}</strong><time dateTime={at ?? undefined}>{dateTime(at)}</time>{actor && <span className="help">Por {actor}</span>}</div>
  </li>
}

function JourneyCard({ journey, index }: { journey: Journey; index: number }) {
  return <article className="trace-journey" aria-labelledby={`journey-${journey.id}`}>
    <div className="trace-journey__heading"><div><span className="trace-eyebrow">Entrega {index + 1}</span><h3 id={`journey-${journey.id}`}>{journey.origin_name} <span aria-hidden="true">→</span> {journey.destination_name}</h3><p className="help">{journey.quantity === null ? 'El lote no figura en la versión actual' : `${liters(journey.quantity)} L de este lote`}</p></div><span className={`trace-state trace-state--${journey.state.toLowerCase()}`}>{stateLabels[journey.state] ?? 'Estado no disponible'}</span></div>
    <ol className="trace-steps" aria-label={`Etapas de la entrega ${index + 1}`}>
      <MilestoneCard number="01" title="Solicitud enviada" at={journey.request_at} muted={!journey.request_at} />
      <MilestoneCard number="02" title="Leche recogida" at={journey.pickup?.at ?? null} actor={journey.pickup?.actor_name ?? journey.driver_name} muted={!journey.pickup} />
      <MilestoneCard number="03" title="Leche recibida" at={journey.reception?.at ?? null} actor={journey.reception?.actor_name ?? journey.receiver_name} muted={!journey.reception} />
    </ol>
    <div className="trace-journey__foot"><p><strong>Tiempo entre recogida y recepción:</strong> {journey.inconsistent_time ? 'No calculable: horas registradas incoherentes' : journey.travel_minutes === null ? 'Pendiente de ambas confirmaciones' : duration(journey.travel_minutes)}</p><p className="help">Conductor: {journey.driver_name} · Receptor: {journey.receiver_name}</p>
      {(journey.pickup || journey.reception) && <p className="help">Las horas de los pasos corresponden al hecho declarado; puede haberse sincronizado después. No es seguimiento GPS ni tiempo exacto de conducción.</p>}
      {journey.has_history && <p className="help">Esta entrega tuvo revisiones o correcciones; la cantidad mostrada corresponde al documento vigente.</p>}
      <TrackingReference code={journey.code} label="Referencia de la entrega" />
      <Link className="button secondary" to={`/entregas/${journey.id}`}>Ver documento de entrega <ArrowRight size={16} aria-hidden="true" /></Link>
    </div>
  </article>
}

function LotDirectory() {
  const { account } = useAuth()
  const online = useConnection()
  const [params, setParams] = useSearchParams()
  const code = params.get('code') ?? ''
  const date = params.get('date') ?? ''
  const offset = /^\d{1,8}$/.test(params.get('offset') ?? '') ? Number(params.get('offset')) : 0
  const [search, setSearch] = useState(code)
  const [day, setDay] = useState(date)
  const filters = (next: number, reference = code, selectedDay = date) => ({
    ...(reference ? { code: reference } : {}), ...(selectedDay ? { date: selectedDay } : {}), ...(next ? { offset: String(next) } : {}),
  })
  const lots = useQuery({ queryKey: ['admin-lots', account?.id, code, date, offset], queryFn: () => api.request<Page<LotItem>>(`/lots?${new URLSearchParams({ ...filters(offset), limit: '20', offset: String(offset) })}`), enabled: !!account && online && apiMode === 'http' })
  return <section className="stack trace-page"><TraceHero title="La historia de cada lote" label="Trazabilidad · Leche" description="Encuentra el ordeño y sigue sus entregas hasta la recepción." />
    <form className="trace-search card" onSubmit={event => { event.preventDefault(); setParams(filters(0, search.trim(), day), { replace: true }) }}>
      <div className="field"><label htmlFor="trace-date">Fecha de ordeño</label><input id="trace-date" type="date" value={day} onChange={event => setDay(event.target.value)} /></div>
      <div className="row"><Button type="submit"><Search size={16} aria-hidden="true" /> Buscar lote</Button>{(date || code || day || search) && <Button type="button" variant="secondary" onClick={() => { setDay(''); setSearch(''); setParams({}, { replace: true }) }}>Limpiar</Button>}</div>
      <details className="trace-search__reference" open={code ? true : undefined}><summary>Buscar por referencia</summary><div className="field"><label htmlFor="trace-search">Código de lote (opcional)</label><input id="trace-search" value={search} onChange={event => setSearch(event.target.value)} /></div></details>
    </form>
    {!online && <Notice tone="warning">Conéctate para consultar datos actuales de trazabilidad.</Notice>}
    {apiMode === 'mock' && <Notice tone="warning">La trazabilidad oficial solo está disponible con la API real.</Notice>}
    {lots.isPending && online && apiMode === 'http' && <Notice>Cargando lotes…</Notice>}
    {lots.isError && <Notice tone="error">No se pudieron consultar los lotes. <Button variant="secondary" onClick={() => void lots.refetch()}>Reintentar</Button></Notice>}
    {lots.data && <><p className="help">{lots.data.count} {lots.data.count === 1 ? 'lote encontrado' : 'lotes encontrados'} · página {Math.floor(offset / 20) + 1}</p>
      <div className="trace-directory">{lots.data.results.map(lot => <Link className="trace-lot-card" key={lot.id} to={{ pathname: `/administracion/lotes/${lot.id}`, search: params.toString() }}>
        <span className="trace-lot-card__icon"><Milk size={21} aria-hidden="true" /></span>
        <span className="trace-lot-card__identity"><strong>Ordeño del {dateOf(lot.date)}</strong><small>{[lot.center_name, lot.turn_name].filter(Boolean).join(' · ') || 'Producción de leche'}</small></span>
        <span className="trace-lot-card__meta"><strong>{liters(lot.quantity)} L</strong><span className="badge">{lotStates[lot.production_state] ?? 'Estado no disponible'}</span></span>
        <ArrowRight className="trace-lot-card__arrow" size={18} aria-hidden="true" />
      </Link>)}</div>
      {lots.data.results.length === 0 && <Notice>No hay lotes para esta búsqueda. Prueba otra fecha o referencia.</Notice>}
      <div className="row">{offset > 0 && <Button variant="secondary" onClick={() => setParams(filters(Math.max(0, offset - 20)), { replace: true })}>Anterior</Button>}{lots.data.next && <Button variant="secondary" onClick={() => setParams(filters(offset + 20), { replace: true })}>Siguiente</Button>}</div></>}
  </section>
}

function LotTraceDetail({ id }: { id: string }) {
  const { account } = useAuth()
  const online = useConnection()
  const [offset, setOffset] = useState(0)
  const [params] = useSearchParams()
  const query = useQuery({ queryKey: ['lot-trace', account?.id, id, offset], queryFn: () => api.request<Trace>(`/lots/${encodeURIComponent(id)}/trace?${new URLSearchParams({ limit: '20', offset: String(offset) })}`), enabled: !!account && online && apiMode === 'http' })
  const data = query.data
  return <section className="stack trace-page"><div><Link className="button secondary" to={{ pathname: '/administracion/lotes', search: params.toString() }}><ArrowLeft size={18} aria-hidden="true" /> Volver a los lotes</Link></div>
    {query.isPending && online && apiMode === 'http' && <Notice>Cargando recorrido…</Notice>}
    {query.isError && <Notice tone="error">No se pudo consultar este lote o ya no tienes permiso. <Button variant="secondary" onClick={() => void query.refetch()}>Reintentar</Button></Notice>}
    {!online && <Notice tone="warning">Conéctate para consultar el recorrido actual.</Notice>}
    {data && <><TraceHero title={`Ordeño del ${dateOf(data.lot.date)}`} description={`${data.lot.center_name} · ${data.lot.turn_name}`} label="Trazabilidad · Detalle del lote" />
      <section className="trace-origin card" aria-labelledby="trace-origin-title"><div className="trace-origin__icon"><Milk size={22} aria-hidden="true" /></div><div><span className="badge">{lotStates[data.lot.state] ?? 'Estado no disponible'}</span><h2 id="trace-origin-title">Producción de leche</h2><p>Responsable: <strong>{data.lot.responsible_name}</strong></p><p>Confirmación: {dateTime(data.lot.confirmed_at)}</p><TrackingReference code={data.lot.code} /></div><p className="trace-origin__quantity">{liters(data.lot.quantity)} <span>L producidos</span></p></section>
      <div className="row"><h2>Recorrido de las entregas</h2><span className="badge">{data.count} {data.count === 1 ? 'entrega' : 'entregas'}</span></div>
      {data.draft_count > 0 && <Notice tone="warning">{data.draft_count} {data.draft_count === 1 ? 'borrador de entrega no enviado' : 'borradores de entrega no enviados'}: no son rutas ni tienen recogida o recepción. Se conservan en el sistema, pero no se dibujan como recorridos.</Notice>}
      {data.transfers.length === 0 && <Notice>Este lote aún no tiene solicitudes enviadas a transporte.</Notice>}
      <div className="trace-journeys">{data.transfers.map((journey, index) => <JourneyCard key={journey.id} journey={journey} index={offset + index} />)}</div>
      <div className="row">{offset > 0 && <Button variant="secondary" onClick={() => setOffset(Math.max(0, offset - 20))}>Entregas anteriores</Button>}{data.next_offset !== null && <Button variant="secondary" onClick={() => setOffset(data.next_offset!)}>Más entregas</Button>}</div>
    </>}
  </section>
}

export function LotTracePage() {
  const { id } = useParams()
  return id ? <LotTraceDetail key={id} id={id} /> : <LotDirectory />
}
