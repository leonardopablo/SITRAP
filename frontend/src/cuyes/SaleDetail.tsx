import { useRef, useState } from 'react'
import { CircleCheck, Truck, TriangleAlert } from 'lucide-react'
import { api, ApiError } from '../api/client'
import type { Acknowledgement } from '../api/types'
import { Button, Field, Notice } from '../components/ui'
import { SelectField } from '../components/SelectControl'
import { db, getDevice } from '../offline/db'
import { SalePreparationForm } from './SalePreparationForm'
import { SaleTrace } from './SaleTrace'
import type { Candidate, Sale, SalesOptions, SaleType } from './salesTypes'
import { saleStateLabel } from './saleLabels'

const stamp = (value: string) => new Date(value).toLocaleString('es-PE', { timeZone: 'America/Lima' })
export function SaleDetail({ accountId, order, role, options, candidates, shedIds, perform, refresh, submitting = false }: {
  accountId: string; order: Sale; role: string; options?: SalesOptions; candidates: Candidate[]; shedIds: string[];
  perform: (type: SaleType, payload: Record<string, unknown>) => Promise<boolean>; refresh: () => void
  submitting?: boolean
}) {
  const [reason, setReason] = useState('')
  const [message, setMessage] = useState('')
  const [pinShown, setPinShown] = useState('')
  const [pinInput, setPinInput] = useState('')
  const [driver, setDriver] = useState('')
  const [driverFeedback, setDriverFeedback] = useState<{ id: string; name: string; ok: boolean; version: number }>()
  const [file, setFile] = useState<File | null>(null)
  const [evidenceId, setEvidenceId] = useState('')
  const [method, setMethod] = useState('Transferencia')
  const [reference, setReference] = useState('')
  const [physical, setPhysical] = useState('')
  const [delivered, setDelivered] = useState(false)
  const [weightLine, setWeightLine] = useState('')
  const [weight, setWeight] = useState('')
  const [treatment, setTreatment] = useState('ABSORBIDO')
  const [cancelTreatment, setCancelTreatment] = useState('')
  const [proposalLine, setProposalLine] = useState('')
  const [proposalUnits, setProposalUnits] = useState(1)
  const [busy, setBusy] = useState(false)
  const attempt = useRef<{ id: string; version: number } | null>(null)
  const has = (action: string) => order.actions.includes(action)
  async function privateAction(action: () => Promise<unknown>) {
    setBusy(true); setMessage('')
    try { await action(); refresh() } catch (e) { setMessage((e as Error).message) } finally { setBusy(false) }
  }
  async function upload() {
    if (!file) throw new Error('Selecciona un comprobante privado.')
    const id = evidenceId || crypto.randomUUID(); setEvidenceId(id)
    const data = new FormData(); data.set('id', id); data.set('file', file)
    const result = await api.request<{ id: string }>('/cuyes/sales/vouchers', { method: 'POST', body: data })
    setEvidenceId(result.id); setMessage('Comprobante privado cargado; todavía no valida el pago.')
  }
  const ownSelectedSheds = [...new Set(order.preparation?.items.filter(i => shedIds.includes(i.shed_id ?? '')).map(i => i.shed_id!) ?? [])]
  const canPrepare = role === 'GALPONERO' && has('SALE_SELECT')
  const canConfirmOrigin = has('SALE_ORIGIN') && !!order.preparation && ownSelectedSheds.length > 0
  const showActions = role !== 'GALPONERO' || canConfirmOrigin || order.actions.some(action => action !== 'SALE_SELECT' && action !== 'SALE_ORIGIN')
  const conformity = { preparation_id: order.preparation?.id, round: order.preparation?.round, reason }
  const selectedDriver = options?.drivers.find(item => item.id === driver && item.center_ids.includes(order.center_id))
  const sameDriver = !!driver && (driver === order.driver?.id || (driverFeedback?.ok && driverFeedback.id === driver && driverFeedback.version === order.version))
  const showDriverFeedback = driverFeedback && (!driverFeedback.ok || driverFeedback.version === order.version || driverFeedback.id === order.driver?.id)
  const assignDriver = async () => {
    if (!selectedDriver || sameDriver || submitting || !reason.trim()) return
    setDriverFeedback(undefined)
    const ok = await perform('SALE_DRIVER', { reason: reason.trim(), driver_id: selectedDriver.id })
    setDriverFeedback({ id: selectedDriver.id, name: selectedDriver.name, ok, version: order.version })
  }
  return <section className="stack"><section className="card stack module-panel"><div className="module-heading"><h2>Detalle del pedido</h2><span className="badge">Estado: {saleStateLabel(order.display_state)}</span></div><p>{order.center} · {order.mode === 'DIRECTO' ? 'Recojo directo' : `Punto de venta: ${order.point?.name ?? 'No disponible'}`}</p>
    <ol className="sale-stages" aria-label="Etapas de venta">{['Solicitado', 'Confirmado y pagado', 'Preparación / ruta', 'Entregado'].map((s, i) => <li key={s} aria-current={order.stage === i + 1 ? 'step' : undefined}>{i + 1}. {s}</li>)}</ol>
    <p>Cliente: <strong>{order.client.name}</strong>{order.client.contact && ` · contacto: ${order.client.contact}`}</p>
    {order.mode === 'PUNTO' && <p className="sale-driver-status"><Truck size={17} aria-hidden="true" /> Conductor: <strong>{order.driver?.name ?? 'Sin asignar'}</strong></p>}
    <details className="transfer-reference"><summary>Referencia del pedido</summary><p><code>{order.code}</code></p></details>
    {order.reason && <p>Último motivo registrado: {order.reason}</p>}{order.manager && <p>Responsable administrativo: {order.manager.name}</p>}
    {order.shortage && <Notice tone="error">Faltan existencias comprometidas. No se despachará hasta revisión administrativa.</Notice>}{order.financial_hold && <Notice tone="warning">Cambió el peso o importe después del pago. Despacho bloqueado hasta revisión.</Notice>}
    {order.total && <p>Total acordado: {order.currency} {order.total} · Importe autorizado: {order.approved_total ?? 'pendiente'}</p>}
    {order.lines.map((line, index) => <article className="card" key={line.id}><h3>Ítem {index + 1} · {line.kind}</h3><p>{line.units} {line.kind === 'MODULO' ? 'módulos' : 'animales'} · Retiro físico: {line.animal_count} animales</p><p>Composición por unidad: {line.recipe.map(c => `${c.quantity} ${c.category}/${c.quality}`).join(' + ')}</p>{line.weight_kg && <p>Peso de cobro confirmado: {line.weight_kg} KG · {line.weight_basis}</p>}{line.total && <p>Precio: {line.unit_price}/{line.billing_unit} · Total: {line.total}</p>}</article>)}
    {order.reservation && <Notice>{order.reservation.state === 'PAGADA' ? 'Reserva pagada · No vence automáticamente.' : <>Reserva: {order.reservation.state}{order.reservation.state === 'IMPAGA' && ` · Vence si no se paga: ${stamp(order.reservation.expires_at)}`}</>}{order.reservation.consumed_at && ` · Consumida al salir: ${stamp(order.reservation.consumed_at)}`}</Notice>}
    {order.payment && <p>Pago original validado: {order.payment.currency} {order.payment.amount} · {order.payment.reference} · <a href={`/api/v1/cuyes/sales/vouchers/${order.payment.evidence_id}`}>Descargar comprobante privado</a></p>}
    {order.financial_reviews?.map(r => <p key={r.id}>Resolución: {r.treatment} · diferencia {r.difference} · {r.reference} · {r.reason}</p>)}
    {order.reservation_history && order.reservation_history.length > 1 && <details><summary>Historial de reservas</summary>{order.reservation_history.map(r => <p key={r.id}>{r.state} · creada {stamp(r.created_at)} · vence {stamp(r.expires_at)}{r.released_at && ` · liberada ${stamp(r.released_at)}`}{r.consumed_at && ` · consumida ${stamp(r.consumed_at)}`}</p>)}</details>}
    <p>Última actualización: {stamp(order.updated_at)}. Solo saldo confirmado, sin intenciones offline.</p>
  </section>
  {canPrepare && <SalePreparationForm key={`${order.id}:${order.preparation?.id ?? 'new'}`} order={order} candidates={candidates} shedIds={shedIds} perform={perform} busy={submitting} />}
  {showActions && <section className="card stack sale-work-panel">
    <h3>{canConfirmOrigin ? 'Conformidad y salida' : 'Acciones autorizadas'}</h3>
    {canConfirmOrigin && <p className="help">Da conformidad a la selección guardada. El saldo solo cambia al confirmar la salida física.</p>}
    <Field label="Motivo de la acción" required maxLength={500} value={reason} onChange={e => setReason(e.target.value)} />
    {has('SALE_CONFIRM') && <Button disabled={!reason} onClick={() => void perform('SALE_CONFIRM', { reason })}>Confirmar disponibilidad y reservar todo</Button>}
    {has('SALE_REJECT') && <Button disabled={!reason} variant="danger" onClick={() => void perform('SALE_REJECT', { reason })}>Rechazar con motivo</Button>}
    {has('SALE_PROPOSE') && <details><summary>Proponer ajuste de disponibilidad (sin cambiar precios)</summary><div className="stack"><SelectField label="Ítem a ajustar" value={proposalLine} onChange={e => setProposalLine(e.target.value)}><option value="">Selecciona</option>{order.lines.map((l, i) => <option key={l.id} value={l.id}>Ítem {i + 1} · {l.animal_count} cuyes</option>)}</SelectField><Field label="Cantidad propuesta (módulos o animales)" type="number" min="1" step="1" value={proposalUnits} onChange={e => setProposalUnits(Number(e.target.value))} /><Button disabled={!reason || !proposalLine} onClick={() => void perform('SALE_PROPOSE', { reason, items: [{ line_id: proposalLine, units: proposalUnits }] })}>Enviar propuesta a ADMIN</Button></div></details>}
    {has('SALE_PROPOSAL_REVIEW') && order.proposals?.filter(p => p.state === 'PENDIENTE').map(p => <article key={p.id}><p>{p.reason} · Propuesta: {JSON.stringify(p.items)}</p><Button disabled={!reason} onClick={() => void perform('SALE_PROPOSAL_REVIEW', { reason, proposal_id: p.id, approve: true })}>Aceptar ajuste; solicitar nueva confirmación</Button><Button disabled={!reason} variant="secondary" onClick={() => void perform('SALE_PROPOSAL_REVIEW', { reason, proposal_id: p.id, approve: false })}>Rechazar ajuste</Button></article>)}
    {(has('SALE_PAY') || has('SALE_FINANCE')) && <div className="stack"><label>Comprobante privado (PDF/JPEG/PNG, hasta 5 MiB)<input type="file" accept="application/pdf,image/png,image/jpeg" onChange={e => { setFile(e.target.files?.[0] ?? null); setEvidenceId('') }} /></label><Button busy={busy} disabled={!file} variant="secondary" onClick={() => void privateAction(upload)}>Cargar comprobante privado</Button><label>Medio de pago<input value={method} onChange={e => setMethod(e.target.value)} /></label><label>Referencia de pago o ajuste<input value={reference} onChange={e => setReference(e.target.value)} maxLength={150} /></label>
      {has('SALE_PAY') && <><p>Verifica el comprobante y el peso antes de validar. Se registrará exactamente {order.currency} {order.total}.</p><Button disabled={!reason || !evidenceId || !reference || !method} onClick={() => void perform('SALE_PAY', { reason, amount: order.total, currency: order.currency, method, reference, evidence_id: evidenceId })}>Validar pago manual por importe acordado</Button></>}
      {has('SALE_FINANCE') && <><label>Tratamiento de la diferencia<select aria-label="Tratamiento de la diferencia" value={treatment} onChange={e => setTreatment(e.target.value)}><option>ABSORBIDO</option><option>COBRO_ADICIONAL</option><option>DEVOLUCION</option></select></label><Button disabled={!reason || !reference || (treatment !== 'ABSORBIDO' && !evidenceId)} onClick={() => void perform('SALE_FINANCE', { reason, treatment, reference, ...(evidenceId ? { evidence_id: evidenceId } : {}) })}>Resolver diferencia económica con motivo</Button></>}
    </div>}
    {has('SALE_WEIGH') && <div className="stack"><label>Línea por peso<select aria-label="Línea por peso" value={weightLine} onChange={e => setWeightLine(e.target.value)}><option value="">Selecciona</option>{order.lines.filter(l => l.kind === 'PESO').map(l => <option key={l.id} value={l.id}>{l.animal_count} animales · {l.weight_kg} KG</option>)}</select></label><label>Peso definitivo confirmado (KG, 3 decimales)<input type="number" min=".001" step=".001" value={weight} onChange={e => setWeight(e.target.value)} /></label><Button disabled={!reason || !weightLine || !weight} onClick={() => void perform('SALE_WEIGH', { reason, line_id: weightLine, weight_kg: weight })}>Registrar peso e importe revisados</Button></div>}
    {has('PIN_GENERATE') && <div className="stack"><Button busy={busy} disabled={!reason} onClick={() => void privateAction(async () => { setPinShown(''); const result = await api.post<{ pin: string }>(`/cuyes/sales/orders/${order.id}/pin`, { reason, expected_version: order.version }); setPinShown(result.pin) })}>Generar o regenerar PIN (invalida el anterior)</Button>{pinShown && <Notice>PIN de una sola entrega: <strong>{pinShown}</strong>. Entrégalo al cliente fuera de la aplicación. <Button variant="secondary" onClick={() => setPinShown('')}>Ocultar PIN</Button></Notice>}</div>}
    {has('SALE_DRIVER') && <section className="stack sale-admin-task" aria-labelledby="sale-driver-heading">
      <div className="module-heading"><div><h4 id="sale-driver-heading"><Truck size={19} aria-hidden="true" /> Asignación del viaje</h4>
        <p className="help">Asignar un conductor no registra la salida ni descuenta inventario.</p></div>
        {order.driver && <span className="badge module-status--active"><CircleCheck size={16} aria-hidden="true" /> Asignado: {order.driver.name}</span>}
      </div>
      <SelectField label="Conductor autorizado" disabled={submitting} value={driver} onChange={e => setDriver(e.target.value)}>
        <option value="">{order.driver ? 'Selecciona otro conductor' : 'Selecciona un conductor'}</option>
        {options?.drivers.filter(d => d.center_ids.includes(order.center_id)).map(d => <option key={d.id} value={d.id}>{d.name}</option>)}
      </SelectField>
      {sameDriver && <p className="help">Este conductor ya está asignado; no necesitas guardarlo otra vez.</p>}
      <div className="sale-work-actions"><Button busy={submitting} disabled={!reason.trim() || !selectedDriver || sameDriver} onClick={() => void assignDriver()}>{submitting ? 'Guardando…' : order.driver ? 'Cambiar conductor' : 'Asignar conductor y activar viaje'}</Button></div>
      {showDriverFeedback && (driverFeedback.ok
        ? <Notice tone="success">Asignación confirmada: {driverFeedback.name} ya puede consultar el pedido en Viajes de cuyes.</Notice>
        : <Notice tone="warning">No se confirmó la asignación. Revisa el aviso de la orden y actualiza el pedido antes de volver a intentarlo.</Notice>)}
    </section>}
    {canConfirmOrigin && <Button disabled={submitting || !reason.trim()} onClick={() => void perform('SALE_ORIGIN', { ...conformity, shed_ids: ownSelectedSheds })}>Dar conformidad de mis galpones sobre este detalle</Button>}
    {has('SALE_PICKUP') && order.preparation && <Button disabled={!reason} onClick={() => void perform('SALE_PICKUP', { ...conformity, shed_ids: [] })}>Estoy conforme con las cantidades a recoger</Button>}
    {has('SALE_DEPART') && <Button disabled={!reason} onClick={() => void perform('SALE_DEPART', { reason })}>Confirmar salida física (descuenta una sola vez)</Button>}
    {(has('PIN_DELIVER') || has('SALE_ARRIVE') || has('SALE_COLLECT')) && <><label>Quién realiza físicamente la entrega<input value={physical} onChange={e => setPhysical(e.target.value)} maxLength={150} /></label><label>Referencia de conformidad del cliente / entrega<input value={reference} onChange={e => setReference(e.target.value)} maxLength={150} /></label></>}
    {has('PIN_DELIVER') && <div className="stack"><label>PIN presentado por el cliente<input value={pinInput} onChange={e => setPinInput(e.target.value)} inputMode="numeric" autoComplete="off" type="password" maxLength={8} /></label><Button busy={busy} disabled={!reason || !physical || !reference || !/^\d{8}$/.test(pinInput)} onClick={() => void privateAction(async () => {
      const device = await getDevice(accountId)
      if (!device.registered) { await api.post('/devices', { id: device.device_id, name: 'SITRAP PWA' }); await db.devices.update(accountId, { registered: true }) }
      attempt.current ??= { id: crypto.randomUUID(), version: order.version }
      try {
        const ack = await api.post<Acknowledgement>(`/cuyes/sales/orders/${order.id}/deliver-direct`, { event_id: attempt.current.id, device_id: device.device_id, expected_version: attempt.current.version, pin: pinInput, reason, physical_responsible: physical, reference })
        if (ack.status !== 'APLICADA') throw new Error(ack.error?.message ?? 'No se confirmó la salida.')
        setPinInput(''); attempt.current = null; setMessage('Salida y entrega al cliente confirmadas.')
      } catch (error) { if (error instanceof ApiError && error.status > 0 && error.status < 500) attempt.current = null; throw error }
    })}>Validar PIN, retirar inventario y entregar al cliente</Button></div>}
    {has('SALE_ARRIVE') && <><label><input type="checkbox" checked={delivered} onChange={e => setDelivered(e.target.checked)} /> Entrego ahora directamente al cliente (no solo dejo el pedido)</label><Button disabled={!reason || !physical || !reference} onClick={() => void perform('SALE_ARRIVE', { reason, physical_responsible: physical, reference, delivered_to_client: delivered })}>Confirmar llegada al punto de venta</Button></>}
    {has('SALE_COLLECT') && <Button disabled={!reason || !physical || !reference} onClick={() => void perform('SALE_COLLECT', { reason, physical_responsible: physical, reference })}>Registrar retiro posterior del cliente</Button>}
    {has('SALE_RESOLVE_STOCK') && <Button disabled={!reason} onClick={() => void perform('SALE_RESOLVE_STOCK', { reason })}>Revisar faltante y habilitar nuevas conformidades</Button>}
    {has('SALE_CANCEL') && <details className="sale-admin-cancel">
      <summary><TriangleAlert size={18} aria-hidden="true" /> Cancelar antes del despacho</summary>
      <div className="stack sale-admin-cancel__body">
        <Notice tone="warning">Esta acción cancela el pedido y libera su reserva. No ejecuta reembolsos ni registra devoluciones físicas.</Notice>
        <div className="field"><label htmlFor="sale-cancel-treatment">Tratamiento del pago {order.payment ? '(obligatorio)' : '(si corresponde)'}</label>
          <textarea id="sale-cancel-treatment" value={cancelTreatment} onChange={e => setCancelTreatment(e.target.value)} maxLength={500} disabled={submitting} required={!!order.payment} placeholder="Describe cómo se resolvió el pago." /></div>
        <div className="sale-work-actions"><Button disabled={submitting || !reason.trim() || (!!order.payment && !cancelTreatment.trim())} variant="danger" onClick={() => void perform('SALE_CANCEL', { reason, ...(cancelTreatment ? { payment_treatment: cancelTreatment } : {}) })}>Cancelar y liberar con resolución auditada</Button></div>
      </div>
    </details>}
    {message && <Notice>{message}</Notice>}
  </section>}
   <SaleTrace order={order} />
  </section>
}
