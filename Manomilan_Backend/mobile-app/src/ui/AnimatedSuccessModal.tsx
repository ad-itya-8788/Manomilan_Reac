import { useUiText } from "../core/uiText";
import React, { useEffect, useRef, useState } from "react";
import {
    AccessibilityInfo,
    Animated,
    Easing,
    Pressable,
    ScrollView,
    StyleSheet,
    Text,
    View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { LinearGradient } from "expo-linear-gradient";
import { Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { fonts, useTheme } from "./theme";

type Effect = "balloons" | "confetti" | "hearts" | "fireworks" | "none";
export type SuccessNotice = {
    title: string;
    description: string;
    button: string;
    effect: Effect;
    pending?: boolean;
};
const colors = ["#f72d78", "#ffb82e", "#98033e", "#ff7067", "#bd66ce"];
const range = (
    value: Animated.Value,
    inputRange: number[],
    outputRange: number[],
) => value.interpolate({ inputRange, outputRange, extrapolate: "clamp" });
const launches = [
    [-1, 0],
    [1, 0.08],
    [-1, 0.17],
    [1, 0.22],
];
function Celebration({
    time,
    effect,
}: {
    time: Animated.Value;
    effect: Effect;
}) {
    return (
        <View
            pointerEvents="none"
            accessibilityElementsHidden
            importantForAccessibility="no-hide-descendants"
            style={StyleSheet.absoluteFill}
        >
            {launches.map(([side, delay], i) => {
                const burst =
                    effect === "balloons" ? 0.4 + delay : 0.08 + delay;
                const color = colors[[0, 1, 1, 2][i]];
                return (
                    <View
                        key={i}
                        style={{
                            position: "absolute",
                            left:
                                side < 0
                                    ? i === 0
                                        ? "18%"
                                        : "10%"
                                    : i === 1
                                      ? "82%"
                                      : "90%",
                            top: i < 2 ? 36 : 61,
                        }}
                    >
                        {effect === "balloons" && (
                            <Animated.View
                                style={{
                                    position: "absolute",
                                    left: -19,
                                    top: -22,
                                    opacity: range(
                                        time,
                                        [
                                            delay,
                                            delay + 0.04,
                                            burst,
                                            burst + 0.025,
                                        ],
                                        [0, 1, 1, 0],
                                    ),
                                    transform: [
                                        {
                                            translateY: range(
                                                time,
                                                [delay, burst],
                                                [180, 0],
                                            ),
                                        },
                                        {
                                            translateX: range(
                                                time,
                                                [delay, delay + 0.19, burst],
                                                [0, side * 10, 0],
                                            ),
                                        },
                                        {
                                            rotate:
                                                side < 0 ? "-12deg" : "12deg",
                                        },
                                        {
                                            scale: range(
                                                time,
                                                [burst - 0.05, burst + 0.025],
                                                [1, 1.25],
                                            ),
                                        },
                                    ],
                                }}
                            >
                                <LinearGradient
                                    colors={[
                                        [
                                            "#ff78af",
                                            "#ffda70",
                                            "#ffca5a",
                                            "#e53e81",
                                        ][i],
                                        color,
                                    ]}
                                    style={{
                                        width: 38,
                                        height: 47,
                                        borderRadius: 22,
                                        borderBottomLeftRadius: 18,
                                        borderBottomRightRadius: 18,
                                        backgroundColor: color,
                                    }}
                                >
                                    <View
                                        style={{
                                            margin: 7,
                                            width: 8,
                                            height: 12,
                                            borderRadius: 8,
                                            backgroundColor: "#ffffff77",
                                        }}
                                    />
                                </LinearGradient>
                                <View
                                    style={{
                                        alignSelf: "center",
                                        borderBottomColor: color,
                                        borderBottomWidth: 5,
                                        borderLeftWidth: 4,
                                        borderRightWidth: 4,
                                        borderLeftColor: "transparent",
                                        borderRightColor: "transparent",
                                    }}
                                />
                                <View
                                    style={{
                                        alignSelf: "center",
                                        height: 33,
                                        width: 1,
                                        backgroundColor: color,
                                        opacity: 0.55,
                                    }}
                                />
                            </Animated.View>
                        )}
                        {Array.from({ length: 10 }, (_, j) => {
                            const theta = ((j + 0.3 * i) * Math.PI) / 5,
                                speed = 35 + ((j * 17) % 60),
                                end = burst + 0.36;
                            const heart = effect === "hearts",
                                fire = effect === "fireworks";
                            const tint = colors[(i + j) % colors.length];
                            return (
                                <Animated.View
                                    key={j}
                                    style={{
                                        position: "absolute",
                                        opacity: range(
                                            time,
                                            [
                                                burst,
                                                burst + 0.03,
                                                end - 0.12,
                                                end,
                                            ],
                                            [0, 1, 1, 0],
                                        ),
                                        transform: [
                                            {
                                                translateX: range(
                                                    time,
                                                    [burst, burst + 0.14, end],
                                                    [
                                                        0,
                                                        Math.cos(theta) *
                                                            speed *
                                                            0.8,
                                                        Math.cos(theta) * speed,
                                                    ],
                                                ),
                                            },
                                            {
                                                translateY: range(
                                                    time,
                                                    [burst, burst + 0.14, end],
                                                    heart
                                                        ? [145, 68, -35]
                                                        : [
                                                              0,
                                                              Math.sin(theta) *
                                                                  speed *
                                                                  0.65 -
                                                                  15,
                                                              Math.sin(theta) *
                                                                  speed +
                                                                  (fire
                                                                      ? 8
                                                                      : 145),
                                                          ],
                                                ),
                                            },
                                            {
                                                rotate: fire
                                                    ? (theta * 180) / Math.PI +
                                                      "deg"
                                                    : time.interpolate({
                                                          inputRange: [
                                                              burst,
                                                              end,
                                                          ],
                                                          outputRange: [
                                                              "0deg",
                                                              heart
                                                                  ? "25deg"
                                                                  : "400deg",
                                                          ],
                                                          extrapolate: "clamp",
                                                      }),
                                            },
                                        ],
                                    }}
                                >
                                    {heart ? (
                                        <Ionicons
                                            name="heart"
                                            color={tint}
                                            size={10 + (j % 6)}
                                        />
                                    ) : (
                                        <View
                                            style={{
                                                width: fire ? 15 : 5,
                                                height: fire ? 3 : 5 + (j % 5),
                                                borderRadius: 2,
                                                backgroundColor: tint,
                                            }}
                                        />
                                    )}
                                </Animated.View>
                            );
                        })}
                    </View>
                );
            })}
        </View>
    );
}

// Render inside the program's native Modal so iOS never presents two sheets at once.
export default function AnimatedSuccessModal({
    notice,
    onDismiss,
    dismissRef,
}: {
    notice: SuccessNotice;
    dismissRef: React.Ref<() => void>;
    onDismiss: () => void;
}) {
    const ui = useUiText();
    const { title, description, button, effect, pending } = notice;
    const c = useTheme();
    const [reduced, setReduced] = useState<boolean | null>(null);
    const entrance = useRef(new Animated.Value(0)).current,
        check = useRef(new Animated.Value(0)).current,
        time = useRef(new Animated.Value(0)).current;
    const played = useRef(false),
        closing = useRef(false);
    useEffect(() => {
        let live = true;
        const sub = AccessibilityInfo.addEventListener(
            "reduceMotionChanged",
            (value) => {
                if (live) setReduced(value);
            },
        );
        AccessibilityInfo.isReduceMotionEnabled()
            .then((value) => {
                if (live) setReduced((old) => old ?? value);
            })
            .catch(() => {
                if (live) setReduced(true);
            });
        return () => {
            live = false;
            sub.remove();
        };
    }, []);
    const still = reduced || effect === "none" || pending;
    useEffect(() => {
        if (reduced === null || closing.current) return;
        if (!played.current) {
            played.current = true;
            AccessibilityInfo.announceForAccessibility(
                [title, description].join(" "),
            );
            if (!pending && !reduced)
                void Haptics.notificationAsync(
                    Haptics.NotificationFeedbackType.Success,
                ).catch(() => {});
        }
        if (still) {
            entrance.setValue(1);
            check.setValue(1);
            time.setValue(1);
            return;
        }
        const animation = Animated.parallel([
            Animated.spring(entrance, {
                toValue: 1,
                damping: 16,
                stiffness: 180,
                useNativeDriver: true,
            }),
            Animated.spring(check, {
                toValue: 1,
                delay: 170,
                damping: 10,
                stiffness: 200,
                useNativeDriver: true,
            }),
            Animated.timing(time, {
                toValue: 1,
                duration: 2600,
                easing: Easing.linear,
                useNativeDriver: true,
            }),
        ]);
        animation.start();
        return () => animation.stop();
    }, [reduced, still, entrance, check, time, title, description, pending]);
    const dismiss = () => {
        if (closing.current) return;
        closing.current = true;
        if (still || reduced === null) {
            onDismiss();
            return;
        }
        Animated.timing(entrance, {
            toValue: 0,
            duration: 180,
            useNativeDriver: true,
        }).start(onDismiss);
    };
    React.useImperativeHandle(dismissRef, () => dismiss);
    return (
        <Animated.View
            style={[s.overlay, { opacity: entrance }]}
            accessibilityViewIsModal
            onAccessibilityEscape={dismiss}
        >
            <SafeAreaView style={s.center}>
                <Animated.View
                    style={{
                        width: "100%",
                        maxWidth: 390,
                        maxHeight: "92%",
                        transform: [
                            {
                                scale: range(
                                    entrance,
                                    [0, 1, 1.2],
                                    [0.78, 1, 1.03],
                                ),
                            },
                        ],
                    }}
                >
                    <LinearGradient
                        colors={["#fff9f7", "#fff0f4"]}
                        style={s.panel}
                    >
                        {[-1, 1].map((side) => (
                            <View
                                key={side}
                                style={[
                                    s.wave,
                                    {
                                        left: side < 0 ? "-38%" : "38%",
                                        transform: [
                                            {
                                                rotate:
                                                    side < 0
                                                        ? "14deg"
                                                        : "-14deg",
                                            },
                                        ],
                                    },
                                ]}
                            />
                        ))}
                        <View
                            style={{
                                alignItems: "center",
                                paddingTop: 24,
                                paddingBottom: 6,
                            }}
                        >
                            <Animated.View
                                style={{ transform: [{ scale: check }] }}
                            >
                                <LinearGradient
                                    colors={["#ff508d", "#da1259"]}
                                    style={s.seal}
                                >
                                    <Ionicons
                                        name={
                                            pending
                                                ? "time-outline"
                                                : "checkmark"
                                        }
                                        size={42}
                                        color="white"
                                    />
                                </LinearGradient>
                            </Animated.View>
                        </View>
                        <ScrollView
                            style={{ flexGrow: 0, flexShrink: 1 }}
                            contentContainerStyle={{ paddingHorizontal: 32 }}
                        >
                            <Text
                                accessibilityRole="header"
                                style={[
                                    s.title,
                                    c.systemFont && {
                                        fontFamily: undefined,
                                        fontWeight: "600",
                                    },
                                ]}
                            >
                                {ui(title)}
                            </Text>
                            <Text
                                style={[
                                    s.body,
                                    c.systemFont && { fontFamily: undefined },
                                ]}
                            >
                                {ui(description)}
                            </Text>
                        </ScrollView>
                        <Pressable
                            accessibilityRole="button"
                            onPress={dismiss}
                            style={({ pressed }) => [
                                s.button,
                                { opacity: pressed ? 0.8 : 1 },
                            ]}
                        >
                            {button ? (
                                <Text
                                    style={[
                                        s.label,
                                        c.systemFont && {
                                            fontFamily: undefined,
                                            fontWeight: "600",
                                        },
                                    ]}
                                >
                                    {ui(button)}
                                </Text>
                            ) : (
                                <Ionicons
                                    name="checkmark"
                                    color="white"
                                    size={23}
                                />
                            )}
                        </Pressable>
                        {!still && reduced === false && (
                            <Celebration time={time} effect={effect} />
                        )}
                        <Pressable
                            accessibilityRole="button"
                            accessibilityLabel={ui("Close")}
                            onPress={dismiss}
                            style={s.close}
                        >
                            <Ionicons name="close" size={22} color="#920044" />
                        </Pressable>
                    </LinearGradient>
                </Animated.View>
            </SafeAreaView>
        </Animated.View>
    );
}
const s = StyleSheet.create({
    overlay: { flex: 1, backgroundColor: "rgba(31,13,23,.62)" },
    center: {
        flex: 1,
        justifyContent: "center",
        alignItems: "center",
        paddingHorizontal: 22,
    },
    panel: {
        borderRadius: 24,
        overflow: "hidden",
        borderWidth: 1,
        borderColor: "#fff",
        flexShrink: 1,
    },
    wave: {
        position: "absolute",
        width: "100%",
        bottom: -61,
        height: 90,
        borderRadius: 80,
        backgroundColor: "#ffc4d7",
        borderTopWidth: 12,
        borderColor: "#ffdae6",
    },
    seal: {
        alignItems: "center",
        justifyContent: "center",
        width: 62,
        height: 62,
        borderRadius: 31,
    },
    title: {
        fontFamily: fonts.bold,
        fontSize: 26,
        textAlign: "center",
        color: "#920044",
    },
    body: {
        fontFamily: fonts.body,
        fontSize: 15,
        textAlign: "center",
        color: "#5e5058",
    },
    label: {
        fontFamily: fonts.bold,
        fontSize: 16,
        textAlign: "center",
        color: "white",
    },
    button: {
        alignSelf: "center",
        minWidth: 134,
        maxWidth: "85%",
        borderRadius: 30,
        backgroundColor: "#920044",
        paddingHorizontal: 22,
        paddingVertical: 10,
        marginTop: 16,
        marginBottom: 24,
    },
    close: {
        position: "absolute",
        top: 3,
        right: 4,
        width: 44,
        height: 44,
        alignItems: "center",
        justifyContent: "center",
    },
});
