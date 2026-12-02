import { Link } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { ArrowRight, History } from 'lucide-react'
import { api, apiMode } from '../api/client'
import type { Page } from '../api/types'
import { useAuth } from '../auth/AuthProvider'
import { useWorkspace } from '../auth/workspace'
import { Button, Notice } from '../components/ui'
import { ModuleHero } from '../components/ModuleHero'
import { productionDay, productionLitres, ProductionStatus, shiftLabel } from './ProductionDisplay'
import type { Production } from './ProductionRevision'

export function ProductionHistory() {
  const { account } = useAuth()
  const { assignment } = useWorkspace()
  const query = useQuery({ queryKey: ['milkings', account?.id], queryFn: () => api.request<Page<Production>>('/milkings'), enabled: !!account && navigator.onLine })
  return <section className="stack module-layout"><ModuleHero area="Producción · Leche" title="Historial de producción" description="Consulta los ordeños registrados y abre su detalle por vaca." icon={<History size={24} />} />
    {apiMode === 'mock' && <Notice tone="warning">Solo producción de demostración; no incluye registros reales.</Notice>}
    {query.isPending && <Notice>Cargando historial…</Notice>}
    {query.isError && <Notice tone="error">No pudimos consultar producción. <Button variant="secondary" onClick={() => void query.refetch()}>Reintentar</Button></Notice>}
    {query.data?.results.map(item => <article className="card stack milk-record" key={item.id}>
      <div className="module-heading"><div><h2><time dateTime={item.date}>{productionDay(item.date)}</time></h2><p>{[shiftLabel(item.shift_name), item.center_name ?? (assignment?.location_id === item.center_id ? assignment?.location_name : undefined)].filter(Boolean).join(' · ')}</p></div><ProductionStatus state={item.state} /></div>
      <p className="milk-record__quantity">{productionLitres(item.total_litres)}</p>
      <div className="milk-record__actions">
        <Link className="button secondary" to={`/producciones/${item.id}`}>Ver detalle y correcciones <ArrowRight size={17} aria-hidden="true" /></Link>
        {item.state === 'BORRADOR' && assignment?.role === 'PRODUCCION' && assignment.location_id === item.center_id && <Link className="button secondary" to={`/producciones/${item.id}`}>Descartar borrador</Link>}
      </div>
    </article>)}
    {query.data?.results.length === 0 && <p>No hay producciones documentadas.</p>}
    {query.data?.next && <Notice>Hay más producciones; falta paginación B27.</Notice>}
  </section>
}
