import { AlertTriangle, Eye, EyeOff, Loader2, Lock, Mail, Phone, User, UserRound } from 'lucide-react';
import { useState, type FormEvent, type ReactNode } from 'react';
import { ICON } from '../../lib/ui';
import { portal } from '../api';
import { Modal } from './Modal';

interface Props { open: boolean; reason?: string; onCancel: () => void; onSuccess: (token: string) => void }

function Field({ label, icon, children, hint }: { label: string; icon: ReactNode; children: ReactNode; hint?: string }) {
  return (
    <label className="field">
      <span>{label}</span>
      <div className="input">{icon}{children}</div>
      {hint && <small className="muted">{hint}</small>}
    </label>
  );
}

export function AuthDialog({ open, reason, onCancel, onSuccess }: Props) {
  const [mode, setMode] = useState<'signin' | 'register'>('signin');
  const [form, setForm] = useState({ username: '', password: '', full_name: '', phone: '', email: '' });
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement>) => setForm({ ...form, [k]: e.target.value });

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true); setError('');
    try {
      const res = mode === 'signin'
        ? await portal.login(form.username.trim(), form.password)
        : await portal.register({ full_name: form.full_name.trim(), username: form.username.trim(), password: form.password,
            phone: form.phone.trim(), email: form.email.trim() || undefined });
      setForm({ username: '', password: '', full_name: '', phone: '', email: '' });
      onSuccess(res.access_token);
    } catch (x) {
      setError((x as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Modal open={open} title={mode === 'signin' ? 'Sign in' : 'Create your account'} onClose={onCancel}>
      {reason && <p className="bk-modal-reason">{reason}</p>}
      <div className="bk-segment" role="tablist">
        <button type="button" role="tab" aria-selected={mode === 'signin'} className={mode === 'signin' ? 'on' : ''} onClick={() => { setMode('signin'); setError(''); }}>Sign in</button>
        <button type="button" role="tab" aria-selected={mode === 'register'} className={mode === 'register' ? 'on' : ''} onClick={() => { setMode('register'); setError(''); }}>Create account</button>
      </div>
      <form onSubmit={submit} className="bk-auth-form" noValidate>
        {error && <div className="alert alert-danger shake" role="alert"><AlertTriangle size={ICON.sm} /> {error}</div>}
        {mode === 'register' && (
          <>
            <Field label="Full name" icon={<UserRound size={ICON.sm} />}><input value={form.full_name} onChange={set('full_name')} autoComplete="name" required /></Field>
            <Field label="Mobile number" icon={<Phone size={ICON.sm} />}><input value={form.phone} onChange={set('phone')} autoComplete="tel" placeholder="+855 12 345 678" required /></Field>
            <Field label="Email (optional)" icon={<Mail size={ICON.sm} />}><input type="email" value={form.email} onChange={set('email')} autoComplete="email" /></Field>
          </>
        )}
        <Field label="Username" icon={<User size={ICON.sm} />}><input value={form.username} onChange={set('username')} autoComplete="username" required /></Field>
        <Field label="Password" icon={<Lock size={ICON.sm} />} hint={mode === 'register' ? 'At least 8 characters' : undefined}>
          <input type={show ? 'text' : 'password'} value={form.password} onChange={set('password')} autoComplete={mode === 'signin' ? 'current-password' : 'new-password'} required />
          <button type="button" className="icon-btn ghost" aria-label={show ? 'Hide password' : 'Show password'} onClick={() => setShow(!show)}>
            {show ? <EyeOff size={ICON.sm} /> : <Eye size={ICON.sm} />}
          </button>
        </Field>
        <button className="btn btn-primary btn-block" disabled={busy}>
          {busy ? <><Loader2 size={ICON.sm} className="spin" /> Please wait…</> : mode === 'signin' ? 'Sign in' : 'Create account'}
        </button>
      </form>
    </Modal>
  );
}
