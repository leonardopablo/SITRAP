import { useEffect, useState } from 'react'
import { Link, Navigate, Outlet, useNavigate } from 'react-router-dom'
import { useAuth } from '../auth/AuthProvider'
import { roleLabels, useWorkspace } from '../auth/workspace'
import { Button, Dialog, Notice } from './ui'
import { SyncStatus } from '../offline/SyncPanel'
import { useConnection } from '../offline/SyncPanel'
import { pendingCount } from '../offline/db'
import { applyChanges } from '../offline/prepare'
import { syncAccount } from '../offline/sync'
import { apiMode } from '../api/client'
import { InboxBell } from '../notifications/Inbox'
import { WorkspaceNav } from './WorkspaceNav'
import { SelectControl } from './SelectControl'
import { AdminToday, DriverToday, ProductionToday, ReceptionWorkday } from './WorkdayToday'

export function Shell() {
  const { account, logout, lock } = useAuth()
  const online = useConnection()
  const { assignment, select } = useWorkspace()
  const navigate = useNavigate()
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [confirm, setConfirm] = useState(false)
  const [accountOpen, setAccountOpen] = useState(false)
  useEffect(() => {
    if (!account || apiMode !== 'http' || assignment?.role === 'DIRECTOR') return
    let working = false
    const update = async () => {
      if (working || !navigator.onLine || document.hidden) return
      working = true
      try { await applyChanges(account.id); await syncAccount(account.id) } catch { /* panel exposes recoverable details; do not claim success */ }
      finally { working = false }
    }
    void update()
    const focus = () => void update()
    window.addEventListener('focus', focus); window.addEventListener('online', focus)
    return () => { window.removeEventListener('focus', focus); window.removeEventListener('online', focus) }
  }, [account?.id, assignment?.role])
  async function closeSession() {
    setBusy(true); setError('')
    try {
      if (online) await logout()
      else { await lock(); setError('') }
      navigate('/acceso')
    } catch { setError('No se pudo cerrar la sesión central. Reintenta con conexión.') }
    finally { setBusy(false); setConfirm(false) }
  }
  return <div className="workspace">
    <aside className="workspace-sidebar">
      {assignment && <WorkspaceNav role={assignment.role} />}
      <section className="card stack workspace-account" aria-label="Cuenta y ámbito activos">
        <div className="workspace-account__identity">
          <strong>{account?.name}</strong><span className="workspace-account__username">@{account?.username}</span>
          {assignment && <><span className="badge">{roleLabels[assignment.role]}</span><span className="workspace-account__location">{assignment.location_name}</span></>}
        </div>
        <button type="button" className="button secondary workspace-account__toggle" aria-controls="workspace-account-tools" aria-expanded={accountOpen} onClick={() => setAccountOpen(value => !value)}>{accountOpen ? 'Ocultar opciones de cuenta' : 'Cuenta y ajustes'}{!online && ' · Sin conexión'}</button>
        <div id="workspace-account-tools" className={`stack workspace-account__tools${accountOpen ? ' is-open' : ''}`}>
          {(account?.assignments.length ?? 0) > 1 && <div className="field"><label htmlFor="workspace">Espacio de trabajo</label><SelectControl id="workspace" value={assignment?.id} onChange={event => { select(event.target.value); navigate('/hoy') }}>
            {account?.assignments.map(item => <option key={item.id} value={item.id}>{roleLabels[item.role]} · {item.location_name}</option>)}
          </SelectControl></div>}
          <Link to="/cuenta/clave">Cambiar contraseña</Link>
           {assignment?.role !== 'DIRECTOR' && <SyncStatus />}
          <InboxBell />
          <Link to="/preferencias/avisos">Notificaciones del teléfono</Link>
          <Button variant="secondary" busy={busy} onClick={async () => { if (account && await pendingCount(account.id)) setConfirm(true); else await closeSession() }}>Cerrar sesión</Button>
        </div>
        {!online && <Notice tone="warning">Sin conexión: al cerrar solo se bloquea este teléfono. La sesión central seguirá activa hasta recuperar conexión y revocarla.</Notice>}
        <Dialog open={confirm} title="Operaciones pendientes" onClose={() => setConfirm(false)}><p>Hay registros guardados solo en este teléfono. Puedes sincronizarlos primero o cerrar conservándolos bloqueados para esta misma cuenta.</p><div className="row"><Button variant="secondary" onClick={() => { setConfirm(false); navigate('/sincronizacion') }}>Sincronizar primero</Button><Button onClick={() => void closeSession()}>Cerrar y conservar</Button></div></Dialog>
        {error && <Notice tone="error">{error}</Notice>}
      </section>
    </aside>
    <div className="workspace-content" key={`${account?.id}:${assignment?.id}`}><Outlet /></div>
  </div>
}

export function TodayPage() {
  const { assignment } = useWorkspace()
  const { account } = useAuth()
  if (assignment?.role === 'GALPONERO') return <Navigate to="/cuyes" replace />
  if (assignment?.role === 'DIRECTOR') return <Navigate to="/direccion" replace />
  const date = new Intl.DateTimeFormat('es-PE', { dateStyle: 'full', timeZone: 'America/Lima' }).format(new Date())
  if (assignment?.role === 'PRODUCCION') return <ProductionToday name={account?.name} center={assignment.location_name} date={date} />
  if (assignment?.role === 'TRANSPORTE') return <DriverToday name={account?.name} center={assignment.location_name} date={date} />
  if (assignment?.role === 'ADMIN') return <AdminToday name={account?.name} center={assignment.location_name} date={date} />
  if (assignment?.role === 'RECEPCION') return <ReceptionWorkday name={account?.name} center={assignment.location_name} date={date} />
  return <section className="card"><h1>Hoy</h1>
    <p>{date}</p>
    <Notice>No tienes asignaciones activas. Contacta al administrador.</Notice>
  </section>
}
export function PendingFeature({ title }: { title: string }) {
  return <section className="card"><h1>{title}</h1><Notice>Funcionalidad pendiente de implementación. Esta pantalla solo permite verificar la navegación.</Notice></section>
}
