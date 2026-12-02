import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { api, apiMode } from '../api/client'
import { useAuth } from '../auth/AuthProvider'
import { useWorkspace } from '../auth/workspace'
import { useConnection } from '../offline/SyncPanel'
import { Button, Notice } from '../components/ui'
import { cowTotals, type MilkMetrics } from './milk'

const today = () => { const parts = new Intl.DateTimeFormat('en-US', { timeZone: 'America/Lima', year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(new Date()); const get = (type: string) => parts.find(part => part.type === type)?.value; return `${get('year')}-${get('month')}-${get('day')}` }
const number = new Intl.NumberFormat('es-PE', { maximumFractionDigits: 3 })
const liters = (value: string | number | null) => value === null ? 'Sin registro' : `${number.format(Number(value))} L`

export function MilkAnalytics() {
  const { account } = useAuth()
  const { assignment } = useWorkspace()
  const online = useConnection()
  const [from, setFrom] = useState(`${today().slice(0, 7)}-01`)
  const [to, setTo] = useState(today())
  const [period, setPeriod] = useState({ from, to })
  const valid = /^\d{4}-\d{2}-\d{2}$/.test(from) && /^\d{4}-\d{2}-\d{2}$/.test(to) && from <= to
  const query = useQuery({ queryKey: ['milk-metrics', account?.id, assignment?.id, period.from, period.to], queryFn: () => api.request<MilkMetrics>(`/metrics/milk?from=${period.from}&to=${period.to}&center_id=${encodeURIComponent(assignment?.location_id ?? '')}`), enabled: !!account && !!assignment && online })
  const cows = cowTotals(query.data?.animals ?? [])
  const max = Math.max(0, ...cows.map(cow => cow.total ?? 0))
  return <section className="stack"><h1>Análisis de producción</h1>
    {apiMode === 'mock' && <Notice tone="warning">Gráfico de demostración. No representa mediciones reales del centro.</Notice>}
    <form className="milk-analytics-filters" onSubmit={event => { event.preventDefault(); if (valid) setPeriod({ from, to }) }}>
      <div className="field"><label htmlFor="milk-from">Desde</label><input id="milk-from" type="date" value={from} onChange={event => setFrom(event.target.value)} /></div>
      <div className="field"><label htmlFor="milk-to">Hasta</label><input id="milk-to" type="date" value={to} onChange={event => setTo(event.target.value)} /></div>
      <Button type="submit" disabled={!valid}>Consultar</Button>
    </form>
    {!valid && <Notice tone="error">Elige un período válido.</Notice>}
    {query.isPending && online && <Notice>Cargando producción…</Notice>}
    {query.isError && <Notice tone="error">No se pudo consultar el análisis. <Button variant="secondary" onClick={() => void query.refetch()}>Reintentar</Button></Notice>}
    {!online && <Notice tone="warning">Necesitas conexión para consultar métricas actualizadas.</Notice>}
    {query.data && <><p>Período {period.from} a {period.to} · Corte {new Intl.DateTimeFormat('es-PE', { dateStyle: 'short', timeStyle: 'short', timeZone: 'America/Lima' }).format(new Date(query.data.cutoff_at))}</p>
      <div className="row"><div className="card">Total vigente: <strong>{liters(query.data.total_litres)}</strong></div><div className="card">Promedio por día registrado: <strong>{liters(query.data.average_per_registered_day)}</strong></div><div className="card">Días con registro: <strong>{query.data.days_registered} / {query.data.expected_days}</strong></div></div>
      <p>Ausencia de dato no es cero. Estos litros no miden rentabilidad ni justifican decisiones veterinarias.</p>
      {cows.length > 0 ? <>
        <section className="card milk-cows" aria-labelledby="milk-cow-chart">
          <div className="milk-cows__heading">
            <div><h2 id="milk-cow-chart">Litros por vaca</h2><p className="help">Producción registrada en el período, de mayor a menor.</p></div>
            <span className="badge">{cows.length} {cows.length === 1 ? 'vaca' : 'vacas'}</span>
          </div>
          <ol className="milk-cows__bars" role="list">
            {cows.map(cow => <li key={cow.animal_id} className="milk-cows__bar">
              <div className="milk-cows__identity"><strong>{cow.name || cow.code}</strong>{cow.name && <span>{cow.code}</span>}</div>
              <strong className={cow.total === null ? 'milk-cows__value help' : 'milk-cows__value'}>{liters(cow.total)}</strong>
              <div className="milk-cows__track" aria-hidden="true" data-empty={cow.total === null ? 'true' : undefined}>
                {cow.total !== null && <span style={{ width: `${max > 0 ? cow.total / max * 100 : 0}%` }} />}
              </div>
            </li>)}
          </ol>
        </section>
        <section className="card milk-cows" aria-labelledby="milk-cow-detail">
          <div className="milk-cows__heading"><div><h2 id="milk-cow-detail">Detalle por vaca</h2><p className="help">Volumen y frecuencia de registro en el período.</p></div></div>
          <ul className="milk-cows__list" role="list">
            {cows.map(cow => <li key={cow.animal_id} className="milk-cows__detail">
              <div className="milk-cows__identity"><strong>{cow.name || 'Sin nombre'}</strong><span>{cow.code}</span></div>
              <dl>
                <div><dt>Total</dt><dd>{liters(cow.total)}</dd></div>
                <div><dt>Días registrados</dt><dd>{cow.recorded_days}</dd></div>
                <div><dt>Promedio por día registrado</dt><dd>{cow.average_per_recorded_day === null ? '—' : liters(cow.average_per_recorded_day)}</dd></div>
              </dl>
            </li>)}
          </ul>
        </section>
      </> : <p>No hay vacas con presencia o producción registrada en este período.</p>}
    </>}
  </section>
}
