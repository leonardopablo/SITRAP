import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { Archive, ArrowRight, CalendarDays } from 'lucide-react'
import { api, apiMode } from '../api/client'
import type { Page } from '../api/types'
import { useAuth } from '../auth/AuthProvider'
import { useConnection } from '../offline/SyncPanel'
import { Button, Field, Notice } from '../components/ui'
import { ModuleHero } from '../components/ModuleHero'
import '../transfers/reception.css'

interface Reception { id: string; code: string; state: string; units_presentation: number; original_quantity?: number; received_date: string; origin_name: string; destination_name: string; corrected?: boolean }
const defaultDate = () => { const parts = new Intl.DateTimeFormat('en-US', { timeZone: 'America/Lima', year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(new Date()); const get = (type: string) => parts.find(part => part.type === type)?.value; return `${get('year')}-${get('month')}-${get('day')}` }
const dayFormat = new Intl.DateTimeFormat('es-PE', { dateStyle: 'medium', timeZone: 'UTC' })
const readableDay = (day: string) => dayFormat.format(new Date(`${day}T00:00:00Z`))
const liters = new Intl.NumberFormat('es-PE', { maximumFractionDigits: 3 })
export function ReceptionHistory() {
  const { account } = useAuth()
  const online = useConnection()
  const [from, setFrom] = useState(`${defaultDate().slice(0, 7)}-01`)
  const [to, setTo] = useState(defaultDate())
  const [applied, setApplied] = useState({ from, to })
  const valid = /^\d{4}-\d{2}-\d{2}$/.test(from) && /^\d{4}-\d{2}-\d{2}$/.test(to) && from <= to
  const query = useQuery({ queryKey: ['reception-history', account?.id, applied.from, applied.to], queryFn: async () => {
    if (apiMode === 'mock') return api.request<Page<Reception>>(`/transfers?status=RECIBIDO&from=${applied.from}&to=${applied.to}`)
    const report = await api.request<{ records: { transfer_id: string; code: string; state: string; liters: string; reception_at: string | null; reception_in_period: boolean; origin_name: string; destination_name: string; corrected: boolean }[] }>(`/metrics/transfers?from=${applied.from}&to=${applied.to}`)
    const results: Reception[] = report.records.filter(item => item.reception_in_period && item.reception_at).map(item => ({ id: item.transfer_id, code: item.code, state: item.state, units_presentation: Number(item.liters), received_date: new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Lima', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(item.reception_at!)), origin_name: item.origin_name, destination_name: item.destination_name, corrected: item.corrected }))
    return { results, count: results.length, next: null }
  }, enabled: !!account && online })
  return <section className="stack module-layout reception-view">
    <ModuleHero area="Recepción · Punto de venta" title="Historial de recepciones" description="Consulta las entregas de leche que ya se recibieron." icon={<Archive size={24} />} />
    {apiMode === 'mock' && <Notice tone="warning">Datos de demostración. No hay recepciones físicas reales registradas.</Notice>}
    <form className="card stack reception-period" aria-labelledby="reception-period-title" onSubmit={event => { event.preventDefault(); if (valid && online) setApplied({ from, to }) }}>
      <h2 id="reception-period-title"><CalendarDays size={19} aria-hidden="true" /> Período de consulta</h2>
      <div className="reception-filters">
        <Field type="date" label="Desde" value={from} onChange={event => setFrom(event.target.value)} />
        <Field type="date" label="Hasta" value={to} onChange={event => setTo(event.target.value)} />
        <Button type="submit" disabled={!valid || !online}>Filtrar</Button>
      </div>
    </form>
    {!valid && <Notice tone="error">El período debe tener fechas válidas y Desde no puede superar Hasta.</Notice>}
    {!online && <Notice tone="warning">Necesitas conexión para consultar el historial completo del período.</Notice>}
    {query.isPending && online && <Notice>Cargando recepciones…</Notice>}
    {query.isError && <Notice tone="error">No pudimos consultar el período. <Button variant="secondary" onClick={() => void query.refetch()}>Reintentar</Button></Notice>}
    {query.data && <section className="stack" aria-labelledby="reception-results-title">
      <div className="module-heading"><h2 id="reception-results-title">Recepciones del período</h2><span className="badge">{query.data.count} {query.data.count === 1 ? 'recepción' : 'recepciones'}</span></div>
      {query.data.results.length === 0 && <Notice>No hay recepciones documentadas en este período.</Notice>}
      <div className="reception-list">{query.data.results.map(item => <article className="card stack reception-entry" key={item.id}>
        <header className="module-heading"><div><p className="help">Recibida el {readableDay(item.received_date)}</p><h3>{item.origin_name}</h3></div><span className="badge module-status--active">Recibida</span></header>
        <p>Destino: <strong>{item.destination_name}</strong></p>
        <p className="reception-quantity">{liters.format(item.units_presentation)} L recibidos</p>
        {item.original_quantity !== undefined && item.original_quantity !== item.units_presentation
          ? <p className="help">Cantidad corregida: {liters.format(item.original_quantity)} L originales. La fecha de recepción no cambió.</p>
          : item.corrected && <p className="help">Cantidad corregida. Consulta el detalle para ver las versiones.</p>}
        <details className="reception-reference"><summary>Referencia de la entrega</summary><code>{item.code}</code></details>
        <Link className="button secondary reception-action" to={`/entregas/${item.id}`}>Ver detalle e historial <ArrowRight size={17} aria-hidden="true" /></Link>
      </article>)}</div>
    </section>}
    {query.data?.next && <Notice>Hay más recepciones; falta conectar paginación B35.</Notice>}
  </section>
}
