import { useUiText } from "../../core/uiText";
import React, { useEffect, useRef } from "react";
import {
    Animated,
    FlatList,
    Pressable,
    StyleSheet,
    Text,
    View,
    useWindowDimensions,
} from "react-native";

import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import { useConfig } from "../../core/config";
import { Match } from "../../core/api";
import { Label, useTheme } from "../../ui";
import { fonts, shadow } from "../../ui/theme";
import ProfileCard from "../matches/ProfileCard";

export function useHomeColors() {
    const c = useTheme();
    if (c.dark) return c;
    function color(value: string, original: string, next: string) {
        return value.toUpperCase() === original ? next : value;
    }
    return {
        ...c,
        bg: color(c.bg, "#FFF8F5", "#FFF5F7"),
        brand: color(c.brand, "#880E4F", "#920044"),
        pink: color(c.pink, "#FBE5E9", "#FCE4EC"),
        ink: color(c.ink, "#30121F", "#301020"),
        muted: color(c.muted, "#78666E", "#807078"),
        accent: color(c.accent, "#A60946", "#D81B60"),
    };
}
const styles = StyleSheet.create({
    row: { flexDirection: "row", alignItems: "center", gap: 8 },
    center: { alignItems: "center", justifyContent: "center" },
    control: {
        width: 40,
        height: 44,
        alignItems: "center",
        justifyContent: "center",
    },
    pill: {
        ...shadow,
        borderWidth: 1,
        borderRadius: 24,
        paddingHorizontal: 11,
        paddingVertical: 7,
    },
    card: { ...shadow, borderRadius: 18, padding: 14 },
    half: {
        width: 30,
        height: 60,
        overflow: "hidden",
        position: "absolute",
        top: 0,
    },
});
export function WelcomeSection({
    name,
    greeting,
    views,
}: {
    name?: string;
    greeting?: string;
    views?: number;
}) {
    const ui = useUiText();
    const c = useHomeColors(),
        { items } = useConfig();
    const label = items["index.visitors"]?.label;
    return (
        <View style={[styles.row, { flexWrap: "wrap", paddingHorizontal: 3 }]}>
            {greeting && (
                <View style={{ flex: 1, minWidth: 175 }}>
                    <Label size={22} bold>
                        {ui(greeting === "Greeting" ? "Hello" : greeting)}
                        {name ? ", " + name.trim().split(/\s+/)[0] : ""}{" "}
                        {"\u{1F44B}"}
                    </Label>
                    <Label size={13}>{ui("Find your perfect life partner")}</Label>
                </View>
            )}
            {views != null && (
                <View
                    style={[
                        styles.row,
                        styles.pill,
                        {
                            backgroundColor: c.card,
                            borderColor: c.pink,
                            maxWidth: "100%",
                        },
                    ]}
                >
                    <Ionicons name="people" color={c.brand} size={17} />
                    <Text
                        style={{
                            color: c.brand,
                            fontFamily: c.systemFont ? undefined : fonts.bold,
                            fontWeight: c.systemFont ? "600" : undefined,
                            fontSize: 12,
                            flexShrink: 1,
                        }}
                    >
                        {views}{" "}
                        {ui(views === 1 && label === "Visitors"
                            ? "Visitor"
                            : label)}
                    </Text>
                </View>
            )}
        </View>
    );
}
export function ProfileCompletionCard({
    percent,
    onPress,
}: {
    percent: number;
    onPress: () => void;
}) {
    const ui = useUiText();
    const c = useHomeColors(),
        value = Math.max(0, Math.min(100, percent)),
        progress = useRef(new Animated.Value(0)).current;
    useEffect(() => {
        const anim = Animated.timing(progress, {
            toValue: value,
            duration: 650,
            useNativeDriver: false,
        });
        anim.start();
        return () => anim.stop();
    }, [value, progress]);
    return (
        <Pressable
            onPress={onPress}
            accessibilityRole="button"
            style={({ pressed }) => [
                styles.row,
                styles.card,
                {
                    backgroundColor: c.card,
                    opacity: pressed ? 0.8 : 1,
                    gap: 13,
                },
            ]}
        >
            <View
                style={[
                    styles.center,
                    {
                        width: 60,
                        height: 60,
                        overflow: "hidden",
                        borderRadius: 30,
                        backgroundColor: c.pink,
                    },
                ]}
            >
                {[0, 1].map((i) => (
                    <View key={i} style={[styles.half, { left: i ? 0 : 30 }]}>
                        <Animated.View
                            style={{
                                width: 60,
                                height: 60,
                                left: i ? 0 : -30,
                                transform: [
                                    {
                                        rotate: progress.interpolate({
                                            inputRange: [i * 50, i * 50 + 50],
                                            outputRange: ["0deg", "180deg"],
                                            extrapolate: "clamp",
                                        }),
                                    },
                                ],
                            }}
                        >
                            <View
                                style={{
                                    width: 30,
                                    height: 60,
                                    left: i ? 30 : 0,
                                    backgroundColor: i ? c.accent : c.brand,
                                }}
                            />
                        </Animated.View>
                    </View>
                ))}
                <View
                    style={[
                        styles.center,
                        {
                            width: 50,
                            height: 50,
                            borderRadius: 25,
                            backgroundColor: c.card,
                        },
                    ]}
                >
                    <Text
                        style={{
                            color: c.brand,
                            fontFamily: c.systemFont ? undefined : fonts.bold,
                            fontWeight: c.systemFont ? "600" : undefined,
                            fontSize: 13,
                        }}
                    >
                        {value}%
                    </Text>
                </View>
            </View>
            <View style={{ flex: 1, gap: 3 }}>
                <Label bold size={14}>
                    {ui(value >= 100
                        ? "Your profile is complete!"
                        : "Complete your profile")}
                </Label>
                <Label muted size={11}>
                    {ui(value >= 100
                        ? "Start exploring matches now"
                        : "Add more details to get better matches")}
                </Label>
                <View
                    style={{
                        height: 6,
                        backgroundColor: c.line,
                        borderRadius: 6,
                        marginTop: 5,
                    }}
                >
                    <Animated.View
                        style={{
                            height: 6,
                            borderRadius: 6,
                            backgroundColor: c.brand,
                            width: progress.interpolate({
                                inputRange: [0, 100],
                                outputRange: ["0%", "100%"],
                            }),
                        }}
                    />
                </View>
            </View>
            <Ionicons name="chevron-forward" size={20} color={c.brand} />
        </Pressable>
    );
}
export function QuickActionGrid() {
    const ui = useUiText();
    const cfg = useConfig(),
        c = useHomeColors();
    return (
        <View style={{ flexDirection: "row", flexWrap: "wrap", rowGap: 12 }}>
            {cfg.navigation.quick.map((key) => {
                const { label, icon } = cfg.items[key];
                return (
                    <Pressable
                        key={key}
                        onPress={() =>
                            router.push(
                                (["matches", "interests"].includes(key)
                                    ? "/(tabs)/"
                                    : "/") + key,
                            )
                        }
                        style={({ pressed }) => ({
                            width: "25%",
                            alignItems: "center",
                            gap: 6,
                            transform: [{ scale: pressed ? 0.94 : 1 }],
                        })}
                    >
                        <View
                            style={[
                                styles.center,
                                {
                                    backgroundColor: c.pink,
                                    width: "76%",
                                    height: 49,
                                    borderRadius: 17,
                                },
                            ]}
                        >
                            <Ionicons
                                name={icon as keyof typeof Ionicons.glyphMap}
                                color={c.brand}
                                size={25}
                            />
                        </View>
                        <Text
                            style={{
                                textAlign: "center",
                                fontFamily: c.systemFont
                                    ? undefined
                                    : fonts.bold,
                                fontWeight: c.systemFont ? "600" : undefined,
                                fontSize: 11,
                                color: c.ink,
                            }}
                        >
                            {ui(label)}
                        </Text>
                    </Pressable>
                );
            })}
        </View>
    );
}
export function HomeSkeleton() {
    const c = useHomeColors(),
        pulse = useRef(new Animated.Value(0.4)).current;
    useEffect(() => {
        const a = Animated.loop(
            Animated.sequence(
                [1, 0.4].map((toValue) =>
                    Animated.timing(pulse, {
                        toValue,
                        duration: 650,
                        useNativeDriver: true,
                        isInteraction: false,
                    }),
                ),
            ),
        );
        a.start();
        return () => a.stop();
    }, [pulse]);
    return (
        <Animated.View style={[styles.row, { opacity: pulse }]}>
            {[1, 2, 3].map((i) => (
                <View
                    key={i}
                    style={{
                        flex: 1,
                        aspectRatio: 0.88,
                        backgroundColor: c.line,
                        borderRadius: 14,
                    }}
                />
            ))}
        </Animated.View>
    );
}
export function RecentlyJoinedSection({ profiles }: { profiles: Match[] }) {
    const { width } = useWindowDimensions();
    return (
        <FlatList
            horizontal
            showsHorizontalScrollIndicator={false}
            data={profiles}
            keyExtractor={(p) => String(p.id)}
            contentContainerStyle={{ gap: 10 }}
            renderItem={({ item }) => (
                <ProfileCard
                    profile={item}
                    tileWidth={Math.min(185, (width - 48) / 3)}
                />
            )}
        />
    );
}
