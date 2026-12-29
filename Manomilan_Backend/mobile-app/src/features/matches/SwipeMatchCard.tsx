import { useUiText } from "../../core/uiText";
import { useConfig } from "../../core/config";
import { useInterest } from "./useInterest";
import { shadow, fonts } from "../../ui/theme";
import { Text, useWindowDimensions } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { Ionicons } from "@expo/vector-icons";
import React, { useCallback, useMemo, useRef, useState } from "react";
import {
    Animated,
    PanResponder,
    Pressable,
    View,
} from "react-native";
import Image from "../../ui/ProfileImage";
import { Label, useTheme } from "../../ui";
import { Match } from "../../core/api";

type Props = {
    profile: Match;
    onAdvance: () => void;
    onOpen: () => void;
};

export default function SwipeMatchCard({ profile, onAdvance, onOpen }: Props) {
    const ui = useUiText();
    const cfg = useConfig();
    const c = useTheme();
    const { width, height } = useWindowDimensions();
    const interest = useInterest(profile.id, profile.interest_id);
    const position = useRef(new Animated.ValueXY()).current;
    const locked = useRef(false);
    const [animating, setAnimating] = useState(false);
    const threshold = Math.min(width * 0.24, 120);
    const cardHeight = Math.min(Math.max(height * 0.48, 340), 460);

    const resetPosition = useCallback(() => {
        Animated.spring(position, {
            toValue: { x: 0, y: 0 },
            useNativeDriver: false,
            speed: 18,
            bounciness: 7,
        }).start();
    }, [position]);

    const swipeAway = useCallback(
        (direction: -1 | 1, complete: () => void) => {
            setAnimating(true);
            Animated.timing(position, {
                toValue: { x: direction * (width + 100), y: 0 },
                duration: 220,
                useNativeDriver: false,
            }).start(({ finished }) => {
                if (finished) complete();
                position.setValue({ x: 0, y: 0 });
                setAnimating(false);
                locked.current = false;
            });
        },
        [position, width],
    );

    const pass = useCallback(() => {
        if (locked.current) return;
        locked.current = true;
        swipeAway(-1, onAdvance);
    }, [onAdvance, swipeAway]);

    const like = useCallback(async () => {
        if (locked.current || !cfg.can("interests.send")) return;
        if (interest.sent) {
            locked.current = true;
            swipeAway(1, onAdvance);
            return;
        }

        locked.current = true;
        setAnimating(true);
        try {
            await interest.send();
            swipeAway(1, onAdvance);
        } catch {
            locked.current = false;
            setAnimating(false);
            resetPosition();
        }
    }, [cfg, interest, onAdvance, resetPosition, swipeAway]);

    const panResponder = useMemo(
        () =>
            PanResponder.create({
                onStartShouldSetPanResponder: () => false,
                onMoveShouldSetPanResponder: (_, gesture) =>
                    Math.abs(gesture.dx) > 10 &&
                    Math.abs(gesture.dx) > Math.abs(gesture.dy) * 1.15,
                onPanResponderMove: Animated.event(
                    [null, { dx: position.x, dy: position.y }],
                    { useNativeDriver: false },
                ),
                onPanResponderRelease: (_, gesture) => {
                    if (gesture.dx < -threshold) pass();
                    else if (gesture.dx > threshold && cfg.can("interests.send"))
                        void like();
                    else resetPosition();
                },
                onPanResponderTerminate: resetPosition,
            }),
        [cfg, like, pass, position, resetPosition, threshold],
    );

    const rotate = position.x.interpolate({
        inputRange: [-width, 0, width],
        outputRange: ["-12deg", "0deg", "12deg"],
        extrapolate: "clamp",
    });
    const passOpacity = position.x.interpolate({
        inputRange: [-threshold * 1.5, -threshold * 0.65, 0],
        outputRange: [1, 0, 0],
        extrapolate: "clamp",
    });
    const likeOpacity = position.x.interpolate({
        inputRange: [0, threshold * 0.65, threshold * 1.5],
        outputRange: [0, 0, 1],
        extrapolate: "clamp",
    });
    const name = [profile.full_name, profile.age].filter(Boolean).join(", ");
    const detail = profile.profession || profile.education;

    return (
        <View style={{ width: "100%", alignItems: "center", gap: 12 }}>
            <View
                style={{
                    width: "100%",
                    height: cardHeight + 10,
                    justifyContent: "center",
                }}
            >
                <View
                    pointerEvents="none"
                    style={{
                        position: "absolute",
                        top: 8,
                        left: 9,
                        right: 9,
                        height: cardHeight,
                        borderRadius: c.radius + 6,
                        backgroundColor: c.line,
                        transform: [{ scale: 0.97 }],
                    }}
                />
                <Animated.View
                    {...panResponder.panHandlers}
                    style={{
                        height: cardHeight,
                        width: "100%",
                        borderRadius: c.radius + 6,
                        overflow: "hidden",
                        backgroundColor: c.card,
                        ...shadow,
                        transform: [
                            { translateX: position.x },
                            { translateY: position.y },
                            { rotate },
                        ],
                    }}
                >
                    <Pressable
                        disabled={!cfg.can("detail")}
                        onPress={onOpen}
                        accessibilityRole="button"
                        accessibilityLabel={ui("Open " + name + "'s profile")}
                        style={{ flex: 1 }}
                    >
                        <Image
                            source={{ uri: profile.photo_url || "" }}
                            contentFit="cover"
                            contentPosition="top center"
                            cachePolicy="memory-disk"
                            style={{ width: "100%", height: "100%" }}
                        />
                        <LinearGradient
                            colors={["transparent", "#240914ef"]}
                            style={{
                                position: "absolute",
                                inset: 0,
                                justifyContent: "flex-end",
                                padding: 18,
                                gap: 6,
                            }}
                        >
                            {profile.liked && (
                                <Ionicons name="heart" size={18} color="white" accessibilityLabel={ui("Liked")} />
                            )}
                            {profile.verified && (
                                <View
                                    style={{
                                        flexDirection: "row",
                                        alignItems: "center",
                                        alignSelf: "flex-start",
                                        gap: 4,
                                        borderRadius: 16,
                                        paddingHorizontal: 9,
                                        paddingVertical: 4,
                                        backgroundColor: "#920044",
                                    }}
                                >
                                    <Ionicons
                                        name="checkmark-circle"
                                        size={14}
                                        color="white"
                                    />
                                    <Text
                                        style={{
                                            color: "white",
                                            fontSize: 11,
                                            fontFamily: c.systemFont
                                                ? undefined
                                                : fonts.bold,
                                            fontWeight: c.systemFont
                                                ? "600"
                                                : undefined,
                                        }}
                                    >
                                        {ui("Verified")}</Text>
                                </View>
                            )}
                            <Text
                                numberOfLines={2}
                                style={{
                                    color: "white",
                                    fontFamily: c.systemFont
                                        ? undefined
                                        : fonts.bold,
                                    fontWeight: c.systemFont ? "600" : undefined,
                                    fontSize: 23,
                                }}
                            >
                                {name}
                            </Text>
                            {!!detail && (
                                <Text
                                    numberOfLines={1}
                                    style={{
                                        color: "white",
                                        fontFamily: c.systemFont
                                            ? undefined
                                            : fonts.body,
                                        fontSize: 14,
                                    }}
                                >
                                    {detail}
                                </Text>
                            )}
                            {!!profile.city && (
                                <View
                                    style={{
                                        flexDirection: "row",
                                        alignItems: "center",
                                        gap: 5,
                                    }}
                                >
                                    <Ionicons
                                        name="location-outline"
                                        size={15}
                                        color="white"
                                    />
                                    <Text
                                        numberOfLines={1}
                                        style={{
                                            color: "white",
                                            fontFamily: c.systemFont
                                                ? undefined
                                                : fonts.body,
                                            fontSize: 13,
                                        }}
                                    >
                                        {profile.city}
                                    </Text>
                                </View>
                            )}
                            {!!profile.match_reasons?.[0] && (
                                <Text
                                    numberOfLines={1}
                                    style={{
                                        color: "#ffe3ed",
                                        fontFamily: c.systemFont
                                            ? undefined
                                            : fonts.body,
                                        fontSize: 12,
                                    }}
                                >
                                    {profile.match_reasons[0]}
                                </Text>
                            )}
                        </LinearGradient>
                    </Pressable>
                    <Animated.View
                        pointerEvents="none"
                        style={{
                            position: "absolute",
                            top: 24,
                            right: 18,
                            borderWidth: 3,
                            borderColor: "#12A66A",
                            borderRadius: 8,
                            paddingHorizontal: 12,
                            paddingVertical: 5,
                            opacity: likeOpacity,
                            transform: [{ rotate: "12deg" }],
                        }}
                    >
                        <Text
                            style={{
                                color: "#12A66A",
                                fontFamily: c.systemFont
                                    ? undefined
                                    : fonts.bold,
                                fontWeight: c.systemFont ? "600" : undefined,
                                fontSize: 13,
                            }}
                        >
                            {ui("INTERESTED")}</Text>
                    </Animated.View>
                    <Animated.View
                        pointerEvents="none"
                        style={{
                            position: "absolute",
                            top: 24,
                            left: 18,
                            borderWidth: 3,
                            borderColor: "#D94362",
                            borderRadius: 8,
                            paddingHorizontal: 12,
                            paddingVertical: 5,
                            opacity: passOpacity,
                            transform: [{ rotate: "-12deg" }],
                        }}
                    >
                        <Text
                            style={{
                                color: "#D94362",
                                fontFamily: c.systemFont
                                    ? undefined
                                    : fonts.bold,
                                fontWeight: c.systemFont ? "600" : undefined,
                                fontSize: 13,
                            }}
                        >
                            {ui("PASS")}</Text>
                    </Animated.View>
                </Animated.View>
            </View>

            <View
                style={{
                    width: "100%",
                    flexDirection: "row",
                    justifyContent: "center",
                    alignItems: "center",
                    gap: 24,
                }}
            >
                <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={ui("Pass profile")}
                    disabled={animating}
                    onPress={pass}
                    style={{
                        width: 58,
                        height: 58,
                        alignItems: "center",
                        justifyContent: "center",
                        borderRadius: 30,
                        backgroundColor: c.card,
                        borderWidth: 1,
                        borderColor: c.line,
                        ...shadow,
                    }}
                >
                    <Ionicons name="close" size={28} color="#D94362" />
                </Pressable>
                {cfg.can("interests.send") && (
                    <Pressable
                        accessibilityRole="button"
                        accessibilityLabel={ui(interest.sent ? "Interest already sent" : "Send interest")}
                        disabled={animating || interest.busy}
                        onPress={() => void like()}
                        style={{
                            minWidth: 170,
                            height: 54,
                            paddingHorizontal: 18,
                            flexDirection: "row",
                            alignItems: "center",
                            justifyContent: "center",
                            gap: 8,
                            borderRadius: 28,
                            backgroundColor: c.brand,
                            opacity: animating || interest.busy ? 0.65 : 1,
                        }}
                    >
                        <Ionicons
                            name={interest.sent ? "checkmark-circle" : "heart"}
                            size={21}
                            color="white"
                        />
                        <Text
                            style={{
                                color: "white",
                                fontFamily: c.systemFont
                                    ? undefined
                                    : fonts.bold,
                                fontWeight: c.systemFont ? "600" : undefined,
                                fontSize: 14,
                            }}
                        >
                            {ui(interest.sent ? "Interest sent" : "Send Interest")}
                        </Text>
                    </Pressable>
                )}
            </View>
            {interest.error && <Label size={12}>{ui(interest.error.message)}</Label>}
            <Label size={11} muted>
                {ui("Swipe left to pass · Swipe right to send interest")}</Label>
        </View>
    );
}
