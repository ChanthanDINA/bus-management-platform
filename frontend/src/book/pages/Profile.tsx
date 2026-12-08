import { useEffect, useState, type FormEvent } from 'react';
import { Skeleton } from '../../components/Skeleton';
import { useToast } from '../../components/Toast';
import { fmt } from '../../lib/format';
import { ICON } from '../../lib/ui';
import { portal } from '../api';
import { useAuth } from '../auth';
import { go } from '../router';
import { History, Loader2, LogOut, Ticket, UserRound } from './icons';

export function Profile() {
  const { profile, setProfile, signOut } = useAuth();
  const [form, setForm] = useState({ full_name: '', phone: '', email: '' });
  const [busy, setBusy] = useState(false);
  const notify = useToast();

  useEffect(() => { if (profile) setForm({ full_name: profile.full_name, phone: profile.phone ?? '', email: profile.email ?? '' }); }, [profile]);
  if (!profile) return <div className="bk-page narrow"><Skeleton height={320} /></div>;

  async function save(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      setProfile(await portal.updateMe({ full_name: form.full_name.trim(), phone: form.phone.trim(), email: form.email.trim() || null }));
      notify('success', 'Profile saved');
    } catch (x) {
      notify('error', 'Could not save', (x as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="bk-page narrow">
      <section className="profile-hero card">
        <span className="avatar xl">{fmt.initials(profile.full_name)}</span>
        <div>
          <h1>{profile.full_name}</h1>
          <p className="muted">@{profile.username} · Passenger {profile.passenger_code} · Member since {fmt.date(profile.member_since)}</p>
        </div>
      </section>
      <section className="stat-row">
        <div className="card stat"><Ticket size={ICON.md} /><b>{profile.upcoming}</b><span>Upcoming</span></div>
        <div className="card stat"><History size={ICON.md} /><b>{profile.trips_taken}</b><span>Trips taken</span></div>
        <div className="card stat"><UserRound size={ICON.md} /><b>{profile.bookings}</b><span>Bookings</span></div>
      </section>
      <form className="card panel" onSubmit={save}>
        <h2>Personal details</h2>
        <p className="muted">Used to pre-fill the lead traveller and to contact you about your trips.</p>
        <label className="field"><span>Full name</span><div className="input"><input required minLength={2} value={form.full_name} onChange={(e) => setForm({ ...form, full_name: e.target.value })} autoComplete="name" /></div></label>
        <label className="field"><span>Mobile number</span><div className="input"><input required value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} autoComplete="tel" /></div></label>
        <label className="field"><span>Email</span><div className="input"><input type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} autoComplete="email" /></div></label>
        <div className="profile-actions">
          <button className="btn btn-primary" disabled={busy}>{busy ? <><Loader2 size={ICON.sm} className="spin" /> Saving…</> : 'Save changes'}</button>
          <button type="button" className="btn btn-secondary" onClick={() => { signOut(); go(''); }}><LogOut size={ICON.sm} /> Sign out</button>
        </div>
      </form>
    </div>
  );
}
