import { useCallback, useEffect, useState } from 'react';
import { ErrorBoundary } from './components/ErrorBoundary';
import { Sidebar } from './components/Sidebar';
import { ToastProvider, useToast } from './components/Toast';
import { Topbar } from './components/Topbar';
import { ENTITIES } from './config/entities';
import { findView, groupOf, isView } from './config/navigation';
import { UNAUTHORIZED_EVENT, checkReady, request, session } from './lib/api';
import type { CurrentUser, ViewId } from './lib/types';
import { useHealth, useOpsData } from './lib/useOpsData';
import { Bookings } from './pages/Bookings';
import { Directory } from './pages/Directory';
import { Login } from './pages/Login';
import { Overview } from './pages/Overview';

export default function App() {
  return (
    <ErrorBoundary>
      <ToastProvider>
        <Root />
      </ToastProvider>
    </ErrorBoundary>
  );
}

function Root() {
  const [authed, setAuthed] = useState(() => Boolean(session.token()));
  const notify = useToast();

  useEffect(() => {
    const expired = () => {
      setAuthed(false);
      notify('info', 'Session expired', 'Please sign in again to continue.');
    };
    window.addEventListener(UNAUTHORIZED_EVENT, expired);
    return () => window.removeEventListener(UNAUTHORIZED_EVENT, expired);
  }, [notify]);

  const signOut = useCallback(() => {
    session.clear();
    setAuthed(false);
    notify('success', 'Signed out');
  }, [notify]);

  return authed ? <Console onSignOut={signOut} /> : <Login onSuccess={() => setAuthed(true)} />;
}

const viewFromHash = (): ViewId => {
  const id = window.location.hash.replace(/^#\/?/, '');
  return isView(id) ? id : 'overview';
};

const COLLAPSE_KEY = 'bmp_sidebar_collapsed';

function Console({ onSignOut }: { onSignOut: () => void }) {
  const [view, setView] = useState<ViewId>(viewFromHash);
  const [collapsed, setCollapsed] = useState(() => localStorage.getItem(COLLAPSE_KEY) === '1');
  const [user, setUser] = useState<CurrentUser | null>(null);
  const { data, lookups, loading, refreshing, updatedAt, load } = useOpsData();
  const healthy = useHealth(checkReady);
  const notify = useToast();

  // Deep-linkable views (#/trips) with working browser back/forward.
  useEffect(() => {
    const sync = () => setView(viewFromHash());
    window.addEventListener('hashchange', sync);
    return () => window.removeEventListener('hashchange', sync);
  }, []);

  const navigate = useCallback((id: ViewId) => {
    if (window.location.hash !== `#/${id}`) window.location.hash = `/${id}`;
    setView(id);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const refresh = useCallback(async (announce: boolean) => {
    const { failed, unauthorized } = await load();
    if (unauthorized) return;
    if (failed.length) {
      notify('error', `Could not load ${failed.map((f) => ENTITIES[f.key].title.toLowerCase()).join(', ')}`, failed[0]!.message);
    } else if (announce) {
      notify('success', 'Data refreshed');
    }
  }, [load, notify]);

  useEffect(() => { void refresh(false); }, [refresh]);
  useEffect(() => { request<CurrentUser>('/auth/me').then(setUser).catch(() => setUser(null)); }, []);

  useEffect(() => { document.title = `${findView(view).label} · BMP Operations Console`; }, [view]);

  const toggleCollapse = () => setCollapsed((c) => {
    localStorage.setItem(COLLAPSE_KEY, c ? '0' : '1');
    return !c;
  });

  const current = findView(view);

  return (
    <div className={`shell ${collapsed ? 'is-collapsed' : ''}`}>
      <a className="skip-link" href="#main">Skip to content</a>
      <Sidebar
        active={view}
        onNavigate={navigate}
        counts={data}
        loading={loading}
        user={user}
        collapsed={collapsed}
        onToggleCollapse={toggleCollapse}
        onSignOut={onSignOut}
      />
      <div className="main-col">
        <Topbar
          section={groupOf(view)}
          title={current.label}
          healthy={healthy}
          updatedAt={updatedAt}
          refreshing={refreshing}
          onRefresh={() => void refresh(true)}
        />
        <main id="main" className="content">
          <div key={view} className="page">
            {view === 'overview' && <Overview data={data} lookups={lookups} loading={loading} user={user} onNavigate={navigate} />}
            {view === 'bookings' && <Bookings data={data} lookups={lookups} />}
            {view === 'trips' && <Directory config={ENTITIES.trips} rows={data.trips} lookups={lookups} loading={loading} />}
            {view === 'buses' && <Directory config={ENTITIES.buses} rows={data.buses} lookups={lookups} loading={loading} />}
            {view === 'drivers' && <Directory config={ENTITIES.drivers} rows={data.drivers} lookups={lookups} loading={loading} />}
            {view === 'stations' && <Directory config={ENTITIES.stations} rows={data.stations} lookups={lookups} loading={loading} />}
            {view === 'routes' && <Directory config={ENTITIES.routes} rows={data.routes} lookups={lookups} loading={loading} />}
          </div>
        </main>
        <footer className="app-footer">
          <span>Bus Management Platform · v1.1</span>
          <span>Data served by the BMP API</span>
        </footer>
      </div>
    </div>
  );
}
