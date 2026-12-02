import { useState } from 'react'
import { LibraryBig } from 'lucide-react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { api, apiMode } from '../api/client'
import type { Page } from '../api/types'
import { useAuth } from '../auth/AuthProvider'
import { useConnection } from '../offline/SyncPanel'
import { Button, Notice } from '../components/ui'
import { ModuleHero } from '../components/ModuleHero'
import { SelectControl } from '../components/SelectControl'

type CatalogName = 'locations' | 'products' | 'center-products' | 'presentations' | 'turns' | 'species'
interface Row { id: string; code?: string; name?: string; active?: boolean; type?: string; center_id?: string; product_id?: string; enabled?: boolean; content_base?: string; admits_fraction?: boolean }
const labels: Record<CatalogName, string> = { locations: 'Centros y puntos de venta', products: 'Productos', 'center-products': 'Productos habilitados por centro', presentations: 'Presentaciones', turns: 'Turnos', species: 'Especies' }
export function CatalogPage() {
  const { account } = useAuth()
  const online = useConnection()
  const cache = useQueryClient()
  const [catalog, setCatalog] = useState<CatalogName>('locations')
  const [code, setCode] = useState('')
  const [name, setName] = useState('')
  const [center, setCenter] = useState('')
  const [product, setProduct] = useState('')
  const [locationType, setLocationType] = useState('CENTRO')
  const [content, setContent] = useState('1.000')
  const [unit, setUnit] = useState('L')
  const [busy, setBusy] = useState(false)
  const [feedback, setFeedback] = useState<{ text: string; tone: 'success' | 'error' }>()
  const key = (name: CatalogName) => ['catalog', account?.id, name]
  const items = useQuery({ queryKey: key(catalog), queryFn: () => api.request<Page<Row>>(`/${catalog}`), enabled: !!account && online })
  const centers = useQuery({ queryKey: key('locations'), queryFn: () => api.request<Page<Row>>('/locations'), enabled: !!account && online })
  const products = useQuery({ queryKey: key('products'), queryFn: () => api.request<Page<Row>>('/products'), enabled: !!account && online })
  const units = useQuery({ queryKey: ['catalog-units', account?.id], queryFn: () => api.request<Page<{ code: string; name: string }>>('/units'), enabled: !!account && online })
  async function run(action: () => Promise<unknown>, success: string) { setBusy(true); setFeedback(undefined); try { await action(); await cache.invalidateQueries({ queryKey: ['catalog', account?.id] }); setFeedback({ text: apiMode === 'mock' ? `${success} (solo simulación)` : success, tone: 'success' }) } catch (error) { setFeedback({ text: (error as Error).message, tone: 'error' }) } finally { setBusy(false) } }
  function create() {
    const body = catalog === 'center-products' ? { center_id: center, product_id: product, enabled: true } : catalog === 'presentations' ? { name, product_id: product, content_base: content, ...(apiMode === 'http' ? { allows_fraction: false } : { admits_fraction: false }), active: true } : { code, name, active: true, ...(catalog === 'locations' ? apiMode === 'http' ? { kind: locationType } : { type: locationType } : {}), ...(catalog === 'products' ? apiMode === 'http' ? { unit_id: unit } : { unit: 'L' } : {}) }
    void run(async () => { await api.post(`/${catalog}`, apiMode === 'http' ? { id: crypto.randomUUID(), ...body } : body); setCode(''); setName('') }, 'Catálogo guardado')
  }
  const centerNames = new Map(centers.data?.results.map(item => [item.id, item.name]))
  const productNames = new Map(products.data?.results.map(item => [item.id, item.name]))
  return <section className="stack module-layout"><ModuleHero area="Administración · Datos maestros" title="Catálogos" description="Gestiona los centros, productos, turnos y demás datos que usa SITRAP." icon={<LibraryBig size={24} />} />
    {apiMode === 'mock' && <Notice tone="warning">Catálogos de demostración. Los cambios no están conectados al servidor.</Notice>}
    {!online && <Notice tone="warning">Conéctate para consultar y actualizar los catálogos.</Notice>}
    <div className="card field"><label htmlFor="catalog-type">Catálogo a editar</label><SelectControl id="catalog-type" value={catalog} onChange={event => { setCatalog(event.target.value as CatalogName); setCode(''); setName(''); setFeedback(undefined) }}>{(Object.keys(labels) as CatalogName[]).map(item => <option value={item} key={item}>{labels[item]}</option>)}</SelectControl></div>
    {feedback && <Notice tone={feedback.tone}>{feedback.text}</Notice>}
    <div className="module-columns">
    <section className="card stack module-panel"><h2>Agregar registro</h2><p className="help">{labels[catalog]}. Habilitar un producto no crea existencias.</p>
      {!['center-products', 'presentations'].includes(catalog) && <><div className="field"><label htmlFor="catalog-code">Código</label><input id="catalog-code" value={code} onChange={event => setCode(event.target.value)} /></div><div className="field"><label htmlFor="catalog-name">Nombre</label><input id="catalog-name" value={name} onChange={event => setName(event.target.value)} /></div></>}
      {catalog === 'presentations' && <div className="field"><label htmlFor="catalog-presentation-name">Nombre</label><input id="catalog-presentation-name" value={name} onChange={event => setName(event.target.value)} /></div>}
      {catalog === 'locations' && <div className="field"><label htmlFor="location-kind">Tipo</label><select id="location-kind" value={locationType} onChange={event => setLocationType(event.target.value)}><option value="CENTRO">Centro</option><option value="PUNTO_VENTA">Punto de venta</option></select></div>}
      {catalog === 'products' && <div className="field"><label htmlFor="catalog-unit">Unidad base</label><select id="catalog-unit" value={unit} onChange={event => setUnit(event.target.value)}>{units.data?.results.map(item => <option key={item.code} value={item.code}>{item.name}</option>)}</select></div>}
      {catalog === 'center-products' && <div className="field"><label htmlFor="catalog-center">Centro</label><select id="catalog-center" value={center} onChange={event => setCenter(event.target.value)}><option value="">Selecciona</option>{centers.data?.results.filter(item => item.type === 'CENTRO').map(item => <option value={item.id} key={item.id}>{item.name}</option>)}</select></div>}
      {['center-products', 'presentations'].includes(catalog) && <div className="field"><label htmlFor="catalog-product">Producto</label><select id="catalog-product" value={product} onChange={event => setProduct(event.target.value)}><option value="">Selecciona</option>{products.data?.results.map(item => <option value={item.id} key={item.id}>{item.name}</option>)}</select></div>}
      {catalog === 'presentations' && <div className="field"><label htmlFor="catalog-content">Contenido base (unidad del producto)</label><input id="catalog-content" inputMode="decimal" value={content} onChange={event => setContent(event.target.value)} /></div>}
      <Button busy={busy} disabled={!online || (catalog === 'center-products' ? !center || !product : !name.trim() || (catalog === 'presentations' ? !product || Number(content) <= 0 : !code.trim()))} onClick={create}>Guardar catálogo</Button>
    </section>
    <section className="stack module-panel" aria-labelledby="catalog-list"><div className="module-heading"><h2 id="catalog-list">{labels[catalog]}</h2>{items.data && <span className="badge">{items.data.count} registros</span>}</div>
    {online && items.isPending && <Notice>Cargando catálogo…</Notice>}{items.isError && <Notice tone="error">No se pudo consultar el catálogo.</Notice>}
    {items.data?.results.length === 0 && <Notice>No hay registros en este catálogo.</Notice>}
    {items.data?.results.map(item => <article key={item.id} className="card module-card-row"><div>
      <h3>{item.name ?? `${centerNames.get(item.center_id ?? '') ?? 'Centro no disponible'} · ${productNames.get(item.product_id ?? '') ?? 'Producto no disponible'}`}</h3>
      <p>{[item.type === 'CENTRO' ? 'Centro' : item.type === 'PUNTO_VENTA' ? 'Punto de venta' : undefined, item.name && item.product_id ? productNames.get(item.product_id) : undefined, item.content_base ? `Contenido: ${item.content_base}` : item.code].filter(Boolean).join(' · ')}</p>
      <span className={`badge ${item.enabled === false || item.active === false ? 'module-status--inactive' : 'module-status--active'}`}>{item.enabled === false || item.active === false ? 'Desactivado' : 'Activo'}</span>
    </div>
      <Button variant="secondary" disabled={!online || busy || item.active === false || item.enabled === false} onClick={() => void run(() => api.patch(`/${catalog}/${item.id}`, catalog === 'center-products' ? { enabled: false } : { active: false }), 'Desactivado sin borrar historial')}>Desactivar</Button>
    </article>)}
    </section></div>
  </section>
}
