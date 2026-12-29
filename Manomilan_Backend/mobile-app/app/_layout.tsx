import { profileQueries } from "../src/features/matches/useProfileLike";
import MemberHeader from "../src/ui/MemberHeader";
import {ProgramProvider} from "../src/ui/Programs";
import { AppConfigProvider, useConfig } from "../src/core/config";
import { ThemeProvider, fonts } from "../src/ui/theme";
import { Logo } from "../src/ui";
import { LinearGradient } from "expo-linear-gradient";
import { useFonts } from "expo-font";
import { Poppins_400Regular } from "@expo-google-fonts/poppins/400Regular";
import { Poppins_600SemiBold } from "@expo-google-fonts/poppins/600SemiBold";
import React from "react";
import { Stack, usePathname } from "expo-router";
import {
    QueryClient,
    QueryClientProvider,
    focusManager,
} from "@tanstack/react-query";
import { AppState } from "react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { StatusBar } from "expo-status-bar";
import { SessionProvider, useSession } from "../src/core/session";
import { ApiError } from "../src/core/api";
import { Skeleton, useTheme } from "../src/ui";
import "../src/core/i18n";
const client = new QueryClient({
    defaultOptions: {
        queries: {
            staleTime: 60000,
            gcTime: 300000,
            retry: (count, error) =>
                count < 1 &&
                (!(error instanceof ApiError) || error.status >= 500),
        },
        mutations: { retry: false },
    },
});
for (const key of [...profileQueries, "profile", "preferences", "dashboard"]) {
    client.setQueryDefaults([key], { refetchOnWindowFocus: "always", refetchOnMount: "always" });
}
focusManager.setEventListener((handle) => {
    const sub = AppState.addEventListener("change", (state) =>
        handle(state === "active"),
    );
    return () => sub.remove();
});
function Navigation() {
    const { can, items } = useConfig();
    const { ready, session, onboarding, passwordChangeRequired } = useSession();
    const c = useTheme();
    const path = usePathname();
    const [red, green, blue] = c.bg
        .slice(1)
        .match(/../g)!
        .map((x: string) => parseInt(x, 16));
    const lightIcons =
        session && !passwordChangeRequired && !onboarding ? true : path === "/onboarding" || red * 299 + green * 587 + blue * 114 < 140000;
    const [loaded, error] = useFonts({
        Poppins_400Regular,
        Poppins_600SemiBold,
    });
    const [shown, setShown] = React.useState(false);
    React.useEffect(() => {
        const timer = setTimeout(() => setShown(true), 850);
        return () => clearTimeout(timer);
    }, []);
    if (!ready || (!loaded && !error) || !shown)
        return (
            <LinearGradient
                colors={["#430721", "#970e44", "#51091e"]}
                style={{ flex: 1, justifyContent: "center" }}
            >
                <StatusBar style="light" />
                <Logo />
            </LinearGradient>
        );
    return (
        <>
            <StatusBar style={lightIcons ? "light" : "dark"} />
            <Stack
                screenOptions={{
                    headerStyle: { backgroundColor: c.bg },
                    headerTintColor: c.ink,
                    headerTitleStyle: {
                        fontFamily: c.systemFont ? undefined : fonts.bold,
                        fontWeight: c.systemFont ? "600" : undefined,
                        fontSize: 17,
                    },
                    headerShadowVisible: false,
                    contentStyle: { backgroundColor: c.bg },
                    headerBackTitle: "Back",
                    header: session && !passwordChangeRequired && !onboarding
                        ? ({route, options}) => <MemberHeader name={route.name} title={options.title || route.name} back/>
                        : undefined,
                }}
            >
                <Stack.Protected guard={onboarding}>
                    <Stack.Screen
                        name="onboarding"
                        options={{ headerShown: false }}
                    />
                </Stack.Protected>
                <Stack.Protected guard={!onboarding && !session}>
                    <Stack.Screen
                        name="login"
                        options={{ headerShown: false }}
                    />
                    <Stack.Protected guard={can("register")}>
                        <Stack.Screen
                            name="register"
                            options={{ title: items["register"]?.label }}
                        />
                    </Stack.Protected>
                </Stack.Protected>
                <Stack.Protected
                    guard={!onboarding && !!session && !passwordChangeRequired}
                >
                    <Stack.Screen
                        name="(tabs)"
                        options={{ headerShown: false }}
                    />
                    <Stack.Protected guard={can("detail")}>
                        <Stack.Screen
                            name="match/[id]"
                            options={{ title: items.detail?.label || "Profile details" }}
                        />
                    </Stack.Protected>
                    <Stack.Protected guard={can("edit-profile")}>
                        <Stack.Screen
                            name="edit-profile"
                            options={{ title: items["edit-profile"]?.label }}
                        />
                    </Stack.Protected>
                    <Stack.Protected guard={can("preferences")}>
                        <Stack.Screen
                            name="preferences"
                            options={{ title: items["preferences"]?.label }}
                        />
                    </Stack.Protected>
                    <Stack.Protected guard={can("photos")}>
                        <Stack.Screen
                            name="photos"
                            options={{ title: items["photos"]?.label }}
                        />
                    </Stack.Protected>
                    <Stack.Protected guard={can("notifications")}>
                        <Stack.Screen
                            name="notifications"
                            options={{ title: items["notifications"]?.label }}
                        />
                    </Stack.Protected>
                    <Stack.Protected guard={can("shortlists")}>
                        <Stack.Screen
                            name="shortlists"
                            options={{ title: items["shortlists"]?.label }}
                        />
                    </Stack.Protected>
                    <Stack.Protected guard={can("settings")}>
                        <Stack.Screen
                            name="settings"
                            options={{ title: items["settings"]?.label }}
                        />
                    </Stack.Protected>
                    <Stack.Protected guard={can("safety")}>
                        <Stack.Screen
                            name="safety"
                            options={{ title: items["safety"]?.label }}
                        />
                    </Stack.Protected>
                    <Stack.Protected guard={can("saved-searches")}>
                        <Stack.Screen
                            name="saved-searches"
                            options={{ title: items["saved-searches"]?.label }}
                        />
                    </Stack.Protected>
                    <Stack.Protected guard={can("recently-viewed")}>
                        <Stack.Screen
                            name="recently-viewed"
                            options={{ title: items["recently-viewed"]?.label }}
                        />
                    </Stack.Protected>
                    <Stack.Protected guard={can("event-payments")}>
                        <Stack.Screen
                            name="event-payments"
                            options={{ title: items["event-payments"]?.label }}
                        />
                    </Stack.Protected>
                </Stack.Protected>
                <Stack.Protected
                    guard={
                        !onboarding &&
                        !!session &&
                        (passwordChangeRequired || can("password"))
                    }
                >
                    <Stack.Screen
                        name="password"
                        options={{
                            title: passwordChangeRequired
                                ? "Set your password"
                                : "Change password",
                            headerBackVisible: !passwordChangeRequired,
                            gestureEnabled: !passwordChangeRequired,
                        }}
                    />
                </Stack.Protected>
            </Stack>
        </>
    );
}
export default function Root() {
    return (
        <SafeAreaProvider>
            <QueryClientProvider client={client}>
                <SessionProvider>
                    <AppConfigProvider>
                        <ThemeProvider>
                            <ProgramProvider><Navigation /></ProgramProvider>
                        </ThemeProvider>
                    </AppConfigProvider>
                </SessionProvider>
            </QueryClientProvider>
        </SafeAreaProvider>
    );
}
