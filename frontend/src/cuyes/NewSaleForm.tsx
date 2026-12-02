import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Plus, ShoppingBag } from 'lucide-react'
import { api } from '../api/client'
import { Button, Field } from '../components/ui'
import type { Availability, Module, SalesOptions, SaleType } from './salesTypes'
import { qualityOptions, SalesFormPanel, SalesSelect, sexOptions } from './SalesFormPanel'

const blank = () => ({ id: crypto.randomUUID(), kind: 'UNIDAD', units: 1, category: 'MACHO', quality: 'B', module_id: '', weight_kg: '1.000', weight_basis: 'VIVO', unit_price: '1.00' })
export function NewSaleForm({ options, modules, perform, busy = false }: { options: SalesOptions; modules: Module[]; perform: (type: SaleType, payload: Record<string, unknown>, id?: string) => Promise<boolean>; busy?: boolean }) {
  const [id, setId] = useState(() => crypto.randomUUID())
  const [center, setCenter] = useState('')
  const [client, setClient] = useState('')
  const [contact, setContact] = useState('')
  const [reference, setReference] = useState('')
  const [mode, setMode] = useState('DIRECTO')
  const [point, setPoint] = useState('')
  const [currency, setCurrency] = useState('PEN')
  const [reason, setReason] = useState('')
  const [items, setItems] = useState(() => [blank()])
  const availability = useQuery({ queryKey: ['sale-availability', center], queryFn: () => api.request<Availability>(`/cuyes/sales/availability?workspace=ADMIN&center_id=${center}`), enabled: !!center })
  const patch = (index: number, p: Partial<ReturnType<typeof blank>>) => setItems(items.map((v, i) => i === index ? { ...v, ...p } : v))
  const total = items.reduce((sum, i) => sum + Number(i.unit_price) * Number(i.kind === 'PESO' ? i.weight_kg : i.units), 0)
  const totalLabel = new Intl.NumberFormat('es-PE', { style: 'currency', currency }).format(total)
  const valid = !!center && !!client.trim() && !!reason.trim() && (mode !== 'PUNTO' || !!point) && items.every(item =>
    Number.isInteger(item.units) && item.units > 0 && Number(item.unit_price) > 0 &&
    (item.kind !== 'PESO' || Number(item.weight_kg) > 0) && (item.kind !== 'MODULO' || modules.some(module => module.id === item.module_id && module.active)))
  return <SalesFormPanel title="Nueva orden de venta" description="Registra al cliente, la entrega y los productos del pedido." icon={<ShoppingBag size={21} />}>
  <form className="stack sales-form" onSubmit={async e => {
    e.preventDefault()
    if (busy || !valid) return
    const saved = await perform('SALE_CREATE', { center_id: center, client_name: client, client_contact: contact, client_reference: reference, mode, ...(mode === 'PUNTO' ? { point_id: point } : {}), currency, reason,
      items: items.map(i => ({ id: i.id, kind: i.kind, units: i.units, unit_price: i.unit_price, ...(i.kind === 'MODULO' ? { module_id: i.module_id } : { category: i.category, quality: i.quality }), ...(i.kind === 'PESO' ? { weight_kg: i.weight_kg, weight_basis: i.weight_basis } : {}) })) }, id)
    if (saved) { setId(crypto.randomUUID()); setClient(''); setContact(''); setReference(''); setItems([blank()]); setReason('') }
  }}>
    <fieldset className="stack sales-form__section" disabled={busy}><legend>Cliente y entrega</legend>
      <div className="sales-form__grid">
        <Field label="Nombre del cliente" required value={client} onChange={e => setClient(e.target.value)} maxLength={150} autoComplete="off" />
        <Field label="Contacto (opcional)" value={contact} onChange={e => setContact(e.target.value)} maxLength={100} autoComplete="off" />
        <Field label="Referencia del cliente (opcional)" value={reference} onChange={e => setReference(e.target.value)} maxLength={100} autoComplete="off" />
        <SalesSelect label="Centro de la venta" required value={center} onChange={e => setCenter(e.target.value)}><option value="">Selecciona un centro</option>{options.centers.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}</SalesSelect>
        <SalesSelect label="Modalidad" value={mode} onChange={e => setMode(e.target.value)}><option value="DIRECTO">Recojo directo en el centro</option><option value="PUNTO">Conductor a punto de venta</option></SalesSelect>
        {mode === 'PUNTO' && <SalesSelect label="Punto de venta" required value={point} onChange={e => setPoint(e.target.value)}><option value="">Selecciona</option>{options.points.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}</SalesSelect>}
      </div>
      {center && availability.isPending && <p className="help" role="status">Consultando disponibilidad…</p>}
      {availability.isError && !availability.data && <p className="help" role="status">No se pudo consultar la disponibilidad. La solicitud no reserva animales.</p>}
      {availability.data && <details className="sales-form__availability"><summary>Ver disponibilidad referencial</summary>
        <p className="help">Estas cantidades son orientativas y no reservan animales.</p>
        <ul>{availability.data.buckets.map(b => <li className="badge" key={`${b.category}:${b.quality}`}>{sexOptions.find(([v]) => v === b.category)?.[1] ?? b.category} · {qualityOptions.find(([v]) => v === b.quality)?.[1] ?? b.quality}: {b.available}</li>)}
        {availability.data.modules.map(m => <li className="badge" key={m.id}>{m.name}: {m.offerable} módulos</li>)}</ul>
      </details>}
    </fieldset>
    <fieldset className="stack sales-form__section" disabled={busy}><legend>Productos y precios</legend>
      <SalesSelect label="Moneda" value={currency} onChange={e => setCurrency(e.target.value)}><option value="PEN">Soles (PEN)</option><option value="USD">Dólares (USD)</option></SalesSelect>
      {items.map((item, index) => <fieldset className="stack sales-form__section" key={item.id}><legend>Ítem {index + 1}</legend>
        <div className="sales-form__grid">
          <SalesSelect label="Tipo de ítem" value={item.kind} onChange={e => patch(index, { kind: e.target.value })}><option value="UNIDAD">Cuy por unidad</option><option value="PESO">Cuy por peso</option><option value="MODULO">Módulo reproductivo</option></SalesSelect>
          {item.kind === 'MODULO' ? <SalesSelect label="Módulo" required value={item.module_id} onChange={e => patch(index, { module_id: e.target.value })}><option value="">Selecciona un módulo</option>{modules.filter(m => m.active).map(m => <option key={m.id} value={m.id}>{m.name} · {m.components.reduce((sum, c) => sum + c.quantity, 0)} cuyes</option>)}</SalesSelect> : <>
            <SalesSelect label="Sexo autorizado" value={item.category} onChange={e => patch(index, { category: e.target.value })}>{sexOptions.map(([value, label]) => <option key={value} value={value}>{label}</option>)}</SalesSelect>
            <SalesSelect label="Calidad acordada" value={item.quality} onChange={e => patch(index, { quality: e.target.value })}>{qualityOptions.map(([value, label]) => <option key={value} value={value}>{label}</option>)}</SalesSelect>
          </>}
          <Field label={item.kind === 'MODULO' ? 'Número de módulos' : 'Número de animales a reservar y retirar'} required type="number" min="1" step="1" value={item.units || ''} onChange={e => patch(index, { units: Number(e.target.value) })} />
          {item.kind === 'PESO' && <>
            <Field label="Peso acordado para cobrar (KG, 3 decimales)" required type="number" min=".001" step=".001" value={item.weight_kg} onChange={e => patch(index, { weight_kg: e.target.value })} />
            <SalesSelect label="Base del peso" value={item.weight_basis} onChange={e => patch(index, { weight_basis: e.target.value })}><option value="VIVO">Peso vivo</option><option value="BENEFICIADO">Peso beneficiado declarado</option></SalesSelect>
          </>}
          <Field label={`Precio acordado por ${item.kind === 'PESO' ? 'KG' : item.kind === 'MODULO' ? 'módulo' : 'animal'}`} required type="number" min=".01" step=".01" value={item.unit_price} onChange={e => patch(index, { unit_price: e.target.value })} />
        </div>
        {items.length > 1 && <div className="row"><Button type="button" variant="secondary" onClick={() => setItems(items.filter((_, i) => i !== index))}>Quitar ítem</Button></div>}
      </fieldset>)}
      <div className="row"><Button type="button" variant="secondary" onClick={() => setItems([...items, blank()])}><Plus size={17} aria-hidden="true" /> Añadir ítem</Button></div>
    </fieldset>
    <fieldset className="stack sales-form__section" disabled={busy}><legend>Revisar solicitud</legend>
      <Field label="Motivo de solicitud" required value={reason} onChange={e => setReason(e.target.value)} maxLength={500} />
      <div className="sales-form__total"><p className="help">Total referencial</p><strong>{totalLabel}</strong><p className="help">El servidor valida el importe. Enviar la solicitud no reserva animales.</p></div>
      <div className="row"><Button type="submit" busy={busy} disabled={!valid}>Solicitar venta (todavía sin reserva)</Button></div>
    </fieldset>
  </form></SalesFormPanel>
}
