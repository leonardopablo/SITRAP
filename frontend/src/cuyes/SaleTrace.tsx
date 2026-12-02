import type { ReactNode } from 'react'
import type { Sale } from './salesTypes'

const date = new Intl.DateTimeFormat('es-PE', { timeZone: 'America/Lima', dateStyle: 'medium', timeStyle: 'short' })
const stamp = (value: string) => date.format(new Date(value))
const categories: Record<string, string> = { MACHO: 'Macho', HEMBRA: 'Hembra', LACTANTE: 'Lactante' }
const stages: Record<string, string> = { RECOGIDA_ORIGEN: 'Recojo en el centro', LLEGADA_PUNTO: 'Llegada al punto de venta', ENTREGA_CLIENTE: 'Entrega al cliente' }
const stockLabel = (category: string, quality: string) => `${categories[category] ?? 'Categoría no disponible'} · ${quality === 'SIN_CLASIFICAR' ? 'Sin clasificar' : `Calidad ${quality}`}`
const text = (value: unknown) => typeof value === 'string' ? value : ''
const count = (value: number) => `${value} ${value === 1 ? 'cuy' : 'cuyes'}`

function References({ children }: { children: ReactNode }) {
  return <details className="sale-trace__reference"><summary>Ver referencias técnicas</summary><div className="stack">{children}</div></details>
}

export function SaleTrace({ order }: { order: Sale }) {
  const { preparation, dispatch, deliveries } = order
  return <>
    {preparation && <section className="card stack sale-work-panel sale-trace" aria-labelledby="sale-prepared-title">
      <h3 id="sale-prepared-title">Detalle vigente y conformidades</h3>
      {preparation.items.length > 0 && <ul className="sale-trace__list" aria-label="Pozas preparadas">{preparation.items.map((item, index) => <li key={index}>
        <div><strong>{item.pen ? `Poza ${item.pen}` : 'Poza no disponible'}</strong><p>{[item.shed_name, stockLabel(item.category, item.quality)].filter(Boolean).join(' · ')}</p></div>
        <span className="badge">{count(item.quantity)}</span>
      </li>)}</ul>}
      <h4>Conformidades registradas</h4>
      {preparation.conformities.length > 0 ? <ul className="sale-trace__list" aria-label="Conformidades">{preparation.conformities.map((item, index) => <li key={index}>
        <div><strong>{item.stage === 'CONDUCTOR' ? 'Conformidad del conductor' : 'Conformidad del galponero'}</strong>
          <p>{item.stage === 'CONDUCTOR' ? order.driver?.name ?? 'Conductor asignado' : item.shed_name ?? 'Galpón de origen'}</p></div>
        <time dateTime={item.registered_at}>{stamp(item.registered_at)}</time>
      </li>)}</ul> : <p className="help">Todavía no hay conformidades para esta selección.</p>}
    </section>}
    {dispatch && <section className="card stack sale-work-panel sale-trace" aria-labelledby="sale-dispatch-title">
      <h3 id="sale-dispatch-title">Trazabilidad del retiro efectivo</h3>
      <p className="help">Salida física: <time dateTime={dispatch.departed_at}>{stamp(dispatch.departed_at)}</time></p>
      {dispatch.details.length > 0 && <ul className="sale-trace__list" aria-label="Origen de los cuyes retirados">{dispatch.details.map(({ snapshot, shed_name, category, quality, quantity }, index) => {
        const { age_days_min: min, age_days_max: max } = snapshot
        const age = typeof min !== 'number' ? 'Edad al salir: no registrada' : `Edad al salir: ${typeof max === 'number' && max !== min ? `${min}–${max}` : min} días`
        return <li key={index}>
          <div><strong>{text(snapshot.pen) ? `Poza ${text(snapshot.pen)}` : 'Poza no disponible'}</strong>
            <p>{[text(snapshot.center), shed_name || text(snapshot.shed)].filter(Boolean).join(' · ')}</p>
            <p>{stockLabel(category, quality)} · {age}</p>
            {text(snapshot.provenance) && <p>Lote: {text(snapshot.provenance)}</p>}
          </div><span className="badge">{count(quantity)}</span>
        </li>
      })}</ul>}
      <References><p>Movimiento de Kardex: <code>{dispatch.movement_id}</code></p>
        {dispatch.details.map(({ snapshot }, index) => text(snapshot.lot_id) && <p key={index}>Lote de {text(snapshot.pen) || 'la poza'}: <code>{text(snapshot.lot_id)}</code></p>)}
      </References>
    </section>}
    {deliveries.length > 0 && <section className="card stack sale-work-panel sale-trace" aria-labelledby="sale-delivery-title">
      <h3 id="sale-delivery-title">Hechos de entrega</h3>
      <ol className="sale-trace__list">{deliveries.map(item => <li key={item.stage}>
        <div><strong>{stages[item.stage] ?? 'Registro de entrega'}</strong>
          <p>Realizó: {item.physical_responsible}</p>{item.registered_by_name && <p>Registró: {item.registered_by_name}</p>}
          {item.reference && <p>Referencia: {item.reference}</p>}</div>
        <time dateTime={item.registered_at}>{stamp(item.registered_at)}</time>
      </li>)}</ol>
    </section>}
  </>
}
