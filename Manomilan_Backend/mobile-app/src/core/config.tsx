import { useUiText } from "./uiText";
import { clearPermissions, restorePermissions, savePermissions } from "./permissionCache";
import Constants from "expo-constants";
import { Image, Linking } from "react-native";
import { Ionicons } from "@expo/vector-icons";
export function older(version?: string) {
    if (!version) return false;
    const current = (Constants.expoConfig?.version ?? "1.0.0")
        .split(".")
        .map(Number);
    const target = version.split(".").map(Number);
    for (let i = 0; i < 3; i++) {
        const n = target[i] ?? 0;
        if (n !== current[i]) return n > current[i];
    }
    return false;
}
import { SafeAreaView } from "react-native-safe-area-context";
import { StatusBar } from "expo-status-bar";
import { ScrollView } from "react-native";
import React from "react";
import { useTranslation } from "react-i18next";
import {
    AccessibilityInfo,
    ActivityIndicator,
    Animated,
    Alert,
    AppState,
    Pressable,
    Text,
    View,
} from "react-native";
import { useQueryClient } from "@tanstack/react-query";
import { api, ApiError } from "./api";
import { useSession } from "./session";
type Item = {
    tab?: boolean;
    label: string;
    order: number;
    icon?: string;
    nav?: boolean;
    description?: string;
    placeholder?: string;
    help?: string;
    required?: boolean;
    editable?: boolean;
    public?: boolean;
    input?: string;
    options?: string;
    default?: string;
    max?: number;
};
export type Program = {
    multiple?: boolean;
    successEffect?: "balloons" | "confetti" | "hearts" | "fireworks" | "none";
    id: string;
    blocks?: string[];
    screenName?: string;
    order?: number;
    description?: string;
    title: string;
    kind: string;
    registration?: string;
    placement: string;
    fingerprint: string;
    body?: string;
    image?: string;
    images?: string[];
    video?: string;
    document?: string;
    link?: string;
    button?: string;
    icon?: string;
    severity?: string;
    read: boolean;
    ack?: boolean;
    acknowledged: boolean;
    dismissible?: boolean;
    eventDate?: string;
    venue?: string;
    opens?: string;
    closes?: string;
    event?: {
        type: "melava" | "workshop";
        id: number;
        title?: string;
        description?: string | null;
        start_date?: string | null;
        end_date?: string | null;
        fee?: number | null;
        currency?: string | null;
        registered?: boolean;
        payment_status?: string | null;
    };
    amount?: number;
    gateway?: string;
    terms?: string;
    paymentLink?: string;
    open?: boolean;
    poll?: boolean;
    response?: {
        id: number;
        status: string;
        remarks?: string;
        verified_at?: string;
    };
    editable?: boolean;
    success?: string;
    submitLabel?: string;
    fields: ProgramField[];
};
export type ProgramField = {
    maxMB?: number;
    minDate?: string;
    maxDate?: string;
    min?: number;
    max?: number;
    id: string;
    label: string;
    type: string;
    visible?: boolean;
    required?: boolean;
    step?: number;
    default?: string;
    placeholder?: string;
    options?: string;
    when?: string;
    equals?: string;
};
type Config = {
    matchingNeedsProfile?: boolean;
    ackRequired?: boolean;
    entries?: Program[];
    policy?: {
        photoPrompt?: boolean;
        photoDismiss?: boolean;
        photoReminder?: "launch" | "daily" | "weekly";
        photoMain?: boolean;
        photoFull?: boolean;
        photoHalf?: boolean;
        photoExtra?: boolean;
        photoLimit?: number;
        photoTitle?: string;
        photoDescription?: string;
        successTitle?: string;
        successDescription?: string;
        successButton?: string;
        successEffect?:
            "balloons" | "confetti" | "hearts" | "fireworks" | "none";
        melavaSuccess?: string;
        paymentSuccess?: string;
        pushSuccess?: string;
        minVersion?: string;
        latestVersion?: string;
        updateUrl?: string;
        login?: boolean;
        font?: string;
    };
    restriction?: string;
    refresh?: (completed?: string) => void;
    reload?: () => Promise<Config | undefined>;
    navigation: { tabs: string[]; menu: string[]; quick: string[] };
    items: Record<string, Item>;
    theme: Record<string, any>;
    version: string;
    blocked: boolean;
};
const Context = React.createContext<Config>({
    navigation: { tabs: [], menu: [], quick: [] },
    items: {},
    theme: {},
    version: "",
    blocked: false,
});
export function useConfig() {
    const data = React.useContext(Context);
    const can = (key: string) => !!data.items[key];
    const nav = (key: string) => can(key) && data.items[key].nav !== false;
    const order = (key: string) => data.items[key]?.order ?? 9999;
    const field = (key: string) =>
        can("field." + key) && data.items["field." + key].public !== false;
    return { ...data, entries: data.entries ?? [], can, nav, order, field };
}
export function Guard({
    access,
    navigation = false,
    children,
}: {
    access: string;
    navigation?: boolean;
    children: React.ReactNode;
}) {
    const config = useConfig();
    return (navigation ? config.nav(access) : config.can(access)) ? (
        <>{children}</>
    ) : null;
}
export function AppConfigProvider({ children }: React.PropsWithChildren) {
    const ui = useUiText();
    const { session, ready, passwordChangeRequired, signOut } = useSession();
    const { t } = useTranslation();
    const cache = useQueryClient();
    const token = passwordChangeRequired ? undefined : session?.token;
    const [snapshot, set] = React.useState<{ token?: string; data: Config }>();
    const [failure, fail] = React.useState(false);
    const [attempt, retry] = React.useReducer((n) => n + 1, 0);
    const [retrying, setRetrying] = React.useState(false);
    const [failureMessage, setFailureMessage] = React.useState("Connection help");
    const reloadRef = React.useRef<(() => Promise<Config | undefined>) | null>(
        null,
    );
    React.useEffect(() => {
        if (!ready) return;
        let disposed = false,
            run = 0,
            request: AbortController | undefined,
            timer: ReturnType<typeof setTimeout> | undefined;
        let previous: Config | undefined,
            backoff = 1000;
        let pending: Promise<Config | undefined> | undefined;
        let active = AppState.currentState !== "background";
        const stop = () => {
            pending = undefined;
            run++;
            request?.abort();
            clearTimeout(timer);
        };
        const apply = (next: Config) => {
            if (previous?.version === next.version) {
                if (
                    previous &&
                    JSON.stringify(previous) !== JSON.stringify(next)
                ) {
                    previous = next;
                    set({ token, data: next });
                }
                return;
            }
            {
                const revoked =
                    previous &&
                    Object.keys(previous.items).filter((k) => !next.items[k]);
                const privacy =
                    previous &&
                    Object.keys({
                        ...previous.items,
                        ...next.items,
                    }).some(
                        (k) =>
                            /^(field\.|pref\.|detail\.|photos|profile.verification|index\.)/.test(
                                k,
                            ) &&
                            (!previous?.items[k] !== !next.items[k] ||
                                previous?.items[k]?.public !==
                                    next.items[k]?.public),
                    );
                if (
                    privacy ||
                    next.theme.maintenance ||
                    next.blocked ||
                    previous?.ackRequired !== next.ackRequired ||
                    previous?.restriction !== next.restriction
                ) {
                    void cache.cancelQueries();
                    void cache.resetQueries({
                        predicate: (q) =>
                            !["capabilities"].includes(String(q.queryKey[0])),
                    });
                }
                if (
                    revoked?.some(
                        (k) => previous?.items[k] && !k.includes("."),
                    ) &&
                    !next.theme.maintenance
                )
                    Alert.alert(
                        ui("Access updated"),
                        ui("Some options are no longer available for your account."),
                    );
                previous = next;
                set({ token, data: next });
            }
        };
        async function watch(current: number, check = false): Promise<Config | undefined> {
            if (disposed || run !== current) return;
            request = new AbortController();
            try {
                const path = token ? "config" : "public-config";
                const result = await api(
                    path +
                        (previous && !check
                            ? "?since=" + previous.version
                            : ""),
                    "GET",
                    undefined,
                    request.signal,
                );
                if (disposed || run !== current) return;
                if (result.data) {
                    if (token && previous?.version !== result.data.version) savePermissions(token, result.data);
                    apply(result.data);
                }
                fail(false);
                setRetrying(false);
                backoff = 1000;
                timer = setTimeout(
                    () => result.sync ? refresh() : watch(current),
                    result.sync ? 0 : __DEV__ ? 15000 : 150,
                );
                return result.data;
            } catch (e) {
                if (disposed || run !== current) return;
                if (
                    !previous ||
                    (e instanceof ApiError && [401, 403].includes(e.status))
                ) {
                    if (token && e instanceof ApiError && [401,403].includes(e.status)) {
                        void clearPermissions();
                        previous = undefined;
                        set(undefined);
                        void cache.cancelQueries();
                        cache.clear();
                    }
                    fail(true);
                    setRetrying(false);
                    setFailureMessage(
                        e instanceof ApiError && e.status === 429
                            ? "Server busy"
                            : e instanceof ApiError && e.status >= 500
                              ? "Server unavailable"
                              : e instanceof ApiError && e.status === 404
                                ? "Check API address"
                                : "Connection help",
                    );
                }
                timer = setTimeout(() => watch(current, true), backoff);
                backoff = Math.min(backoff * 2, 20000);
            }
        }
        function refresh(): Promise<Config | undefined> {
            if (pending) return pending;
            stop();
            const current = run;
            pending = watch(current, true).finally(() => {
                if (current === run) pending = undefined;
            });
            return pending;
        }
        reloadRef.current = refresh;
        const sub = AppState.addEventListener("change", state => {
            if (active === (state === "active")) return;
            active = state === "active";
            if (active) void refresh();
            else stop();
        });
        const initial = run;
        void (async () => {
            const restored = token ? await restorePermissions(token) : undefined;
            if (disposed || run !== initial) return;
            if (restored) {
                previous = restored;
                set({token, data: restored});
                fail(false);
            }
            if (active) void refresh();
        })();
        return () => {
            disposed = true;
            reloadRef.current = null;
            stop();
            sub.remove();
        };
    }, [token, ready, attempt, cache]);
    const data = snapshot?.token === token ? snapshot?.data : undefined;
    const outdated = older(data?.policy?.minVersion);
    const updateOpacity = React.useRef(new Animated.Value(0)).current;
    const updateOffset = React.useRef(new Animated.Value(12)).current;
    const logoScale = React.useRef(new Animated.Value(0.78)).current;
    const logoFloat = React.useRef(new Animated.Value(0)).current;
    const haloScale = React.useRef(new Animated.Value(0.94)).current;
    const haloOpacity = React.useRef(new Animated.Value(0.42)).current;
    const badgeScale = React.useRef(new Animated.Value(1)).current;
    React.useEffect(() => {
        if (!outdated) return;
        let active = true;
        let entrance: Animated.CompositeAnimation | undefined;
        let pulse: Animated.CompositeAnimation | undefined;
        let halo: Animated.CompositeAnimation | undefined;
        let float: Animated.CompositeAnimation | undefined;
        const animate = async () => {
            const reduceMotion = await AccessibilityInfo.isReduceMotionEnabled();
            if (!active) return;
            if (reduceMotion) {
                updateOpacity.setValue(1);
                updateOffset.setValue(0);
                logoScale.setValue(1);
                logoFloat.setValue(0);
                haloScale.setValue(1);
                haloOpacity.setValue(0);
                return;
            }
            updateOpacity.setValue(0);
            updateOffset.setValue(12);
            logoScale.setValue(0.78);
            logoFloat.setValue(0);
            haloScale.setValue(0.94);
            haloOpacity.setValue(0.42);
            entrance = Animated.parallel([
                Animated.timing(updateOpacity, {
                    toValue: 1,
                    duration: 360,
                    useNativeDriver: true,
                }),
                Animated.spring(updateOffset, {
                    toValue: 0,
                    damping: 16,
                    stiffness: 150,
                    useNativeDriver: true,
                }),
                Animated.spring(logoScale, {
                    toValue: 1,
                    damping: 10,
                    stiffness: 150,
                    useNativeDriver: true,
                }),
            ]);
            entrance.start();
            pulse = Animated.loop(
                Animated.sequence([
                    Animated.timing(badgeScale, {
                        toValue: 1.08,
                        duration: 850,
                        useNativeDriver: true,
                    }),
                    Animated.timing(badgeScale, {
                        toValue: 1,
                        duration: 850,
                        useNativeDriver: true,
                    }),
                ]),
            );
            pulse.start();
            halo = Animated.loop(
                Animated.sequence([
                    Animated.parallel([
                        Animated.timing(haloScale, {
                            toValue: 1.12,
                            duration: 1100,
                            useNativeDriver: true,
                        }),
                        Animated.timing(haloOpacity, {
                            toValue: 0.08,
                            duration: 1100,
                            useNativeDriver: true,
                        }),
                    ]),
                    Animated.parallel([
                        Animated.timing(haloScale, {
                            toValue: 0.94,
                            duration: 1100,
                            useNativeDriver: true,
                        }),
                        Animated.timing(haloOpacity, {
                            toValue: 0.42,
                            duration: 1100,
                            useNativeDriver: true,
                        }),
                    ]),
                ]),
            );
            halo.start();
            float = Animated.loop(
                Animated.sequence([
                    Animated.timing(logoFloat, {
                        toValue: -4,
                        duration: 1100,
                        useNativeDriver: true,
                    }),
                    Animated.timing(logoFloat, {
                        toValue: 0,
                        duration: 1100,
                        useNativeDriver: true,
                    }),
                ]),
            );
            float.start();
        };
        void animate();
        return () => {
            active = false;
            entrance?.stop();
            pulse?.stop();
            halo?.stop();
            float?.stop();
        };
    }, [
        outdated,
        updateOpacity,
        updateOffset,
        logoScale,
        logoFloat,
        haloScale,
        haloOpacity,
        badgeScale,
    ]);
    if (!ready || (!data && !failure))
        return (
            <View
                style={{
                    flex: 1,
                    backgroundColor: "#65092e",
                    justifyContent: "center",
                }}
            >
                <StatusBar style="light" />
                <ActivityIndicator color="white" />
            </View>
        );
    if (outdated || data?.restriction) {
        return (
            <SafeAreaView style={{ flex: 1, backgroundColor: "#fff8f5" }}>
                <ScrollView
                    contentContainerStyle={{
                        padding: 24,
                        gap: 18,
                        flexGrow: 1,
                        justifyContent: "center",
                    }}
                >
                    {outdated ? (
                        <Animated.View
                            style={{
                                alignItems: "center",
                                alignSelf: "center",
                                gap: 14,
                                maxWidth: 360,
                                opacity: updateOpacity,
                                transform: [{ translateY: updateOffset }],
                                width: "100%",
                            }}
                        >
                            <View
                                style={{
                                    alignItems: "center",
                                    height: 132,
                                    justifyContent: "center",
                                    width: 132,
                                }}
                            >
                                <Animated.View
                                    style={{
                                        borderColor: "#d81b60",
                                        borderRadius: 38,
                                        borderWidth: 2,
                                        height: 116,
                                        opacity: haloOpacity,
                                        position: "absolute",
                                        transform: [{ scale: haloScale }],
                                        width: 116,
                                    }}
                                />
                                <Animated.View
                                style={{
                                    alignItems: "center",
                                    backgroundColor: "#ffffff",
                                    borderColor: "#f0dce5",
                                    borderRadius: 28,
                                    borderWidth: 1,
                                    height: 108,
                                    justifyContent: "center",
                                    shadowColor: "#920044",
                                    shadowOffset: { width: 0, height: 8 },
                                    shadowOpacity: 0.12,
                                    shadowRadius: 16,
                                    transform: [
                                        { scale: logoScale },
                                        { translateY: logoFloat },
                                    ],
                                    width: 108,
                                }}
                            >
                                <Image
                                    source={require("../../assets/logo.png")}
                                    resizeMode="contain"
                                    style={{ height: 78, width: 78 }}
                                />
                                <Animated.View
                                    style={{
                                        alignItems: "center",
                                        backgroundColor: "#920044",
                                        borderColor: "#fff8f5",
                                        borderRadius: 18,
                                        borderWidth: 3,
                                        bottom: -7,
                                        height: 38,
                                        justifyContent: "center",
                                        position: "absolute",
                                        right: -7,
                                        transform: [{ scale: badgeScale }],
                                        width: 38,
                                    }}
                                >
                                    <Ionicons
                                        name="cloud-download-outline"
                                        size={20}
                                        color="#ffffff"
                                    />
                                </Animated.View>
                                </Animated.View>
                            </View>
                            <Text
                                style={{
                                    color: "#50052c",
                                    fontSize: 24,
                                    fontWeight: "700",
                                    textAlign: "center",
                                }}
                            >
                                {ui("Update required")}</Text>
                            <Text
                                style={{
                                    color: "#75636b",
                                    fontSize: 15,
                                    lineHeight: 22,
                                    textAlign: "center",
                                }}
                            >
                                {ui("Please update Aaryans Manomilan to continue using the app.")}</Text>
                            <Pressable
                                accessibilityRole="button"
                                onPress={() =>
                                    void Linking.openURL(data!.policy!.updateUrl!)
                                }
                                style={{
                                    alignItems: "center",
                                    backgroundColor: "#920044",
                                    borderRadius: 14,
                                    flexDirection: "row",
                                    gap: 9,
                                    justifyContent: "center",
                                    marginTop: 4,
                                    minHeight: 50,
                                    paddingHorizontal: 24,
                                    width: "100%",
                                }}
                            >
                                <Ionicons
                                    name="download-outline"
                                    size={20}
                                    color="#ffffff"
                                />
                                <Text
                                    style={{
                                        color: "#ffffff",
                                        fontSize: 15,
                                        fontWeight: "700",
                                    }}
                                >
                                    {ui("Update application")}</Text>
                            </Pressable>
                        </Animated.View>
                    ) : (
                        <>
                            <Text style={{ fontSize: 22, color: "#880e4f" }}>
                                {data?.restriction}
                            </Text>
                            {data?.entries?.map((e) => (
                                <Text key={e.id}>
                                    {e.title}
                                    {"\n"}
                                    {e.body}
                                </Text>
                            ))}
                        </>
                    )}
                    {session && (
                        <Pressable
                            accessibilityRole="button"
                            onPress={() => void signOut()}
                            style={{
                                alignItems: "center",
                                alignSelf: "center",
                                backgroundColor: "#ffffff",
                                borderColor: "#eadce3",
                                borderRadius: 14,
                                borderWidth: 1,
                                flexDirection: "row",
                                gap: 8,
                                justifyContent: "center",
                                minHeight: 44,
                                paddingHorizontal: 18,
                            }}
                        >
                            <Ionicons
                                name="log-out-outline"
                                size={18}
                                color="#920044"
                            />
                            <Text
                                style={{
                                    color: "#65092e",
                                    fontSize: 14,
                                    fontWeight: "600",
                                }}
                            >
                                {ui("Log out")}</Text>
                        </Pressable>
                    )}
                </ScrollView>
            </SafeAreaView>
        );
    }
    if (data?.theme.maintenance && !failure) {
        const message = String(data.theme.message ?? "").trim();
        const phone = String(data.theme.whatsapp ?? "").replace(/\D/g, "");
        const email = String(data.theme.email ?? "").trim();
        const support = [
            { icon: "logo-whatsapp", label: `WhatsApp  +${phone}`, url: phone && `https://wa.me/${phone}` },
            { icon: "mail-outline", label: email, url: email && `mailto:${email}` },
        ] as const;
        return (
            <SafeAreaView style={{ flex: 1, backgroundColor: "#fff8f5" }}>
                <StatusBar style="dark" />
                <ScrollView contentContainerStyle={{ flexGrow: 1, justifyContent: "center", alignItems: "center", padding: 22 }}>
                    <View style={{ width: "100%", maxWidth: 420, alignItems: "center", gap: 16 }}>
                        <Text style={{ color: "#920044", fontSize: 17, fontWeight: "700", textAlign: "center" }}>
                            {data.theme.name || "Manomilan"}
                        </Text>
                        <View style={{ width: "100%", backgroundColor: "#fff", borderRadius: 26, borderWidth: 1, borderColor: "#f3dfe6", padding: 24, alignItems: "center", gap: 14 }}>
                            <Image
                                source={require("../../assets/logo.png")}
                                accessibilityLabel="Aaryans Manomilan"
                                resizeMode="contain"
                                style={{ width: 104, height: 104 }}
                            />
                            <Text accessibilityRole="header" style={{ fontSize: 26, fontWeight: "700", color: "#42162c", textAlign: "center" }}>
                                {ui("We'll be back soon")}
                            </Text>
                            <Text style={{ color: "#69555f", fontSize: 16, lineHeight: 24, textAlign: "center" }}>
                                {message || ui("We're making a few improvements to Manomilan. The app will reopen automatically when we're done.")}
                            </Text>
                            <Pressable
                                accessibilityRole="button"
                                accessibilityState={{ busy: retrying, disabled: retrying }}
                                disabled={retrying}
                                onPress={async () => {
                                    setRetrying(true);
                                    try {
                                        await reloadRef.current?.();
                                    } finally {
                                        setRetrying(false);
                                    }
                                }}
                                style={({ pressed }) => ({
                                    width: "100%", minHeight: 52, borderRadius: 15, backgroundColor: "#920044",
                                    alignItems: "center", justifyContent: "center", flexDirection: "row",
                                    gap: 9, marginTop: 8, opacity: pressed || retrying ? 0.75 : 1,
                                })}
                            >
                                {retrying ? <ActivityIndicator color="#fff" /> : <Ionicons name="refresh-outline" size={20} color="#fff" />}
                                <Text style={{ color: "#fff", fontSize: 16, fontWeight: "700", flexShrink: 1 }}>
                                    {retrying ? t("Checking connection") : ui("Try again")}
                                </Text>
                            </Pressable>
                            {!!(phone || email) && (
                                <View style={{ width: "100%", alignItems: "center", borderTopWidth: 1, borderColor: "#f3e6eb", paddingTop: 16 }}>
                                    <Text style={{ color: "#69555f", fontSize: 14 }}>{t("Contact support")}</Text>
                                    <View style={{ width: "100%", alignItems: "center" }}>
                                        {support.map(({ icon, label, url }) => url ? (
                                            <Pressable
                                                key={icon}
                                                accessibilityRole="link"
                                                onPress={() => Linking.openURL(url).catch(() => Alert.alert(t("Contact support"), icon === "logo-whatsapp" ? phone : email))}
                                                style={{ minHeight: 46, flexDirection: "row", gap: 6, alignItems: "center", paddingHorizontal: 10 }}
                                            >
                                                <Ionicons name={icon} size={18} color="#920044" />
                                                <Text style={{ color: "#920044", fontWeight: "600", flexShrink: 1 }}>{label}</Text>
                                            </Pressable>
                                        ) : null)}
                                    </View>
                                </View>
                            )}
                        </View>
                        {session && (
                            <Pressable accessibilityRole="button" onPress={() => void signOut()} style={{ padding: 14 }}>
                                <Text style={{ color: "#920044", fontWeight: "600" }}>{ui("Logout")}</Text>
                            </Pressable>
                        )}
                    </View>
                </ScrollView>
            </SafeAreaView>
        );
    }
    if (
        !data ||
        failure ||
        data.blocked ||
        (session &&
            !passwordChangeRequired &&
            !Object.values(data.items).some((item) => item.tab))
    ) {
        return (
            <SafeAreaView style={{ flex: 1, backgroundColor: "#fff8f5" }}>
                <StatusBar style="dark" />
                <ScrollView
                    contentContainerStyle={{
                        flexGrow: 1,
                        justifyContent: "center",
                        alignItems: "center",
                        padding: 24,
                    }}
                >
                    {failure && (
                        <View
                            style={{
                                alignItems: "center",
                                backgroundColor: "#ffffff",
                                borderColor: "#f0dce5",
                                borderRadius: 28,
                                borderWidth: 1,
                                gap: 18,
                                maxWidth: 420,
                                padding: 28,
                                shadowColor: "#65092e",
                                shadowOffset: { width: 0, height: 8 },
                                shadowOpacity: 0.08,
                                shadowRadius: 20,
                                width: "100%",
                            }}
                        >
                            <View
                                style={{
                                    alignItems: "center",
                                    backgroundColor: "#fff0f4",
                                    borderRadius: 36,
                                    height: 72,
                                    justifyContent: "center",
                                    width: 72,
                                }}
                            >
                                <Ionicons
                                    name="cloud-offline-outline"
                                    size={34}
                                    color="#920044"
                                />
                            </View>
                            <Text
                                accessibilityRole="header"
                                style={{
                                    color: "#50052c",
                                    fontSize: 23,
                                    fontWeight: "700",
                                    textAlign: "center",
                                }}
                            >
                                {t("Connection problem")}
                            </Text>
                            <Text
                                style={{
                                    color: "#75636b",
                                    fontSize: 15,
                                    lineHeight: 23,
                                    textAlign: "center",
                                }}
                            >
                                {t(failureMessage)}
                            </Text>
                            <View
                                style={{
                                    alignSelf: "stretch",
                                    backgroundColor: "#fff8f5",
                                    borderRadius: 16,
                                    flexDirection: "row",
                                    gap: 10,
                                    padding: 14,
                                }}
                            >
                                <Ionicons
                                    name="information-circle-outline"
                                    size={20}
                                    color="#920044"
                                />
                                <Text
                                    style={{
                                        color: "#75636b",
                                        flex: 1,
                                        fontSize: 13,
                                        lineHeight: 19,
                                    }}
                                >
                                    {t("Connection help")}
                                </Text>
                            </View>
                            <Pressable
                                accessibilityRole="button"
                                accessibilityState={{ busy: retrying }}
                                disabled={retrying}
                                onPress={() => {
                                    setRetrying(true);
                                    retry();
                                }}
                                style={{
                                    alignItems: "center",
                                    alignSelf: "stretch",
                                    backgroundColor: "#920044",
                                    borderRadius: 14,
                                    flexDirection: "row",
                                    gap: 9,
                                    justifyContent: "center",
                                    minHeight: 50,
                                    opacity: retrying ? 0.75 : 1,
                                }}
                            >
                                {retrying ? (
                                    <ActivityIndicator color="#ffffff" />
                                ) : (
                                    <Ionicons
                                        name="refresh-outline"
                                        size={20}
                                        color="#ffffff"
                                    />
                                )}
                                <Text
                                    style={{
                                        color: "#ffffff",
                                        fontSize: 15,
                                        fontWeight: "700",
                                    }}
                                >
                                    {t(retrying ? "Checking connection" : "Retry")}
                                </Text>
                            </Pressable>
                        </View>
                    )}
                    {!failure && (
                        <Text style={{ fontSize: 20, color: "#880e4f" }}>
                            {ui("No screens are available for this account.")}
                        </Text>
                    )}
                    {session && (
                        <Pressable onPress={() => void signOut()}>
                            <Text>{ui("Logout")}</Text>
                        </Pressable>
                    )}
                </ScrollView>
            </SafeAreaView>
        );
    }
    return (
        <Context.Provider
            value={{
                ...data,
                refresh: (completed) => {
                    if (completed)
                        set((old) =>
                            old?.token === token && old
                                ? {
                                      ...old,
                                      data: {
                                          ...old.data,
                                          entries: old.data.entries?.filter(
                                              (e) => e.id !== completed,
                                          ),
                                      },
                                  }
                                : old,
                        );
                    retry();
                },
                reload: () =>
                    reloadRef.current?.() ?? Promise.resolve(undefined),
            }}
        >
            {children}
        </Context.Provider>
    );
}
