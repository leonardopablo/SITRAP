import { useState } from 'react'
import { KeyRound, Search, ShieldCheck, UserPlus, UsersRound } from 'lucide-react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { api, apiMode } from '../api/client'
import type { Page, Role } from '../api/types'
import { useAuth } from '../auth/AuthProvider'
import { roleLabels } from '../auth/workspace'
import { useConnection } from '../offline/SyncPanel'
import { Button, Dialog, Field, Notice } from '../components/ui'
import { SelectControl } from '../components/SelectControl'
import { accountCreationBlocker } from './accountValidation'
import './users.css'

interface User { id: string; username: string; name: string; active: boolean; change_password_required: boolean }
interface Assignment { id: string; user_id: string; role: Role; scope: string; location_id: string | null; active: boolean }
const roles = ['PRODUCCION', 'GALPONERO', 'TRANSPORTE', 'RECEPCION', 'ADMIN', 'DIRECTOR'] as const
const normalize = (value: string) => value.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase()
export function UsersPage() {
  const { account } = useAuth()
  const online = useConnection()
  const cache = useQueryClient()
  const [username, setUsername] = useState('')
  const [name, setName] = useState('')
  const [userId, setUserId] = useState('')
  const [role, setRole] = useState<Role>('PRODUCCION')
  const [location, setLocation] = useState('')
  const [feedback, setFeedback] = useState<{ text: string; tone: 'success' | 'error' }>()
  const [temporary, setTemporary] = useState('')
  const [resetUser, setResetUser] = useState<User | null>(null)
  const [resetPassword, setResetPassword] = useState('')
  const [search, setSearch] = useState('')
  const [busy, setBusy] = useState(false)
  const createBlockedReason = accountCreationBlocker(online, username, name, temporary, apiMode)
  const users = useQuery({ queryKey: ['users', account?.id], queryFn: () => api.request<Page<User>>('/users'), enabled: !!account && online })
  const assignments = useQuery({ queryKey: ['role-assignments', account?.id], queryFn: () => api.request<Page<Assignment>>('/role-assignments'), enabled: !!account && online })
  const locations = useQuery({ queryKey: ['admin-locations', account?.id], queryFn: () => api.request<Page<{ id: string; name: string; type: string }>>('/locations'), enabled: !!account && online })
  const global = role === 'ADMIN' || role === 'DIRECTOR'
  const visibleUsers = (users.data?.results ?? []).filter(user => normalize(`${user.name} ${user.username}`).includes(normalize(search.trim())))
  const locationNames = new Map(locations.data?.results.map(item => [item.id, item.name]))
  const eligibleLocations = locations.data?.results.filter(item => item.type === (role === 'RECEPCION' ? 'PUNTO_VENTA' : 'CENTRO')) ?? []
  const canAssign = online && !!users.data?.results.some(user => user.id === userId && user.active) && (global || eligibleLocations.some(item => item.id === location))
  async function run(action: () => Promise<unknown>, success: string) {
    setBusy(true); setFeedback(undefined)
    try {
      await action()
      await Promise.all([
        cache.invalidateQueries({ queryKey: ['users', account?.id] }),
        cache.invalidateQueries({ queryKey: ['role-assignments', account?.id] }),
      ])
      setFeedback({ tone: 'success', text: apiMode === 'mock' ? `${success} (solo simulación).` : success })
    } catch (error) { setFeedback({ tone: 'error', text: (error as Error).message }) }
    finally { setBusy(false) }
  }
  function closeReset() {
    if (busy) return
    setResetUser(null); setResetPassword(''); setFeedback(undefined)
  }
  return <section className="stack accounts-page">
    <div className="card accounts-page__hero">
      <span className="accounts-page__icon"><UsersRound size={25} aria-hidden="true" /></span>
      <div><p>Administración · Accesos</p><h1>Cuentas y ámbitos</h1><span>Crea cuentas personales y define en qué centros o puntos de venta puede trabajar cada persona.</span></div>
    </div>
    {apiMode === 'mock' && <Notice tone="warning">Cuentas de demostración. Las contraseñas temporales y asignaciones no son reales.</Notice>}
    {!online && <Notice tone="warning">Conéctate para administrar cuentas y funciones.</Notice>}
    {!resetUser && feedback && <Notice tone={feedback.tone}>{feedback.text}</Notice>}
    <div className="accounts-page__forms">
    <form className="card stack accounts-page__panel" aria-labelledby="create-account-title" onSubmit={event => {
      event.preventDefault()
      if (createBlockedReason || busy) return
      void run(async () => {
        await api.post('/users', apiMode === 'http' ? { id: crypto.randomUUID(), username: username.trim(), name: name.trim(), temporary_password: temporary } : { username: username.trim(), name: name.trim() })
        setUsername(''); setName(''); setTemporary('')
      }, 'Cuenta creada. La persona deberá cambiar su contraseña al ingresar.')
    }}>
      <div className="accounts-page__title"><UserPlus size={20} aria-hidden="true" /><h2 id="create-account-title">Crear cuenta</h2></div>
      <Field label="Usuario" value={username} onChange={event => setUsername(event.target.value)} autoComplete="off" />
      <Field label="Nombre" value={name} onChange={event => setName(event.target.value)} />
      <Field label="Contraseña temporal" type="password" autoComplete="new-password" help="Entrégala de forma privada, fuera de SITRAP." value={temporary} onChange={event => setTemporary(event.target.value)} />
      <p id="create-account-help" className="help" aria-live="polite">{createBlockedReason || 'Datos completos. Ya puedes crear la cuenta.'}</p>
      <Button type="submit" disabled={!!createBlockedReason} busy={busy}>Crear usuario</Button>
    </form>
    <form className="card stack accounts-page__panel" aria-labelledby="assign-account-title" onSubmit={event => {
      event.preventDefault()
      if (!canAssign || busy) return
      void run(() => api.post('/role-assignments', { ...(apiMode === 'http' ? { id: crypto.randomUUID(), starts_at: new Date().toISOString() } : {}), user_id: userId, role, scope: global ? 'GLOBAL' : 'UBICACION', location_id: global ? null : location }), 'Asignación guardada')
    }}>
      <div className="accounts-page__title"><ShieldCheck size={20} aria-hidden="true" /><h2 id="assign-account-title">Asignar función</h2></div>
      <div className="field"><label htmlFor="assign-user">Cuenta</label><SelectControl id="assign-user" value={userId} onChange={event => setUserId(event.target.value)}><option value="">Selecciona una cuenta</option>{users.data?.results.filter(user => user.active).map(user => <option key={user.id} value={user.id}>{user.name} · @{user.username}</option>)}</SelectControl></div>
      <div className="field"><label htmlFor="assign-role">Rol</label><SelectControl id="assign-role" value={role} onChange={event => { setRole(event.target.value as Role); setLocation('') }}>{roles.map(item => <option key={item} value={item}>{roleLabels[item]}</option>)}</SelectControl></div>
      {global ? <p className="help">{role === 'DIRECTOR' ? 'Dirección consulta todos los centros en modo de solo lectura.' : 'Administración tiene alcance global. No se elige una ubicación.'}</p>
        : <div className="field"><label htmlFor="assign-location">Ubicación</label><SelectControl id="assign-location" value={location} onChange={event => setLocation(event.target.value)}><option value="">{role === 'RECEPCION' ? 'Selecciona un punto de venta' : 'Selecciona un centro'}</option>{eligibleLocations.map(item => <option value={item.id} key={item.id}>{item.name}</option>)}</SelectControl></div>}
      <Button type="submit" busy={busy} disabled={!canAssign}>Guardar asignación</Button>
    </form>
    </div>
    <section className="stack" aria-labelledby="accounts-directory-title">
      <div className="card stack accounts-page__panel">
        <div className="accounts-page__title"><Search size={20} aria-hidden="true" /><h2 id="accounts-directory-title">Usuarios</h2></div>
        <Field label="Buscar por nombre o usuario" type="search" value={search} onChange={event => setSearch(event.target.value)} />
        {users.data?.next && <p className="help">La búsqueda se aplica a las cuentas cargadas en esta vista.</p>}
      </div>
      {online && users.isPending && <Notice>Cargando cuentas…</Notice>}
      {users.isError && <Notice tone="error">No pudimos cargar cuentas.</Notice>}
      {(assignments.isError || locations.isError) && <Notice tone="warning">No pudimos cargar todas las funciones o ubicaciones.</Notice>}
      {users.data && !visibleUsers.length && <Notice>No encontramos cuentas con esos datos.</Notice>}
      {visibleUsers.map(user => <article key={user.id} className="card stack accounts-page__panel accounts-page__person">
        <div className="accounts-page__person-header"><div><h3>{user.name}</h3><p className="help">@{user.username}</p></div><span className={`badge ${user.active ? 'accounts-page__active' : 'accounts-page__inactive'}`}>{user.active ? 'Activa' : 'Inactiva'}</span></div>
        {user.change_password_required && <p className="help">Debe cambiar su contraseña al ingresar.</p>}
        <ul className="accounts-page__roles" aria-label={`Funciones de ${user.name}`}>
          {assignments.data?.results.filter(item => item.user_id === user.id).map(item => <li key={item.id}>
            <div><strong>{roleLabels[item.role]}</strong><p className="help">{item.scope === 'GLOBAL' ? 'Alcance global' : (item.location_id && locationNames.get(item.location_id)) || 'Ubicación no disponible'} · {item.active ? 'Vigente' : 'Finalizada'}</p></div>
            {item.active && item.role === 'ADMIN' && item.user_id === account?.id ? <p className="help">Tu propio acceso administrativo no se puede finalizar aquí.</p> : item.active && <Button type="button" variant="secondary" disabled={!online || busy} onClick={() => void run(() => api.patch(`/role-assignments/${item.id}`, apiMode === 'http' ? { ends_at: new Date().toISOString() } : { active: false }), 'Asignación terminada')}>Finalizar asignación</Button>}
          </li>)}
        </ul>
        <div className="row">
          <Button type="button" variant="secondary" disabled={!online || busy || user.id === account?.id} onClick={() => { setFeedback(undefined); setResetPassword(''); setResetUser(user) }}><KeyRound size={17} aria-hidden="true" /> Restablecer contraseña</Button>
          <Button type="button" variant="danger" disabled={!online || busy || user.id === account?.id || !user.active} onClick={() => void run(() => api.patch(`/users/${user.id}`, apiMode === 'http' ? { is_active: false } : { active: false }), 'Cuenta desactivada. Su historial se conserva.')}>Desactivar</Button>
        </div>
      </article>)}
    </section>
    {resetUser && <Dialog open title="Restablecer contraseña" className="accounts-dialog" onClose={closeReset} closeLabel="Cancelar"
      footerActions={<Button type="submit" form="accounts-reset-form" busy={busy} disabled={!online || (apiMode === 'http' && resetPassword.length < 12)}>Confirmar restablecimiento</Button>}>
      <form id="accounts-reset-form" className="accounts-dialog__body stack" onSubmit={event => {
        event.preventDefault()
        if (busy || !online || resetUser.id === account?.id || (apiMode === 'http' && resetPassword.length < 12)) return
        void run(async () => {
          await api.post(`/users/${resetUser.id}/reset-password`, apiMode === 'http' ? { temporary_password: resetPassword } : {})
          setResetUser(null); setResetPassword('')
        }, `Contraseña temporal restablecida para ${resetUser.name}.`)
      }}>
        <p><strong>{resetUser.name}</strong> · @{resetUser.username}</p>
        <Field label="Nueva contraseña temporal" type="password" autoComplete="new-password" help="Usa al menos 12 caracteres y entrégala de forma privada." value={resetPassword} onChange={event => setResetPassword(event.target.value)} />
        {feedback && <Notice tone={feedback.tone}>{feedback.text}</Notice>}
      </form>
    </Dialog>}
  </section>
}
