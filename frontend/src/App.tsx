import { useCallback, useEffect, useState } from 'react';
import { ErrorBoundary } from './components/ErrorBoundary';
import { Sidebar } from './components/Sidebar';
import { ToastProvider, useToast } from './components/Toast';
import { Topbar } from './components/Topbar';
import { ENTITIES } from './config/entities';
import { MODULE_BY_ID } from './config/modules';
import { isView, viewGroup, viewLabel } from './config/navigation';
import { UNAUTHORIZED_EVENT, checkReady, request, session } from './lib/api';
import type { CurrentUser, ViewId } from './lib/types';
import { invalidateDatasets, useKpis } from './lib/useModules';
import { useHealth, useOpsData } from './lib/useOpsData';
import { Login } from './pages/Login';
import { ModulePage } from './pages/ModulePage';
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

/** Routes look like #/fleet or #/fleet/documents (module + tab). */
function routeFromHash(): { view: ViewId; tab: string } {
  const [id = '', tab = ''] = window.location.hash.replace(/^#\/?/, '').split('/');
  return isView(id) ? { view: id, tab } : { view: 'overview', tab: '' };
}

const COLLAPSE_KEY = 'bmp_sidebar_collapsed';
const STAFF_ROLES = ['ADMIN', 'OPERATOR', 'MANAGER', 'MAINTENANCE', 'DRIVER'];

function Console({ onSignOut }: { onSignOut: () => void }) {
  const [route, setRoute] = useState(routeFromHash);
  const [collapsed, setCollapsed] = useState(() => localStorage.getItem(COLLAPSE_KEY) === '1');
  const [user, setUser] = useState<CurrentUser | null>(null);
  const [refreshKey, setRefreshKey] = useState(0);
  const { data, lookups, loading, refreshing, updatedAt, load } = useOpsData();
  const { kpis, loading: kpisLoading } = useKpis(refreshKey);
  const healthy = useHealth(checkReady);
  const notify = useToast();
  const { view } = route;
  const module = view === 'overview' ? null : MODULE_BY_ID[view];
  const tab = module ? (module.tabs.some((t) => t.id === route.tab) ? route.tab : module.tabs[0]!.id) : '';

  // Deep links (#/fleet/documents) with working browser back/forward.
  useEffect(() => {
    const sync = () => setRoute(routeFromHash());
    window.addEventListener('hashchange', sync);
    return () => window.removeEventListener('hashchange', sync);
  }, []);

  const go = useCallback((id: ViewId, tabId = '') => {
    const hash = `#/${id}${tabId ? `/${tabId}` : ''}`;
    if (window.location.hash !== hash) window.location.hash = hash.slice(1);
    setRoute({ view: id, tab: tabId });
  }, []);
  const navigate = useCallback((id: ViewId) => { go(id); window.scrollTo({ top: 0, behavior: 'smooth' }); }, [go]);

  const refresh = useCallback(async (announce: boolean) => {
    invalidateDatasets();
    setRefreshKey((k) => k + 1);
    const { failed, unauthorized } = await load();
    if (unauthorized) return;
    if (failed.length) {
      notify('error', `Could not load ${failed.map((f) => ENTITIES[f.key].title.toLowerCase()).join(', ')}`, failed[0]!.message);
    } else if (announce) {
      notify('success', 'Data refreshed');
    }
  }, [load, notify]);

  useEffect(() => { void load(); }, [load]);
  useEffect(() => {
    request<CurrentUser>('/auth/me').then((me) => {
      // Passenger accounts belong on the booking site, not the operations console.
      if (!me.roles.some((r) => STAFF_ROLES.includes(r))) {
        notify('info', 'This is a passenger account', 'Use the booking site at /book/ to manage your trips.');
        onSignOut();
        return;
      }
      setUser(me);
    }).catch(() => setUser(null));
  }, [notify, onSignOut]);
  useEffect(() => { document.title = `${viewLabel(view)} · BMP Operations Console`; }, [view]);

  const toggleCollapse = () => setCollapsed((c) => {
    localStorage.setItem(COLLAPSE_KEY, c ? '0' : '1');
    return !c;
  });

  return (
    <div className={`shell ${collapsed ? 'is-collapsed' : ''}`}>
      <a className="skip-link" href="#main">Skip to content</a>
      <Sidebar
        active={view}
        onNavigate={navigate}
        kpis={kpis}
        user={user}
        collapsed={collapsed}
        onToggleCollapse={toggleCollapse}
        onSignOut={onSignOut}
      />
      <div className="main-col">
        <Topbar
          section={module ? `Module ${module.number} · ${viewGroup(view)}` : viewGroup(view)}
          title={viewLabel(view)}
          subtitle={module?.description}
          healthy={healthy}
          updatedAt={updatedAt}
          refreshing={refreshing}
          onRefresh={() => void refresh(true)}
        />
        <main id="main" className="content">
          <div key={view} className="page">
            {module ? (
              <ModulePage
                module={module}
                tabId={tab}
                onTabChange={(t) => go(module.id, t)}
                kpis={kpis}
                kpisLoading={kpisLoading}
                refreshKey={refreshKey}
              />
            ) : (
              <Overview data={data} lookups={lookups} loading={loading} user={user} kpis={kpis} onNavigate={navigate} />
            )}
          </div>
        </main>
        <footer className="app-footer">
          <span>Bus Management Platform · v1.2</span>
          <span>10 operational modules · Data served by the BMP API</span>
        </footer>
      </div>
    </div>
  );
}
