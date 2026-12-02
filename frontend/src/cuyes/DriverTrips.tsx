import { useEffect, useRef, useState, type ReactNode } from 'react'
import { ArrowLeft, ArrowRight, MapPin, PackageCheck, RefreshCw } from 'lucide-react'
import { CuyIcon } from '../components/CuyIcon'
import { Button, Field, Notice } from '../components/ui'
import type { Sale, SaleType } from './salesTypes'
import './driver-trips.css'

const filters = [['all', 'Todos'], ['pickup', 'Por recoger'], ['route', 'En ruta'], ['history', 'Finalizados']] as const
type Filter = typeof filters[number][0]
const stage = (order: Sale): Exclude<Filter, 'all'> => order.state === 'EN_RUTA' ? 'route'
  : ['EN_PUNTO', 'ENTREGADO', 'CANCELADO', 'RECHAZADO', 'VENCIDO'].includes(order.state) ? 'history' : 'pickup'
const labels: Record<string, string> = {
  PAGADO: 'Por preparar', EN_PREPARACION: 'En preparación', LISTO_PARA_DESPACHAR: 'Listo para salir',
  EN_RUTA: 'En ruta', EN_PUNTO: 'En el punto de venta', ENTREGADO: 'Entregado al cliente',
  CANCELADO: 'Cancelado', RECHAZADO: 'Rechazado', VENCIDO: 'Vencido', RESERVA_VENCIDA: 'Reserva vencida',
}
const eventLabels: Record<string, string> = { RECOGIDA_ORIGEN: 'Recojo en origen', LLEGADA_PUNTO: 'Llegada al punto de venta', ENTREGA_CLIENTE: 'Entrega al cliente' }
const date = (value: string) => new Date(value).toLocaleString('es-PE', { timeZone: 'America/Lima', dateStyle: 'medium', timeStyle: 'short' })
const amount = (order: Sale) => order.lines.reduce((total, line) => total + line.animal_count, 0)
const status = (order: Sale) => <span className="driver-trips__status" data-stage={stage(order)}>{labels[order.display_state] ?? labels[order.state] ?? 'Viaje asignado'}</span>
type Perform = (type: SaleType, payload: Record<string, unknown>) => Promise<boolean>

function DriverTrip({ order, busy, perform }: { order: Sale; busy: boolean; perform: Perform }) {
  const [reason, setReason] = useState('')
  const [physical, setPhysical] = useState('')
  const [reference, setReference] = useState('')
  const [delivered, setDelivered] = useState(false)
  const pickup = order.actions.includes('SALE_PICKUP') && order.preparation
  const arrive = order.actions.includes('SALE_ARRIVE')
  const confirmedPickup = order.preparation?.conformities.find(entry => entry.stage === 'CONDUCTOR')

  return <>
    <section className="card stack driver-trips__panel">
      <div className="driver-trips__heading"><h2>{order.code}</h2>{status(order)}</div>
      <dl className="driver-trips__facts">
        <div><dt>Origen</dt><dd>{order.center}</dd></div>
        <div><dt>Destino</dt><dd>{order.point?.name ?? 'No disponible'}</dd></div>
        <div><dt>Animales del pedido</dt><dd>{amount(order)} cuyes</dd></div>
        <div><dt>Cliente</dt><dd>{order.client.name}{order.client.contact && <small>{order.client.contact}</small>}</dd></div>
      </dl>
      {(order.shortage || order.financial_hold) && <Notice tone="warning">Hay una incidencia pendiente de revisión administrativa.</Notice>}
    </section>
    {order.preparation?.items.length ? <section className="card driver-trips__panel">
      <h2>Animales preparados</h2>
      <table className="driver-trips__table"><thead><tr><th scope="col">Poza</th><th scope="col">Categoría / calidad</th><th scope="col">Cuyes</th></tr></thead>
        <tbody>{order.preparation.items.map((item, index) => <tr key={index}><td>{item.pen ?? 'No disponible'}</td><td>{item.category} / {item.quality}</td><td>{item.quantity}</td></tr>)}</tbody>
      </table>
    </section> : null}
    {(pickup || arrive) && <section className="card stack driver-trips__panel">
      <h2>Acciones del viaje</h2>
      <Field label="Motivo de la acción" value={reason} maxLength={500} onChange={event => setReason(event.target.value)} />
      {pickup && <>
        <p className="help">Verifica las cantidades preparadas. Dar conformidad no registra la salida física.</p>
        <Button type="button" busy={busy} disabled={!reason.trim()} onClick={() => void perform('SALE_PICKUP', { preparation_id: pickup.id, round: pickup.round, shed_ids: [], reason })}>Estoy conforme con las cantidades a recoger</Button>
      </>}
      {arrive && <>
        <Field label="Quién realiza físicamente la entrega" value={physical} maxLength={150} onChange={event => setPhysical(event.target.value)} />
        <Field label="Referencia de conformidad del cliente / entrega" value={reference} maxLength={150} onChange={event => setReference(event.target.value)} />
        <label className="driver-trips__checkbox"><input type="checkbox" checked={delivered} onChange={event => setDelivered(event.target.checked)} /> Entrego ahora directamente al cliente (no solo dejo el pedido)</label>
        <Button type="button" busy={busy} disabled={!reason.trim() || !physical.trim() || !reference.trim()} onClick={() => void perform('SALE_ARRIVE', { reason, physical_responsible: physical, reference, delivered_to_client: delivered })}>Confirmar llegada al punto de venta</Button>
      </>}
    </section>}
    <section className="card driver-trips__panel">
      <h2>Historial del viaje</h2>
      {!(confirmedPickup || order.dispatch || order.deliveries.length) && <p className="help">Aún no hay hitos registrados.</p>}
      <ol className="driver-trips__timeline">
        {confirmedPickup && <li><strong>Conformidad de recojo</strong><span>{date(confirmedPickup.registered_at)}</span></li>}
        {order.dispatch && <li><strong>Salida física del centro</strong><span>{date(order.dispatch.departed_at)}</span></li>}
        {order.deliveries.map(delivery => <li key={delivery.stage}><strong>{eventLabels[delivery.stage] ?? 'Registro de entrega'}</strong><span>{date(delivery.registered_at)} · {delivery.physical_responsible}</span></li>)}
      </ol>
    </section>
  </>
}

export function DriverTrips({ orders, order, selected, choose, online, mock, loading, error, busy, refresh, perform, feedback }: {
  orders: Sale[]; order?: Sale; selected: string; choose: (id: string) => void; online: boolean; mock: boolean
  loading: boolean; error?: string; busy: boolean; refresh: () => void; perform: Perform; feedback: ReactNode
}) {
  const [filter, setFilter] = useState<Filter>('all')
  const detailTitle = useRef<HTMLHeadingElement>(null)
  const tripId = order?.id
  useEffect(() => { if (tripId) detailTitle.current?.focus() }, [tripId])
  const visible = orders.filter(item => filter === 'all' || stage(item) === filter)

  return <section className="stack driver-trips">
    <div className="card driver-trips__hero"><span className="driver-trips__icon"><CuyIcon size={30} /></span>
      <div><p>Transporte · Distribución</p><h1>Viajes de cuyes</h1><span>Consulta tus viajes asignados y registra lo que sucede en cada etapa.</span></div>
    </div>
    {mock || !online ? <Notice tone="warning">{mock ? 'Los viajes de cuyes requieren conexión con el servidor de SITRAP.' : 'Sin conexión. Vuelve a conectarte para consultar tus viajes y registrar una acción.'}</Notice> : <>
      <div className="row driver-trips__toolbar">
        {selected && <Button type="button" variant="secondary" disabled={busy} onClick={() => choose('')}><ArrowLeft size={18} aria-hidden="true" /> Volver a viajes</Button>}
        <Button type="button" variant="secondary" disabled={busy || loading} onClick={refresh}><RefreshCw size={17} aria-hidden="true" /> Actualizar viajes</Button>
      </div>
      {feedback}
      {error && <Notice tone="error">{error}</Notice>}
      {loading && <Notice>Cargando viajes asignados…</Notice>}
      {selected ? (order ? <><h2 ref={detailTitle} tabIndex={-1}>Detalle del viaje</h2><DriverTrip key={order.id} order={order} busy={busy} perform={perform} /></>
        : !loading && !error && <Notice tone="warning">El viaje no está disponible en tu bandeja.</Notice>)
        : <section className="card driver-trips__panel" aria-labelledby="driver-trips-list">
          <h2 id="driver-trips-list">Viajes asignados</h2>
          <div className="row driver-trips__filters" role="group" aria-label="Filtrar por estado">
            {filters.map(([value, label]) => <Button type="button" key={value} variant={filter === value ? 'primary' : 'secondary'} aria-pressed={filter === value} onClick={() => setFilter(value)}>{label}</Button>)}
          </div>
          {visible.length > 0 ? <table className="driver-trips__table" aria-labelledby="driver-trips-list">
            <thead><tr><th scope="col">Viaje y ruta</th><th scope="col">Estado</th><th scope="col">Detalle</th></tr></thead>
            <tbody>{visible.map(item => <tr key={item.id}>
              <th scope="row"><strong>{item.code}</strong><small><MapPin size={13} aria-hidden="true" /> {item.center} → {item.point?.name ?? 'Sin destino'}</small><small>{amount(item)} cuyes</small></th>
              <td>{status(item)}</td>
              <td><button type="button" className="driver-trips__open" aria-label={`Ver viaje ${item.code}`} onClick={() => choose(item.id)}>Ver <ArrowRight size={15} aria-hidden="true" /></button></td>
            </tr>)}</tbody>
          </table> : !loading && !error && <p className="help driver-trips__empty"><PackageCheck size={20} aria-hidden="true" /> No hay viajes en esta bandeja.</p>}
        </section>}
    </>}
  </section>
}
