import type { Session } from '@supabase/supabase-js';
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { isDatabaseConfigured } from '../config';
import { clearSavedDocuments } from './payments';
import { supabase } from './supabase';
import { nationalIdToLoginEmail, normalizeNationalId, normalizeZimPhone } from './validation';

export type Profile = {
  id: string;
  national_id: string;
  full_name: string;
  phone: string;
};

type AuthState = {
  ready: boolean;
  session: Session | null;
  profile: Profile | null;
  signIn: (nationalId: string, password: string) => Promise<void>;
  signUp: (details: { nationalId: string; fullName: string; phone: string; password: string }) => Promise<void>;
  signOut: () => Promise<void>;
  refreshProfile: () => Promise<void>;
};

const AuthContext = createContext<AuthState | null>(null);

/** Turns the login service's technical errors into plain words. */
export function friendlyError(err: unknown): string {
  const e = err as { message?: string; code?: string; status?: number; hint?: string } | null;
  const msg = (e?.message ?? String(err ?? '')).toLowerCase();
  const code = e?.code ?? '';
  if (code === 'invalid_credentials' || msg.includes('invalid login credentials')) {
    return 'That ID number and password don’t match. Check them and try again.';
  }
  if (code === 'user_already_exists' || msg.includes('already registered')) {
    return 'There is already an account with this ID number. Try logging in, or use “Forgot password?”.';
  }
  if (code === 'over_request_rate_limit' || e?.status === 429 || msg.includes('rate limit')) {
    return 'Too many tries in a short time. Please wait a few minutes and try again.';
  }
  if (code === 'email_not_confirmed' || msg.includes('email not confirmed')) {
    return 'This account is waiting for confirmation. (Set-up step: turn off “Confirm email” in Supabase.)';
  }
  if (code === 'weak_password') return 'Please choose a stronger password.';
  if (msg.includes('database error saving new user')) {
    return 'We couldn’t create the account. Check your ID number and phone number and try again.';
  }
  if (msg.includes('network') || msg.includes('failed to fetch') || msg.includes('fetch failed')) {
    return 'We couldn’t reach the internet. Check your data or Wi-Fi and try again.';
  }
  if (e?.hint) return e.hint;
  return 'Something went wrong. Please try again.';
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [ready, setReady] = useState(!isDatabaseConfigured);
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);

  const loadProfile = useCallback(async (userId: string | undefined) => {
    if (!userId) {
      setProfile(null);
      return;
    }
    const { data } = await supabase
      .from('profiles')
      .select('id, national_id, full_name, phone')
      .eq('id', userId)
      .maybeSingle();
    setProfile((data as Profile | null) ?? null);
  }, []);

  useEffect(() => {
    if (!isDatabaseConfigured) return;
    let alive = true;
    supabase.auth.getSession().then(async ({ data }) => {
      if (!alive) return;
      setSession(data.session);
      await loadProfile(data.session?.user.id);
      if (alive) setReady(true);
    });
    const { data: sub } = supabase.auth.onAuthStateChange((_event, next) => {
      setSession(next);
      // Don't wait inside this callback (the login library asks for that).
      setTimeout(() => loadProfile(next?.user.id), 0);
    });
    return () => {
      alive = false;
      sub.subscription.unsubscribe();
    };
  }, [loadProfile]);

  const value = useMemo<AuthState>(
    () => ({
      ready,
      session,
      profile,
      async signIn(nationalId, password) {
        const { error } = await supabase.auth.signInWithPassword({
          email: nationalIdToLoginEmail(nationalId),
          password,
        });
        if (error) throw error;
      },
      async signUp({ nationalId, fullName, phone, password }) {
        const { data, error } = await supabase.auth.signUp({
          email: nationalIdToLoginEmail(nationalId),
          password,
          options: {
            data: {
              national_id: normalizeNationalId(nationalId),
              full_name: fullName.trim(),
              phone: normalizeZimPhone(phone),
            },
          },
        });
        if (error) throw error;
        // If Supabase still has "Confirm email" switched on, no login is made.
        if (!data.session) {
          throw { code: 'email_not_confirmed', message: 'email not confirmed' };
        }
      },
      async signOut() {
        // Don't leave someone's documents on a shared phone.
        await clearSavedDocuments();
        await supabase.auth.signOut();
        setProfile(null);
      },
      async refreshProfile() {
        await loadProfile(session?.user.id);
      },
    }),
    [ready, session, profile, loadProfile],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthState {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}

// ---------- Forgot password ----------

const REQUEST_REASONS: Record<string, string> = {
  'ERR:NO_ACCOUNT': 'There is no account with this ID number.',
  'ERR:TOO_SOON': 'Please wait a minute before asking for another code.',
  'ERR:TOO_MANY': 'Too many codes today. Please try again tomorrow or contact us.',
  'ERR:BUSY': 'Too many tries in a short time. Please wait an hour and try again.',
};

/** Sends a reset code by SMS. Returns the phone number with most of it hidden. */
export async function requestPasswordReset(nationalId: string): Promise<string> {
  const { data, error } = await supabase.rpc('request_password_reset', {
    p_national_id: normalizeNationalId(nationalId),
  });
  if (error) throw error;
  const result = data as string;
  if (result.startsWith('ERR:')) {
    throw { hint: REQUEST_REASONS[result] ?? 'We couldn’t send a code. Please try again.' };
  }
  return result;
}

const RESET_REASONS: Record<string, string> = {
  NO_ACCOUNT: 'There is no account with this ID number.',
  WEAK_PASSWORD: 'Your new password needs at least 8 characters, with a letter and a number.',
  CODE_EXPIRED: 'This code has expired. Go back and ask for a new one.',
  CODE_LOCKED: 'Too many wrong tries. Go back and ask for a new code.',
  WRONG_CODE: 'That code is not right. Check the SMS and try again.',
  BUSY: 'Too many tries in a short time. Please wait an hour and try again.',
};

export async function resetPasswordWithCode(nationalId: string, code: string, newPassword: string): Promise<void> {
  const { data, error } = await supabase.rpc('reset_password_with_code', {
    p_national_id: normalizeNationalId(nationalId),
    p_code: code.trim(),
    p_new_password: newPassword,
  });
  if (error) throw error;
  if (data !== 'OK') throw { hint: RESET_REASONS[data as string] ?? 'We couldn’t change your password. Please try again.' };
}
