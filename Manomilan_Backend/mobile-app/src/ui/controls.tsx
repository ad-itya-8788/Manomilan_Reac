import { useUiText } from "../core/uiText";
import * as Haptics from "expo-haptics";
import React from "react";
import {
    ActivityIndicator,
    Animated,
    View,
    Pressable,
    Text,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { fonts, useTheme } from "./theme";
export const row = {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
} as const;
export const between = { ...row, justifyContent: "space-between" } as const;
type Icon = React.ComponentProps<typeof Ionicons>["name"];
export function Action({
    title,
    icon,
    onPress,
    active = false,
    disabled = false,
    label,
    plain = false,
    busy = false,
    expand = false,
}: {
    title?: string;
    icon?: Icon;
    label?: string;
    onPress: () => void;
    active?: boolean;
    disabled?: boolean;
    plain?: boolean;
    busy?: boolean;
    expand?: boolean;
}) {
    const ui = useUiText();
    const c = useTheme();
    const color = active ? (c.dark ? c.bg : "white") : c.brand;
    return (
        <Pressable
            accessibilityLabel={ui(label || title)}
            accessibilityRole="button"
            disabled={disabled || busy}
            accessibilityState={{ busy, disabled: disabled || busy }}
            hitSlop={3}
            onPress={() => {
                void Haptics.selectionAsync().catch(() => {});
                onPress();
            }}
            style={({ pressed }) => ({
                ...row,
                gap: 4,
                justifyContent: "center",
                minHeight: expand ? 46 : 36,
                ...(expand ? { flex: 1, paddingVertical: 8 } : {}),
                paddingHorizontal: plain ? 4 : 10,
                borderRadius: c.radius,
                backgroundColor: active
                    ? c.button
                    : plain
                      ? "transparent"
                      : c.card,
                borderWidth: active || plain ? 0 : 1,
                borderColor: c.line,
                opacity: pressed || disabled ? 0.65 : 1,
            })}
        >
            {busy ? (
                <ActivityIndicator size="small" color={color} />
            ) : (
                icon && (
                    <Ionicons
                        name={icon}
                        color={color}
                        size={title ? 15 : 21}
                    />
                )
            )}
            {title && (
                <Text
                    style={{
                        fontFamily: c.systemFont ? undefined : fonts.bold,
                        fontWeight: c.systemFont ? "600" : undefined,
                        color,
                        fontSize: 12,
                        flexShrink: 1,
                        textAlign: "center",
                    }}
                >
                    {ui(title)}
                </Text>
            )}
        </Pressable>
    );
}
export function Completion({
    value,
    onPress,
}: {
    value: number;
    onPress: () => void;
}) {
    const ui = useUiText();
    const c = useTheme();
    const progress = React.useRef(new Animated.Value(0)).current;
    React.useEffect(() => {
        Animated.timing(progress, {
            toValue: Math.min(100, value),
            duration: 550,
            useNativeDriver: false,
        }).start();
    }, [value]);
    return (
        <Pressable
            onPress={() => {
                void Haptics.selectionAsync().catch(() => {});
                onPress();
            }}
            style={{
                ...row,
                gap: 14,
                backgroundColor: c.pink,
                padding: 13,
                borderRadius: 17,
            }}
        >
            <View
                style={{
                    width: 56,
                    height: 56,
                    borderRadius: 28,
                    borderWidth: 4,
                    borderColor: c.brand,
                    alignItems: "center",
                    justifyContent: "center",
                }}
            >
                <Text
                    style={{
                        fontFamily: c.systemFont ? undefined : fonts.bold,
                        fontWeight: c.systemFont ? "600" : undefined,
                        color: c.brand,
                        fontSize: 13,
                    }}
                >
                    {value}%
                </Text>
            </View>
            <View style={{ flex: 1, gap: 4 }}>
                <Text
                    style={{
                        fontFamily: c.systemFont ? undefined : fonts.bold,
                        fontWeight: c.systemFont ? "600" : undefined,
                        color: c.ink,
                    }}
                >
                    {ui(value >= 100
                        ? "Your profile is complete!"
                        : "Complete your profile")}
                </Text>
                {value >= 100 ? (
                    <Text style={{ color: c.ink }}>
                        {ui("Start exploring matches now")}</Text>
                ) : (
                    <View
                        style={{
                            height: 5,
                            backgroundColor: c.card,
                            borderRadius: 5,
                        }}
                    >
                        <Animated.View
                            style={{
                                height: 5,
                                borderRadius: 5,
                                backgroundColor: c.gold,
                                width: progress.interpolate({
                                    inputRange: [0, 100],
                                    outputRange: ["0%", "100%"],
                                }),
                            }}
                        />
                    </View>
                )}
            </View>
            <Ionicons
                name={value >= 100 ? "checkmark-circle" : "chevron-forward"}
                size={23}
                color={c.brand}
            />
        </Pressable>
    );
}
