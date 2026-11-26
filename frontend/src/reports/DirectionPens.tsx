import { useState } from 'react'
import { Box, Grid2X2 } from 'lucide-react'
import { directionNumber as num } from './DirectionCharts'

export type DirectionPen = { code: string; shed: string; purpose: string; population: number; capacity: number
  composition: { category: string; quality: string; quantity: number }[] }

export function occupancy(pen: Pick<DirectionPen, 'population' | 'capacity'>) {
  if (pen.capacity <= 0) return { tone: 'unknown', label: 'Sin capacidad informada', ratio: null }
  const ratio = pen.population / pen.capacity
  return { ratio, ...(ratio > 1 ? { tone: 'over', label: 'Sobre capacidad' }
    : ratio >= 0.85 ? { tone: 'near', label: 'Capacidad ajustada' } : { tone: 'ok', label: 'Con espacio' }) }
}

export function DirectionPens({ pens, end }: { pens: DirectionPen[]; end: string }) {
  const [shedCode, setShedCode] = useState('')
  const [penCode, setPenCode] = useState('')
  const [perspective, setPerspective] = useState(false)
  const sheds = [...new Set(pens.map(p => p.shed))].sort((a, b) => a.localeCompare(b, 'es', { numeric: true }))
  const shed = sheds.includes(shedCode) ? shedCode : sheds[0]
  const pool = pens.filter(p => p.shed === shed).sort((a, b) => a.code.localeCompare(b.code, 'es', { numeric: true }))
  const selected = pool.find(p => p.code === penCode) ?? pool[0]
  const totals = pool.reduce((acc, p) => ({ population: acc.population + p.population, capacity: acc.capacity + p.capacity }), { population: 0, capacity: 0 })
  if (!selected) return <p className="dir-empty">No hay pozas registradas en este centro.</p>
  return <section className="dir-surface dir-explorer" aria-label="Explorar galpones">
    <div className="dir-section-heading"><div><span className="dir-kicker">INVENTARIO A FECHA DE CORTE</span><h3>Explorar galpones</h3>
      <p>Selecciona un galpón y toca una poza para ver su composición.</p></div><span className="dir-pill">{end.slice(0, 10).split('-').reverse().join('/')}</span></div>
    <div className="dir-shed-list" aria-label="Galpones">{sheds.map(code => {
      const group = pens.filter(p => p.shed === code)
      const attention = group.filter(p => ['over', 'near'].includes(occupancy(p).tone)).length
      return <button key={code} type="button" aria-pressed={code === shed} onClick={() => { setShedCode(code); setPenCode('') }}>
        <span>{code}</span><strong>{num(group.reduce((n, p) => n + p.population, 0))} cuyes</strong><small>{group.length} pozas{attention > 0 && ` · ${attention} por revisar`}</small>
      </button>
    })}</div>
    <div className="dir-plan-controls"><div><strong>{shed}</strong><p>{num(totals.population)} cuyes · {num(totals.capacity)} plazas registradas</p></div>
      <div className="dir-toggle" aria-label="Vista del plano">
        <button type="button" aria-pressed={!perspective} onClick={() => setPerspective(false)}><Grid2X2 size={16} aria-hidden="true" /> Plano</button>
        <button type="button" aria-pressed={perspective} onClick={() => setPerspective(true)}><Box size={16} aria-hidden="true" /> Perspectiva</button>
      </div>
    </div>
    <p className="dir-plan-note">Esquema por código, no representa la ubicación física real. Capacidad ajustada desde el 85 % (referencia visual).</p>
    <div className={perspective ? 'dir-plan dir-plan--perspective' : 'dir-plan'}>
      <div className="dir-pens-grid">
      {pool.map(p => {
          const status = occupancy(p)
          return <button key={p.code} type="button" className={`dir-pen dir-pen--${status.tone}`}
            aria-label={`Poza ${p.code}: ${p.population} de ${p.capacity}, ${status.label}`} aria-pressed={p.code === selected.code} onClick={() => setPenCode(p.code)}>
            <span>{p.code}</span><strong>{num(p.population)} <small>/ {num(p.capacity)}</small></strong><small>{status.label}</small>
          </button>
        })}
      </div>
    </div>
    <PenDetail pen={selected} />
  </section>
}

function PenDetail({ pen }: { pen: DirectionPen }) {
  const state = occupancy(pen)
  const categories = [['MACHO', 'Machos', 'blue'], ['HEMBRA', 'Hembras', 'green'], ['LACTANTE', 'Lactantes sin sexar', 'gold']]
  return <div className="dir-pen-detail" aria-live="polite">
    <div className="dir-section-heading"><div><span className="dir-kicker">POZA SELECCIONADA</span><h4>{pen.code}</h4><p>{pen.purpose}</p></div><span className={`dir-pill dir-state--${state.tone}`}>{state.label}</span></div>
    <div className="dir-occupancy"><strong>{num(pen.population)} / {num(pen.capacity)} cuyes</strong>
      {state.ratio !== null && <><span>{num(Math.round(state.ratio * 100))} % de ocupación</span><progress max={pen.capacity} value={Math.min(pen.population, pen.capacity)} aria-label="Ocupación de la poza" /></>}
    </div>
    {pen.population > 0 && <div className="dir-composition" aria-hidden="true">{categories.map(([category, label, tone]) => {
      const n = pen.composition.filter(c => c.category === category).reduce((sum, c) => sum + c.quantity, 0)
      return n > 0 && <span key={category} data-color={tone} title={`${label}: ${num(n)}`} style={{ flexGrow: n }} />
    })}</div>}
    <div className="dir-sex">{categories.map(([category, label, tone]) => {
      const entries = pen.composition.filter(c => c.category === category)
      return <div key={category} className={`dir-sex--${tone}`}><span>{label}</span>
        <strong>{num(entries.reduce((n, c) => n + c.quantity, 0))}</strong>
        <small>{entries.map(c => `${c.quality.replaceAll('_', ' ').toLowerCase()}: ${num(c.quantity)}`).join(' · ') || 'Sin animales registrados'}</small>
      </div>
    })}</div>
  </div>
}
