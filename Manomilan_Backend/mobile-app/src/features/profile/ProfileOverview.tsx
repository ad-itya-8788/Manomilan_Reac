import { useUiText } from "../../core/uiText";
import React, { useEffect, useRef, useState } from "react";
import {
    AccessibilityInfo,
    Animated,
    Modal,
    Pressable,
    ScrollView,
    StyleSheet,
    Text,
    useWindowDimensions,
    View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { LinearGradient } from "expo-linear-gradient";
import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";

import { useConfig } from "../../core/config";

import { Label } from "../../ui";
import { fonts, shadow } from "../../ui/theme";
import Photo from "../../ui/ProfileImage";
import { useHomeColors } from "../home/Home";

export type OwnProfile = {
    full_name?: string;
    registration_number?: string;
    profile_id?: string;
    photo_url?: string;
    profile_photo_url?: string;
    profile_completion?: number;
    verification_status?: string;
    details?: { about?: string };
};
type Motion = { motion: boolean | null };
const styles = StyleSheet.create({
    row: { flexDirection: "row", alignItems: "center", gap: 8 },
    center: { alignItems: "center", justifyContent: "center" },
    icon: {
        width: 42,
        height: 44,
        alignItems: "center",
        justifyContent: "center",
    },
    camera: {
        position: "absolute",
        right: -2,
        bottom: 1,
        padding: 5,
        borderRadius: 18,
        borderWidth: 2,
        borderColor: "white",
    },
    card: { ...shadow, borderRadius: 18, padding: 14, gap: 12, borderWidth: 1 },
    edit: {
        alignSelf: "center",
        paddingHorizontal: 24,
        minHeight: 38,
        borderRadius: 24,
        borderWidth: 1,
        justifyContent: "center",
    },
    tile: {
        ...shadow,
        flex: 1,
        borderRadius: 16,
        borderWidth: 1,
        overflow: "visible",
    },
    tileInner: {
        paddingVertical: 12,
        paddingHorizontal: 9,
        flex: 1,
        gap: 6,
        minHeight: 76,
    },
    art: {
        width: 36,
        height: 38,
        borderRadius: 12,
        alignItems: "center",
        justifyContent: "center",
    },
    button: {
        borderRadius: 28,
        paddingVertical: 12,
        justifyContent: "center",
        minHeight: 46,
    },
    overlay: {
        flex: 1,
        backgroundColor: "#22081488",
        padding: 22,
        justifyContent: "center",
    },
    dialog: {
        maxWidth: 370,
        width: "100%",
        alignSelf: "center",
        borderRadius: 22,
        padding: 20,
    },
});
export function useProfileMotion() {
    const [motion, allow] = useState<boolean | null>(null);
    useEffect(() => {
        let live = true;
        const sub = AccessibilityInfo.addEventListener(
            "reduceMotionChanged",
            (v) => {
                live = false;
                allow(!v);
            },
        );
        AccessibilityInfo.isReduceMotionEnabled()
            .then((v) => {
                if (live) allow(!v);
            })
            .catch(() => {
                if (live) allow(false);
            });
        return () => {
            live = false;
            sub.remove();
        };
    }, []);
    return motion;
}
export function ProfileAvatar({ profile }: { profile?: OwnProfile | null }) {
    const ui = useUiText();
    const cfg = useConfig(),
        c = useHomeColors();
    const size = useWindowDimensions().width < 360 ? 66 : 84;
    if (!cfg.can("photos")) return null;
    return (
        <View style={{ width: size, height: size }}>
            <Photo
                source={{
                    uri: profile?.photo_url || profile?.profile_photo_url || "",
                }}
                cachePolicy="memory-disk"
                contentFit="cover"
                contentPosition="top"
                style={{
                    width: size,
                    height: size,
                    borderRadius: size / 2,
                    borderWidth: 2,
                    borderColor: c.card,
                }}
            />
            {cfg.nav("photos") && cfg.can("photos.upload") && (
                <Pressable
                    accessibilityLabel={ui("Update profile photo")}
                    accessibilityRole="button"
                    hitSlop={8}
                    onPress={() => router.push("/photos")}
                    style={[styles.camera, { backgroundColor: c.button }]}
                >
                    <Ionicons name="camera" color="white" size={15} />
                </Pressable>
            )}
        </View>
    );
}
export function ProfileCompletionBar({
    value,
    motion,
}: { value: number } & Motion) {
    const ui = useUiText();
    const c = useHomeColors(),
        percent = Math.max(0, Math.min(100, value));
    const progress = useRef(new Animated.Value(0)).current;
    useEffect(() => {
        if (motion === null) return;
        if (!motion) {
            progress.setValue(percent);
            return;
        }
        const animation = Animated.timing(progress, {
            toValue: percent,
            duration: 600,
            useNativeDriver: false,
        });
        animation.start();
        return () => animation.stop();
    }, [motion, percent, progress]);
    return (
        <View
            accessibilityRole="progressbar"
            accessibilityLabel={ui("Profile completion")}
            accessibilityValue={{ min: 0, max: 100, now: percent }}
            style={{ marginTop: 8 }}
        >
            <Label size={12}>
                {ui(percent === 100 ? "Profile Completed" : "Profile completion")}
            </Label>
            <View style={styles.row}>
                <View
                    style={{
                        flex: 1,
                        backgroundColor: c.pink,
                        height: 7,
                        borderRadius: 6,
                        overflow: "hidden",
                    }}
                >
                    <Animated.View
                        style={{
                            width: progress.interpolate({
                                inputRange: [0, 100],
                                outputRange: ["0%", "100%"],
                            }),
                        }}
                    >
                        <LinearGradient
                            colors={[c.button, c.accent]}
                            start={{ x: 0, y: 0 }}
                            end={{ x: 1, y: 0 }}
                            style={{ height: 7, borderRadius: 6 }}
                        />
                    </Animated.View>
                </View>
                <Text
                    style={{
                        color: c.brand,
                        fontFamily: c.systemFont ? undefined : fonts.bold,
                        fontWeight: c.systemFont ? "600" : undefined,
                        fontSize: 13,
                    }}
                >
                    {percent}%
                </Text>
            </View>
        </View>
    );
}
export function UserProfileCard({
    profile: p,
    name,
    motion,
}: { profile?: OwnProfile | null; name?: string } & Motion) {
    const ui = useUiText();
    const cfg = useConfig(),
        c = useHomeColors();
    const id = p?.registration_number || p?.profile_id;
    const edit =
        cfg.nav("edit-profile") &&
        cfg.can("edit-profile.edit") &&
        (!!p || cfg.can("edit-profile.create"));
    const verified =
        cfg.can("profile.verification") &&
        p?.verification_status === "Completed";
    return (
        <View
            style={[
                styles.card,
                { backgroundColor: c.card, borderColor: c.pink },
            ]}
        >
            <LinearGradient
                pointerEvents="none"
                colors={[c.pink, c.card, c.card]}
                style={[
                    StyleSheet.absoluteFill,
                    { borderRadius: 18, opacity: 0.6 },
                ]}
            />
            <View style={[styles.row, { gap: 11 }]}>
                <ProfileAvatar profile={p} />
                <View style={{ flex: 1 }}>
                    <View style={[styles.row, { gap: 5 }]}>
                        <Text
                            style={{
                                flexShrink: 1,
                                fontFamily: c.systemFont ? undefined : fonts.bold,
                                fontWeight: c.systemFont ? "600" : undefined,
                                color: c.ink,
                                fontSize: 17,
                                lineHeight: 23,
                            }}
                        >
                            {p?.full_name || name}
                        </Text>
                        {verified && (
                            <Ionicons
                                name="checkmark-circle"
                                accessibilityLabel={ui("Verified profile")}
                                size={19}
                                color={c.brand}
                            />
                        )}
                    </View>
                    {id ? (
                        <Label muted size={13}>
                            {id}
                        </Label>
                    ) : (
                        !p && (
                            <Label muted size={12}>
                                {ui(cfg.matchingNeedsProfile ? "Create your profile to see matches" : "Create your matrimonial profile")}</Label>
                        )
                    )}
                    {p?.profile_completion != null && (
                        <ProfileCompletionBar
                            value={p.profile_completion}
                            motion={motion}
                        />
                    )}
                </View>
            </View>
            {edit && (
                <Pressable
                    accessibilityRole="button"
                    onPress={() => router.push("/edit-profile")}
                    style={({ pressed }) => [
                        styles.row,
                        styles.edit,
                        {
                            borderColor: c.brand,
                            backgroundColor: pressed ? c.pink : c.card,
                        },
                    ]}
                >
                    <Ionicons name="create-outline" size={18} color={c.brand} />
                    <Text
                        style={{
                            fontFamily: c.systemFont ? undefined : fonts.bold,
                            fontWeight: c.systemFont ? "600" : undefined,
                            color: c.brand,
                            flexShrink: 1,
                        }}
                    >
                        {ui(cfg.items["edit-profile"].label)}
                    </Text>
                </Pressable>
            )}
            {cfg.can("profile.biography") && (
                <Text
                    style={{
                        textAlign: "center",
                        color: c.ink,
                        fontFamily: c.systemFont ? undefined : fonts.body,
                        fontSize: 12,
                        lineHeight: 18,
                    }}
                >
                    {p?.details?.about ||
                        cfg.items["profile.biography"].description ||
                        ui("Share a little about the life you would love to build.")}
                </Text>
            )}
        </View>
    );
}
const subtitles: Record<string, string> = {
    "edit-profile": "Update your personal and contact details",
    preferences: "Set your ideal partner criteria",
    photos: "Add, update or remove photos",
    shortlists: "View profiles you liked",
    "recently-viewed": "Profiles you recently visited",
    "event-payments": "View payments and receipts",
    settings: "App and account settings",
    safety: "Manage your privacy and stay safe",
    password: "Update your account password",
    notifications: "View your latest updates",
};
export function ProfileActionCard({
    screen,
    motion,
    compact,
}: { screen: string; compact: boolean } & Motion) {
    const ui = useUiText();
    const cfg = useConfig(),
        c = useHomeColors(),
        item = cfg.items[screen];
    const scale = useRef(new Animated.Value(1)).current;
    const press = (toValue: number) => {
        if (motion)
            Animated.spring(scale, {
                toValue,
                useNativeDriver: true,
                speed: 30,
                bounciness: 1,
            }).start();
    };
    if (!item) return null;
    const description = item.description || subtitles[screen];
    return (
        <Animated.View
            style={[
                styles.tile,
                {
                    backgroundColor: c.card,
                    borderColor: c.pink,
                    transform: [{ scale: motion ? scale : 1 }],
                },
            ]}
        >
            <Pressable
                accessibilityRole="button"
                accessibilityLabel={ui(item.label)}
                accessibilityHint={ui(description)}
                onPressIn={() => press(0.96)}
                onPressOut={() => press(1)}
                onPress={() => router.push("/" + screen)}
                style={[
                    styles.row,
                    styles.tileInner,
                    compact && { minHeight: 60 },
                ]}
            >
                <View style={[styles.art, { backgroundColor: c.pink }]}>
                    <Ionicons
                        name={
                            (item.icon ||
                                "ellipse-outline") as keyof typeof Ionicons.glyphMap
                        }
                        color={c.brand}
                        size={22}
                    />
                </View>
                <View style={{ flex: 1, gap: 3 }}>
                    <Text
                        style={{
                            fontFamily: c.systemFont ? undefined : fonts.bold,
                            fontWeight: c.systemFont ? "600" : undefined,
                            fontSize: 12.5,
                            lineHeight: 20,
                            color: c.ink,
                        }}
                    >
                        {ui(item.label)}
                    </Text>
                    {!!description && (
                        <Text
                            style={{
                                fontFamily: c.systemFont ? undefined : fonts.body,
                                fontSize: 11,
                                lineHeight: 18,
                                color: c.muted,
                            }}
                        >
                            {ui(description)}
                        </Text>
                    )}
                </View>
                <Ionicons name="chevron-forward" size={15} color={c.brand} />
            </Pressable>
        </Animated.View>
    );
}
export function ProfileActionGrid({
    motion,
    exists,
}: { exists: boolean } & Motion) {
    const cfg = useConfig(),
        { width, fontScale } = useWindowDimensions();
    const keys = cfg.navigation.menu.filter(
        (key) =>
            cfg.nav(key) &&
            key !== "notifications" && key !== "settings" &&
            (key !== "edit-profile" ||
                (cfg.can("edit-profile.edit") &&
                    (exists || cfg.can("edit-profile.create")))),
    );
    const columns = width / fontScale < 350 ? 1 : 2;
    const enter = useRef(new Animated.Value(0)).current;
    useEffect(() => {
        if (!motion) return;
        const a = Animated.timing(enter, {
            toValue: 1,
            duration: 280,
            useNativeDriver: true,
        });
        a.start();
        return () => a.stop();
    }, [motion, enter]);
    if (!keys.length) return null;
    return (
        <Animated.View
            style={{
                gap: 9,
                transform: [
                    {
                        translateY: motion
                            ? enter.interpolate({
                                  inputRange: [0, 1],
                                  outputRange: [7, 0],
                              })
                            : 0,
                    },
                ],
            }}
        >
            {Array.from(
                { length: Math.ceil(keys.length / columns) },
                (_, index) => {
                    const row = keys.slice(
                        index * columns,
                        (index + 1) * columns,
                    );
                    return (
                        <View
                            key={row[0]}
                            style={{ flexDirection: "row", gap: 8 }}
                        >
                            {row.map((key) => (
                                <ProfileActionCard
                                    key={key}
                                    screen={key}
                                    motion={motion}
                                    compact={row.length === 1}
                                />
                            ))}
                        </View>
                    );
                },
            )}
        </Animated.View>
    );
}
export function ProfileSkeleton() {
    const ui = useUiText();
    const c = useHomeColors();
    return (
        <View
            accessibilityLabel={ui("Loading profile")}
            style={[
                styles.card,
                { backgroundColor: c.card, borderColor: c.line },
            ]}
        >
            <View style={styles.row}>
                <View
                    style={{
                        height: 76,
                        width: 76,
                        borderRadius: 38,
                        backgroundColor: c.line,
                    }}
                />
                <View style={{ flex: 1, gap: 12 }}>
                    {[1, 2, 3].map((i) => (
                        <View
                            key={i}
                            style={{
                                height: 10,
                                width: i === 2 ? "55%" : "90%",
                                borderRadius: 6,
                                backgroundColor: c.line,
                            }}
                        />
                    ))}
                </View>
            </View>
            <View
                style={{
                    width: "60%",
                    alignSelf: "center",
                    height: 32,
                    borderRadius: 20,
                    backgroundColor: c.line,
                }}
            />
        </View>
    );
}
export function LogoutConfirmationModal({
    cancel,
    confirm,
}: {
    cancel: () => void;
    confirm: () => void;
}) {
    const ui = useUiText();
    const c = useHomeColors();
    return (
        <Modal transparent visible animationType="none" onRequestClose={cancel}>
            <SafeAreaView style={styles.overlay}>
                <View
                    accessibilityViewIsModal
                    style={[styles.dialog, { backgroundColor: c.card }]}
                >
                    <ScrollView contentContainerStyle={{ gap: 15 }}>
                        <Ionicons
                            name="log-out-outline"
                            color={c.brand}
                            size={36}
                        />
                        <Label bold size={19}>
                            {ui("Log out of Manomilan?")}</Label>
                        <Label muted>
                            {ui("You will need to sign in again to access your profile.")}</Label>
                        <View style={styles.row}>
                            {[false, true].map((yes) => (
                                <Pressable
                                    key={String(yes)}
                                    accessibilityRole="button"
                                    onPress={yes ? confirm : cancel}
                                    style={[
                                        styles.button,
                                        styles.center,
                                        {
                                            flex: 1,
                                            backgroundColor: yes
                                                ? c.button
                                                : c.pink,
                                        },
                                    ]}
                                >
                                    <Text
                                        style={{
                                            fontFamily: c.systemFont
                                                ? undefined
                                                : fonts.bold,
                                            fontWeight: c.systemFont
                                                ? "600"
                                                : undefined,
                                            color: yes ? "white" : c.brand,
                                        }}
                                    >
                                        {ui(yes ? "Logout" : "Cancel")}
                                    </Text>
                                </Pressable>
                            ))}
                        </View>
                    </ScrollView>
                </View>
            </SafeAreaView>
        </Modal>
    );
}
export function LogoutButton({
    busy,
    onLogout,
}: {
    busy: boolean;
    onLogout: () => void;
}) {
    const ui = useUiText();
    const [open, set] = useState(false),
        c = useHomeColors();
    return (
        <View style={{ marginHorizontal: 5, marginTop: 7 }}>
            <Pressable
                accessibilityRole="button"
                disabled={busy}
                onPress={() => set(true)}
            >
                <LinearGradient
                    colors={[c.button, "#60002e"]}
                    style={[
                        styles.row,
                        styles.button,
                        { opacity: busy ? 0.6 : 1 },
                    ]}
                >
                    <Ionicons name="log-out-outline" size={22} color="white" />
                    <Text
                        style={{
                            fontFamily: c.systemFont ? undefined : fonts.bold,
                            fontWeight: c.systemFont ? "600" : undefined,
                            color: "white",
                            fontSize: 16,
                        }}
                    >
                        {ui(busy ? "Logging out..." : "Logout")}
                    </Text>
                </LinearGradient>
            </Pressable>
            {open && (
                <LogoutConfirmationModal
                    cancel={() => set(false)}
                    confirm={() => {
                        set(false);
                        onLogout();
                    }}
                />
            )}
        </View>
    );
}
