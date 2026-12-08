import type { ReactNode } from 'react';
import { EmptyState } from '../components/EmptyState';
import { ErrorBoundary } from '../components/ErrorBoundary';
import { ToastProvider } from '../components/Toast';
import { fmt } from '../lib/format';
import { ICON } from '../lib/ui';
import { AuthProvider, useAuth } from './auth';
import { go, useLocation } from './router';
import { BookingView } from './pages/BookingView';
import { Home } from './pages/Home';
import { Bus, LogIn, Ticket } from './pages/icons';
import { MyTrips } from './pages/MyTrips';
import { Payment } from './pages/Payment';
import { Profile } from './pages/Profile';
import { Results } from './pages/Results';
import { SeatSelect } from './pages/SeatSelect';

export default function BookApp() {
  return (
    <ErrorBoundary>
      <ToastProvider>
        <AuthProvider>
          <Shell />
        </AuthProvider>
      </ToastProvider>
    </ErrorBoundary>
  );
}

function SignedInOnly({ children }: { children: ReactNode }) {
  const { signedIn, openAuth } = useAuth();
  if (signedIn) return <>{children}</>;
  return (
    <div className="bk-page narrow">
      <EmptyState icon={Ticket} title="Sign in to see your trips" description="Your bookings and e-tickets are saved to your account."
        action={<button type="button" className="btn btn-primary" onClick={openAuth}><LogIn size={ICON.sm} /> Sign in</button>} />
    </div>
  );
}

function Shell() {
  const { path, query } = useLocation();
  const { signedIn, profile, openAuth } = useAuth();
  const [page = '', id = '', sub = ''] = path;

  let content: ReactNode;
  if (page === 'results') {
    content = <Results params={{ origin: query.get('origin') ?? '', destination: query.get('destination') ?? '', date: query.get('date') ?? '', seats: Number(query.get('seats') ?? 1) }} />;
  } else if (page === 'trip' && id) {
    content = <SeatSelect key={id} tripId={id} wanted={Number(query.get('seats') ?? 1)} />;
  } else if (page === 'booking' && id) {
    content = <SignedInOnly>{sub === 'pay' ? <Payment bookingId={id} /> : <BookingView key={id} bookingId={id} />}</SignedInOnly>;
  } else if (page === 'trips') {
    content = <SignedInOnly><MyTrips /></SignedInOnly>;
  } else if (page === 'profile') {
    content = <SignedInOnly><Profile /></SignedInOnly>;
  } else {
    content = <Home />;
  }

  return (
    <div className="bk-shell">
      <header className="bk-header">
        <a className="bk-brand" href="#/">
          <span className="brand-mark"><Bus size={ICON.md} /></span>
          <span><b>BMP Express</b><small>Intercity buses</small></span>
        </a>
        <nav className="bk-nav">
          <a href="#/" className={page === '' || page === 'results' || page === 'trip' ? 'on' : ''}>Book</a>
          <a href="#/trips" className={page === 'trips' || page === 'booking' ? 'on' : ''}>My trips</a>
          {signedIn ? (
            <button type="button" className={`bk-account ${page === 'profile' ? 'on' : ''}`} onClick={() => go('profile')} aria-label="My profile">
              <span className="avatar sm">{fmt.initials(profile?.full_name ?? '?')}</span>
              <span className="bk-account-name">{profile?.full_name.split(' ')[0] ?? 'Account'}</span>
            </button>
          ) : (
            <button type="button" className="btn btn-primary bk-signin" onClick={openAuth}><LogIn size={ICON.sm} /> Sign in</button>
          )}
        </nav>
      </header>
      <main key={path.join('/')} className="bk-main page">{content}</main>
      <footer className="bk-footer">
        <span>© {new Date().getFullYear()} BMP Express · Intercity bus tickets</span>
        <span>All times are Cambodia time (UTC+7)</span>
      </footer>
    </div>
  );
}
