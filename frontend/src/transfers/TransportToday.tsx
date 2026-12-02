import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight, ClipboardList, FilePenLine, RefreshCw, Truck } from 'lucide-react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useAuth } from '../auth/AuthProvider'
import { useWorkspace } from '../auth/workspace'
import { api, apiMode } from '../api/client'
import type { Page } from '../api/types'
import { createCommand } from '../api/commands'
import { db, enqueue, getDevice, saveCopy } from '../offline/db'
import { syncAccount } from '../offline/sync'
import { Button, Notice } from '../components/ui'
import { useConnection } from '../offline/SyncPanel'
import { useLiveQuery } from 'dexie-react-hooks'
import { AcceptedMark } from '../components/AcceptedMark'
import { readableTransferName } from './transferLabels'
import './transport-pickups.css'

export interface OperationalTransfer { id: string; code: string; state: string; lock_version: number; version_id: string; units_presentation: number; origin_name: string; destination_name: string; driver_name: string; receiver_name: string; correction_pending?: boolean }
export function useOperationalTransfers() {
  const { account } = useAuth()
  const { assignment } = useWorkspace()
  const online = useConnection()
  return useQuery({ queryKey: ['operational-transfers', account?.id, assignment?.id], queryFn: () => api.request<Page<OperationalTransfer>>('/transfers'), enabled: !!account && !!assignment && online,
    refetchInterval: () => navigator.onLine && document.visibilityState === 'visible' ? 10000 : false, refetchOnWindowFocus: true })
}
export function TransportToday() {
  const { account } = useAuth()
  const { assignment } = useWorkspace()
  const online = useConnection()
  const query = useOperationalTransfers()
  const cache = useQueryClient()
  const [busy, setBusy] = useState<string | null>(null)
  const [message, setMessage] = useState('')
  const [queued, setQueued] = useState<string[]>([])
  const copies = useLiveQuery(() => account ? db.copies.where('[account_id+kind]').equals([account.id, 'transfer']).toArray() : [], [account?.id], [])
  const operations = useLiveQuery(() => account ? db.events.where('account_id').equals(account.id).toArray() : [], [account?.id], [])
  useEffect(() => { if (!query.data || !account) return; void Promise.all(query.data.results.map(item => saveCopy(account.id, 'transfer', item.id, item))).catch(() => setMessage('No se pudieron guardar solicitudes descargadas. No confirmes sin documento local.')) }, [query.data, account?.id])
  useEffect(() => { const refresh = () => { if (navigator.onLine && document.visibilityState === 'visible') void query.refetch() }; window.addEventListener('online', refresh); document.addEventListener('visibilitychange', refresh); return () => { window.removeEventListener('online', refresh); document.removeEventListener('visibilitychange', refresh) } }, [query.refetch])
  async function pickup(item: OperationalTransfer) {
    if (!account || assignment?.role !== 'TRANSPORTE' || busy || queued.includes(item.id)) return
    setBusy(item.id); setMessage('')
    try {
      const device = await getDevice(account.id)
      const command = createCommand({ type: 'TRANSFER_PICKUP', entity_id: item.id, device_id: device.device_id, expected_version: item.lock_version, payload: { version_id: item.version_id } })
      await enqueue(account.id, command)
      setQueued(previous => [...previous, item.id])
      if (online && apiMode === 'http') { await syncAccount(account.id); await cache.invalidateQueries({ queryKey: ['operational-transfers', account.id] }) }
      const status = await db.events.get(command.event_id)
      setMessage(status?.status === 'APLICADA' ? 'Recogida confirmada por el servidor. Recepción verá la entrega.' : 'Confirmación guardada en este teléfono. Pendiente de enviar; recepción todavía no la ve.')
    } catch (error) { setMessage((error as Error).message) }
    finally { setBusy(null) }
  }
  const transfers = online ? query.data?.results ?? [] : copies.map(copy => copy.document as OperationalTransfer)
  const pending = transfers.filter(item => item.state === 'PENDIENTE_RECOGIDA')
  const underway = transfers.filter(item => item.state === 'EN_CAMINO')
  function route(item: OperationalTransfer) {
    return <div className="transport-pickups__route">
      <div><span>Origen</span><strong>{readableTransferName(item.origin_name) || 'No disponible'}</strong></div>
      <ArrowRight size={18} aria-hidden="true" />
      <div><span>Destino</span><strong>{readableTransferName(item.destination_name) || 'No disponible'}</strong></div>
    </div>
  }
  const hasList = !!query.data || !online
  return <section className="stack transport-pickups">
    <div className="card transport-pickups__hero">
      <span className="transport-pickups__icon"><Truck size={24} aria-hidden="true" /></span>
      <div><p className="transport-pickups__eyebrow">Transporte · Leche</p><h1>Recogidas de hoy</h1><p>Revisa tus solicitudes y da seguimiento a las entregas en camino.</p></div>
    </div>
    {apiMode === 'mock' && <Notice tone="warning">Entregas de demostración. Tu confirmación solo queda en este teléfono, sin aviso a recepción.</Notice>}
    {!online && <Notice tone="warning">Sin conexión. Solo se muestran las solicitudes guardadas en este dispositivo.</Notice>}
    <div className="card transport-pickups__tools">
      <div><strong>¿No tienes una solicitud descargada?</strong><p>Una nota provisional no confirma una recogida ni envía una solicitud.</p></div>
      <div className="row">
        <Link className="button secondary" to="/notas"><FilePenLine size={17} aria-hidden="true" /> Guardar nota provisional</Link>
        <Button type="button" variant="secondary" disabled={!online} busy={query.isFetching} onClick={() => void query.refetch()}><RefreshCw size={17} aria-hidden="true" /> Actualizar solicitudes</Button>
      </div>
    </div>
    {query.isPending && online && <Notice>Cargando solicitudes…</Notice>}
    {query.isError && <Notice tone="error">No pudimos actualizar las solicitudes. Comprueba la conexión y vuelve a pulsar Actualizar solicitudes.</Notice>}
    {message && <Notice tone={message.startsWith('Recogida confirmada por el servidor') ? 'success' : 'warning'}>{message.startsWith('Recogida confirmada por el servidor') ? <AcceptedMark label={message} /> : message}</Notice>}
    {hasList && <>
      <section className="stack" aria-labelledby="pickup-pending">
        <div className="transport-pickups__section-title"><h2 id="pickup-pending">Por recoger</h2><span className="badge">{pending.length}</span></div>
        {!pending.length && <div className="card transport-pickups__empty"><ClipboardList size={24} aria-hidden="true" /><div><strong>No hay recogidas pendientes</strong><p>{online ? 'Aquí aparecerán las nuevas solicitudes asignadas.' : 'No tienes solicitudes pendientes descargadas.'}</p></div></div>}
        {pending.map(item => {
          const alreadyQueued = queued.includes(item.id) || operations.some(op => op.command.type === 'TRANSFER_PICKUP' && op.command.entity_id === item.id && op.status !== 'RECHAZADA')
          return <article className="card stack transport-pickups__trip" key={item.id}>
            <div className="transport-pickups__trip-title"><h3>{item.units_presentation} bolsas · {item.units_presentation} L</h3><span className="transport-pickups__status">Pendiente de recogida</span></div>
            {route(item)}
            <p className="help">Confirma solo después de verificar que la cantidad coincide con lo que recibes físicamente.</p>
            <div className="row"><Button busy={busy === item.id} disabled={alreadyQueued} onClick={() => void pickup(item)}>{busy === item.id ? 'Confirmando…' : alreadyQueued ? 'Recogida registrada o pendiente' : 'Confirmar recogida'}</Button><Link className="button secondary" to={`/entregas/${item.id}`}>Ver entrega actual</Link></div>
          </article>
        })}
      </section>
      <section className="stack" aria-labelledby="pickup-underway">
        <div className="transport-pickups__section-title"><h2 id="pickup-underway">En camino</h2><span className="badge">{underway.length}</span></div>
        {!underway.length && <div className="card transport-pickups__empty"><Truck size={24} aria-hidden="true" /><strong>No hay entregas en camino</strong></div>}
        {underway.map(item => <article className="card stack transport-pickups__trip" key={item.id}>
          <div className="transport-pickups__trip-title"><h3>{item.units_presentation} bolsas · {item.units_presentation} L</h3><span className="transport-pickups__status transport-pickups__status--underway">Pendiente de recepción física</span></div>
          {route(item)}
          <div><Link className="button secondary" to={`/entregas/${item.id}`}>Ver detalle <ArrowRight size={16} aria-hidden="true" /></Link></div>
        </article>)}
      </section>
    </>}
  </section>
}
