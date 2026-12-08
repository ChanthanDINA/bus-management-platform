import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { UNAUTHORIZED_EVENT, session } from '../lib/api';
import { portal, type Profile } from './api';
import { AuthDialog } from './components/AuthDialog';

interface AuthState {
  profile: Profile | null;
  signedIn: boolean;
  /** Resolves true once the user is signed in (opens the sign-in dialog if needed). */
  requireAuth: (reason?: string) => Promise<boolean>;
  openAuth: () => void;
  signOut: () => void;
  reloadProfile: () => Promise<void>;
  setProfile: (p: Profile) => void;
}

const AuthContext = createContext<AuthState | null>(null);
export const useAuth = () => useContext(AuthContext)!;

export function AuthProvider({ children }: { children: ReactNode }) {
  const [signedIn, setSignedIn] = useState(() => Boolean(session.token()));
  const [profile, setProfile] = useState<Profile | null>(null);
  const [dialog, setDialog] = useState<{ open: boolean; reason?: string }>({ open: false });
  const pending = useRef<((ok: boolean) => void) | null>(null);

  const reloadProfile = useCallback(async () => {
    if (!session.token()) return;
    try { setProfile(await portal.me()); } catch { /* 401 handled by event */ }
  }, []);

  useEffect(() => { void reloadProfile(); }, [reloadProfile, signedIn]);
  useEffect(() => {
    const expired = () => { setSignedIn(false); setProfile(null); };
    window.addEventListener(UNAUTHORIZED_EVENT, expired);
    return () => window.removeEventListener(UNAUTHORIZED_EVENT, expired);
  }, []);

  const finish = (ok: boolean) => { pending.current?.(ok); pending.current = null; setDialog({ open: false }); };

  const value: AuthState = {
    profile,
    signedIn,
    requireAuth: (reason) => {
      if (session.token()) return Promise.resolve(true);
      setDialog({ open: true, reason });
      return new Promise<boolean>((resolve) => { pending.current = resolve; });
    },
    openAuth: () => setDialog({ open: true }),
    signOut: () => { session.clear(); setSignedIn(false); setProfile(null); },
    reloadProfile,
    setProfile,
  };

  return (
    <AuthContext.Provider value={value}>
      {children}
      <AuthDialog
        open={dialog.open}
        reason={dialog.reason}
        onCancel={() => finish(false)}
        onSuccess={(token) => { session.save(token); setSignedIn(true); finish(true); }}
      />
    </AuthContext.Provider>
  );
}
