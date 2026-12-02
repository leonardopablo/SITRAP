import { useState } from 'react'
import { Layers3, Plus } from 'lucide-react'
import { api } from '../api/client'
import { Button, Field, Notice } from '../components/ui'
import type { Module } from './salesTypes'
import { qualityOptions, SalesFormPanel, SalesSelect, sexOptions } from './SalesFormPanel'

const initialComponents = () => [{ category: 'MACHO', quality: 'A', quantity: 1 }, { category: 'HEMBRA', quality: 'A', quantity: 3 }]

export function SaleCatalog({ modules, onSaved }: { modules: Module[]; onSaved: () => void }) {
  const [id, setId] = useState('')
  const [name, setName] = useState('')
  const [active, setActive] = useState(true)
  const [components, setComponents] = useState(initialComponents)
  const [reason, setReason] = useState('')
  const [message, setMessage] = useState('')
  const [saved, setSaved] = useState(false)
  const [busy, setBusy] = useState(false)
  const patch = (index: number, update: Partial<Module['components'][number]>) => setComponents(items => items.map((item, i) => i === index ? { ...item, ...update } : item))
  const hasBoth = sexOptions.every(([sex]) => components.some(item => item.category === sex))
  const unique = new Set(components.map(item => `${item.category}:${item.quality}`)).size === components.length
  const valid = hasBoth && unique && components.every(item => Number.isInteger(item.quantity) && item.quantity > 0)
  return <SalesFormPanel title="Catálogo de módulos reproductivos" description="Crea o edita la composición de los módulos que se ofrecen en Ventas." icon={<Layers3 size={21} />}>
  <form className="stack sales-form" onSubmit={async e => {
    e.preventDefault()
    if (busy || !valid || !name.trim() || !reason.trim()) return
    setBusy(true); setMessage(''); setSaved(false)
    try { const key = id || crypto.randomUUID(); setId(key); await api.post('/cuyes/sales/modules', { id: key, name, active, components, reason }); onSaved(); setSaved(true); setMessage('Módulo guardado. Las órdenes anteriores mantienen su composición.') }
    catch (error) { setMessage((error as Error).message) } finally { setBusy(false) }
  }}>
    <fieldset className="stack sales-form__section" disabled={busy}><legend>Datos del módulo</legend>
      <div className="sales-form__grid">
        <SalesSelect label="Editar módulo" value={id} onChange={e => {
          const module = modules.find(item => item.id === e.target.value)
          setId(e.target.value); setName(module?.name ?? ''); setActive(module?.active ?? true)
          setComponents(module?.components ?? initialComponents()); setReason(''); setMessage('')
        }}><option value="">Nuevo módulo</option>{id && !modules.some(item => item.id === id) && <option value={id}>{name}</option>}{modules.map(m => <option key={m.id} value={m.id}>{m.name}{!m.active && ' · Inactivo'}</option>)}</SalesSelect>
        <Field label="Nombre del módulo" required value={name} onChange={e => setName(e.target.value)} maxLength={150} />
      </div>
      <label><input type="checkbox" checked={active} onChange={e => setActive(e.target.checked)} /> Disponible para nuevas órdenes</label>
    </fieldset>
    <fieldset className="stack sales-form__section" disabled={busy}><legend>Composición por módulo</legend>
      {components.map((c, index) => <fieldset className="stack sales-form__section" key={index}>
        <legend>Componente {index + 1}</legend>
        <div className="sales-form__grid">
          <SalesSelect label="Sexo del componente" value={c.category} onChange={e => patch(index, { category: e.target.value })}>{sexOptions.map(([value, label]) => <option key={value} value={value}>{label}</option>)}</SalesSelect>
          <SalesSelect label="Calidad del componente" value={c.quality} onChange={e => patch(index, { quality: e.target.value })}>{qualityOptions.map(([value, label]) => <option key={value} value={value}>{label}</option>)}</SalesSelect>
          <Field label="Cantidad por módulo" required type="number" min="1" step="1" value={c.quantity || ''} onChange={e => patch(index, { quantity: Number(e.target.value) })} />
        </div>
        <div className="row"><Button type="button" variant="secondary" onClick={() => setComponents(components.filter((_, i) => i !== index))}>Quitar componente</Button></div>
      </fieldset>)}
      <div className="row"><Button type="button" variant="secondary" onClick={() => {
        const next = sexOptions.flatMap(([category]) => qualityOptions.map(([quality]) => ({ category, quality, quantity: 1 }))).find(candidate => !components.some(item => item.category === candidate.category && item.quality === candidate.quality))
        if (next) setComponents([...components, next])
      }} disabled={components.length >= sexOptions.length * qualityOptions.length}><Plus size={17} aria-hidden="true" /> Añadir componente</Button></div>
      {!hasBoth && <p className="help">Incluye al menos un macho y una hembra.</p>}
      {!unique && <p className="help">No repitas una combinación de sexo y calidad.</p>}
    </fieldset>
    <div className="sales-form__total"><p className="help">Total por módulo</p><strong>{components.reduce((sum, item) => sum + item.quantity, 0)} cuyes</strong></div>
    <Field label="Motivo de catálogo" required disabled={busy} maxLength={500} value={reason} onChange={e => setReason(e.target.value)} />
    {message && <Notice tone={saved ? 'success' : 'error'}>{message}</Notice>}
    <div className="row"><Button type="submit" busy={busy} disabled={!valid || !name.trim() || !reason.trim()}>Guardar módulo</Button></div>
  </form></SalesFormPanel>
}
