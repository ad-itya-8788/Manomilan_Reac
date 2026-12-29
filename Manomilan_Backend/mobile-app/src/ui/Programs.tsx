import { useUiText, uiText } from "../core/uiText";
import { router } from "expo-router";
import { useQueryClient } from "@tanstack/react-query";
import { useSession } from "../core/session";
import { FormLayout } from "./FormLayout";
import React from "react";
import {
    AccessibilityInfo,
    View,
    ScrollView,
    Modal,
    AppState,
    Linking,
    Pressable,
    Alert,
    Platform,
    Text,
    Animated,
    RefreshControl,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { LinearGradient } from "expo-linear-gradient";
import { Image } from "expo-image";
import { Ionicons } from "@expo/vector-icons";
import * as SecureStore from "expo-secure-store";
import Constants from "expo-constants";
import { Program, useConfig, older } from "../core/config";
import { api } from "../core/api";
import { Button, Label, Card, useTheme } from "./index";
import { fonts } from "./theme";
import { AnnouncementCarousel } from "../features/home/Announcements";
import AnimatedSuccessModal, { SuccessNotice } from "./AnimatedSuccessModal";
import ProgramForm from "./ProgramForm";

const PushSuccess = React.createContext(() => {});
const Context = React.createContext<(id: string) => void>(() => {});
export const useOpenProgram = () => React.useContext(Context);
const launch = (url: string, registration?: string) => {
    if (registration) {
        const [type, id] = registration.split(":");
        const base = process.env.EXPO_PUBLIC_API_URL?.replace(/\/api\/?$/, "");
        if (
            !base ||
            (!/^https:\/\//i.test(base) && !__DEV__) ||
            !/^(melava|workshop):[1-9]\d*$/.test(registration)
        )
            return;
        const path =
            type === "melava"
                ? "/melava-registration?campaign="
                : "/workshop-registration?workshop=";
        void Linking.openURL(base + path + id).catch(() =>
            Alert.alert(uiText("Unable to open registration.")),
        );
        return;
    }
    if (/^https:\/\//i.test(url))
        void Linking.openURL(url).catch(() =>
            Alert.alert(uiText("Unable to open this link.")),
        );
};
const UPCOMING_MELAVA = /^upcoming\s+melav(a|as)$/i;
function isUpcomingMelava(entry: Program) {
    if (!UPCOMING_MELAVA.test((entry.title || "").trim())) return false;
    return !(
        entry.body?.trim() ||
        entry.image ||
        entry.images?.length ||
        entry.video ||
        entry.document ||
        entry.link ||
        entry.registration ||
        entry.eventDate ||
        entry.venue ||
        entry.amount ||
        entry.event ||
        entry.terms ||
        entry.paymentLink ||
        entry.fields?.length ||
        entry.blocks?.length
    );
}
const MONTHS = [
    "Jan",
    "Feb",
    "Mar",
    "Apr",
    "May",
    "Jun",
    "Jul",
    "Aug",
    "Sep",
    "Oct",
    "Nov",
    "Dec",
];
const IST_OFFSET = 19800000;
function istNow() {
    return new Date(Date.now() + IST_OFFSET).toISOString();
}
function datePart(value?: string | null) {
    const match = /^(\d{4}-\d{2}-\d{2})/.exec(value || "");
    return match ? match[1] : "";
}
function formatDate(value?: string | null) {
    const match =
        /^(\d{4})-(\d{2})-(\d{2})(?:[T ](\d{2}):(\d{2}))?/.exec(value || "");
    if (!match) return "";
    let text = `${Number(match[3])} ${MONTHS[Number(match[2]) - 1]} ${match[1]}`;
    if (match[4] !== undefined) {
        const hour = Number(match[4]);
        text += ` · ${hour % 12 || 12}:${match[5]} ${hour >= 12 ? "PM" : "AM"}`;
    }
    return text;
}
function eventStart(entry: Program) {
    return datePart(entry.eventDate) || datePart(entry.event?.start_date);
}
function eventEnd(entry: Program) {
    return (
        datePart(entry.eventDate) ||
        datePart(entry.event?.end_date) ||
        datePart(entry.event?.start_date)
    );
}
function eventDateText(entry: Program) {
    if (entry.eventDate) return formatDate(entry.eventDate) || "To be announced";
    const start =
        datePart(entry.event?.start_date) || datePart(entry.eventDate);
    const end = datePart(entry.event?.end_date) || start;
    if (!start && !end) return "To be announced";
    if (start && end && start !== end)
        return `${formatDate(start)} – ${formatDate(end)}`;
    return formatDate(start || end) || "To be announced";
}
function eventFeeText(entry: Program) {
    const fee =
        typeof entry.amount === "number"
            ? entry.amount
            : typeof entry.event?.fee === "number"
              ? entry.event.fee
              : null;
    if (fee === null || fee === 0) return "Free";
    const value = Number.isInteger(fee) ? String(fee) : fee.toFixed(2);
    return `${entry.event?.currency || "INR"} ${value}`;
}
function isUpcomingEvent(entry: Program) {
    const today = istNow().slice(0, 10);
    const start = eventStart(entry),
        end = eventEnd(entry);
    if (end && end < today) return false;
    if (!end && start && start < today) return false;
    return true;
}
function eventEntries(entries: Program[], placeholderId: string) {
    return entries
        .map((entry, index) => ({ entry, index }))
        .filter(({ entry }) => {
            if (entry.id === placeholderId || isUpcomingMelava(entry))
                return false;
            const isEvent =
                entry.kind === "Events" ||
                entry.placement === "events" ||
                !!entry.event ||
                !!entry.registration ||
                !!entry.eventDate;
            return isEvent && isUpcomingEvent(entry);
        })
        .sort((a, b) => {
            const aStart = eventStart(a.entry) || "9999-12-31";
            const bStart = eventStart(b.entry) || "9999-12-31";
            return (
                aStart.localeCompare(bStart) || a.index - b.index
            );
        })
        .map(({ entry }) => entry);
}
type EventTone = "open" | "closed" | "registered" | "pending" | "soon";
const TONES: Record<
    EventTone,
    { bg: string; fg: string; dot: string }
> = {
    open: { bg: "#E7F6EE", fg: "#13733A", dot: "#16A34A" },
    closed: { bg: "#F3ECEF", fg: "#6E5A63", dot: "#9A8A91" },
    registered: { bg: "#E7F6EE", fg: "#13733A", dot: "#16A34A" },
    pending: { bg: "#FFF3D9", fg: "#8A5A00", dot: "#D99A00" },
    soon: { bg: "#FCE8F0", fg: "#880E4F", dot: "#A60946" },
};
function eventStatus(entry: Program) {
    const now = istNow().slice(0, 16);
    const event = entry.event,
        response = entry.response;
    const registered = !!event?.registered || !!response;
    if (registered) {
        if (
            event?.payment_status === "pending" ||
            response?.status === "payment pending"
        )
            return {
                label: "Payment Pending",
                tone: "pending" as EventTone,
                canRegister: false,
            };
        if (response?.status === "pending")
            return {
                label: "Approval Pending",
                tone: "pending" as EventTone,
                canRegister: false,
            };
        return {
            label: "Registered",
            tone: "registered" as EventTone,
            canRegister: false,
        };
    }
    const opens = entry.opens || "",
        closes = entry.closes || "";
    const beforeOpen = !!opens && now < opens;
    const afterClose = !!closes && now >= closes;
    const open =
        entry.open === undefined ? !beforeOpen && !afterClose : !!entry.open;
    const hasAction =
        ["Forms", "Events"].includes(entry.kind) ||
        !!entry.registration ||
        !!entry.link;
    if (beforeOpen)
        return {
            label: "Opens Soon",
            tone: "soon" as EventTone,
            canRegister: false,
        };
    if (!open || afterClose)
        return {
            label: "Registration Closed",
            tone: "closed" as EventTone,
            canRegister: false,
        };
    return {
        label: "Registration Open",
        tone: "open" as EventTone,
        canRegister: hasAction,
    };
}
function EventSkeleton({ colors }: { colors: any }) {
    const ui = useUiText();
    const line = colors.line || "#EBDDE2",
        card = colors.card || "#FFFFFF";
    return (
        <View
            accessibilityLabel={ui("Loading events")}
            style={{ gap: 16 }}
        >
            {[0, 1, 2].map((i) => (
                <View
                    key={i}
                    style={{
                        backgroundColor: card,
                        borderRadius: 22,
                        borderWidth: 1,
                        borderColor: line,
                        overflow: "hidden",
                    }}
                >
                    <View
                        style={{
                            height: 150,
                            backgroundColor: colors.pink || "#FBE5E9",
                        }}
                    />
                    <View style={{ padding: 16, gap: 11 }}>
                        <View
                            style={{
                                height: 19,
                                width: "72%",
                                borderRadius: 7,
                                backgroundColor: line,
                            }}
                        />
                        <View
                            style={{
                                height: 12,
                                width: "46%",
                                borderRadius: 6,
                                backgroundColor: line,
                            }}
                        />
                        <View
                            style={{
                                height: 12,
                                width: "88%",
                                borderRadius: 6,
                                backgroundColor: line,
                            }}
                        />
                        <View
                            style={{
                                height: 12,
                                width: "62%",
                                borderRadius: 6,
                                backgroundColor: line,
                            }}
                        />
                        <View
                            style={{
                                flexDirection: "row",
                                gap: 10,
                                marginTop: 4,
                            }}
                        >
                            <View
                                style={{
                                    flex: 1,
                                    height: 42,
                                    borderRadius: 14,
                                    backgroundColor: line,
                                }}
                            />
                            <View
                                style={{
                                    flex: 1.3,
                                    height: 42,
                                    borderRadius: 14,
                                    backgroundColor: colors.pink || "#FBE5E9",
                                }}
                            />
                        </View>
                    </View>
                </View>
            ))}
        </View>
    );
}
function EventCard({
    entry,
    index,
    colors,
    onOpenForm,
    onRegister,
}: {
    entry: Program;
    index: number;
    colors: any;
    onOpenForm: (id: string) => void;
    onRegister: (entry: Program) => void | Promise<void>;
}) {
    const ui = useUiText();
    const [expanded, expand] = React.useState(false);
    const [broken, failImage] = React.useState(false);
    const entrance = React.useRef(new Animated.Value(0)).current;
    React.useEffect(() => {
        Animated.timing(entrance, {
            toValue: 1,
            duration: 300,
            delay: Math.min(index, 5) * 45,
            useNativeDriver: true,
        }).start();
    }, [entrance, index]);
    const status = eventStatus(entry);
    const tone = TONES[status.tone];
    const banner = [entry.image, ...(entry.images || [])].find(
        (url) => !!url,
    ) as string | undefined;
    const description =
        entry.body?.trim() ||
        entry.event?.description?.trim() ||
        "Details for this event will be shared soon.";
    const venue = entry.venue?.trim() || "Venue to be announced";
    const deadline = entry.closes
        ? formatDate(entry.closes)
        : "Open until the event begins";
    const fee = eventFeeText(entry);
    const register = () => {
        if (
            ["Forms", "Events"].includes(entry.kind) &&
            !entry.registration &&
            (!!entry.fields?.length || !entry.link)
        ) {
            onOpenForm(entry.id);
            return;
        }
        void Promise.resolve(onRegister(entry));
    };
    const infoRow = (icon: string, label: string, value: string) => (
        <View
            style={{
                flexDirection: "row",
                alignItems: "flex-start",
                gap: 10,
            }}
        >
            <View
                style={{
                    width: 30,
                    height: 30,
                    borderRadius: 10,
                    backgroundColor: colors.pink || "#FBE5E9",
                    alignItems: "center",
                    justifyContent: "center",
                    marginTop: 1,
                }}
            >
                <Ionicons
                    name={icon as any}
                    size={16}
                    color={colors.brand || "#880E4F"}
                />
            </View>
            <View style={{ flex: 1, gap: 1 }}>
                <Text
                    style={{
                        color: colors.muted || "#78666E",
                        fontFamily: colors.systemFont
                            ? undefined
                            : fonts.body,
                        fontSize: 11,
                    }}
                >
                    {ui(label)}
                </Text>
                <Text
                    style={{
                        color: colors.ink || "#30121F",
                        fontFamily: colors.systemFont
                            ? undefined
                            : fonts.bold,
                        fontWeight: colors.systemFont ? "600" : undefined,
                        fontSize: 13.5,
                        lineHeight: 19,
                    }}
                >
                    {value}
                </Text>
            </View>
        </View>
    );
    return (
        <Animated.View
            style={{
                opacity: entrance,
                transform: [
                    {
                        translateY: entrance.interpolate({
                            inputRange: [0, 1],
                            outputRange: [14, 0],
                        }),
                    },
                ],
            }}
        >
            <View
                style={{
                    backgroundColor: colors.card || "#FFFFFF",
                    borderRadius: 22,
                    borderWidth: 1,
                    borderColor: colors.line || "#EBDDE2",
                    overflow: "hidden",
                    shadowColor: "#52122b",
                    shadowOpacity: 0.09,
                    shadowRadius: 14,
                    shadowOffset: { width: 0, height: 5 },
                    elevation: 3,
                }}
            >
                <View style={{ height: 168, backgroundColor: colors.pink }}>
                    {banner && !broken ? (
                        <Image
                            source={banner}
                            contentFit="cover"
                            cachePolicy="memory-disk"
                            transition={180}
                            onError={() => failImage(true)}
                            style={{ width: "100%", height: "100%" }}
                        />
                    ) : (
                        <LinearGradient
                            colors={["#650530", "#9B174F", "#D96A8E"]}
                            start={{ x: 0, y: 0 }}
                            end={{ x: 1, y: 1 }}
                            style={{
                                flex: 1,
                                alignItems: "center",
                                justifyContent: "center",
                                overflow: "hidden",
                            }}
                        >
                            <View
                                style={{
                                    position: "absolute",
                                    width: 150,
                                    height: 150,
                                    borderRadius: 75,
                                    backgroundColor: "rgba(255,255,255,0.08)",
                                    right: -32,
                                    top: -42,
                                }}
                            />
                            <View
                                style={{
                                    position: "absolute",
                                    width: 96,
                                    height: 96,
                                    borderRadius: 48,
                                    backgroundColor: "rgba(255,255,255,0.07)",
                                    left: -20,
                                    bottom: -30,
                                }}
                            />
                            <View
                                style={{
                                    width: 76,
                                    height: 76,
                                    borderRadius: 24,
                                    backgroundColor: "rgba(255,255,255,0.16)",
                                    borderWidth: 1,
                                    borderColor: "rgba(255,255,255,0.3)",
                                    alignItems: "center",
                                    justifyContent: "center",
                                }}
                            >
                                <Ionicons
                                    name="calendar"
                                    size={38}
                                    color="white"
                                />
                            </View>
                            <Text
                                style={{
                                    color: "rgba(255,255,255,0.9)",
                                    fontFamily: colors.systemFont
                                        ? undefined
                                        : fonts.bold,
                                    fontWeight: colors.systemFont
                                        ? "600"
                                        : undefined,
                                    fontSize: 12,
                                    letterSpacing: 1.4,
                                    marginTop: 10,
                                }}
                            >
                                {ui("MANOMILAN MELAVA")}</Text>
                        </LinearGradient>
                    )}
                </View>
                <View style={{ padding: 16, gap: 13 }}>
                    <View
                        style={{
                            flexDirection: "row",
                            alignItems: "flex-start",
                            gap: 10,
                        }}
                    >
                        <Text
                            style={{
                                flex: 1,
                                color: colors.ink || "#30121F",
                                fontFamily: colors.systemFont
                                    ? undefined
                                    : fonts.bold,
                                fontWeight: colors.systemFont
                                    ? "600"
                                    : undefined,
                                fontSize: 19,
                                lineHeight: 25,
                            }}
                        >
                            {entry.title}
                        </Text>
                        <View
                            style={{
                                flexDirection: "row",
                                alignItems: "center",
                                gap: 5,
                                backgroundColor: tone.bg,
                                paddingHorizontal: 9,
                                paddingVertical: 5,
                                borderRadius: 20,
                                maxWidth: "48%",
                            }}
                        >
                            <View
                                style={{
                                    width: 6,
                                    height: 6,
                                    borderRadius: 3,
                                    backgroundColor: tone.dot,
                                }}
                            />
                            <Text
                                numberOfLines={1}
                                style={{
                                    color: tone.fg,
                                    fontFamily: colors.systemFont
                                        ? undefined
                                        : fonts.bold,
                                    fontWeight: colors.systemFont
                                        ? "600"
                                        : undefined,
                                    fontSize: 10.5,
                                    flexShrink: 1,
                                }}
                            >
                                {ui(status.label)}
                            </Text>
                        </View>
                    </View>
                    <Text
                        numberOfLines={expanded ? undefined : 3}
                        style={{
                            color: colors.muted || "#78666E",
                            fontFamily: colors.systemFont
                                ? undefined
                                : fonts.body,
                            fontSize: 13,
                            lineHeight: 20,
                        }}
                    >
                        {ui(description)}
                    </Text>
                    <View
                        style={{
                            backgroundColor: colors.bg || "#FFF8F5",
                            borderRadius: 16,
                            padding: 12,
                            gap: 10,
                        }}
                    >
                        {infoRow("calendar-outline", "Date & time", eventDateText(entry))}
                        {infoRow("location-outline", "Venue", venue)}
                        {infoRow("hourglass-outline", "Registration deadline", deadline)}
                        {infoRow("pricetag-outline", "Fee", fee)}
                    </View>
                    <View
                        style={{
                            flexDirection: "row",
                            gap: 10,
                            marginTop: 1,
                        }}
                    >
                        <Pressable
                            accessibilityRole="button"
                            accessibilityLabel={ui(expanded ? "Hide Details" : "View Details")}
                            accessibilityState={{ expanded }}
                            onPress={() => expand((old) => !old)}
                            style={{
                                flex: 1,
                                minHeight: 44,
                                borderRadius: 14,
                                borderWidth: 1,
                                borderColor: colors.line || "#EBDDE2",
                                backgroundColor: colors.card || "#FFFFFF",
                                alignItems: "center",
                                justifyContent: "center",
                                flexDirection: "row",
                                gap: 5,
                                paddingHorizontal: 8,
                            }}
                        >
                            <Text
                                style={{
                                    color: colors.ink || "#30121F",
                                    fontFamily: colors.systemFont
                                        ? undefined
                                        : fonts.bold,
                                    fontWeight: colors.systemFont
                                        ? "600"
                                        : undefined,
                                    fontSize: 12.5,
                                }}
                            >
                                {ui(expanded ? "Hide Details" : "View Details")}
                            </Text>
                            <Ionicons
                                name={expanded ? "chevron-up" : "chevron-down"}
                                size={15}
                                color={colors.brand || "#880E4F"}
                            />
                        </Pressable>
                        {status.canRegister && (
                            <Pressable
                                accessibilityRole="button"
                                accessibilityLabel={ui("Register Now")}
                                onPress={register}
                                style={{ flex: 1.25 }}
                            >
                                <LinearGradient
                                    colors={["#880E4F", "#AD175D"]}
                                    start={{ x: 0, y: 0 }}
                                    end={{ x: 1, y: 0 }}
                                    style={{
                                        minHeight: 44,
                                        borderRadius: 14,
                                        alignItems: "center",
                                        justifyContent: "center",
                                        flexDirection: "row",
                                        gap: 6,
                                        paddingHorizontal: 10,
                                    }}
                                >
                                    <Text
                                        style={{
                                            color: "white",
                                            fontFamily: colors.systemFont
                                                ? undefined
                                                : fonts.bold,
                                            fontWeight: colors.systemFont
                                                ? "600"
                                                : undefined,
                                            fontSize: 12.5,
                                        }}
                                    >
                                        {ui("Register Now")}</Text>
                                    <Ionicons
                                        name="arrow-forward"
                                        size={15}
                                        color="white"
                                    />
                                </LinearGradient>
                            </Pressable>
                        )}
                    </View>
                    {expanded && (
                        <View
                            style={{
                                backgroundColor: colors.pink || "#FBE5E9",
                                borderRadius: 14,
                                padding: 12,
                            }}
                        >
                            <Text
                                style={{
                                    color: colors.ink || "#30121F",
                                    fontFamily: colors.systemFont
                                        ? undefined
                                        : fonts.body,
                                    fontSize: 12,
                                    lineHeight: 18,
                                }}
                            >
                                {ui(entry.event?.registered || entry.response
                                    ? "Your registration has been recorded. Keep this app handy for any status updates."
                                    : "Complete your registration through the secure form. Your confirmation will appear here automatically.")}
                            </Text>
                        </View>
                    )}
                </View>
            </View>
        </Animated.View>
    );
}
function UpcomingEventsScreen({
    entry,
    entries,
    onClose,
    onOpenForm,
    onRegister,
}: {
    entry: Program;
    entries: Program[];
    onClose?: () => void;
    onOpenForm: (id: string) => void;
    onRegister: (entry: Program) => void | Promise<void>;
}) {
    const ui = useUiText();
    const c = useTheme() as any;
    const { reload, can } = useConfig();
    const canViewMelava = can("event-payments");
    const [activeMelavas, setActiveMelavas] = React.useState<Program[]>([]);
    const reloadRef = React.useRef(reload);
    reloadRef.current = reload;
    const [state, setState] = React.useState<"loading" | "ready" | "error">(
        reload ? "loading" : "ready",
    );
    const [refreshing, setRefreshing] = React.useState(false);
    const mounted = React.useRef(true);
    React.useEffect(() => {
        mounted.current = true;
        return () => { mounted.current = false; };
    }, []);
    const load = React.useCallback(async (mode: "initial" | "refresh") => {
        const run = reloadRef.current;
        if (mode === "initial") setState("loading");
        else setRefreshing(true);
        try {
            const [, result] = await Promise.all([
                run?.(),
                canViewMelava ? api("active-melavas") : Promise.resolve({ data: { events: [] } }),
            ]);
            if (!mounted.current) return;
            setActiveMelavas(result.data.events);
            setState("ready");
        } catch {
            if (!mounted.current) return;
            if (mode === "initial") {
                setState("error");
            } else {
                Alert.alert(
                    ui("Couldn't refresh events"),
                    ui("Please check your connection and try again."),
                );
            }
        } finally {
            if (mounted.current) setRefreshing(false);
        }
    }, [canViewMelava]);
    React.useEffect(() => {
        void load("initial");
        const listener = AppState.addEventListener("change", (state) => {
            if (state === "active") void load("refresh");
        });
        return () => listener.remove();
    }, [load]);
    const events = React.useMemo(
        () => [
            ...(canViewMelava ? activeMelavas.map((active) => {
                const configured = entries.find((item) =>
                    (!!active.registration && item.registration === active.registration) ||
                    (item.event?.type === "melava" && item.event.id === active.event?.id),
                );
                // Retain a published form's action and presentation, but use live campaign status.
                return configured ? { ...configured, event: active.event } : active;
            }) : []),
            ...eventEntries(entries || [], entry.id).filter((event) =>
                !event.registration?.startsWith("melava:") && event.event?.type !== "melava",
            ),
        ],
        [entries, entry.id, activeMelavas, canViewMelava],
    );
    const title = entry.title?.trim() || "Upcoming Melava";
    const pull = () => {
        if (refreshing || state === "loading") return;
        void load("refresh");
    };
    return (
        <SafeAreaView
            edges={["top", "left", "right"]}
            style={{ flex: 1, backgroundColor: "#650530" }}
        >
            <View
                style={{
                    minHeight: 56,
                    paddingHorizontal: 52,
                    alignItems: "center",
                    justifyContent: "center",
                    paddingVertical: 10,
                }}
            >
                {!!onClose && (
                    <Pressable
                        accessibilityRole="button"
                        accessibilityLabel={ui("Back")}
                        onPress={onClose}
                        style={{
                            position: "absolute",
                            left: 8,
                            width: 44,
                            height: 44,
                            borderRadius: 22,
                            alignItems: "center",
                            justifyContent: "center",
                        }}
                    >
                        <Ionicons
                            name="arrow-back"
                            size={24}
                            color="white"
                        />
                    </Pressable>
                )}
                <Text
                    numberOfLines={1}
                    style={{
                        color: "white",
                        fontFamily: c.systemFont ? undefined : fonts.bold,
                        fontWeight: c.systemFont ? "600" : undefined,
                        fontSize: 19,
                        textAlign: "center",
                    }}
                >
                    {ui(title)}
                </Text>
            </View>
            <SafeAreaView
                edges={["bottom"]}
                style={{
                    flex: 1,
                    backgroundColor: c.bg || "#FFF8F5",
                }}
            >
                <ScrollView
                    style={{ flex: 1 }}
                    showsVerticalScrollIndicator={false}
                    contentContainerStyle={{ paddingBottom: 36 }}
                    refreshControl={
                        RefreshControl ? (
                            <RefreshControl
                                refreshing={refreshing}
                                onRefresh={pull}
                                tintColor={c.brand || "#880E4F"}
                                colors={[c.brand || "#880E4F"]}
                            />
                        ) : undefined
                    }
                >
                    <View
                        style={{
                            width: "100%",
                            maxWidth: 720,
                            alignSelf: "center",
                            paddingHorizontal: 16,
                            paddingTop: 18,
                            gap: 16,
                        }}
                    >
                        {state === "loading" ? (
                            <EventSkeleton colors={c} />
                        ) : state === "error" ? (
                            <View
                                style={{
                                    alignItems: "center",
                                    paddingVertical: 56,
                                    paddingHorizontal: 22,
                                    gap: 12,
                                }}
                            >
                                <View
                                    style={{
                                        width: 112,
                                        height: 112,
                                        borderRadius: 56,
                                        backgroundColor: c.pink || "#FBE5E9",
                                        alignItems: "center",
                                        justifyContent: "center",
                                    }}
                                >
                                    <Ionicons
                                        name="cloud-offline-outline"
                                        size={52}
                                        color={c.brand || "#880E4F"}
                                    />
                                </View>
                                <Text
                                    style={{
                                        color: c.ink || "#30121F",
                                        fontFamily: c.systemFont
                                            ? undefined
                                            : fonts.bold,
                                        fontWeight: c.systemFont
                                            ? "600"
                                            : undefined,
                                        fontSize: 20,
                                        textAlign: "center",
                                    }}
                                >
                                    {ui("Couldn't load events")}</Text>
                                <Text
                                    style={{
                                        color: c.muted || "#78666E",
                                        fontFamily: c.systemFont
                                            ? undefined
                                            : fonts.body,
                                        fontSize: 13.5,
                                        lineHeight: 20,
                                        textAlign: "center",
                                    }}
                                >
                                    {ui("Check your internet connection and try again. Your upcoming events will appear here.")}</Text>
                                <Pressable
                                    accessibilityRole="button"
                                    accessibilityLabel={ui("Retry")}
                                    onPress={() => void load("initial")}
                                    style={{
                                        marginTop: 6,
                                        minWidth: 140,
                                        minHeight: 44,
                                        paddingHorizontal: 24,
                                        borderRadius: 14,
                                        backgroundColor:
                                            c.button || "#880E4F",
                                        alignItems: "center",
                                        justifyContent: "center",
                                    }}
                                >
                                    <Text
                                        style={{
                                            color: "white",
                                            fontFamily: c.systemFont
                                                ? undefined
                                                : fonts.bold,
                                            fontWeight: c.systemFont
                                                ? "600"
                                                : undefined,
                                            fontSize: 14,
                                        }}
                                    >
                                        {ui("Retry")}</Text>
                                </Pressable>
                            </View>
                        ) : events.length === 0 ? (
                            <View
                                style={{
                                    alignItems: "center",
                                    paddingVertical: 46,
                                    paddingHorizontal: 22,
                                    gap: 12,
                                }}
                            >
                                <LinearGradient
                                    colors={["#FCE4EC", "#FFF8F5"]}
                                    style={{
                                        width: 184,
                                        height: 184,
                                        borderRadius: 92,
                                        alignItems: "center",
                                        justifyContent: "center",
                                        borderWidth: 1,
                                        borderColor: c.line || "#EBDDE2",
                                    }}
                                >
                                    <View
                                        style={{
                                            padding: 17,
                                            borderRadius: 24,
                                            backgroundColor:
                                                c.card || "#FFFFFF",
                                            borderWidth: 2,
                                            borderColor:
                                                c.brand || "#880E4F",
                                            transform: [{ rotate: "-6deg" }],
                                            shadowColor: "#52122b",
                                            shadowOpacity: 0.12,
                                            shadowRadius: 12,
                                            shadowOffset: {
                                                width: 0,
                                                height: 4,
                                            },
                                            elevation: 4,
                                        }}
                                    >
                                        <Ionicons
                                            name="calendar-outline"
                                            size={58}
                                            color={c.brand || "#880E4F"}
                                        />
                                    </View>
                                    <View
                                        style={{
                                            position: "absolute",
                                            right: 22,
                                            top: 28,
                                            width: 36,
                                            height: 36,
                                            borderRadius: 18,
                                            backgroundColor:
                                                c.pink || "#FBE5E9",
                                            alignItems: "center",
                                            justifyContent: "center",
                                        }}
                                    >
                                        <Ionicons
                                            name="heart"
                                            size={18}
                                            color={c.accent || "#A60946"}
                                        />
                                    </View>
                                    <View
                                        style={{
                                            position: "absolute",
                                            left: 24,
                                            bottom: 26,
                                            width: 30,
                                            height: 30,
                                            borderRadius: 15,
                                            backgroundColor:
                                                c.card || "#FFFFFF",
                                            alignItems: "center",
                                            justifyContent: "center",
                                        }}
                                    >
                                        <Ionicons
                                            name="sparkles"
                                            size={17}
                                            color={c.brand || "#880E4F"}
                                        />
                                    </View>
                                </LinearGradient>
                                <Text
                                    style={{
                                        marginTop: 4,
                                        color: c.ink || "#30121F",
                                        fontFamily: c.systemFont
                                            ? undefined
                                            : fonts.bold,
                                        fontWeight: c.systemFont
                                            ? "600"
                                            : undefined,
                                        fontSize: 21,
                                        textAlign: "center",
                                    }}
                                >
                                    {ui("No Upcoming Events")}</Text>
                                <Text
                                    style={{
                                        color: c.muted || "#78666E",
                                        fontFamily: c.systemFont
                                            ? undefined
                                            : fonts.body,
                                        fontSize: 13.5,
                                        lineHeight: 20,
                                        textAlign: "center",
                                        maxWidth: 310,
                                    }}
                                >
                                    {ui("New Melava and workshops will appear here as soon as they are announced. Pull down to refresh.")}</Text>
                            </View>
                        ) : (
                            <>
                                <View style={{ gap: 3, paddingHorizontal: 3 }}>
                                    <Text
                                        style={{
                                            color: c.ink || "#30121F",
                                            fontFamily: c.systemFont
                                                ? undefined
                                                : fonts.bold,
                                            fontWeight: c.systemFont
                                                ? "600"
                                                : undefined,
                                            fontSize: 21,
                                        }}
                                    >
                                        {ui("Upcoming Events")}</Text>
                                    <Text
                                        style={{
                                            color: c.muted || "#78666E",
                                            fontFamily: c.systemFont
                                                ? undefined
                                                : fonts.body,
                                            fontSize: 13,
                                        }}
                                    >
                                        {ui(events.length === 1
                                            ? "1 event coming up"
                                            : `${events.length} events coming up`)}
                                    </Text>
                                </View>
                                {events.map((event, index) => (
                                    <EventCard
                                        key={event.id}
                                        entry={event}
                                        index={index}
                                        colors={c}
                                        onOpenForm={onOpenForm}
                                        onRegister={onRegister}
                                    />
                                ))}
                            </>
                        )}
                    </View>
                </ScrollView>
            </SafeAreaView>
        </SafeAreaView>
    );
}
export function ProgramFeed({ area }: { area: string }) {
    const ui = useUiText();
    const { entries, policy } = useConfig(),
        open = React.useContext(Context),
        c = useTheme();
    const showUpdate = area === "home" && older(policy?.latestVersion);
    const updateOpacity = React.useRef(new Animated.Value(0)).current;
    const updateOffset = React.useRef(new Animated.Value(10)).current;
    React.useEffect(() => {
        if (!showUpdate) return;
        let active = true;
        let entrance: Animated.CompositeAnimation | undefined;
        const animate = async () => {
            const reduceMotion = await AccessibilityInfo.isReduceMotionEnabled();
            if (!active) return;
            if (reduceMotion) {
                updateOpacity.setValue(1);
                updateOffset.setValue(0);
                return;
            }
            updateOpacity.setValue(0);
            updateOffset.setValue(10);
            entrance = Animated.parallel([
                Animated.timing(updateOpacity, {
                    toValue: 1,
                    duration: 320,
                    useNativeDriver: true,
                }),
                Animated.spring(updateOffset, {
                    toValue: 0,
                    damping: 16,
                    stiffness: 150,
                    useNativeDriver: true,
                }),
            ]);
            entrance.start();
        };
        void animate();
        return () => {
            active = false;
            entrance?.stop();
        };
    }, [showUpdate, updateOpacity, updateOffset]);
    const groups =
        area === "home" ? ["home", "events", "announcements"] : [area];
    return (
        <>
            {showUpdate && (
                <Animated.View
                    style={{
                        opacity: updateOpacity,
                        transform: [{ translateY: updateOffset }],
                    }}
                >
                    <Button
                        title={`Update available · v${policy!.latestVersion}`}
                        secondary
                        onPress={() => launch(policy!.updateUrl!)}
                    />
                </Animated.View>
            )}
            {area === "home" ? (
                <AnnouncementCarousel
                    entries={entries.filter((e) =>
                        groups.includes(e.placement),
                    )}
                    open={open}
                />
            ) : (
                groups.map((group) => {
                    const items = entries.filter((e) => e.placement === group && (area !== "notifications" || !["Announcements","Events"].includes(e.kind)));
                    if (!items.length) return null;
                    return (
                        <View key={group} style={{ gap: 8, marginVertical: 6 }}>
                            {group !== area && (
                                <Label bold size={17}>
                                    {ui(group === "events"
                                        ? "Events & Melava"
                                        : "Announcements")}
                                </Label>
                            )}
                            {items.map((e) => (
                                <Pressable
                                    key={e.id}
                                    onPress={() => open(e.id)}
                                >
                                    <Card>
                                        {!!e.image && (
                                            <Image
                                                source={e.image}
                                                contentFit="contain"
                                                style={{
                                                    height: 145,
                                                    width: "100%",
                                                }}
                                            />
                                        )}
                                        <View
                                            style={{
                                                flexDirection: "row",
                                                alignItems: "center",
                                                gap: 7,
                                            }}
                                        >
                                            <Ionicons
                                                name={
                                                    (e.icon ||
                                                        "information-circle") as any
                                                }
                                                size={20}
                                                color={c.brand}
                                            />
                                            <View style={{ flex: 1 }}>
                                                <Label bold={!e.read}>
                                                    {e.title}
                                                </Label>
                                            </View>
                                        </View>
                                        {!!e.body && (
                                            <Label muted>
                                                {e.body.slice(0, 130)}
                                            </Label>
                                        )}
                                        {!!e.response && (
                                            <Label>
                                                #{e.response.id} ·{" "}
                                                {ui(e.response.status)}
                                            </Label>
                                        )}
                                    </Card>
                                </Pressable>
                            ))}
                        </View>
                    );
                })
            )}
        </>
    );
}
export const ProgramModalVisible = React.createContext(false);
export function ProgramProvider({ children }: React.PropsWithChildren) {
    const ui = useUiText();
    const { entries, refresh, version, ackRequired, policy, nav } = useConfig();
    const popupColors = useTheme();
    const inbox = nav("notifications");
    const cache = useQueryClient();
    const member = useSession().session?.user.id;
    const [notice, notify] = React.useState<SuccessNotice | null>(null);
    const dismissRef = React.useRef<(() => void) | null>(null);
    const celebrate = (
        entry: Pick<Program, "title" | "successEffect">,
        description?: string,
        pending = false,
    ) => {
        notify({
            title: pending ? entry.title : policy?.successTitle || entry.title,
            description:
                description || policy?.successDescription || entry.title,
            button: policy?.successButton || "",
            effect: entry.successEffect || (policy?.successEffect ?? "balloons"),
            pending,
        });
    };
    const pendingMelava = React.useRef<{
        entry: Program;
        fingerprint: string;
        campaign: number;
        ids: Set<number>;
    } | null>(null);
    const current = React.useRef(entries);
    current.current = entries;
    const registrations = async (): Promise<
        {
            id: number;
            campaign_id: number;
            amount: number;
            payment_status: string;
        }[]
    > => (await api("event-payments")).data.registrations;
    const register = async (entry: Program) => {
        if (entry.registration?.startsWith("melava:")) {
            pendingMelava.current = null;
            try {
                const rows = await registrations();
                pendingMelava.current = {
                    entry,
                    fingerprint: entry.fingerprint,
                    campaign: Number(entry.registration.split(":")[1]),
                    ids: new Set(rows.map((row) => row.id)),
                };
            } catch {
                /* The registration website remains available if tracking is offline. */
            }
        }
        launch(entry.link!, entry.registration);
    };
    React.useEffect(() => {
        const listener = AppState.addEventListener("change", (state) => {
            const attempt = pendingMelava.current;
            if (state !== "active" || !attempt) return;
            pendingMelava.current = null;
            void registrations()
                .then((rows) => {
                    const entry = current.current.find(
                        (x) => x.fingerprint === attempt.fingerprint,
                    ) ?? attempt.entry;
                    if (
                        entry &&
                        rows.some(
                            (row) =>
                                Number(row.campaign_id) === attempt.campaign &&
                                !attempt.ids.has(row.id) &&
                                (!Number(row.amount) ||
                                    row.payment_status === "paid"),
                        )
                    ) {
                        celebrate(
                            entry,
                            entry.success || policy?.melavaSuccess,
                        );
                        refresh?.();
                    }
                })
                .catch(() => {});
        });
        return () => listener.remove();
    }, [policy, refresh]);
    const [selected, select] = React.useState(""),
        [closed, dismiss] = React.useState<string[]>([]);
    const mandatory = entries.find((e) => e.ack && !e.acknowledged);
    const automatic = entries.find(
        (e) =>
            ["popup", "fullscreen"].includes(e.placement) &&
            !closed.includes(e.fingerprint) &&
            (!e.read || e.dismissible === false) &&
            !e.acknowledged,
    );
    const e = mandatory || entries.find((x) => x.id === selected) || automatic;
    const read = async (entry: Program, ack = false) =>
        api("programs/" + entry.id + "/read", "POST", {
            fingerprint: entry.fingerprint,
            ack,
        });
    React.useEffect(() => {
        if (e && automatic === e && !selected) select(e.id);
        if (e && !e.read && !e.ack) void read(e).catch(() => {});
    }, [e?.fingerprint]);
    React.useEffect(() => {
        if (selected && !entries.some((x) => x.id === selected)) select("");
    }, [version, selected]);
    React.useEffect(() => {
        if (!Constants.easConfig?.projectId) return;
        let live = true,
            remove = () => {};
        void import("expo-notifications")
            .then((n) => {
                if (!live) return;
                const open = (r: any) => {
                    const payload = r?.notification?.request?.content?.data;
                    if (payload?.notificationId && payload.recipient === member && inbox) {
                        void n.clearLastNotificationResponseAsync();
                        void cache.invalidateQueries({queryKey:["notifications"]});
                        router.push("/notifications");
                    }
                    const id = payload?.entry;
                    if (typeof id === "string") select(id);
                };
                const sub = n.addNotificationResponseReceivedListener(open);
                const incoming = n.addNotificationReceivedListener(() => {
                    if (inbox) void cache.invalidateQueries({queryKey:["notifications"]});
                });
                remove = () => {sub.remove(); incoming.remove();};
                open(n.getLastNotificationResponse());
            })
            .catch(() => {});
        return () => {
            live = false;
            remove();
        };
    }, [member, inbox, cache]);
    const close = () => {
        if (e) dismiss((old) => [...old, e.fingerprint]);
        select("");
    };
    const needsAck =
        !!e && (!!mandatory || (e.dismissible === false && !e.acknowledged));
    return (
        <Context.Provider value={select}>
            <PushSuccess.Provider
                value={() =>
                    celebrate(
                        { title: policy?.successTitle || "" },
                        policy?.pushSuccess,
                    )
                }
            >
                <ProgramModalVisible.Provider value={!!(e || notice)}>
                    {!ackRequired && children}
                </ProgramModalVisible.Provider>
            </PushSuccess.Provider>
            {(e || notice) && (
                <Modal
                    visible
                    transparent
                    animationType="none"
                    onRequestClose={() => {
                        if (notice) dismissRef.current?.();
                        else if (!needsAck) close();
                    }}
                >
                    {notice ? (
                        <AnimatedSuccessModal
                            notice={notice}
                            dismissRef={dismissRef}
                            onDismiss={() => notify(null)}
                        />
                    ) : e?.kind === "Pages" && e.placement === "popup" && e.screenName ? (
                        <SafeAreaView style={{flex:1,justifyContent:"center",backgroundColor:"#24101baa",padding:18}}>
                            <View style={{maxHeight:"88%",backgroundColor:popupColors.card,borderRadius:22,padding:18}}>
                                <View style={{flexDirection:"row",alignItems:"center",gap:10}}>
                                    <View style={{flex:1}}><Label bold size={20}>{e.title}</Label></View>
                                    <Pressable accessibilityRole="button" accessibilityLabel={ui("Close popup")} onPress={close} style={{padding:10}}>
                                        <Ionicons name="close" color={popupColors.ink} size={24}/>
                                    </Pressable>
                                </View>
                                <ScrollView key={e.fingerprint} style={{flexShrink:1}} contentContainerStyle={{gap:14,paddingVertical:10}}>
                                    {!!e.description && <Label muted>{e.description}</Label>}
                                    {!!e.image && <Image source={e.image} contentFit="contain" style={{width:"100%",height:190}}/>}
                                    {!!e.body && <Label>{e.body}</Label>}
                                    {e.blocks?.map(id=>{const block=entries.find(x=>x.id===id);return block?<Button key={id} title={block.title} onPress={()=>{close();select(id)}}/>:null})}
                                </ScrollView>
                            </View>
                        </SafeAreaView>
                    ) : e && isUpcomingMelava(e) ? (
                        <UpcomingEventsScreen
                            entry={e}
                            entries={entries}
                            onClose={needsAck ? undefined : close}
                            onOpenForm={(id) => select(id)}
                            onRegister={(entry) => register(entry)}
                        />
                    ) : (
                        e && (
                            <ProgramLayout
                                entry={e}
                                onClose={needsAck ? undefined : close}
                            >
                                {!!e.body && <Label>{e.body}</Label>}
                                {!!e.eventDate && (
                                    <Label>
                                        {e.eventDate.replace("T", " ")} {ui("IST")}</Label>
                                )}
                                {!!e.venue && <Label>{e.venue}</Label>}
                                {e.blocks?.map((id) => {
                                    const block = entries.find(
                                        (x) => x.id === id,
                                    );
                                    return block ? (
                                        <Button
                                            key={id}
                                            secondary
                                            title={block.title}
                                            onPress={() => select(id)}
                                        />
                                    ) : null;
                                })}
                                {!!e.document && (
                                    <Button
                                        secondary
                                        title="View document"
                                        onPress={() => launch(e.document!)}
                                    />
                                )}
                                {!!e.video && (
                                    <Button
                                        secondary
                                        title="Watch video"
                                        onPress={() => launch(e.video!)}
                                    />
                                )}
                                {!!e.link && (
                                    <Button
                                        title={e.button || "Open"}
                                        onPress={() => void register(e)}
                                    />
                                )}
                                {!!e.amount &&
                                    e.gateway === "razorpay" &&
                                    e.response?.status ===
                                        "payment pending" && (
                                        <Button
                                            title={
                                                "Pay or verify INR " + e.amount
                                            }
                                            onPress={async () => {
                                                try {
                                                    const r = await api(
                                                        "programs/" +
                                                            e.id +
                                                            "/checkout",
                                                        "POST",
                                                        {
                                                            fingerprint:
                                                                e.fingerprint,
                                                        },
                                                    );
                                                    if (r.data.paid) {
                                                        refresh?.();
                                                        celebrate(
                                                            e,
                                                            policy?.paymentSuccess ||
                                                                e.success,
                                                        );
                                                    } else if (r.data.url)
                                                        launch(r.data.url);
                                                    else
                                                        Alert.alert(
                                                            ui("Payment pending"),
                                                        );
                                                } catch (err: any) {
                                                    Alert.alert(
                                                        ui("Checkout"),
                                                        err.message,
                                                    );
                                                }
                                            }}
                                        />
                                    )}
                                {!!e.amount &&
                                    e.gateway !== "razorpay" &&
                                    e.open &&
                                    !e.response && (
                                        <Button
                                            title={"Pay INR " + e.amount}
                                            onPress={() =>
                                                launch(e.paymentLink!)
                                            }
                                        />
                                    )}
                                {["Forms", "Events"].includes(e.kind) && (
                                    <ProgramForm
                                        entry={e}
                                        key={e.fingerprint}
                                        onSubmitted={(result) => {
                                            const pending =
                                                result.status ===
                                                "payment pending";
                                            const message =
                                                e.success ||
                                                policy?.successDescription ||
                                                result.message;
                                            celebrate(
                                                e,
                                                e.kind === "Forms" && !pending
                                                    ? message
                                                    : [
                                                          pending
                                                              ? result.message
                                                              : message,
                                                          "#" +
                                                              result.id +
                                                              " - " +
                                                              result.status,
                                                      ].join("\n"),
                                                pending,
                                            );
                                            if (
                                                !e.amount ||
                                                e.gateway !== "razorpay"
                                            )
                                                close();
                                        }}
                                    />
                                )}
                                {needsAck && (
                                    <Button
                                        title="Acknowledge"
                                        onPress={async () => {
                                            try {
                                                await read(e, true);
                                                refresh?.();
                                                close();
                                            } catch {
                                                Alert.alert(
                                                    ui("Unable to confirm. Please try again."),
                                                );
                                            }
                                        }}
                                    />
                                )}
                            </ProgramLayout>
                        )
                    )}
                </Modal>
            )}
        </Context.Provider>
    );
}
export function PushOptIn() {
    const ui = useUiText();
    const confirmed = React.useContext(PushSuccess);
    if (!Constants.easConfig?.projectId) return null;
    return (
        <Button
            secondary
            title="Enable push notifications"
            onPress={async () => {
                try {
                    const n = await import("expo-notifications");
                    if (Platform.OS === "android")
                        await n.setNotificationChannelAsync("default", {
                            name: "Notifications",
                            importance: n.AndroidImportance.DEFAULT,
                        });
                    if (!(await n.requestPermissionsAsync()).granted)
                        return Alert.alert(
                            ui("Notifications are disabled in device settings."),
                        );
                    const { data: token } = await n.getExpoPushTokenAsync({
                        projectId: Constants.easConfig?.projectId,
                    });
                    await api("device", "POST", { token });
                    await SecureStore.setItemAsync("pushToken", token);
                    confirmed();
                } catch {
                    Alert.alert(ui("Could not register this device."));
                }
            }}
        />
    );
}

function ProgramLayout({
    entry: e,
    onClose,
    children,
}: React.PropsWithChildren<{ entry: Program; onClose?: () => void }>) {
    const ui = useUiText();
    const c = useTheme() as any;
    if (["Forms", "Events"].includes(e.kind))
        return (
            <FormLayout entry={e} onClose={onClose}>
                {!!e.severity && <Label bold>{e.severity}</Label>}
                {children}
            </FormLayout>
        );
    const hasContent = !!(
        e.severity ||
        e.image ||
        e.images?.length ||
        e.body ||
        e.eventDate ||
        e.venue ||
        e.blocks?.length ||
        e.document ||
        e.video ||
        e.link ||
        e.amount ||
        e.terms ||
        e.paymentLink ||
        e.fields?.length ||
        e.response
    );
    return (
        <SafeAreaView
            edges={["top", "left", "right"]}
            style={{ flex: 1, backgroundColor: "#650530" }}
        >
            <View
                style={{
                    minHeight: 52,
                    paddingHorizontal: 52,
                    alignItems: "center",
                    justifyContent: "center",
                    paddingVertical: 9,
                }}
            >
                {!!onClose && (
                    <Pressable
                        accessibilityRole="button"
                        accessibilityLabel={ui("Back")}
                        onPress={onClose}
                        style={{
                            position: "absolute",
                            left: 4,
                            width: 42,
                            height: 44,
                            justifyContent: "center",
                            alignItems: "center",
                        }}
                    >
                        <Ionicons name="arrow-back" color="white" size={24} />
                    </Pressable>
                )}
                <Text
                    numberOfLines={1}
                    style={{
                        textAlign: "center",
                        fontFamily: c.systemFont ? undefined : fonts.bold,
                        fontWeight: c.systemFont ? "600" : undefined,
                        color: "white",
                        fontSize: 18,
                    }}
                >
                    {e.title}
                </Text>
            </View>
            <SafeAreaView
                edges={["bottom"]}
                style={{
                    flex: 1,
                    backgroundColor: c.bg || "#FFF8F5",
                }}
            >
                <ScrollView
                    style={{ flex: 1 }}
                    contentContainerStyle={{ paddingBottom: 32 }}
                    showsVerticalScrollIndicator={false}
                >
                    <View
                        style={{
                            width: "100%",
                            maxWidth: 590,
                            alignSelf: "center",
                            gap: 12,
                            padding: 14,
                        }}
                    >
                        {!!e.severity && <Label bold>{e.severity}</Label>}
                        {!!(e.image || e.images?.length) && (
                            <ScrollView horizontal>
                                {[e.image, ...(e.images || [])]
                                    .filter(Boolean)
                                    .map((uri, i) => (
                                        <Image
                                            key={i}
                                            source={uri}
                                            contentFit="contain"
                                            style={{
                                                width: 290,
                                                height: 220,
                                                borderRadius: 16,
                                            }}
                                        />
                                    ))}
                            </ScrollView>
                        )}
                        {children}
                        {!hasContent && (
                            <View
                                style={{
                                    alignItems: "center",
                                    paddingVertical: 44,
                                    paddingHorizontal: 20,
                                    gap: 10,
                                }}
                            >
                                <View
                                    style={{
                                        width: 88,
                                        height: 88,
                                        borderRadius: 44,
                                        backgroundColor:
                                            c.pink || "#FBE5E9",
                                        alignItems: "center",
                                        justifyContent: "center",
                                        marginBottom: 4,
                                    }}
                                >
                                    <Ionicons
                                        name="information-circle-outline"
                                        size={42}
                                        color={c.brand || "#880E4F"}
                                    />
                                </View>
                                <Label bold size={18}>
                                    {ui("More details coming soon")}</Label>
                                <Label muted>
                                    {ui("There is no additional content for this update yet. Please check back later.")}</Label>
                            </View>
                        )}
                    </View>
                </ScrollView>
            </SafeAreaView>
        </SafeAreaView>
    );
}
