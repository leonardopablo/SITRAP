import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { ChartNoAxesColumnIncreasing, ClipboardCheck, FileDown, History, Milk, Search, Truck, UserRoundCheck } from 'lucide-react'
import { api, apiMode } from '../api/client'
import type { Page } from '../api/types'
import { useAuth } from '../auth/AuthProvider'
import { Button, Notice } from '../components/ui'
import { SelectControl } from '../components/SelectControl'
import { useConnection } from '../offline/SyncPanel'
import type { MilkMetrics } from './milk'
import { limaToday, sumMetric, type TransferMetrics } from './calendar'
import './admin-overview.css'

interface CatalogOption { id: string; name: string; type?: string }
const dateLabel = new Intl.DateTimeFormat('es-PE', { dateStyle: 'medium', timeZone: 'UTC' })
const cutoffLabel = new Intl.DateTimeFormat('es-PE', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'America/Lima' })
const quantityLabel = new Intl.NumberFormat('es-PE', { maximumFractionDigits: 3 })
const displayDate = (value: string) => dateLabel.format(new Date(`${value}T00:00:00Z`))
const displayCutoff = (value: string) => cutoffLabel.format(new Date(value))

export function AdminOverview() {
  const { account } = useAuth()
  const online = useConnection()
  const [from, setFrom] = useState(() => `${limaToday().slice(0, 7)}-01`)
  const [to, setTo] = useState(limaToday)
  const [center, setCenter] = useState('')
  const [product, setProduct] = useState('')
  const [period, setPeriod] = useState<{ from: string; to: string; center: string; product: string } | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const days = (Date.parse(to) - Date.parse(from)) / 86_400_000 + 1
  const valid = /^\d{4}-\d{2}-\d{2}$/.test(from) && /^\d{4}-\d{2}-\d{2}$/.test(to) && days >= 1 && days <= 366
  const locations = useQuery({ queryKey: ['admin-locations', account?.id], queryFn: () => api.request<Page<CatalogOption>>('/locations'), enabled: !!account && online })
  const products = useQuery({ queryKey: ['admin-products', account?.id], queryFn: () => api.request<Page<CatalogOption>>('/products'), enabled: !!account && online })
  const params = new URLSearchParams({ from: period?.from ?? '', to: period?.to ?? '', ...(period?.center ? { center_id: period.center } : {}), ...(period?.product ? { product_id: period.product } : {}) })
  const milk = useQuery({ queryKey: ['admin-milk', account?.id, period], queryFn: () => api.request<MilkMetrics>(`/metrics/milk?${params}`), enabled: !!account && online && !!period })
  const transfers = useQuery({ queryKey: ['admin-transfers', account?.id, period], queryFn: () => api.request<TransferMetrics>(`/metrics/transfers?${params}`), enabled: !!account && online && !!period })
  async function download() {
    if (!period || !online || apiMode !== 'http' || busy) return
    setBusy(true); setError('')
    try {
      const blob = await api.pdf(`/reports/overview.pdf?${params}`)
      const url = URL.createObjectURL(blob)
      const anchor = document.createElement('a'); anchor.href = url; anchor.download = `sitrap-resumen-${period.from}-${period.to}.pdf`; anchor.click()
      setTimeout(() => URL.revokeObjectURL(url), 60000)
    } catch (cause) { setError((cause as Error).message) }
    finally { setBusy(false) }
  }
  const centers = locations.data?.results.filter(item => item.type === 'CENTRO') ?? []
  const busyQuery = !!period && (milk.isFetching || transfers.isFetching)
  return <section className="stack admin-overview">
    <div className="card admin-overview__hero">
      <span className="admin-overview__icon"><ChartNoAxesColumnIncreasing size={25} aria-hidden="true" /></span>
      <div><p>Administración · Indicadores</p><h1>Resumen administrativo</h1><span>Consulta la producción y sigue las entregas por centro, producto y período.</span></div>
    </div>
    {apiMode === 'mock' && <Notice tone="warning">Resumen ficticio. No representa datos globales ni se puede descargar un PDF oficial.</Notice>}
    {!online && <Notice tone="warning">Sin conexión. Conéctate para consultar un período o descargar el PDF.</Notice>}
    <form className="card stack admin-overview__panel" aria-labelledby="admin-filter-title" onSubmit={event => {
      event.preventDefault()
      if (!valid || !online || busyQuery) return
      setError('')
      if (period && period.from === from && period.to === to && period.center === center && period.product === product) {
        void milk.refetch()
        void transfers.refetch()
      } else setPeriod({ from, to, center, product })
    }}>
      <h2 id="admin-filter-title">Filtros del informe</h2>
      <div className="admin-overview__filters">
        <div className="field"><label htmlFor="admin-from">Desde</label><input id="admin-from" type="date" value={from} onChange={event => setFrom(event.target.value)} /></div>
        <div className="field"><label htmlFor="admin-to">Hasta</label><input id="admin-to" type="date" value={to} onChange={event => setTo(event.target.value)} /></div>
        <div className="field"><label htmlFor="admin-center">Centro</label><SelectControl id="admin-center" value={center} onChange={event => setCenter(event.target.value)}><option value="">Todos los centros</option>{centers.map(item => <option value={item.id} key={item.id}>{item.name}</option>)}</SelectControl></div>
        <div className="field"><label htmlFor="admin-product">Producto</label><SelectControl id="admin-product" value={product} onChange={event => setProduct(event.target.value)}><option value="">Todos los productos</option>{products.data?.results.map(item => <option value={item.id} key={item.id}>{item.name}</option>)}</SelectControl></div>
      </div>
      {!valid && <p className="help">Selecciona un período válido de hasta 366 días.</p>}
      <div className="admin-overview__actions"><Button type="submit" disabled={!valid || !online} busy={busyQuery}><Search size={17} aria-hidden="true" /> Consultar resumen</Button></div>
    </form>
    {(locations.isError || products.isError) && <Notice tone="warning">Algunos filtros no están disponibles. Puedes consultar todos los centros y productos.</Notice>}
    {period && online && (milk.isPending || transfers.isPending) && <Notice>Cargando indicadores…</Notice>}
    {(milk.isError || transfers.isError) && <Notice tone="error">No se pudo actualizar el resumen. Vuelve a pulsar Consultar resumen para reintentar.</Notice>}
    {period && milk.data && transfers.data && <section className="card stack admin-overview__panel" aria-labelledby="admin-results-title">
      <div className="admin-overview__result-header">
        <div><h2 id="admin-results-title">Resultados del período</h2><p><time dateTime={period.from}>{displayDate(period.from)}</time> – <time dateTime={period.to}>{displayDate(period.to)}</time></p></div>
        <div className="row"><span className="badge">{period.center ? centers.find(item => item.id === period.center)?.name ?? 'Centro seleccionado' : 'Todos los centros'}</span><span className="badge">{period.product ? products.data?.results.find(item => item.id === period.product)?.name ?? 'Producto seleccionado' : 'Todos los productos'}</span></div>
      </div>
      <div className="admin-overview__metrics">
        <div><Milk size={22} aria-hidden="true" /><span>Producción</span><strong>{quantityLabel.format(Number(milk.data.total_litres))} L</strong><small>Litros de ordeños confirmados</small></div>
        <div><Truck size={22} aria-hidden="true" /><span>Recogido en origen</span><strong>{sumMetric(transfers.data.days, 'picked_litres')} L</strong><small>Litros recogidos por transporte</small></div>
        <div><ClipboardCheck size={22} aria-hidden="true" /><span>Recibido en destino</span><strong>{sumMetric(transfers.data.days, 'received_litres')} L</strong><small>Litros recibidos físicamente</small></div>
      </div>
      <p className="help">Cada cifra corresponde a una etapa distinta. No las sumes como un solo total.</p>
      <div className="admin-overview__result-header admin-overview__result-footer">
        <div className="help"><strong>Última consulta · Hora de Perú</strong><p>Producción: {displayCutoff(milk.data.cutoff_at)}</p><p>Entregas: {displayCutoff(transfers.data.cutoff_at)}</p></div>
        <Button type="button" variant="secondary" disabled={apiMode !== 'http' || !online || busyQuery} busy={busy} onClick={() => void download()}><FileDown size={17} aria-hidden="true" /> Descargar resumen PDF</Button>
      </div>
    </section>}
    {error && <Notice tone="error">{error}</Notice>}
    <nav className="card row admin-overview__shortcuts" aria-label="Gestión de entregas">
      <Link className="button secondary" to="/correcciones"><History size={17} aria-hidden="true" /> Consultar correcciones</Link>
      <Link className="button secondary" to="/administracion/reasignar"><UserRoundCheck size={17} aria-hidden="true" /> Reasignar receptor</Link>
    </nav>
  </section>
}
