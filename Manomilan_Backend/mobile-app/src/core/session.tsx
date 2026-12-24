import React, { createContext, useContext, useEffect, useState } from 'react';
import * as SecureStore from 'expo-secure-store';
import { useQueryClient } from '@tanstack/react-query';
import { api, configureSession, request } from './api';
import i18n from './i18n';
type Session = { token: string; user: { id: number; name: string; portal: string; is_password_changed: boolean }; expires_at: number };
const Context = createContext<{ session: Session | null; ready: boolean; onboarding: boolean; finishOnboarding: () => Promise<void>; signIn: (data: Session) => Promise<void>; signOut: () => Promise<void> }>(null!);
export function SessionProvider({ children }: React.PropsWithChildren) {
  const [session, setSession] = useState<Session | null>(null);
  const [ready, setReady] = useState(false);
  const [onboarding, setOnboarding] = useState(true);
  const cache = useQueryClient();
  const clear = async () => { configureSession(null); setSession(null); await cache.cancelQueries(); cache.clear(); await SecureStore.deleteItemAsync('session'); };
  useEffect(() => {
    configureSession(null, () => { void clear(); });
    Promise.all([SecureStore.getItemAsync('session'), SecureStore.getItemAsync('onboarding'), SecureStore.getItemAsync('language')]).then(([saved, seen, language]) => {
      setOnboarding(!seen); if (language) void i18n.changeLanguage(language);
      if (saved) { const value: Session = JSON.parse(saved); if (value.expires_at * 1000 > Date.now()) { configureSession(value.token); setSession(value); } else void SecureStore.deleteItemAsync('session'); }
    }).catch(() => { void clear(); }).finally(() => setReady(true));
  }, []);
  useEffect(() => { if (!session) return; const timer = setTimeout(() => { void clear(); }, Math.min(2147483647, Math.max(0, session.expires_at * 1000 - Date.now()))); return () => clearTimeout(timer); }, [session]);
  return <Context.Provider value={{ session, ready, onboarding, finishOnboarding: async () => { await SecureStore.setItemAsync('onboarding', '1'); setOnboarding(false); }, signIn: async data => {
    if (data.user.portal !== 'candidate') throw new Error('Please use a Bride or Groom account.');
    const value = { token: data.token, expires_at: data.expires_at, user: { id: data.user.id, name: data.user.name, portal: data.user.portal, is_password_changed: data.user.is_password_changed } };
    await SecureStore.setItemAsync('session', JSON.stringify(value)); cache.clear(); configureSession(value.token); setSession(value);
  }, signOut: async () => { await request('logout', 'POST'); await clear(); } }}>{children}</Context.Provider>;
}
export const useSession = () => useContext(Context);
