import React from "react";
import { Animated, StyleSheet, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { Logo } from "./index";
import { useAuthPalette } from "./AuthPalette";

export function RegistrationBrand({ progress }: { progress: Animated.Value }) {
    const c = useAuthPalette();
    return (
        <View style={{ minHeight: 104, justifyContent: "center" }}>
            <View
                pointerEvents="none"
                accessibilityElementsHidden
                importantForAccessibility="no-hide-descendants"
                style={[StyleSheet.absoluteFill, { overflow: "hidden" }]}
            >
                <Animated.View
                    style={[
                        styles.art,
                        {
                            opacity: progress.interpolate({
                                inputRange: [0, 1],
                                outputRange: [0.55, 0],
                            }),
                        },
                    ]}
                >
                    <View
                        style={[
                            styles.veil,
                            {
                                borderColor: c.ornament,
                                backgroundColor: c.decoration,
                            },
                        ]}
                    />
                    <View style={[styles.head, { borderColor: c.icon }]} />
                    <View
                        style={[
                            styles.dress,
                            { borderBottomColor: c.ornament },
                        ]}
                    />
                    <Ionicons
                        name="flower-outline"
                        color={c.primary}
                        size={17}
                        style={{ position: "absolute", left: 20, top: 8 }}
                    />
                </Animated.View>
                <Animated.View
                    style={[
                        styles.art,
                        {
                            opacity: progress.interpolate({
                                inputRange: [0, 1],
                                outputRange: [0, 0.55],
                            }),
                        },
                    ]}
                >
                    <View style={[styles.head, { borderColor: c.icon }]} />
                    <View
                        style={[
                            styles.jacket,
                            {
                                borderColor: c.icon,
                                backgroundColor: c.decoration,
                            },
                        ]}
                    />
                    <View style={[styles.shirt, { borderTopColor: c.card }]} />
                    <View
                        style={[
                            styles.bow,
                            {
                                left: 29,
                                borderRightWidth: 7,
                                borderRightColor: c.gold,
                            },
                        ]}
                    />
                    <View
                        style={[
                            styles.bow,
                            {
                                left: 36,
                                borderLeftWidth: 7,
                                borderLeftColor: c.gold,
                            },
                        ]}
                    />
                    <View
                        style={{
                            position: "absolute",
                            width: 2,
                            height: 20,
                            backgroundColor: c.gold,
                            left: 35,
                            top: 54,
                        }}
                    />
                </Animated.View>
                <Animated.View
                    style={[
                        styles.flourish,
                        {
                            opacity: progress.interpolate({
                                inputRange: [0, 1],
                                outputRange: [0.45, 0],
                            }),
                        },
                    ]}
                >
                    <Ionicons
                        name="flower-outline"
                        size={37}
                        color={c.ornament}
                    />
                    <Ionicons
                        name="leaf-outline"
                        size={25}
                        color={c.gold}
                        style={{ transform: [{ rotate: "-35deg" }] }}
                    />
                </Animated.View>
                <Animated.View
                    style={[
                        styles.flourish,
                        {
                            opacity: progress.interpolate({
                                inputRange: [0, 1],
                                outputRange: [0, 0.45],
                            }),
                        },
                    ]}
                >
                    <Ionicons
                        name="sparkles-outline"
                        size={32}
                        color={c.gold}
                    />
                    <View
                        style={{
                            width: 32,
                            height: 32,
                            borderWidth: 1,
                            borderColor: c.ornament,
                            transform: [{ rotate: "45deg" }],
                        }}
                    />
                </Animated.View>
            </View>
            <Logo />
        </View>
    );
}

const styles = StyleSheet.create({
    art: { position: "absolute", width: 72, height: 88, left: 0, top: 8 },
    head: {
        position: "absolute",
        width: 20,
        height: 23,
        borderWidth: 1.5,
        borderRadius: 12,
        left: 26,
        top: 13,
    },
    veil: {
        position: "absolute",
        width: 43,
        height: 62,
        borderWidth: 1,
        borderTopLeftRadius: 24,
        borderTopRightRadius: 24,
        left: 14,
        top: 4,
    },
    dress: {
        position: "absolute",
        left: 9,
        top: 32,
        width: 0,
        height: 0,
        borderLeftWidth: 27,
        borderRightWidth: 27,
        borderBottomWidth: 49,
        borderLeftColor: "transparent",
        borderRightColor: "transparent",
    },
    jacket: {
        position: "absolute",
        left: 15,
        top: 37,
        width: 42,
        height: 44,
        borderWidth: 1.5,
        borderTopLeftRadius: 12,
        borderTopRightRadius: 12,
        borderBottomLeftRadius: 3,
        borderBottomRightRadius: 3,
    },
    shirt: {
        position: "absolute",
        left: 27,
        top: 38,
        borderLeftWidth: 9,
        borderRightWidth: 9,
        borderTopWidth: 30,
        borderLeftColor: "transparent",
        borderRightColor: "transparent",
    },
    bow: {
        position: "absolute",
        top: 42,
        borderTopWidth: 4,
        borderBottomWidth: 4,
        borderTopColor: "transparent",
        borderBottomColor: "transparent",
    },
    flourish: {
        position: "absolute",
        right: 10,
        top: 13,
        gap: 6,
        alignItems: "center",
    },
});
