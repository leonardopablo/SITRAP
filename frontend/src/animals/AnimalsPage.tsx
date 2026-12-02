import { useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { api, apiMode } from '../api/client'
import type { Page } from '../api/types'
import { useAuth } from '../auth/AuthProvider'
import { useWorkspace } from '../auth/workspace'
import { Button, Dialog, Field, Notice } from '../components/ui'
import { useConnection } from '../offline/SyncPanel'
import type { Animal } from './types'

const schema = z.object({ code: z.string().trim().min(1, 'Escribe un código.').max(40), name: z.string().trim().max(100), status: z.enum(['ACTIVO', 'INACTIVO']) })
type Form = z.infer<typeof schema>
export function AnimalsPage() {
  const { account } = useAuth()
  const { assignment } = useWorkspace()
  const online = useConnection()
  const cache = useQueryClient()
  const [editing, setEditing] = useState<Animal | null>(null)
  const [formOpen, setFormOpen] = useState(false)
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const [selected, setSelected] = useState<string | null>(null)
  const [speciesId, setSpeciesId] = useState('')
  const key = ['animals', account?.id, assignment?.id]
  const animals = useQuery({ queryKey: key, queryFn: () => api.request<Page<Animal>>('/animals'), enabled: !!account && !!assignment && online })
  const species = useQuery({ queryKey: ['animal-species', account?.id], queryFn: () => api.request<Page<{ id: string; name: string; active: boolean }>>('/species'), enabled: !!account && online })
  const detail = useQuery({ queryKey: ['animal', account?.id, selected], queryFn: () => api.request<Animal>(`/animals/${encodeURIComponent(selected!)}`), enabled: !!selected && online })
  const { register, handleSubmit, reset, formState: { errors, isSubmitting } } = useForm<Form>({ resolver: zodResolver(schema), defaultValues: { code: '', name: '', status: 'ACTIVO' } })
  const centerId = assignment?.location_id
  async function save(values: Form) {
    setError(''); setMessage('')
    if (!online) { setError('Alta y edición de vacas requieren conexión.'); return }
    try {
      if (editing) await api.patch<Animal>(`/animals/${encodeURIComponent(editing.id)}`, { name: values.name, status: values.status })
      else if (centerId && (speciesId || species.data?.results.filter(item => item.active).length === 1)) await api.post<Animal>('/animals', { id: crypto.randomUUID(), code: values.code, name: values.name, species_id: speciesId || species.data!.results.find(item => item.active)!.id, sex: 'HEMBRA', center_id: centerId, stay_id: crypto.randomUUID(), starts_on: new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Lima', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date()) })
      else if (centerId) throw new Error('Selecciona la especie autorizada antes de registrar.')
      else { setError('Elige primero un centro autorizado.'); return }
      await cache.invalidateQueries({ queryKey: ['animals', account?.id] })
      if (editing) await cache.invalidateQueries({ queryKey: ['animal', account?.id, editing.id] })
      setMessage(apiMode === 'mock' ? 'Cambio simulado en memoria. No se registró en SITRAP.' : editing ? 'Cambios guardados en el sistema.' : 'Vaca registrada en el sistema.')
      setFormOpen(false); setEditing(null); reset()
    } catch (cause) { setError((cause as Error).message) }
  }
  function closeForm() { setFormOpen(false); setEditing(null); setError('') }
  function edit(item: Animal) {
    setSelected(null); setMessage(''); setError(''); setEditing(item)
    reset({ code: item.code, name: item.name ?? '', status: item.status })
    setFormOpen(true)
  }
  const form = <form id={editing ? 'animal-edit-form' : undefined} className={editing ? 'animal-dialog__body stack' : 'card stack form'} onSubmit={handleSubmit(save)}>
    {editing ? <p className="animal-dialog__identity"><span>Código de vaca:</span> <strong>{editing.code}</strong></p> : <>
      <h2>Registrar vaca</h2>
      <Field label="Código de vaca" {...register('code')} error={errors.code?.message} />
    </>}
    <Field label="Nombre (opcional)" {...register('name')} error={errors.name?.message} />
    {!editing && <div className="field"><label htmlFor="animal-species">Especie</label><select id="animal-species" value={speciesId || (species.data?.results.filter(item => item.active).length === 1 ? species.data.results.find(item => item.active)!.id : '')} onChange={event => setSpeciesId(event.target.value)}><option value="">Selecciona especie</option>{species.data?.results.filter(item => item.active).map(item => <option key={item.id} value={item.id}>{item.name}</option>)}</select></div>}
    {editing && <div className="field"><label htmlFor="animal-status">Estado</label><select id="animal-status" {...register('status')}><option value="ACTIVO">Activa</option><option value="INACTIVO">Inactiva</option></select></div>}
    <p className="help">Centro {assignment?.location_name}. No registra producción ni lactancia.</p>
    {error && <Notice tone="error">{error}</Notice>}
    {!editing && <div className="row"><Button busy={isSubmitting} disabled={!online} type="submit">Registrar vaca</Button><Button variant="secondary" type="button" onClick={closeForm}>Cancelar</Button></div>}
  </form>
  return <section className="stack"><h1>Vacas</h1><p>Lista del centro autorizado. Los movimientos entre centros requieren administración y no se hacen desde esta pantalla.</p>
    {apiMode === 'mock' && <Notice tone="warning">Vacas de demostración en memoria. No están conectadas al servidor.</Notice>}
    <Button disabled={!online || !centerId} onClick={() => { setError(''); setMessage(''); setEditing(null); reset({ code: '', name: '', status: 'ACTIVO' }); setFormOpen(true); setSelected(null) }}>Registrar vaca</Button>
    {!online && <Notice tone="warning">Sin conexión. Alta y edición no disponibles; prepara datos para consultarlos offline en una fase posterior.</Notice>}
    {formOpen && (editing ? <Dialog open title="Editar vaca" className="animal-dialog" onClose={closeForm} closeLabel="Cancelar"
      footerActions={<Button busy={isSubmitting} disabled={!online} type="submit" form="animal-edit-form">Guardar cambios</Button>}>
      {form}
    </Dialog> : form)}
    {message && <Notice tone="success">{message}</Notice>}
    {animals.isPending && <Notice>Cargando vacas…</Notice>}
    {animals.isError && <Notice tone="error">No pudimos consultar las vacas. <Button variant="secondary" onClick={() => void animals.refetch()}>Reintentar</Button></Notice>}
    {animals.data?.results.length === 0 && <p>No hay vacas registradas en este centro.</p>}
    {animals.data?.results.map(item => <article key={item.id} className="card"><h2>{item.code}{item.name ? ` · ${item.name}` : ''}</h2><p>{item.status === 'ACTIVO' ? 'Activa' : 'Inactiva'} · {item.center_name}</p><div className="row"><Button variant="secondary" onClick={() => setSelected(item.id)}>Ver detalle</Button><Button variant="secondary" disabled={!online || isSubmitting} onClick={() => edit(item)}>Editar</Button></div></article>)}
    {selected && <Dialog open title="Detalle de vaca" className="animal-dialog" onClose={() => setSelected(null)}>
      <div className="animal-dialog__body stack">
        {detail.data ? <>
          <p className="animal-dialog__identity"><span>Código:</span> <strong>{detail.data.code}</strong></p>
          <dl className="animal-dialog__facts">
            <div><dt>Nombre:</dt> <dd>{detail.data.name || 'Sin nombre'}</dd></div>
            <div><dt>Estado:</dt> <dd><span className={detail.data.status === 'ACTIVO' ? 'badge animal-dialog__active' : 'badge animal-dialog__inactive'}>{detail.data.status === 'ACTIVO' ? 'Activa' : 'Inactiva'}</span></dd></div>
            {detail.data.center_name && <div><dt>Centro:</dt> <dd>{detail.data.center_name}</dd></div>}
          </dl>
        </> : !online ? <Notice tone="warning">Conéctate para consultar el detalle.</Notice>
          : detail.isError ? <Notice tone="error">No tienes acceso a este detalle o no está disponible.</Notice>
            : <Notice>Cargando detalle…</Notice>}
      </div>
    </Dialog>}
    {animals.data?.next && <Notice>Hay más vacas; la paginación se conectará al contrato real B12.</Notice>}
  </section>
}
