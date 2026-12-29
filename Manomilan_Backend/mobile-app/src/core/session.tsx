import React, { createContext, useContext, useEffect, useState } from "react";
import * as SecureStore from "expo-secure-store";
import { useQueryClient } from "@tanstack/react-query";
import { configureSession, request } from "./api";
import { AppState } from "react-native";
import { clearPermissions } from "./permissionCache";
import i18n from "./i18n";
type Session = {
    token: string;
    user: {
        id: number;
        name: string;
        portal: string;
        is_password_changed: boolean;
    };
    expires_at: number;
};
const Context = createContext<{
    session: Session | null;
    ready: boolean;
    onboarding: boolean;
    passwordChangeRequired: boolean;
    completePasswordChange: () => Promise<void>;
    finishOnboarding: () => Promise<void>;
    signIn: (data: Session) => Promise<void>;
    signOut: () => Promise<void>;
}>(null!);
export function SessionProvider({ children }: React.PropsWithChildren) {
    const [session, setSession] = useState<Session | null>(null);
    const [ready, setReady] = useState(false);
    const [onboarding, setOnboarding] = useState(true);
    const [serverRequiresPasswordChange, setServerRequiresPasswordChange] = useState(false);
    const cache = useQueryClient();
    const clear = async () => {
        configureSession(null);
        setSession(null);
        setServerRequiresPasswordChange(false);
        await cache.cancelQueries();
        cache.clear();
        await Promise.all([clearPermissions(), SecureStore.deleteItemAsync("session")]);
    };
    useEffect(() => {
        configureSession(null, () => { void clear(); }, () => setServerRequiresPasswordChange(true));
        Promise.all([
            SecureStore.getItemAsync("session"),
            SecureStore.getItemAsync("onboarding"),
            SecureStore.getItemAsync("language"),
        ])
            .then(([saved, seen, language]) => {
                setOnboarding(!seen);
                if (language) void i18n.changeLanguage(language);
                if (saved) {
                    const value: Session = JSON.parse(saved);
                    if (value.expires_at * 1000 > Date.now()) {
                        configureSession(value.token);
                        setSession(value);
                    } else void SecureStore.deleteItemAsync("session");
                }
            })
            .catch(() => {
                void clear();
            })
            .finally(() => setReady(true));
    }, []);
    useEffect(() => {
        if (!session) return;
        const checkExpiry = () => {
            if (session.expires_at * 1000 <= Date.now()) void clear();
        };
        const timer = setInterval(checkExpiry, 30000);
        const subscription = AppState.addEventListener("change", (state) => {
            if (state === "active") checkExpiry();
        });
        return () => {
            clearInterval(timer);
            subscription.remove();
        };
    }, [session]);
    return (
        <Context.Provider
            value={{
                session,
                ready,
                onboarding,
                passwordChangeRequired: !!session && (serverRequiresPasswordChange || !session.user.is_password_changed),
                completePasswordChange: async () => {
                    if (!session) return;
                    const updated = { ...session, user: { ...session.user, is_password_changed: true } };
                    await SecureStore.setItemAsync('session', JSON.stringify(updated));
                    await cache.cancelQueries();
                    cache.clear();
                    setSession(updated);
                    setServerRequiresPasswordChange(false);
                },
                finishOnboarding: async () => {
                    await SecureStore.setItemAsync("onboarding", "1");
                    setOnboarding(false);
                },
                signIn: async (data) => {
                    if (data.user.portal !== "candidate")
                        throw new Error("Please use a Bride or Groom account.");
                    const value = {
                        token: data.token,
                        expires_at: data.expires_at,
                        user: {
                            id: data.user.id,
                            name: data.user.name,
                            portal: data.user.portal,
                            is_password_changed: data.user.is_password_changed,
                        },
                    };
                    await clearPermissions();
                    await SecureStore.setItemAsync(
                        "session",
                        JSON.stringify(value),
                    );
                    cache.clear();
                    configureSession(value.token);
                    setServerRequiresPasswordChange(false);
                    setSession(value);
                },
                signOut: async () => {
                    const pushToken=await SecureStore.getItemAsync('pushToken');
                    if(pushToken){
                        await request('v1/mobile/device','DELETE',{token:pushToken}).catch(()=>{});
                        await SecureStore.deleteItemAsync('pushToken');
                    }
                    await request("logout", "POST");
                    await clear();
                },
            }}
        >
            {children}
        </Context.Provider>
    );
}
export const useSession = () => useContext(Context);
