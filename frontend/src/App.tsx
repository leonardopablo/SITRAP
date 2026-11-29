import { Link, Route, Routes, useLocation } from 'react-router-dom'
import { lazy, Suspense } from 'react'
import { Logo } from './components/Logo'
import { Illustration } from './components/Illustration'
import { AccessPage, PasswordPage } from './auth/AccessPage'
import { RequireAuth } from './auth/RequireAuth'
import { apiMode } from './api/client'
import { Notice } from './components/ui'
import { Shell, TodayPage, PendingFeature } from './components/Shell'
import { RequireRole } from './auth/workspace'
import { PwaControls } from './pwa'
import { SyncPanel } from './offline/SyncPanel'
import { InboxPage } from './notifications/Inbox'
import { AnimalsPage } from './animals/AnimalsPage'
import { MilkingDraftPage } from './milk/MilkingDraftPage'
import { PreparePage } from './transfers/PreparePage'
import { TransferDetailPage } from './transfers/TransferDetailPage'
import { TransportToday } from './transfers/TransportToday'
import { ReceptionToday } from './transfers/ReceptionToday'
import { CorrectionPage } from './corrections/CorrectionPage'
import { CorrectionHistory } from './corrections/CorrectionHistory'
import { PushPreferences } from './push/PushPreferences'
import { TransportCalendar } from './reports/TransportCalendar'
import { ReceptionHistory } from './reports/ReceptionHistory'
import { ProductionHistory } from './milk/ProductionHistory'
import { ProductionRevision } from './milk/ProductionRevision'
import { PdfProduction } from './reports/PdfProduction'
import { PdfDeliveries } from './reports/PdfDeliveries'
import { AdminOverview } from './reports/AdminOverview'
import { UsersPage } from './admin/UsersPage'
import { CatalogPage } from './admin/CatalogPage'
import { ReassignReceiver } from './admin/ReassignReceiver'
import { LotTracePage } from './admin/LotTracePage'
import { FieldNotes } from './offline/FieldNotes'
import { HelpPage } from './help/HelpPage'
import { ThemeControl } from './components/ThemeControl'
const CuyesPage = lazy(() => import('./cuyes/CuyesPage').then(module => ({ default: module.CuyesPage })))
const SalesPage = lazy(() => import('./cuyes/SalesPage').then(module => ({ default: module.SalesPage })))
const MilkAnalytics = lazy(() => import('./reports/MilkAnalytics').then(module => ({ default: module.MilkAnalytics })))
const DirectionDashboard = lazy(() => import('./reports/DirectionDashboard').then(module => ({ default: module.DirectionDashboard })))

export function App() {
  const { pathname } = useLocation()
  const authScreen = pathname === '/acceso' || pathname === '/cuenta/clave'
  return <div className={authScreen ? 'auth-layout' : 'app-layout'}>
    <a className="skip-link" href="#contenido">Saltar al contenido</a>
    {pathname === '/acceso' && <div className="login-atmosphere" aria-hidden="true" />}
    <header className={authScreen ? 'auth-header' : undefined}><Link className="brand-link" to="/" aria-label="SITRAP, inicio"><Logo /></Link><PwaControls /><ThemeControl /></header>
    <main id="contenido" tabIndex={-1}>
      {import.meta.env.VITE_SITRAP_DEMO === '1' && <Notice tone="warning">Demostración · Datos ficticios. No registrar operaciones reales en este entorno.</Notice>}
      {apiMode === 'mock' && <Notice tone="warning">Modo simulado · Los datos no están guardados en el servidor SITRAP.</Notice>}
      <Routes>
        <Route path="/" element={<section className="card form"><Illustration kind="route" /><h1>Cada producto tiene una historia</h1><p>Seguimos el camino de la leche, desde su origen.</p><Link className="button" to="/acceso">Ingresar</Link></section>} />
        <Route path="/acceso" element={<AccessPage />} />
        <Route element={<RequireAuth />}>
          <Route path="/cuenta/clave" element={<PasswordPage />} />
          <Route element={<Shell />}>
            <Route path="/hoy" element={<TodayPage />} />
            <Route element={<RequireRole roles={['ADMIN', 'DIRECTOR']} />}><Route path="/direccion" element={<Suspense fallback={<Notice>Cargando indicadores…</Notice>}><DirectionDashboard /></Suspense>} /></Route>
            <Route element={<RequireRole roles={['ADMIN', 'GALPONERO', 'TRANSPORTE']} />}><Route path="/cuyes/ventas" element={<Suspense fallback={<Notice>Cargando ventas…</Notice>}><SalesPage /></Suspense>} /></Route>
            <Route element={<RequireRole roles={['GALPONERO', 'ADMIN']} />}><Route path="/cuyes" element={<Suspense fallback={<Notice>Cargando Cuyes…</Notice>}><CuyesPage /></Suspense>} /></Route>
            <Route element={<RequireRole roles={['TRANSPORTE']} />}><Route path="/recogidas" element={<TransportToday />} /></Route>
            <Route element={<RequireRole roles={['RECEPCION']} />}><Route path="/recibir" element={<ReceptionToday />} /></Route>
            <Route path="/sincronizacion" element={<SyncPanel />} />
            <Route path="/notas" element={<FieldNotes />} />
            <Route path="/avisos" element={<InboxPage />} />
            <Route path="/entregas/:id" element={<TransferDetailPage />} />
            <Route path="/correcciones/:id" element={<CorrectionPage />} />
            <Route path="/correcciones" element={<CorrectionHistory />} />
            <Route path="/preferencias/avisos" element={<PushPreferences />} />
            <Route path="/ayuda" element={<HelpPage />} />
            <Route element={<RequireRole roles={['TRANSPORTE', 'RECEPCION']} />}><Route path="/informes/entregas" element={<PdfDeliveries />} /></Route>
            <Route element={<RequireRole roles={['PRODUCCION']} />}>
              <Route path="/produccion" element={<MilkingDraftPage />} />
              <Route path="/entregas/preparar" element={<PreparePage />} />
              <Route path="/vacas" element={<AnimalsPage />} />
              <Route path="/historial" element={<ProductionHistory />} />
              <Route path="/producciones/:id" element={<ProductionRevision />} />
              <Route path="/informes/produccion" element={<PdfProduction />} />
              <Route path="/analisis" element={<Suspense fallback={<Notice>Cargando análisis…</Notice>}><MilkAnalytics /></Suspense>} />
            </Route>
            <Route element={<RequireRole roles={['TRANSPORTE']} />}><Route path="/diario" element={<TransportCalendar />} /></Route>
            <Route element={<RequireRole roles={['RECEPCION']} />}><Route path="/recepciones" element={<ReceptionHistory />} /></Route>
            <Route element={<RequireRole roles={['TRANSPORTE', 'RECEPCION']} />}><Route path="/pendientes" element={<CorrectionHistory />} /></Route>
            <Route element={<RequireRole roles={['ADMIN']} />}>
              <Route path="/administracion" element={<AdminOverview />} />
              <Route path="/administracion/usuarios" element={<UsersPage />} />
              <Route path="/administracion/catalogos" element={<CatalogPage />} />
              <Route path="/administracion/reasignar" element={<ReassignReceiver />} />
              <Route path="/administracion/lotes" element={<LotTracePage />} />
              <Route path="/administracion/lotes/:id" element={<LotTracePage />} />
              <Route path="/reportes" element={<PendingFeature title="Reportes" />} />
            </Route>
          </Route>
        </Route>
        <Route path="*" element={<><h1>Página no encontrada</h1><Link to="/">Volver al inicio</Link></>} />
      </Routes>
    </main>
  </div>
}
