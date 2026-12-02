import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { ArrowLeft } from 'lucide-react'
import { useLiveQuery } from 'dexie-react-hooks'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { api, apiMode } from '../api/client'
import { createCommand } from '../api/commands'
import { useAuth } from '../auth/AuthProvider'
import { useWorkspace } from '../auth/workspace'
import { db, enqueue, getDevice, readCopy, saveCopy } from '../offline/db'
import { Button, Notice } from '../components/ui'
import { ProposeCorrection } from '../corrections/ProposeCorrection'
import { AcceptedMark } from '../components/AcceptedMark'
import { syncAccount } from '../offline/sync'
import { internalTransferId, readableTransferName as readable } from './transferLabels'

interface TransferNames { origin_name?: string | null; destination_name?: string | null; driver_name?: string | null; receiver_name?: string | null }
interface LocalTransfer extends TransferNames { version_id: string; lot_id: string; units_presentation: number; destination_id: string; driver_id: string; receiver_id: string; event_id: string; send_event_id?: string }
interface ServerTransfer extends TransferNames { id: string; code: string; state: string; lock_version: number; version_id: string; units_presentation: number; capabilities: string[] }
const stateLabels: Record<string, string> = { BORRADOR: 'Borrador', PENDIENTE_RECOGIDA: 'Pendiente de recogida', EN_CAMINO: 'En camino', RECIBIDO: 'Recibido', CANCELADO: 'Cancelado' }

function TransferPeople({ transfer }: { transfer: TransferNames }) {
  return <dl className="transfer-identity">
    <div><dt>Origen</dt><dd>{readable(transfer.origin_name) || 'Origen no disponible'}</dd></div>
    <div><dt>Destino</dt><dd>{readable(transfer.destination_name) || 'Destino no disponible'}</dd></div>
    <div><dt>Conductor</dt><dd>{readable(transfer.driver_name) || 'Nombre no disponible'}</dd></div>
    <div><dt>Receptor</dt><dd>{readable(transfer.receiver_name) || 'Nombre no disponible'}</dd></div>
  </dl>
}
export function TransferDetailPage() {
  const { id } = useParams()
  const navigate = useNavigate()
  const { account } = useAuth()
  const { assignment } = useWorkspace()
  const cache = useQueryClient()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [editing, setEditing] = useState(false)
  const [revising, setRevising] = useState(false)
  const [reason, setReason] = useState('')
  const [bags, setBags] = useState('')
  const [recoveredSent, setRecoveredSent] = useState(false)
  const [discarded, setDiscarded] = useState(false)
  const local = useLiveQuery(() => account && id ? readCopy(account.id, 'transfer-draft', id) : undefined, [account?.id, id])
  const draft = local?.document as LocalTransfer | undefined
  const creation = useLiveQuery(() => draft ? db.events.get(draft.event_id) : undefined, [draft?.event_id])
  const sending = useLiveQuery(() => draft?.send_event_id ? db.events.get(draft.send_event_id) : undefined, [draft?.send_event_id])
  const server = useQuery({ queryKey: ['transfer', account?.id, id], queryFn: () => api.request<ServerTransfer>(`/transfers/${encodeURIComponent(id!)}`), enabled: !!account && !!id && (!draft || sending?.status === 'APLICADA') && navigator.onLine })
  async function send() {
    if (!account || !id || draft?.send_event_id || busy || assignment?.role !== 'PRODUCCION') return
    setBusy(true); setError('')
    try {
      if (!draft) {
        if (!server.data || server.data.state !== 'BORRADOR' || !server.data.capabilities.includes('send')) throw new Error('Este borrador ya no está disponible para enviar.')
        const device = await getDevice(account.id)
        const command = createCommand({ type: 'TRANSFER_SEND', entity_id: id, device_id: device.device_id, expected_version: server.data.lock_version, payload: { version_id: server.data.version_id } })
        await api.post(`/transfers/${encodeURIComponent(id)}/send`, command)
        setRecoveredSent(true)
        await Promise.all([server.refetch(), cache.invalidateQueries({ queryKey: ['pending-transfer-drafts', account.id] })])
        return
      }
      if (!creation || creation.status === 'RECHAZADA') throw new Error('El borrador fue rechazado o aún no está disponible. Revisa Pendientes.')
      const device = await getDevice(account.id)
      const command = createCommand({ type: 'TRANSFER_SEND', entity_id: id, device_id: device.device_id, expected_version: 1, depends_on: [draft.event_id], payload: { version_id: draft.version_id } })
      await enqueue(account.id, command)
      await saveCopy(account.id, 'transfer-draft', id, { ...draft, send_event_id: command.event_id })
      if (navigator.onLine && apiMode === 'http') await syncAccount(account.id)
      await cache.invalidateQueries({ queryKey: ['pending-transfer-drafts', account.id] })
    } catch (cause) { setError((cause as Error).message) }
    finally { setBusy(false) }
  }
  async function change(kind: 'revise' | 'cancel') {
    if (!account || !id || !navigator.onLine || busy || assignment?.role !== 'PRODUCCION') return
    setBusy(true); setError('')
    try {
      if (!reason.trim()) throw new Error('Explica el motivo del cambio.')
      const device = await getDevice(account.id)
      if (draft && kind === 'cancel') {
        if (creation?.status !== 'APLICADA') throw new Error('Espera a que el borrador quede guardado en el sistema antes de descartarlo.')
        const command = createCommand({ type: 'TRANSFER_CANCEL', entity_id: id, device_id: device.device_id, expected_version: 1, payload: { reason: reason.trim() } })
        await api.post(`/transfers/${encodeURIComponent(id)}/cancel`, command)
        if (local) await db.copies.delete(local.key)
        setDiscarded(true); setEditing(false); setReason('')
        await cache.invalidateQueries({ queryKey: ['pending-transfer-drafts', account.id] })
        return
      }
      if (!server.data) throw new Error('No se pudo consultar el estado actual de la entrega.')
      if (kind === 'revise' && (!/^[1-9]\d*$/.test(bags) || !Number.isSafeInteger(Number(bags)))) throw new Error('La cantidad debe ser un número entero positivo de bolsas.')
      const amount = kind === 'revise' ? Number(bags) : undefined
      const document = (server.data as ServerTransfer & { current_version?: { destination_id: string; driver_id: string; receiver_id: string } }).current_version
      const command = createCommand({ type: kind === 'revise' ? 'TRANSFER_REVISE' : 'TRANSFER_CANCEL', entity_id: id, device_id: device.device_id, expected_version: server.data.lock_version, payload: kind === 'revise' ? { version_id: crypto.randomUUID(), line_id: crypto.randomUUID(), units: amount!.toFixed(3), destination_id: document?.destination_id, driver_id: document?.driver_id, receiver_id: document?.receiver_id, reason: reason.trim() } : { reason: reason.trim() } })
      // These commands are ONLINE only (04 §5): do not enqueue locally.
      await api.post(`/transfers/${encodeURIComponent(id)}/${kind}`, command)
      await server.refetch()
      if (kind === 'cancel') {
        setDiscarded(true)
        await cache.invalidateQueries({ queryKey: ['pending-transfer-drafts', account.id] })
      }
      setEditing(false); setRevising(false); setReason('')
    } catch (cause) { setError((cause as Error).message) }
    finally { setBusy(false) }
  }
  if (!id) return <Notice tone="error">Entrega no identificada.</Notice>
  const delivered = server.data
  const technicalCode = delivered ? internalTransferId.test(delivered.code.replace(/^T-/i, '')) : false
  function goBack() {
    if (window.history.state?.idx > 0) navigate(-1)
    else navigate(assignment?.role === 'TRANSPORTE' ? '/diario' : assignment?.role === 'RECEPCION' ? '/recepciones' : '/hoy', { replace: true })
  }
  return <section className="stack form">
    <div><Button type="button" variant="secondary" onClick={goBack}><ArrowLeft size={18} aria-hidden="true" /> Volver atrás</Button></div>
    <h1>Detalle de entrega</h1>
    {apiMode === 'mock' && <Notice tone="warning">Demostración sin servidor. La solicitud NO se notifica al conductor; solo queda en este teléfono.</Notice>}
    {recoveredSent && <Notice tone="success"><AcceptedMark label="Solicitud enviada a transporte" />. El conductor ya puede verla en SITRAP.</Notice>}
    {discarded && <Notice tone="success"><AcceptedMark label="Borrador descartado" />. Se conserva en el historial y ya no aparecerá entre los pendientes.</Notice>}
    {local === undefined && server.isPending && <Notice>Cargando entrega…</Notice>}
    {draft && sending?.status !== 'APLICADA' && <article className="card stack"><h2>Borrador de entrega</h2><p className="quantity">{draft.units_presentation} bolsas · {draft.units_presentation} L</p><TransferPeople transfer={draft} />
      <p>Creación: {creation?.status === 'APLICADA' ? 'Guardada en el sistema' : 'Guardada en este teléfono, sin acuse central'}.</p>
      {!draft.send_event_id && assignment?.role === 'PRODUCCION' && <div className="row"><Button busy={busy} onClick={() => void send()}>Enviar solicitud a transporte</Button><Button variant="danger" disabled={creation?.status !== 'APLICADA'} onClick={() => { setEditing(true); setRevising(false) }}>Descartar borrador</Button></div>}
      {sending && <Notice tone="warning">{sending.status === 'RECHAZADA' ? `Solicitud rechazada: ${sending.error?.message ?? 'revisa el registro'}` : 'Envío guardado en este teléfono, pendiente de aceptar por el servidor. Nadie más lo ve todavía.'}</Notice>}
    </article>}
    {(!draft || sending?.status === 'APLICADA') && delivered && <article className="card stack">
      {draft && sending?.status === 'APLICADA' && <Notice tone="success"><AcceptedMark label="Solicitud aceptada por el servidor. El aviso a transporte depende del backend." /></Notice>}
      <div className="row"><h2>{technicalCode ? 'Resumen de la entrega' : delivered.code}</h2><span className="badge">{stateLabels[delivered.state] ?? 'Estado no disponible'}</span></div>
      <p className="quantity">{delivered.units_presentation} bolsas · {delivered.units_presentation} L</p>
      <TransferPeople transfer={delivered} />
      <details className="transfer-reference"><summary>Referencia de seguimiento</summary><p><code>{delivered.code}</code> · Versión {delivered.lock_version}</p></details>
      {delivered.state === 'BORRADOR' && delivered.capabilities.includes('send') && assignment?.role === 'PRODUCCION' && <><Notice tone="warning">Esta entrega todavía no fue enviada. El conductor no ha recibido ningún aviso.</Notice><div className="row"><Button busy={busy} onClick={() => void send()}>Enviar solicitud a transporte</Button><Button variant="danger" onClick={() => { setEditing(true); setRevising(false) }}>Descartar borrador</Button></div></>}
      {delivered.state === 'PENDIENTE_RECOGIDA' && assignment?.role === 'PRODUCCION' && <div className="row"><Button variant="secondary" onClick={() => { setEditing(true); setRevising(true); setBags(String(delivered.units_presentation)) }}>Modificar solicitud</Button><Button variant="danger" onClick={() => { setEditing(true); setRevising(false) }}>Cancelar solicitud</Button></div>}
    </article>}
    {editing && <section className="card stack"><h3>{revising ? 'Modificar antes de recogida' : (draft || server.data?.state === 'BORRADOR') ? 'Descartar borrador' : 'Cancelar antes de recogida'}</h3><p>{(draft || server.data?.state === 'BORRADOR') ? 'Este borrador no se enviará al conductor y dejará de aparecer entre los pendientes. Su historial se conservará.' : 'Si el conductor confirmó mientras editabas, el servidor rechazará esta versión y tendrás que consultar el estado actual.'}</p>
      {revising && <div className="field"><label htmlFor="revised-bags">Bolsas de 1 L propuestas</label><input id="revised-bags" inputMode="numeric" value={bags} onChange={event => setBags(event.target.value)} /></div>}
      <div className="field"><label htmlFor="change-reason">Motivo obligatorio</label><textarea id="change-reason" value={reason} onChange={event => setReason(event.target.value)} /></div>
      <div className="row"><Button variant={revising ? undefined : 'danger'} busy={busy} onClick={() => void change(revising ? 'revise' : 'cancel')}>{revising ? 'Publicar revisión' : (draft || server.data?.state === 'BORRADOR') ? 'Confirmar descarte' : 'Confirmar cancelación'}</Button><Button variant="secondary" onClick={() => setEditing(false)}>Volver</Button></div>
    </section>}
    {!draft && server.data && ['EN_CAMINO', 'RECIBIDO'].includes(server.data.state) && assignment?.role === 'PRODUCCION' && <ProposeCorrection transfer={server.data} />}
    {!draft && server.isError && <Notice tone="error">No se pudo consultar esta entrega o no tienes autorización. Un aviso antiguo no acredita permisos actuales.</Notice>}
    {error && <Notice tone="error">{error}</Notice>}
    <Link to="/sincronizacion">Ver estado de sincronización</Link>
  </section>
}
