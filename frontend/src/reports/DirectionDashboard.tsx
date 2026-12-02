import { useEffect, useRef, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Activity, ArrowDown, ArrowUpRight, BarChart3, CalendarDays, ClipboardList, Droplets, Layers3, RefreshCw, ShieldCheck, Truck, Users } from 'lucide-react'
import { api } from '../api/client'
import { useAuth } from '../auth/AuthProvider'
import { Notice } from '../components/ui'
import { SelectControl } from '../components/SelectControl'
import { CuyIcon } from '../components/CuyIcon'
import { limaToday } from '../cuyes/types'
import { DirectionChart, directionMonth, directionNumber as num } from './DirectionCharts'
import { DirectionPens, occupancy, type DirectionPen } from './DirectionPens'
import './direction.css'

type CuyMonth = { population: number; births: number; deaths: number; weaned: number }
type Cuyes = {
  population: number; births: number; stillborn: number; deaths: number; weaned: number
  birth_rate: number | null; mortality_rate: number | null; stillborn_rate: number | null; average_population: number | null
  moved: number; dispatched: number; received: number; adjusted: number; reclassified: number; pending_counts: number; alerts: number
  monthly: Record<string, CuyMonth>
  pens: DirectionPen[]
  sales: { pending: number; delivered: number; expired: number; dispatched_units: number; validated_payments: Record<string, string> }
  trace: { code: string; state: string; mode: string; point: string | null; registered_at: string; dispatched_at: string | null
    origins: { shed: string; pen: string; lot: string; category: string; quality: string; quantity: number }[]
    delivery: { stage: string; performed_by: string; registered_by: string; time: string }[] }[]
}
type Milk = {
  milkings: number; liters: string; monthly: Record<string, string>; turns: Record<string, string>
  cows: { code: string; name: string; liters: string | null; records: number }[]
  sent: string; received: string; reception_difference: string; pending: number
  trace: { code: string; state: string; destination: string; driver: string; requested: string | null;
    pickup: string | null; reception: string | null; planned: string; sent: string | null; received: string | null
    lots: { code: string; date: string; liters: string }[] }[]
}
type Center = { id: string; name: string }
type Report = { demo: boolean; refreshed_at: string; centers: Center[]; results: (Center & {
  milk: Milk | null; cuyes: Cuyes | null
  activity: { id: string; name: string; milkings: number; milk_liters: string; milk_pickups: number; milk_receptions: number; cuy_records: number; cuy_pickups: number }[]
})[] }
const time = (value: string | null) => value ? new Date(value).toLocaleString('es-PE', { timeZone: 'America/Lima' }) : 'Pendiente'
const periodDate = new Intl.DateTimeFormat('es-PE', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' })
const formatDay = (value: string) => periodDate.format(new Date(`${value}T00:00:00Z`))
const pct = (value: number | null) => value === null ? 'Sin datos suficientes' : `${num(value)} %`
const label = (value: string) => ({ RECOGIDA_ORIGEN: 'Recogida en origen', LLEGADA_PUNTO: 'Llegada al punto', ENTREGA_CLIENTE: 'Entrega al cliente',
  EN_PUNTO: 'En punto de venta', EN_RUTA: 'En ruta', DIRECTO: 'Recojo directo', PUNTO: 'Traslado a punto de venta',
} as Record<string, string>)[value] ?? value.toLowerCase().replaceAll('_', ' ')

const cuyesColor = 'var(--color-chart-population)'
const milkColor = 'var(--color-chart-milk)'
const views = ['Resumen', 'Galpones', 'Leche', 'Entregas', 'Personal'] as const
type View = typeof views[number]

export function DirectionDashboard() {
  const { account } = useAuth()
  const today = limaToday()
  const [start, setStart] = useState(`${today.slice(0, 4)}-01-01`)
  const [end, setEnd] = useState(today)
  const [center, setCenter] = useState('')
  const [knownCenters, setKnownCenters] = useState<Center[]>([])
  const yearStart = `${today.slice(0, 4)}-01-01`
  const monthStart = `${today.slice(0, 7)}-01`
  const days = (Date.parse(end) - Date.parse(start)) / 86400000
  const valid = !!start && !!end && days >= 0 && days <= 366 && end <= today
  const params = new URLSearchParams({ start, end, ...(center ? { center_id: center } : {}) })
  const query = useQuery({ queryKey: ['direction', account?.id, params.toString()], enabled: !!account && valid,
    queryFn: () => api.request<Report>(`/direction/dashboard?${params}`), refetchInterval: 60_000, retry: false })
  const availableCenters = query.data?.centers
  useEffect(() => { if (availableCenters) setKnownCenters(availableCenters) }, [availableCenters])
  const centers = availableCenters ?? knownCenters
  const setPeriod = (from: string) => { setStart(from); setEnd(today) }
  const visibleCenters = query.data?.results ?? []
  return <section className="direction dir-dashboard">
    <header className="dir-hero"><div><span className="dir-kicker"><Activity size={16} aria-hidden="true" /> SITRAP / VISIÓN EJECUTIVA</span>
      <h1>Dirección DIPROBSA</h1><p>Producción de leche, crianza de cuyes y entregas por centro.</p></div>
      <span className="dir-hero-badge"><ShieldCheck size={16} aria-hidden="true" /> Solo lectura</span>
    </header>
    <section className="dir-surface dir-controls" aria-labelledby="dir-scope">
      <div className="dir-section-heading">
        <div><h2 id="dir-scope"><CalendarDays size={19} aria-hidden="true" /> Alcance de la consulta</h2>
          <p>{valid ? `${formatDay(start)} – ${formatDay(end)}` : 'Selecciona un período válido'}</p></div>
        <div className="dir-toggle dir-presets" role="group" aria-label="Atajos de período">
          <button type="button" aria-pressed={start === monthStart && end === today} onClick={() => setPeriod(monthStart)}>Este mes</button>
          <button type="button" aria-pressed={start === yearStart && end === today} onClick={() => setPeriod(yearStart)}>Este año</button>
        </div>
      </div>
      <div className="dir-filters">
        <div className="field dir-center-filter"><label htmlFor="dir-center-filter">Centro</label><SelectControl id="dir-center-filter" value={center} onChange={e => setCenter(e.target.value)}>
          <option value="">Todos los centros</option>{centers.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
        </SelectControl></div>
        <label>Desde<input type="date" max={end || today} value={start} onChange={e => setStart(e.target.value)} /></label>
        <label>Hasta<input type="date" min={start} max={today} value={end} onChange={e => setEnd(e.target.value)} /></label>
        <button type="button" className="button secondary" disabled={!valid || query.isFetching} onClick={() => void query.refetch()}><RefreshCw size={16} aria-hidden="true" /> Actualizar indicadores</button>
      </div>
      {query.data && <p className="dir-updated">Actualizado: {time(query.data.refreshed_at)} · Los pendientes reflejan el momento de la consulta.</p>}
    </section>
    {!valid && <Notice tone="warning">Selecciona un rango de hasta 367 días, sin fechas futuras.</Notice>}
    {valid && query.isPending && <Notice>Cargando indicadores…</Notice>}
    {query.isError && <Notice tone="error">{query.error.message}</Notice>}
    {query.data?.demo && <Notice tone="warning">Datos ficticios de demostración. No representan actividad real del personal.</Notice>}
    {query.data && !visibleCenters.length && <Notice>No hay centros de producción disponibles.</Notice>}
    {visibleCenters.length > 1 && <nav className="dir-surface dir-center-index" aria-label="Ir a un centro">
      <strong>Ir a un centro</strong>
      {visibleCenters.map(c => <a key={c.id} href={`#dir-center-${c.id}`}>{c.name}<ArrowDown size={15} aria-hidden="true" /></a>)}
    </nav>}
    {visibleCenters.map(c => <CenterPanel key={c.id} data={c} end={end} />)}
  </section>
}

function CenterPanel({ data: c, end }: { data: Report['results'][number]; end: string }) {
  const [view, setView] = useState<View>('Resumen')
  const tabButtons = useRef<Partial<Record<View, HTMLButtonElement | null>>>({})
  const herd = c.cuyes
  const milk = c.milk
  const pending = (milk?.pending ?? 0) + (herd?.sales.pending ?? 0)
  const over = herd?.pens.filter(p => occupancy(p).tone === 'over').length ?? 0
  const near = herd?.pens.filter(p => occupancy(p).tone === 'near').length ?? 0
  const focus = [
    ...(over ? [{ title: `${over} ${over === 1 ? 'poza sobre capacidad' : 'pozas sobre capacidad'}`, detail: 'Verifica el conteo con el galponero y evalúa si hace falta redistribuir.', view: 'Galpones' as const }] : []),
    ...(near ? [{ title: `${near} ${near === 1 ? 'poza con capacidad ajustada' : 'pozas con capacidad ajustada'}`, detail: 'Revisa el espacio disponible antes de planificar nuevos ingresos.', view: 'Galpones' as const }] : []),
    ...(pending ? [{ title: `${pending} ${pending === 1 ? 'operación pendiente' : 'operaciones pendientes'}`, detail: 'Revisa en qué etapa quedó cada solicitud, traslado o entrega.', view: 'Entregas' as const }] : []),
    ...(herd?.alerts || herd?.pending_counts ? [{ title: 'Alertas y conteos por revisar', detail: `${herd.alerts} alertas y ${herd.pending_counts} conteos pendientes. Solicita revisión al responsable.`, view: 'Galpones' as const }] : []),
    ...(milk && Number(milk.reception_difference) !== 0 ? [{ title: 'Diferencia de leche en recepción', detail: `Diferencia neta: ${num(milk.reception_difference)} L. Contrasta lo recogido y lo recibido en las entregas del período.`, view: 'Entregas' as const }] : []),
    ...(herd && herd.deaths > 0 ? [{ title: 'Mortalidad registrada', detail: `${num(herd.deaths)} muertes netas. Identifica los meses con más casos y contrasta las causas registradas con el galponero.`, view: 'Galpones' as const }] : []),
  ]
  return <section className="dir-center" aria-labelledby={`dir-center-${c.id}`}>
    <div className="dir-section-heading"><div><span className="dir-kicker">CENTRO DE PRODUCCIÓN</span><h2 tabIndex={-1} id={`dir-center-${c.id}`}>{c.name}</h2></div>
      {view === 'Resumen' && focus.length > 0 && <a className="dir-pill dir-attention-link" href={`#dir-attention-${c.id}`}>{focus.length} {focus.length === 1 ? 'punto por revisar' : 'puntos por revisar'}<ArrowDown size={15} aria-hidden="true" /></a>}
    </div>
    <nav className="dir-tabs" aria-label={`Vistas de ${c.name}`}>{views.map((v, i) => {
      const Icon = [BarChart3, CuyIcon, Droplets, Truck, Users][i]
      return <button type="button" key={v} ref={button => { tabButtons.current[v] = button }} aria-pressed={view === v} onClick={() => setView(v)}><Icon size={17} aria-hidden="true" />{v}</button>
    })}</nav>
    {view === 'Resumen' && <>
      <div className="dir-kpis">
        <Kpi icon={Droplets} color="blue" title="Leche producida" value={milk ? `${num(milk.liters)} L` : 'No aplica'} note={milk ? `${num(milk.milkings)} ordeños confirmados` : 'Sin producción de leche'} />
        <Kpi icon={Layers3} color="green" title="Población de cuyes" value={herd ? num(herd.population) : 'No aplica'} note={herd ? `${num(herd.population)} cuyes al cierre del período` : 'Sin inventario configurado'} />
        <Kpi icon={Activity} color="red" title="Mortalidad de cuyes" value={herd ? pct(herd.mortality_rate) : 'No aplica'} note={herd ? `${num(herd.deaths)} muertes netas en el período` : 'Sin inventario configurado'} />
        <Kpi icon={Truck} color="gold" title="Operaciones pendientes" value={num(pending)} note={`${num(milk?.pending ?? 0)} leche · ${num(herd?.sales.pending ?? 0)} cuyes, al momento de consultar`} />
      </div>
      {(herd || milk) && <section className="dir-trends" aria-labelledby={`dir-trends-${c.id}`}>
        <div className="dir-section-heading"><div><h3 id={`dir-trends-${c.id}`}>Tendencias del período</h3><p>Primero, producción y población; luego, los movimientos de crianza.</p></div></div>
        <div className="dir-chart-grid dir-chart-grid--trends">
          {milk && <MilkTrend data={milk} />}
          {herd && <PopulationChart data={herd} />}
          {herd && <CuyEvents data={herd} />}
        </div>
      </section>}
      <section className="dir-surface dir-attention" aria-labelledby={`dir-attention-${c.id}`}><h3 tabIndex={-1} id={`dir-attention-${c.id}`}><ClipboardList size={20} aria-hidden="true" /> Qué revisar</h3>
        {focus.length ? <ul>{focus.map(f => <li key={f.title}><div><strong>{f.title}</strong><p>{f.detail}</p></div>
          <button type="button" onClick={() => { setView(f.view); tabButtons.current[f.view]?.focus() }} aria-label={`Ir a ${f.view}: ${f.title}`}>{f.view}<ArrowUpRight size={16} aria-hidden="true" /></button></li>)}</ul>
          : <p>No se detectaron puntos de revisión en los datos consultados.</p>}
      </section>
      <details className="dir-surface dir-collapse"><summary><h3>Actividad del personal</h3></summary><Staff data={c.activity} /></details>
    </>}
    {view === 'Galpones' && (herd ? <>
      <DirectionPens pens={herd.pens} end={end} />
      <div className="dir-chart-grid dir-chart-grid--single"><PopulationChart data={herd} /><CuyEvents data={herd} /></div>
      <details className="dir-surface dir-collapse"><summary>Indicadores y ajustes de inventario</summary>
        <p>Natalidad: {pct(herd.birth_rate)} · Mortalidad: {pct(herd.mortality_rate)} · Natimortalidad: {pct(herd.stillborn_rate)}</p>
        <p>Natalidad y mortalidad por 100 cuyes de población media diaria. Natimortalidad por 100 nacidos totales.</p>
        <p>Natimortos: {herd.stillborn} · Traslados internos: {herd.moved} · Despachos: {herd.dispatched} · Recepciones: {herd.received} · Reclasificados: {herd.reclassified} · Ajuste neto: {herd.adjusted}</p>
        <p>Conteos pendientes: {herd.pending_counts} · Alertas abiertas: {herd.alerts}</p>
      </details>
    </> : <p className="dir-empty">No aplica: sin inventario ni configuración de cuyes.</p>)}
    {view === 'Leche' && (milk ? <MilkSection data={milk} /> : <p className="dir-empty">No aplica: sin actividad ni configuración de leche.</p>)}
    {view === 'Entregas' && <Deliveries milk={milk} cuyes={herd} />}
    {view === 'Personal' && <section className="dir-surface dir-collapse"><h3>Actividad del personal</h3><Staff data={c.activity} /></section>}
  </section>
}

function Kpi({ icon: Icon, color, title, value, note }: {
  icon: typeof Activity; color: string; title: string; value: string; note: string
}) {
  return <article className={`dir-kpi dir-kpi--${color}`}><Icon size={21} aria-hidden="true" />
    <h3>{title}</h3><strong>{value}</strong><p>{note}</p></article>
}

function Staff({ data }: { data: Report['results'][number]['activity'] }) {
  return <><p>Actividad registrada; no es una calificación del personal.</p>
    {data.length ? <div className="dir-table-scroll"><table>
      <thead><tr>{['Persona', 'Ordeños', 'Litros', 'Recogidas leche', 'Recepciones leche', 'Registros cuyes', 'Viajes cuyes'].map(h => <th key={h} scope="col">{h}</th>)}</tr></thead>
      <tbody>{data.map(a => <tr key={a.id}><th scope="row">{a.name}</th>{[a.milkings, a.milk_liters, a.milk_pickups, a.milk_receptions, a.cuy_records, a.cuy_pickups].map((n, i) => <td key={i}>{num(n)}</td>)}</tr>)}</tbody>
    </table></div> : <p>Sin actividad en el período.</p>}
  </>
}

function MilkTrend({ data }: { data: Milk }) {
  return <DirectionChart title="Producción de leche" subtitle="Litros de ordeños confirmados por mes del período." type="area" unit="L"
    data={Object.entries(data.monthly).map(([month, value]) => ({ name: directionMonth(month), value: Number(value) }))}
    series={[{ key: 'value', name: 'Litros', color: milkColor }]} />
}

function PopulationChart({ data }: { data: Cuyes }) {
  return <DirectionChart title="Población de cuyes" subtitle="Saldo al último día consultado de cada mes, no suma mensual." type="area" unit="cuyes"
    data={Object.entries(data.monthly).map(([month, value]) => ({ name: directionMonth(month), value: value.population }))}
    series={[{ key: 'value', name: 'Población', color: cuyesColor }]} />
}

function CuyEvents({ data }: { data: Cuyes }) {
  return <DirectionChart wide title="Nacimientos, muertes y destetes" subtitle="Cantidades mensuales netas, incluyendo correcciones."
    data={Object.entries(data.monthly).map(([month, value]) => ({ name: directionMonth(month), births: value.births, deaths: value.deaths, weaned: value.weaned }))}
    series={[{ key: 'births', name: 'Nacidos vivos', color: 'var(--color-chart-births)' }, { key: 'deaths', name: 'Muertes', color: 'var(--color-chart-mortality)' }, { key: 'weaned', name: 'Destetes', color: 'var(--color-chart-weaning)' }]} />
}

function MilkSection({ data }: { data: Milk }) {
  const cows = data.cows.filter(c => c.liters !== null).sort((a, b) => Number(b.liters) - Number(a.liters))
  return <>
    <MilkTrend data={data} />
    <div className="dir-chart-grid dir-chart-grid--top">
      <DirectionChart title="Producción por turno" subtitle="Participación de cada turno en los litros confirmados." type="distribution" unit="L"
        data={Object.entries(data.turns).map(([name, value]) => ({ name, value: Number(value) })).sort((a, b) => b.value - a.value)}
        series={[{ key: 'value', name: 'Litros', color: milkColor }]} />
      <DirectionChart title="Producción por vaca" subtitle={`${cows.length} de ${data.cows.length} vacas con ordeños registrados. Compara en el período seleccionado.`}
        type="horizontal" unit="L" data={cows.map(c => ({ name: c.name ? `${c.name} · ${c.code}` : c.code, value: Number(c.liters) }))}
        series={[{ key: 'value', name: 'Litros', color: milkColor }]} />
    </div><details className="dir-surface dir-collapse"><summary>Detalle de vacas ({data.cows.length})</summary>
      <ul>{data.cows.map(c => <li key={c.code}>{c.code}{c.name && ` · ${c.name}`}: {c.liters === null ? 'Sin ordeño registrado' : `${num(c.liters)} L (${c.records} registros)`}</li>)}</ul>
    </details></>
}

function Timeline({ steps }: { steps: { name: string; at: string | null; detail?: string }[] }) {
  return <ol className="dir-timeline">{steps.map(s => <li key={s.name} data-complete={!!s.at}><strong>{s.name}</strong>
    <span>{time(s.at)}</span>{s.detail && <small>{s.detail}</small>}
  </li>)}</ol>
}

function Deliveries({ milk, cuyes }: { milk: Milk | null; cuyes: Cuyes | null }) {
  const milkStatuses = Object.entries(milk?.trace.reduce<Record<string, number>>((counts, t) => {
    counts[t.state] = (counts[t.state] ?? 0) + 1
    return counts
  }, {}) ?? {}).map(([state, value]) => ({ name: label(state), value }))
  if (!milk && !cuyes) return <p className="dir-empty">No hay información de entregas para este centro.</p>
  return <>
    <div className="dir-chart-grid">
      {milk && <DirectionChart title="Envíos de leche por estado" subtitle="Estado actual de los envíos con actividad en el período." type="horizontal"
        data={milkStatuses} series={[{ key: 'value', name: 'Envíos', color: milkColor }]} />}
      {cuyes && <DirectionChart title="Entregas, pendientes y vencimientos" subtitle="Ventas de cuyes: entregas y vencimientos del período; pendientes al momento de consultar." type="horizontal"
        data={[{ name: 'Entregadas', value: cuyes.sales.delivered }, { name: 'Pendientes', value: cuyes.sales.pending }, { name: 'Vencidas', value: cuyes.sales.expired }]}
        series={[{ key: 'value', name: 'Registros', color: cuyesColor }]} />}
    </div>
    {milk && <div className="dir-surface dir-collapse"><h3>Recorrido de la leche</h3>
      <p>{num(milk.sent)} L recogidos · {num(milk.received)} L recibidos · {num(milk.reception_difference)} L de diferencia en recepciones comparables · {milk.pending} pendientes hoy</p>
      {!milk.trace.length && <p>Sin envíos en el período.</p>}
      {milk.trace.map(t => <details className="dir-journey" key={t.code}>
        <summary>{t.destination} · {label(t.state)} · {num(t.planned)} L programados · {time(t.requested)}</summary>
        <Timeline steps={[{ name: 'Solicitud', at: t.requested }, { name: 'Recogida', at: t.pickup, detail: t.pickup ? t.driver : undefined }, { name: 'Recepción', at: t.reception }]} />
        <p>Recogidos: {t.sent == null ? 'Pendiente' : `${num(t.sent)} L`} · Recibidos: {t.received == null ? 'Pendiente' : `${num(t.received)} L`}</p>
        <ul>{t.lots.map((l, i) => <li key={i}>Ordeño {l.date} · {num(l.liters)} L programados · <details><summary>Ver código de lote</summary><code>{l.code}</code></details></li>)}</ul>
      </details>)}
    </div>}
    {cuyes && <div className="dir-surface dir-collapse"><h3>Recorrido de las ventas de cuyes</h3>
      <p>{cuyes.sales.dispatched_units} cuyes despachados · Pagos originales: {Object.entries(cuyes.sales.validated_payments).map(([currency, amount]) => `${currency} ${num(amount)}`).join(' · ') || 'Sin pagos en el período'}</p>
      {!cuyes.trace.length && <p>Sin órdenes en el período.</p>}
      {cuyes.trace.map(t => <details className="dir-journey" key={`${t.code}-${t.registered_at}`}>
        <summary>{t.point || label(t.mode)} · {label(t.state)} · {t.code}</summary>
        <Timeline steps={[{ name: 'Solicitud', at: t.registered_at }, { name: 'Salida', at: t.dispatched_at },
          ...t.delivery.map(d => ({ name: label(d.stage), at: d.time, detail: `Realizó: ${d.performed_by} · Registró: ${d.registered_by}` }))]} />
        {!!t.origins.length && <ul>{t.origins.map((o, i) => <li key={i}>{o.shed} / {o.pen} · {o.quantity} {o.category}/{o.quality} · lote {o.lot}</li>)}</ul>}
      </details>)}
    </div>}
  </>
}
