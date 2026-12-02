import { useState } from 'react'
import { ArrowDown, ClipboardPenLine, History, MapPin, Wifi, WifiOff } from 'lucide-react'
import { SelectControl } from '../components/SelectControl'
import { Field, Notice } from '../components/ui'
import { purposes, type Pen, type Shed } from './types'
import './galponero-inventory.css'

const dayFormat = new Intl.DateTimeFormat('es-PE', { dateStyle: 'medium', timeZone: 'UTC' })
export const cuyDay = (day: string) => dayFormat.format(new Date(`${day}T00:00:00Z`))
const number = new Intl.NumberFormat('es-PE')
export const categoryNames: Record<string, string> = { MACHO: 'Machos', HEMBRA: 'Hembras', LACTANTE: 'Lactantes' }
export const qualityName = (value: string) => value === 'SIN_CLASIFICAR' ? 'Sin clasificar' : `Calidad ${value}`

export function GalponeroOverview({ center, online, queue, review, hasPen }: {
  center?: string; online: boolean; queue: number; review: number; hasPen: boolean
}) {
  const Signal = online ? Wifi : WifiOff
  return <section className="card cuy-workday" aria-label="Ámbito y conexión">
    <div className="cuy-workday__scope"><span className="cuy-workday__marker"><MapPin size={20} aria-hidden="true" /></span>
      <div><strong>{center ?? 'Centro asignado'}</strong><p>Galponero · Pozas autorizadas</p></div>
    </div>
    <div className="cuy-workday__state"><span className="badge" data-online={online}><Signal size={16} aria-hidden="true" /> {online ? 'En línea' : 'Sin conexión'}</span>
      <p>{queue ? `${number.format(queue)} ${queue === 1 ? 'novedad por sincronizar' : 'novedades por sincronizar'}` : 'Sin novedades por sincronizar'}{review > 0 && <> · <a href="#cuy-device">{number.format(review)} por revisar</a></>}</p>
    </div>
    {hasPen && <nav className="cuy-workday__links" aria-label="Accesos de inventario">
      <a className="button" href="#cuy-operation"><ClipboardPenLine size={18} aria-hidden="true" /> Registrar novedad</a>
      {online && <a className="button secondary" href="#cuy-kardex"><History size={18} aria-hidden="true" /> Ver Kardex</a>}
    </nav>}
  </section>
}

export function GalponeroInventory({ sheds, shed, pens, pen, ready, online, selectShed, selectPen }: {
  sheds: Shed[]; shed?: Shed; pens: Pen[]; pen?: Pen; ready: boolean; online: boolean
  selectShed: (id: string) => void; selectPen: (id: string) => void
}) {
  const [search, setSearch] = useState('')
  const term = search.trim().toLocaleLowerCase('es-PE').normalize('NFD').replace(/\p{Diacritic}/gu, '')
  const visible = pens.filter(p => `${p.code} ${purposes[p.purpose] ?? ''}`.toLocaleLowerCase('es-PE').normalize('NFD').replace(/\p{Diacritic}/gu, '').includes(term))
  return <section className="card stack cuy-inventory" aria-labelledby="cuy-inventory-heading">
    <div className="module-heading"><div><h2 id="cuy-inventory-heading">Galpones y pozas</h2>
      <p className="help">{online ? 'Saldo confirmado por el servidor.' : 'Último saldo disponible en este dispositivo.'}</p></div>
      {shed && <span className="badge">{number.format(pens.reduce((total, p) => total + p.population, 0))} cuyes en el galpón · {pens.length} {pens.length === 1 ? 'poza' : 'pozas'}</span>}
    </div>
    {!shed ? ready && <Notice>{online ? 'No hay galpones disponibles para esta asignación.' : 'No hay una copia autorizada disponible en este dispositivo. Prepáralo desde Sincronización cuando recuperes la conexión.'}</Notice> : <>
      <div className="module-controls">
        <div className="field"><label htmlFor="inventory-shed">Galpón</label><SelectControl id="inventory-shed" value={shed.id} onChange={e => { setSearch(''); selectShed(e.target.value) }}>
          {sheds.map(s => <option key={s.id} value={s.id}>{s.name}{!s.active ? ' · Inactivo' : ''}</option>)}
        </SelectControl></div>
        <div className="field"><label htmlFor="inventory-pen">Poza</label><SelectControl id="inventory-pen" disabled={!pens.length} value={pen?.id ?? ''} onChange={e => { setSearch(''); selectPen(e.target.value) }}>
          {!pens.length && <option value="">Sin pozas disponibles</option>}
          {pens.map(p => <option key={p.id} value={p.id}>{p.code} · {purposes[p.purpose]}</option>)}
        </SelectControl></div>
        {pens.length > 1 && <Field type="search" label="Buscar poza por código o uso" value={search} onChange={e => setSearch(e.target.value)} placeholder="Ej. recría" />}
      </div>
      {pen && <p className="cuy-inventory__selection">Poza seleccionada: <strong>{pen.code}</strong> <a href="#cuy-pen-detail">Ver composición <ArrowDown size={15} aria-hidden="true" /></a></p>}
      {!!visible.length && <div className="cuy-grid cuy-inventory__grid">{visible.map(p => {
        const load = p.capacity > 0 ? Math.min(100, p.population / p.capacity * 100) : 0
        return <button type="button" className="card module-tile cuy-pen-tile" key={p.id} aria-pressed={p.id === pen?.id} onClick={() => selectPen(p.id)}>
          <strong>{p.code}</strong><p>{purposes[p.purpose]}</p>
          <p><strong className="module-count">{number.format(p.population)}</strong> / {number.format(p.capacity)} plazas</p>
          <span className="cuy-pen-tile__track" aria-hidden="true" data-over={p.overcapacity}><span style={{ width: `${load}%` }} /></span>
          {(!p.active || p.overcapacity || (p.capacity > 0 && p.population === p.capacity)) && <span className="badge">{[!p.active && 'Inactiva', p.overcapacity ? 'Sobrecapacidad' : p.capacity > 0 && p.population === p.capacity && 'Sin plazas libres'].filter(Boolean).join(' · ')}</span>}
        </button>
      })}</div>}
      {!visible.length && <Notice>{pens.length ? 'Ninguna poza coincide con la búsqueda.' : 'Este galpón no tiene pozas disponibles.'}</Notice>}
    </>}
  </section>
}
