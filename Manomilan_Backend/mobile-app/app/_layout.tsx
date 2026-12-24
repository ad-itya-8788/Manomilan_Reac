import React from 'react';
import { Stack } from 'expo-router';
import { QueryClient, QueryClientProvider, focusManager } from '@tanstack/react-query';
import { AppState } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { SessionProvider, useSession } from '../src/core/session';
import { ApiError } from '../src/core/api';
import { Skeleton, useTheme } from '../src/ui';
import '../src/core/i18n';
const client = new QueryClient({ defaultOptions: { queries: { staleTime: 60000, gcTime: 300000, retry: (count, error) => count < 1 && (!(error instanceof ApiError) || error.status >= 500) }, mutations: { retry: false } } });
focusManager.setEventListener(handle => { const sub = AppState.addEventListener('change', state => handle(state === 'active')); return () => sub.remove(); });
function Navigation() { const { ready, session, onboarding } = useSession(); const c = useTheme(); if (!ready) return <Skeleton/>; return <><StatusBar style={c.dark ? 'light' : 'dark'}/><Stack screenOptions={{ headerStyle: { backgroundColor: c.bg }, headerTintColor: c.ink, headerShadowVisible: false, contentStyle: { backgroundColor: c.bg }, headerBackTitle: 'Back' }}><Stack.Protected guard={onboarding}><Stack.Screen name="onboarding" options={{ headerShown: false }}/></Stack.Protected><Stack.Protected guard={!onboarding && !session}><Stack.Screen name="login" options={{ title: 'Welcome' }}/><Stack.Screen name="register" options={{ title: 'Create an account' }}/></Stack.Protected><Stack.Protected guard={!onboarding && !!session}><Stack.Screen name="(tabs)" options={{ headerShown: false }}/><Stack.Screen name="match/[id]" options={{ title: 'Your connection' }}/><Stack.Screen name="edit-profile" options={{ title: 'Your story' }}/><Stack.Screen name="preferences" options={{ title: 'Partner preferences' }}/><Stack.Screen name="photos" options={{ title: 'Photographs' }}/><Stack.Screen name="notifications" options={{ title: 'Notifications' }}/><Stack.Screen name="shortlists" options={{ title: 'Shortlisted profiles' }}/><Stack.Screen name="settings" options={{ title: 'Settings' }}/><Stack.Screen name="safety" options={{ title: 'Support & safety' }}/><Stack.Screen name="password" options={{ title: 'Change password' }}/><Stack.Screen name="saved-searches" options={{ title: 'Saved searches' }}/></Stack.Protected></Stack></>; }
export default function Root() { return <SafeAreaProvider><QueryClientProvider client={client}><SessionProvider><Navigation/></SessionProvider></QueryClientProvider></SafeAreaProvider>; }
