import { AlertTriangle, ArrowRight, Bus, Eye, EyeOff, Loader2, Lock, MapPin, Route, ShieldCheck, User } from 'lucide-react';
import { useState, type CSSProperties, type FormEvent, type KeyboardEvent } from 'react';
import { BusScene } from '../components/login/BusScene';
import { DepartureBoard } from '../components/login/DepartureBoard';
import { request, session } from '../lib/api';
import { ICON } from '../lib/ui';

const HIGHLIGHTS = [
  { icon: Route, text: 'Routes & schedules' },
  { icon: MapPin, text: 'Stations nationwide' },
  { icon: ShieldCheck, text: 'Role-based access' },
];

export function Login({ onSuccess }: { onSuccess: () => void }) {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [capsLock, setCapsLock] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [attempt, setAttempt] = useState(0);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const res = await request<{ access_token: string }>('/auth/login', {
        method: 'POST',
        body: JSON.stringify({ username: username.trim(), password }),
      });
      session.save(res.access_token);
      onSuccess();
    } catch (x) {
      setError((x as Error).message);
      setAttempt((n) => n + 1);
      setPassword('');
    } finally {
      setSubmitting(false);
    }
  }

  const trackCaps = (e: KeyboardEvent<HTMLInputElement>) => setCapsLock(e.getModifierState('CapsLock'));

  return (
    <main className="login">
      <section className="login-aside" aria-hidden>
        <div className="brand">
          <span className="brand-mark"><Bus size={ICON.md} /></span>
          <div className="brand-text"><b>BMP</b><small>Operations Console</small></div>
        </div>
        <div className="login-pitch">
          <span className="eyebrow on-dark">Intercity transport · Cambodia</span>
          <h2>Every route. Every departure. <span className="accent">On time.</span></h2>
          <p>The control centre for fleet, routes, trips and bookings across the intercity network.</p>
          <ul className="highlight-chips">
            {HIGHLIGHTS.map(({ icon: Icon, text }, i) => (
              <li key={text} className="stagger" style={{ '--i': i + 2 } as CSSProperties}>
                <Icon size={ICON.xs} /> {text}
              </li>
            ))}
          </ul>
          <DepartureBoard />
        </div>
        <BusScene />
        <small className="login-legal">© {new Date().getFullYear()} Bus Management Platform</small>
      </section>

      <section className="login-main">
        <form className="login-form" onSubmit={submit} noValidate>
          <div className="mobile-only mobile-scene"><BusScene compact /></div>
          <span className="brand-mark mobile-only"><Bus size={ICON.md} /></span>
          <h1>Sign in</h1>
          <p className="muted">Use your operations account to continue.</p>

          {error && (
            <div key={attempt} className="alert alert-danger shake" role="alert">
              <AlertTriangle size={ICON.sm} /> {error}
            </div>
          )}

          <label className="field stagger" style={{ '--i': 1 } as CSSProperties}>
            <span>Username</span>
            <div className="input">
              <User size={ICON.sm} />
              <input value={username} onChange={(e) => setUsername(e.target.value)} autoComplete="username" autoFocus required />
            </div>
          </label>

          <label className="field stagger" style={{ '--i': 2 } as CSSProperties}>
            <span>Password</span>
            <div className="input">
              <Lock size={ICON.sm} />
              <input
                type={showPassword ? 'text' : 'password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                onKeyUp={trackCaps}
                onKeyDown={trackCaps}
                autoComplete="current-password"
                required
              />
              <button
                type="button"
                className="icon-btn ghost"
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                onClick={() => setShowPassword((v) => !v)}
              >
                {showPassword ? <EyeOff size={ICON.sm} /> : <Eye size={ICON.sm} />}
              </button>
            </div>
            {capsLock && <small className="text-warning">Caps Lock is on</small>}
          </label>

          <button className="btn btn-primary btn-block" disabled={submitting || !username.trim() || !password}>
            {submitting ? <><Loader2 size={ICON.sm} className="spin" /> Signing in…</> : <>Sign in <ArrowRight size={ICON.sm} /></>}
          </button>
          <div className={`route-progress ${submitting ? 'active' : ''}`} aria-hidden>
            <span className="stop start" />
            <span className="track" />
            <span className="stop end" />
            <span className="mini-bus"><Bus size={ICON.xs} /></span>
          </div>

          <p className="login-help">
            Need access? Contact your platform administrator.
            {import.meta.env.DEV && <><br />Dev: bootstrap an admin with <code>backend/scripts/create_admin.py</code>.</>}
          </p>
        </form>
      </section>
    </main>
  );
}
