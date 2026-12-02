import { useRef, useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useSearchParams } from 'react-router-dom'
import { ArrowLeft, ArrowRight, RefreshCw, ShoppingBag } from 'lucide-react'
import { api, apiMode, ApiError } from '../api/client'
import type { Command } from '../api/types'
import { useAuth } from '../auth/AuthProvider'
import { useWorkspace } from '../auth/workspace'
import { Button, Field, Notice } from '../components/ui'
import { ModuleHero } from '../components/ModuleHero'
import { SelectControl } from '../components/SelectControl'
import { useConnection } from '../offline/SyncPanel'
import { allPages } from './actions'
import { commercialCommand, sendCommercial } from './salesActions'
import { SaleCatalog } from './SaleCatalog'
import { NewSaleForm } from './NewSaleForm'
import { SaleDetail } from './SaleDetail'
import { DriverTrips } from './DriverTrips'
import type { Candidate, Module, Sale, SalesOptions, SaleType } from './salesTypes'
import type { Shed } from './types'
import { saleStateLabel } from './saleLabels'

export function SalesPage() {
  const { account } = useAuth()
  const { assignment } = useWorkspace()
  const role = assignment!.role
  const online = useConnection()
  const cache = useQueryClient()
  const [params, setParams] = useSearchParams()
  const selected = params.get('orden') ?? ''
  const [tray, setTray] = useState('TODAS')
  const [search, setSearch] = useState('')
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)
  const pending = useRef<{ fingerprint: string; command: Command } | null>(null)
  const admin = role === 'ADMIN'
  const scope = `workspace=${role}${!admin && assignment?.location_id ? `&center_id=${assignment.location_id}` : ''}`
  const orders = useQuery({
    queryKey: ['sales', account?.id, assignment?.id], enabled: online && !!account && apiMode === 'http',
    queryFn: () => allPages<Sale>(`/cuyes/sales/orders?${scope}`), refetchInterval: 10000,
  })
  const options = useQuery({ queryKey: ['sales-options', account?.id], enabled: online && admin && apiMode === 'http', queryFn: () => api.request<SalesOptions>('/cuyes/sales/options') })
  const modules = useQuery({ queryKey: ['sales-modules', account?.id, role], enabled: online && role !== 'TRANSPORTE' && apiMode === 'http', queryFn: () => allPages<Module>(`/cuyes/sales/modules?workspace=${role}`) })
  const sheds = useQuery({ queryKey: ['sales-sheds', account?.id], enabled: online && role === 'GALPONERO' && apiMode === 'http', queryFn: () => allPages<Shed>('/cuyes/sheds') })
  const order = orders.data?.find(o => o.id === selected)
  const origins = useQuery({ queryKey: ['sales-candidates', account?.id, order?.id, order?.version], enabled: online && role === 'GALPONERO' && !!order && ['PAGADO', 'EN_PREPARACION'].includes(order.state), queryFn: () => allPages<Candidate>(`/cuyes/sales/orders/${order!.id}/candidates?workspace=GALPONERO`) })
  const refresh = () => { void cache.invalidateQueries({ queryKey: ['sales'] }); void cache.invalidateQueries({ queryKey: ['sales-modules'] }); void cache.invalidateQueries({ queryKey: ['sale-availability'] }); void cache.invalidateQueries({ queryKey: ['sales-candidates'] }) }
  function choose(id: string) { setParams(id ? { orden: id } : {}, { replace: !id }); setMessage('') }
  async function perform(type: SaleType, payload: Record<string, unknown>, id?: string) {
    setBusy(true); setMessage('')
    try {
      if (!online) throw new Error('Esta etapa requiere conexión.')
      if (!String(payload.reason ?? '').trim()) throw new Error('Escribe el motivo antes de confirmar.')
      const entity = id ?? order?.id
      if (!entity) throw new Error('Selecciona una orden.')
      const fingerprint = JSON.stringify({ type, entity, payload, version: type === 'SALE_CREATE' ? undefined : order?.version })
      if (pending.current && pending.current.fingerprint !== fingerprint) throw new Error('Existe una llamada sin acuse: reintenta la intención guardada antes de cambiar los datos.')
      pending.current ??= { fingerprint, command: await commercialCommand(account!.id, type, entity, payload, type === 'SALE_CREATE' ? undefined : order?.version) }
      const ack = await sendCommercial(pending.current.command)
      pending.current = null; refresh()
      if (type === 'SALE_CREATE') choose(String(ack.result?.order_id))
      setMessage('Operación aceptada por el servidor.'); return true
    } catch (error) {
      if (error instanceof ApiError && error.status > 0 && error.status < 500) pending.current = null
      setMessage((error as Error).message); return false
    } finally { setBusy(false) }
  }
  const feedback = <>
    {message && <Notice>{message}</Notice>}
    {pending.current && !busy && <Button onClick={async () => { setBusy(true); try { await sendCommercial(pending.current!.command); pending.current = null; refresh(); setMessage('Acuse recuperado sin duplicar la operación.') } catch (e) { setMessage((e as Error).message); if (e instanceof ApiError && e.status > 0 && e.status < 500) pending.current = null } finally { setBusy(false) } }}>Reintentar operación pendiente</Button>}
  </>
  if (role === 'TRANSPORTE') return <DriverTrips orders={orders.data ?? []} order={order} selected={selected} choose={choose}
    online={online} mock={apiMode === 'mock'} loading={orders.isPending} error={orders.error?.message}
    busy={busy} refresh={refresh} perform={perform} feedback={feedback} />
  const hero = <ModuleHero area="Cuyes · Comercialización" title="Ventas y distribución de cuyes" description="Consulta pedidos, reservas y entregas según tu función." icon={<ShoppingBag size={24} />} />
  if (apiMode === 'mock' || !online) return <section className="stack cuyes-module module-layout">{hero}<Notice tone="warning">{online ? 'Conéctate al servidor de SITRAP para consultar ventas.' : 'Sin conexión. Vuelve a conectarte para consultar pedidos o registrar operaciones.'}</Notice></section>
  const filtered = (orders.data ?? []).filter(o => (tray === 'TODAS' || (tray === 'CONFIRMAR' ? ['SOLICITADO', 'VENCIDO', 'AJUSTE_PENDIENTE'].includes(o.state) || o.display_state === 'RESERVA_VENCIDA' : tray === 'PREPARAR' ? ['PAGADO', 'EN_PREPARACION'].includes(o.state) : ['EN_PREPARACION', 'EN_RUTA', 'EN_PUNTO'].includes(o.state))) &&
    [o.client.name, o.center, o.point?.name, o.code].some(value => value?.toLocaleLowerCase('es-PE').includes(search.trim().toLocaleLowerCase('es-PE'))))
  return <section className="stack cuyes-module module-layout">{hero}
    <Notice>El inventario baja solo cuando se confirma la salida física, no al reservar ni al pagar.</Notice>
    {admin && options.data && <><SaleCatalog modules={modules.data ?? []} onSaved={refresh} /><NewSaleForm key={selected ? 'selected' : 'new'} options={options.data} modules={modules.data ?? []} perform={perform} busy={busy} /></>}
    <section className="card stack module-panel">
      <div className="module-heading"><h2>Pedidos</h2><Button disabled={busy} variant="secondary" onClick={refresh}><RefreshCw size={17} aria-hidden="true" /> Actualizar ventas</Button></div>
      <div className="module-controls">
        <Field type="search" label="Buscar por cliente, ubicación o referencia" value={search} onChange={event => setSearch(event.target.value)} />
        {role === 'GALPONERO' && <div className="field"><label htmlFor="sales-tray">Bandeja de trabajo</label><SelectControl id="sales-tray" value={tray} onChange={e => setTray(e.target.value)}><option value="TODAS">Todas las órdenes autorizadas</option><option value="CONFIRMAR">Por confirmar</option><option value="PREPARAR">Por preparar</option><option value="DESPACHAR">Por despachar / en distribución</option></SelectControl></div>}
      </div>
    </section>
    {orders.isPending && <Notice>Cargando órdenes autorizadas…</Notice>}{orders.isError && <Notice tone="error">{(orders.error as Error).message}</Notice>}
    {feedback}
    {!selected && <><div className="cuy-grid">{filtered.map(o => <button type="button" className="card module-tile" key={o.id} onClick={() => choose(o.id)}>
      <strong>{o.client.name || 'Pedido de cuyes'}</strong><p>{o.center} · {o.mode === 'DIRECTO' ? 'Recojo directo' : o.point?.name ?? 'Punto de venta'}</p><p>{o.lines.reduce((s, l) => s + l.animal_count, 0)} cuyes</p>
      <span className="badge">{saleStateLabel(o.display_state)}</span><span className="row help">Ver pedido <ArrowRight size={15} aria-hidden="true" /></span>
    </button>)}</div>{!filtered.length && !orders.isPending && !orders.isError && <Notice>No hay pedidos que coincidan.</Notice>}</>}
    {selected && <div><Button disabled={busy} variant="secondary" onClick={() => choose('')}><ArrowLeft size={17} aria-hidden="true" /> Volver a pedidos</Button></div>}
    {selected && !order && !orders.isPending && !orders.isError && <Notice>No se encontró este pedido en tu bandeja.</Notice>}
    {role === 'GALPONERO' && order && ['PAGADO', 'EN_PREPARACION'].includes(order.state) && origins.isPending && <Notice>Cargando existencias elegibles y autorizadas para preparar…</Notice>}
    {origins.isError && <Notice tone="error">No se pudieron cargar los orígenes autorizados. Actualiza antes de preparar.</Notice>}
    {order && <SaleDetail key={`${account?.id}:${role}:${order.id}`} accountId={account!.id} order={order} role={role} options={options.data} candidates={origins.data ?? []} shedIds={(sheds.data ?? []).filter(s => s.center_id === order.center_id && s.active).map(s => s.id)} perform={perform} refresh={refresh} submitting={busy} />}
  </section>
}
