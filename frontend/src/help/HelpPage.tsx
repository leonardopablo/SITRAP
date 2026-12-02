import { useRef, useState } from 'react'
import { ArrowRight, BookOpen, ChevronDown, Search } from 'lucide-react'
import { Link } from 'react-router-dom'
import type { Role } from '../api/types'
import { roleLabels, useWorkspace } from '../auth/workspace'
import { Button, Notice } from '../components/ui'

type Guide = { title: string; summary: string; to?: string; steps: string[]; caution?: string }

const guides: Record<Role, Guide[]> = {
  DIRECTOR: [{ title: 'Panel de Dirección', summary: 'Consulta indicadores y trazabilidad sin modificar registros.', to: '/direccion', steps: ['Elige las fechas y filtra por centro o selecciona Todos los centros.', 'Empieza por Resumen para ver los indicadores del período.', 'Abre Galpones, Leche, Entregas o Personal para consultar el detalle. En Galpones puedes explorar las pozas.'], caution: 'La información es de solo lectura. El panel no aprueba pagos ni muestra PIN o comprobantes privados.' }],
  GALPONERO: [
    { title: 'Inventario de cuyes', summary: 'Registra el trabajo por galpón, poza y lote.', to: '/cuyes', steps: ['Selecciona un galpón asignado y la poza correcta.', 'Para una apertura, usa el conteo físico de la poza.', 'Con el dispositivo preparado puedes registrar nacimientos y mortalidad sin conexión; quedarán pendientes de sincronizar.', 'Destetes, traslados y conteos requieren conexión.', 'Sincroniza y revisa rechazos antes de cerrar el parte diario, incluso si no hubo novedades.'], caution: 'El saldo confirmado no incluye novedades pendientes de otros teléfonos.' },
    { title: 'Preparar y despachar ventas', summary: 'Revisa los pedidos asignados y registra la salida física.', to: '/cuyes/ventas', steps: ['Abre Ventas y selecciona el pedido del centro.', 'Revisa las existencias, prepara los animales y verifica que el pago esté validado antes del despacho.', 'Sigue la modalidad de la orden: recojo directo en el centro o entrega al conductor.'], caution: 'El Kardex descuenta existencias al registrar la salida física, no al reservar ni al pagar.' },
  ],
  PRODUCCION: [
    { title: 'Registrar producción', summary: 'Registra los litros obtenidos de cada vaca y crea el lote del ordeño.', to: '/produccion', steps: ['Selecciona el turno correcto; la fecha corresponde al día actual en Perú.', 'Escribe los litros de cada vaca. Deja vacío solo si no conoces el dato; escribe 0 cuando produjo cero litros.', 'Guarda el borrador y pulsa Revisar producción.', 'Comprueba vaca por vaca y el total antes de confirmar.', 'Confirma una sola vez y espera el mensaje verde de aceptación del servidor.'], caution: 'No prepares una entrega mientras el lote figure pendiente o guardado solo en este teléfono.' },
    { title: 'Preparar una entrega', summary: 'Asigna parte de un lote confirmado a una entrega.', to: '/entregas/preparar', steps: ['Selecciona el lote confirmado, la presentación y la cantidad de bolsas.', 'Elige destino, conductor y receptor autorizados. Conductor y receptor deben ser personas distintas.', 'Verifica que la cantidad física coincida con lo escrito.', 'Guarda el borrador; después abre Revisar y enviar para comprobar y enviar la solicitud.'], caution: 'Guardar el borrador no avisa al transportista. Debes revisar y enviar la solicitud.' },
    { title: 'Vacas', summary: 'Consulta las fichas del centro y mantén sus nombres al día.', to: '/vacas', steps: ['Identifica la vaca por su código o nombre y pulsa Ver detalle.', 'Con conexión, pulsa Editar para cambiar el nombre o el estado de una vaca de tu centro; el código no cambia.', 'Para mover una vaca a otro centro, solicita el cambio a Administración.'] },
    { title: 'Historial de producción', summary: 'Revisa ordeños, borradores y versiones anteriores.', to: '/historial', steps: ['Abre una producción para revisar sus litros y versiones.', 'Descarta solo los borradores que no deban confirmarse.', 'Usa la corrección o anulación solo si existe un error y explica el motivo.'] },
    { title: 'Historial de correcciones', summary: 'Sigue el estado de las solicitudes de corrección.', to: '/correcciones', steps: ['Desde Hoy, abre Ver historial de correcciones.', 'Selecciona la solicitud para revisar el motivo y el estado.'] },
    { title: 'Analizar producción por vaca', summary: 'Compara litros y días registrados durante un período.', to: '/analisis', steps: ['Elige Desde y Hasta y pulsa Consultar.', 'Revisa las barras horizontales y el detalle por nombre y código.', 'Distingue 0 L registrados de Sin registro: no significan lo mismo.'] },
    { title: 'Descargar PDF de producción', summary: 'Genera un reporte del período que necesites.', to: '/informes/produccion', steps: ['Desde Hoy, abre Descargar PDF de producción.', 'Selecciona el período y genera el archivo con conexión.'] },
  ],
  TRANSPORTE: [
    { title: 'Recoger una entrega', summary: 'Confirma que la leche salió físicamente del centro.', to: '/recogidas', steps: ['Pulsa Actualizar solicitudes si tienes conexión.', 'Comprueba código, origen, destino y cantidad de bolsas.', 'Compara la cantidad mostrada con la leche que recibes físicamente.', 'Pulsa Confirmar recogida solo después de recibirla.', 'Espera la confirmación del servidor; entonces Recepción podrá ver la entrega.'], caution: 'Una nota provisional no confirma la recogida y una cantidad incorrecta no debe confirmarse.' },
    { title: 'Diario', summary: 'Consulta las cantidades recogidas y recibidas por fecha.', to: '/diario', steps: ['Selecciona el mes.', 'Elige un día para consultar sus movimientos.', 'Usa esta pantalla solo para consulta; no confirma operaciones.'] },
    { title: 'Pendientes', summary: 'Muestra solicitudes de corrección que requieren atención.', to: '/pendientes', steps: ['Lee el motivo y compara los datos originales con la propuesta.', 'Aprueba únicamente si verificaste el cambio; rechaza si no corresponde.', 'No confundas aprobar una corrección con confirmar una recogida.'] },
    { title: 'Viajes de cuyes', summary: 'Consulta las órdenes de cuyes asignadas a tu cuenta.', to: '/cuyes/ventas', steps: ['Abre Viajes de cuyes y verifica la orden y el destino.', 'Registra la recogida y la llegada solo cuando sucedan físicamente.'] },
  ],
  RECEPCION: [
    { title: 'Recibir una entrega', summary: 'Confirma la llegada física de la leche al punto de venta.', to: '/recibir', steps: ['Pulsa Actualizar recepciones si tienes conexión.', 'Comprueba código, origen, conductor y cantidad.', 'Cuenta o verifica físicamente las bolsas recibidas.', 'Pulsa Confirmar recepción física solo después de tener la leche.', 'Espera el mensaje de aceptación del servidor.'], caution: 'Si existe una corrección pendiente, resuélvela antes. Leer un aviso no equivale a recibir la leche.' },
    { title: 'Recepciones', summary: 'Consulta el historial de entregas que ya fueron recibidas.', to: '/recepciones', steps: ['Busca la fecha que necesitas revisar.', 'Comprueba origen, destino y litros recibidos.', 'Utiliza el historial para consulta, no para volver a confirmar.'] },
    { title: 'Pendientes', summary: 'Muestra correcciones que debes revisar.', to: '/pendientes', steps: ['Lee el motivo y revisa la cantidad propuesta.', 'Aprueba solo si coincide con lo comprobado físicamente.', 'Después vuelve a Recepciones pendientes para completar la recepción.'] },
  ],
  ADMIN: [
    { title: 'Resumen y administración', summary: 'Presenta indicadores y accesos a las tareas administrativas.', to: '/administracion', steps: ['Revisa los indicadores antes de modificar datos.', 'Entra a Cuentas, Catálogos o Reasignar receptor según la tarea.', 'No confirmes producción, recogida o recepción en nombre de otro usuario.'] },
    { title: 'Trazabilidad', summary: 'Muestra el origen y el recorrido real de cada lote.', to: '/administracion/lotes', steps: ['Busca por código de lote.', 'Abre el lote y revisa cada entrega por separado.', 'Comprueba responsables, horas y estados.', 'Los borradores no enviados aparecen informados, pero no se dibujan como recorridos.'] },
    { title: 'Cuentas', summary: 'Crea usuarios y asigna sus funciones.', to: '/administracion/usuarios', steps: ['Crea una cuenta personal y entrega la contraseña temporal fuera de SITRAP.', 'En Asignar función, selecciona el rol y la ubicación correspondiente. ADMIN y DIRECTOR son globales y no requieren ubicación.', 'Para retirar acceso, finaliza la asignación o desactiva la cuenta sin borrar su historial.'], caution: 'Verifica primero que la cuenta no sea necesaria para el trabajo en curso.' },
    { title: 'Catálogos', summary: 'Administra centros, productos, presentaciones y datos maestros.', to: '/administracion/catalogos', steps: ['Selecciona el catálogo correcto antes de escribir.', 'Usa códigos únicos y nombres fáciles de reconocer.', 'Comprueba relaciones de centro, producto y presentación.', 'Desactiva registros antiguos; no los reemplaces borrando su historia.'] },
    { title: 'Reasignar receptor', summary: 'Cambia el receptor permitido de una entrega cuando corresponde.', to: '/administracion/reasignar', steps: ['Identifica la entrega correcta.', 'Selecciona una cuenta autorizada para el destino.', 'Verifica el cambio antes de guardarlo y comunica la reasignación a las personas involucradas.'] },
    { title: 'Inventario de cuyes', summary: 'Consulta el Kardex y revisa diferencias de conteo.', to: '/cuyes', steps: ['Selecciona el centro, galpón y poza.', 'Revisa las operaciones y los conteos pendientes antes de aprobar o rechazar un ajuste.'] },
    { title: 'Ventas de cuyes', summary: 'Gestiona órdenes, reservas y validación de pagos.', to: '/cuyes/ventas', steps: ['Abre la orden y verifica las cantidades y la modalidad de entrega.', 'Revisa el comprobante cuando corresponda y resuelve incidencias antes del despacho.'] },
    { title: 'Dirección DIPROBSA', summary: 'Consulta los mismos indicadores de lectura disponibles para Dirección.', to: '/direccion', steps: ['Entra desde Hoy o abre el panel directamente.', 'Elige el centro y período; recorre Resumen, Galpones, Leche, Entregas y Personal.'] },
  ],
}

const primaryCount: Record<Role, number> = { PRODUCCION: 3, GALPONERO: 2, TRANSPORTE: 1, RECEPCION: 1, ADMIN: 1, DIRECTOR: 1 }
const normalized = (value: string) => value.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase()

export function HelpPage() {
  const { assignment } = useWorkspace()
  const [search, setSearch] = useState('')
  const searchInput = useRef<HTMLInputElement>(null)
  if (!assignment) return <Notice tone="warning">No tienes una función activa para mostrar su guía.</Notice>
  const { role } = assignment
  const readOnly = role === 'DIRECTOR'
  const groups = [
    { title: readOnly ? 'Consulta de indicadores' : 'Tareas principales', items: guides[role].slice(0, primaryCount[role]) },
    { title: role === 'ADMIN' ? 'Gestión y seguimiento' : 'Consultas y seguimiento', items: guides[role].slice(primaryCount[role]) },
  ]
  const terms = normalized(search.trim()).split(/\s+/).filter(Boolean)
  const results = groups.map(group => ({ ...group, items: group.items.filter(guide => {
    const text = normalized([guide.title, guide.summary, ...guide.steps, guide.caution].join(' '))
    return terms.every(term => text.includes(term))
  }) }))
  const count = results.reduce((total, group) => total + group.items.length, 0)

  return <section className="stack help-page">
    <div className="help-hero"><span className="help-hero__icon" aria-hidden="true"><BookOpen size={28} /></span><div><p className="trace-eyebrow">Centro de ayuda</p><h1>Cómo usar SITRAP</h1><p>Guía para <strong>{roleLabels[role]}</strong>. Abre un tema para ver los pasos y acceder a la pantalla.</p></div></div>
    <div className="help-layout">
      <div className="stack help-topics">
        <div className="card help-search">
          <div className="field"><label htmlFor="help-search">Buscar en tu guía</label><div className="help-search__input"><Search size={18} aria-hidden="true" /><input ref={searchInput} type="search" id="help-search" value={search} onChange={event => setSearch(event.target.value)} placeholder={readOnly ? 'Ej. período, galpones' : 'Ej. entrega, corrección, PDF'} /></div></div>
          <div className="help-search__status"><p className="help" role="status">{count} {count === 1 ? 'tema disponible' : 'temas disponibles'}</p>{search && <Button type="button" variant="secondary" onClick={() => { setSearch(''); searchInput.current?.focus() }}>Limpiar</Button>}</div>
        </div>
        {count === 0 && <Notice>No hay temas que coincidan. Prueba con otra palabra.</Notice>}
        {results.filter(group => group.items.length > 0).map(group => <section className="help-group" key={group.title}>
          <h2>{group.title}</h2>
          <div className="stack help-guides">
            {group.items.map(guide => <details className="card help-guide" key={guide.title}>
              <summary><div><h3>{guide.title}</h3><p>{guide.summary}</p></div><ChevronDown className="help-guide__chevron" size={20} aria-hidden="true" /></summary>
              <div className="stack help-guide__body">
                <ol>{guide.steps.map(step => <li key={step}>{step}</li>)}</ol>
                {guide.caution && <p className="help-guide__caution"><strong>Importante:</strong> {guide.caution}</p>}
                {guide.to && <Link className="button secondary help-guide__link" to={guide.to} aria-label={`Abrir: ${guide.title}`}>Abrir pantalla <ArrowRight size={18} aria-hidden="true" /></Link>}
              </div>
            </details>)}
          </div>
        </section>)}
      </div>
      <aside className="card help-reference" aria-labelledby="help-reference-title">
        <h2 id="help-reference-title">{readOnly ? 'Antes de interpretar' : '¿Quedó registrado?'}</h2>
        {readOnly ? <p>Comprueba el centro y el período. Un indicador sin datos no equivale a un resultado de cero.</p> : <>
          <p>Antes de registrar, verifica que tu cuenta, función y ámbito sean los correctos.</p>
          <dl>
            <div><dt className="help-reference__confirmed">Aceptado</dt><dd>El servidor confirmó la operación.</dd></div>
            <div><dt className="help-reference__pending">Pendiente</dt><dd>Puede estar solo en el dispositivo o requerir revisión.</dd></div>
            <div><dt className="help-reference__error">Con error</dt><dd>Lee el mensaje y corrige lo indicado antes de repetir el registro.</dd></div>
          </dl>
          <p className="help">Si trabajaste sin conexión, revisa el estado antes de cerrar sesión.</p>
          <Link className="button secondary help-guide__link" to="/sincronizacion">Ir a Sincronización <ArrowRight size={18} aria-hidden="true" /></Link>
        </>}
      </aside>
    </div>
  </section>
}
