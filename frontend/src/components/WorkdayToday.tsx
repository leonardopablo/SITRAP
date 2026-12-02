import { useId, type ReactNode } from 'react'
import { ArrowRight, ChartNoAxesColumnIncreasing, FileDown, History, PackageCheck, Truck, UserRoundCheck, type LucideIcon } from 'lucide-react'
import { Link } from 'react-router-dom'
import { apiMode } from '../api/client'
import { PendingTransferDrafts } from '../transfers/PendingTransferDrafts'

const productionActions = [
  { to: '/entregas/preparar', label: 'Preparar entrega', description: 'Selecciona un lote y prepara la solicitud para transporte.', icon: PackageCheck },
  { to: '/correcciones', label: 'Ver historial de correcciones', description: 'Consulta tus solicitudes y revisa su estado.', icon: History },
  { to: '/analisis', label: 'Analizar producción por vaca', description: 'Compara litros y días registrados por período.', icon: ChartNoAxesColumnIncreasing },
  { to: '/informes/produccion', label: 'Descargar PDF de producción', description: 'Elige un período y genera tu reporte.', icon: FileDown },
] as const

const driverActions = [
  { to: '/recogidas', label: 'Ver solicitudes por recoger', description: 'Revisa las entregas asignadas y confirma la recogida cuando recibas la leche.', icon: Truck },
  { to: '/informes/entregas', label: 'Descargar PDF de transporte', description: 'Elige un período y genera el reporte de tus entregas.', icon: FileDown },
] as const

const receptionActions = [
  { to: '/recibir', label: 'Ver recepciones pendientes', description: 'Revisa las entregas en camino y confirma solo cuando recibas la leche.', icon: PackageCheck },
  { to: '/informes/entregas', label: 'Descargar PDF de recepciones', description: 'Elige un período y genera el reporte de las entregas recibidas.', icon: FileDown },
] as const

const adminActions = [
  { to: '/direccion', label: 'Consultar panel de Dirección DIPROBSA', description: 'Revisa los indicadores de leche, cuyes y entregas por centro y período.', icon: ChartNoAxesColumnIncreasing },
  { to: '/administracion/reasignar', label: 'Reasignar receptor permitido', description: 'Cambia la cuenta receptora de una entrega cuando corresponda.', icon: UserRoundCheck },
] as const

type WorkdayContext = { name?: string; center?: string; date: string }
type WorkdayAction = { to: string; label: string; description: string; icon: LucideIcon }

function WorkdayToday({ name, center, date, area, title, actions, beforeActions, children }: WorkdayContext & {
  area: string; title?: string; actions: readonly WorkdayAction[]; beforeActions?: ReactNode; children?: ReactNode
}) {
  const id = useId()
  const greeting = name?.trim() ? `Hola, ${name.trim()}` : 'Hola'
  return <section className="workday-today stack" aria-labelledby={`${id}-title`}>
    <div className="card workday-today__hero">
      <p className="workday-today__eyebrow">Hoy en {area}</p>
      <h1 id={`${id}-title`}>{title ?? greeting}</h1>
      {title && <p className="workday-today__greeting">{greeting}</p>}
      <div className="workday-today__context"><span>{date}</span>{center && <span className="badge">{center}</span>}</div>
    </div>
    {beforeActions}
    <section aria-labelledby={`${id}-actions`}>
      <h2 id={`${id}-actions`}>Acciones del día</h2>
      <div className="workday-today__grid">
        {actions.map(({ to, label, description, icon: Icon }, index) => (
          <Link className={`workday-today__action${index === 0 ? ' workday-today__action--primary' : ''}`} key={to} to={to}
            aria-labelledby={`${id}-action-${index}`} aria-describedby={`${id}-description-${index}`}>
            <span className="workday-today__icon"><Icon size={22} aria-hidden="true" /></span>
            <span className="workday-today__action-copy">
              <strong id={`${id}-action-${index}`}>{label}</strong>
              <span id={`${id}-description-${index}`}>{description}</span>
            </span>
            <ArrowRight className="workday-today__arrow" size={18} aria-hidden="true" />
          </Link>
        ))}
      </div>
    </section>
    {children}
  </section>
}

export function ProductionToday(context: WorkdayContext) {
  return <WorkdayToday {...context} area="Producción" actions={productionActions}
    beforeActions={<div className="card production-today__pending"><PendingTransferDrafts /></div>}>
    {apiMode === 'mock' && <p className="help"><Link to="/entregas/33333333-3333-4333-8333-333333333333">Explorar revisión/cancelación de solicitud de demostración</Link></p>}
  </WorkdayToday>
}

export function DriverToday(context: WorkdayContext) {
  return <WorkdayToday {...context} area="Transporte" actions={driverActions} />
}

export function ReceptionWorkday(context: WorkdayContext) {
  return <WorkdayToday {...context} area="Recepción" actions={receptionActions} />
}

export function AdminToday(context: WorkdayContext) {
  return <WorkdayToday {...context} area="Administración" title="Resumen administrativo" actions={adminActions} />
}
