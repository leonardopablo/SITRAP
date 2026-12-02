import { useState } from 'react'
import { ListPlus, PackageCheck, WandSparkles } from 'lucide-react'
import { SelectField } from '../components/SelectControl'
import { Button, Field, Notice } from '../components/ui'
import { suggestFifo } from './salesActions'
import type { Candidate, Sale, SaleType, Selection } from './salesTypes'
import './sale-preparation.css'

const kindLabel = { UNIDAD: 'Por unidad', PESO: 'Por peso', MODULO: 'Módulo reproductivo' }
const bucketKey = (item: Pick<Selection, 'occupation_id' | 'category' | 'quality'>) => `${item.occupation_id}:${item.category}:${item.quality}`
const categoryLabel = (value: string) => value === 'MACHO' ? 'Macho' : value === 'HEMBRA' ? 'Hembra' : value
const qualityLabel = (value: string) => value === 'SIN_CLASIFICAR' ? 'Sin clasificar' : value

export function SalePreparationForm({ order, candidates, shedIds, perform, busy = false }: {
  order: Sale; candidates: Candidate[]; shedIds: string[];
  perform: (type: SaleType, payload: Record<string, unknown>) => Promise<boolean>
  busy?: boolean
}) {
  const [items, setItems] = useState<Selection[]>(order.preparation?.items ?? [])
  const [reason, setReason] = useState('')
  const [feedback, setFeedback] = useState<{ text: string; error?: boolean }>()
  const blank = (): Selection => ({ line_id: '', occupation_id: '', category: 'MACHO', quality: 'A', quantity: 1 })
  const update = (index: number, patch: Partial<Selection>) => setItems(previous => previous.map((item, i) => i === index ? { ...item, ...patch } : item))
  const eligibleFor = (lineId: string) => candidates.filter(candidate => order.lines.find(line => line.id === lineId)?.recipe.some(part => part.category === candidate.category && part.quality === candidate.quality))
  const validItems = items.length > 0 && items.every(item => eligibleFor(item.line_id).some(c => bucketKey(c) === bucketKey(item)) && Number.isInteger(item.quantity) && item.quantity > 0)
  return <section className="card stack sale-work-panel sale-preparation" aria-labelledby="sale-preparation-heading">
    <div className="module-heading"><div><h3 id="sale-preparation-heading"><PackageCheck size={20} aria-hidden="true" /> Selección real de pozas</h3><p>Elige de dónde saldrán los cuyes. Guardar no descuenta inventario.</p></div>
      <span className="badge">{items.reduce((total, item) => total + item.quantity, 0)} cuyes en tu selección</span></div>
    <div className="sale-work-actions">
      <Button type="button" disabled={busy || !candidates.length || !shedIds.length} variant="secondary" onClick={() => {
        try { setItems(suggestFifo(order, candidates)); setFeedback({ text: 'Sugerencia preparada. Verifica las pozas, los lotes y las cantidades antes de guardar.' }) }
        catch (error) { setFeedback({ text: (error as Error).message, error: true }) }
      }}><WandSparkles size={17} aria-hidden="true" /> Sugerir FIFO</Button>
      <Button type="button" disabled={busy || !candidates.length || !shedIds.length} variant="secondary" onClick={() => setItems(previous => [...previous, { ...blank(), line_id: order.lines.length === 1 ? order.lines[0].id : '' }])}><ListPlus size={18} aria-hidden="true" /> Añadir selección</Button>
    </div>
    <p className="help">FIFO propone los lotes más antiguos primero. También puedes elegir las pozas manualmente.</p>
    {feedback && <Notice tone={feedback.error ? 'warning' : 'info'}>{feedback.text}</Notice>}
    {!items.length && <p className="sale-preparation__empty">Todavía no hay pozas seleccionadas. Usa la sugerencia o añade una selección manual.</p>}
    <form className="stack" onSubmit={e => {
      e.preventDefault()
      if (busy || !validItems || !shedIds.length || !reason.trim()) return
      void perform('SALE_SELECT', { shed_ids: shedIds, items: items.map(({ line_id, occupation_id, category, quality, quantity }) => ({ line_id, occupation_id, category, quality, quantity })), reason })
    }}>
      {items.map((item, index) => {
        const eligible = eligibleFor(item.line_id)
        const origin = eligible.find(c => bucketKey(c) === bucketKey(item))
        return <fieldset className="stack sale-preparation__line" key={index} disabled={busy}><legend>Selección {index + 1}</legend>
          <div className="sale-preparation__fields">
            <SelectField label="Línea de la orden" required value={item.line_id} onChange={e => update(index, { line_id: e.target.value, occupation_id: '' })}><option value="">Selecciona ítem</option>{order.lines.map((line, i) => <option key={line.id} value={line.id}>Ítem {i + 1}: {kindLabel[line.kind]} · {line.animal_count} cuyes</option>)}</SelectField>
            <Field label="Cantidad efectiva prevista" required type="number" min="1" step="1" value={item.quantity || ''} onChange={e => update(index, { quantity: Number(e.target.value) })} />
            <SelectField className="sale-preparation__origin" label="Poza y lote de origen" required disabled={!item.line_id} value={origin ? bucketKey(origin) : ''} onChange={e => {
              const picked = eligible.find(c => bucketKey(c) === e.target.value)
              update(index, picked ? { occupation_id: picked.occupation_id, category: picked.category, quality: picked.quality, shed_id: picked.shed_id } : { occupation_id: '' })
            }}><option value="">{!item.line_id ? 'Selecciona primero un ítem' : eligible.length ? 'Selecciona poza y lote' : 'No hay orígenes elegibles para este ítem'}</option>{eligible.map(c => <option key={bucketKey(c)} value={bucketKey(c)}>{c.pen} · {categoryLabel(c.category)} / {qualityLabel(c.quality)} · {c.available} disponibles · {c.opened_on} · lote {c.lot_id.slice(0, 8)}</option>)}</SelectField>
          </div>
          {origin && <p className="help">{origin.pen} · {origin.available} disponibles de esta categoría y calidad</p>}
          <div className="sale-work-actions"><Button type="button" variant="secondary" onClick={() => setItems(previous => previous.filter((_, i) => i !== index))}>Quitar selección</Button></div>
        </fieldset>
      })}
      {items.length > 0 && <Field label="Motivo de preparación" required disabled={busy} maxLength={500} value={reason} onChange={e => setReason(e.target.value)} />}
      {order.preparation && items.length > 0 && <Notice tone="warning">Si guardas otra selección, los galpones deberán confirmar el nuevo detalle. Los otros orígenes se conservan.</Notice>}
      {!items.length && !!order.preparation?.items.length && <Field label="Motivo de preparación" disabled={busy} maxLength={500} value={reason} onChange={e => setReason(e.target.value)} />}
      <div className="sale-work-actions"><Button type="submit" busy={busy} disabled={!validItems || !shedIds.length || !reason.trim()}>Guardar selección sin retirar inventario</Button>
        {!!order.preparation?.items.length && <Button type="button" disabled={busy || !reason.trim() || !shedIds.length} variant="secondary" onClick={() => void perform('SALE_SELECT', { shed_ids: shedIds, items: [], reason })}>Liberar mi selección sin cancelar la reserva</Button>}
      </div>
    </form>
  </section>
}
