import { useUiText } from "../core/uiText";
import { useConfig } from "../core/config";
import React, { useEffect, useRef } from "react";
import {
    Animated,
    Pressable,
    ScrollView,
    Text,
    TextInput,
    TextInputProps,
    View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Image } from "expo-image";

import { useTheme, fonts, shadow, space } from "./theme";
export { useTheme };
import * as Haptics from "expo-haptics";
import { Ionicons } from "@expo/vector-icons";
export function Label({
    children,
    size = 14,
    muted = false,
    bold = false,
}: React.PropsWithChildren<{
    size?: number;
    muted?: boolean;
    bold?: boolean;
}>) {
    const c = useTheme();
    return (
        <Text
            style={{
                color: muted ? c.muted : c.ink,
                fontSize: size,
                lineHeight: size * 1.5,
                fontFamily:c.systemFont?undefined:bold ? fonts.bold : fonts.body,fontWeight:c.systemFont&&bold?"600":undefined,
            }}
        >
            {children}
        </Text>
    );
}
export function Button({
    title,
    onPress,
    secondary = false,
    disabled = false,
    dim = true,
}: {
    title: string;
    onPress: () => void;
    secondary?: boolean;
    disabled?: boolean;
    dim?: boolean;
}) {
    const c = useTheme();
    const t = useUiText();
    return (
        <Pressable
            accessibilityRole="button"
            accessibilityState={{ disabled }}
            disabled={disabled}
            onPress={() => {
                void Haptics.selectionAsync().catch(() => {});
                onPress();
            }}
            style={({ pressed }) => ({
                minHeight: 44,
                paddingVertical: 9,
                paddingHorizontal: 10,
                borderRadius: c.radius,
                justifyContent: "center",
                alignItems: "center",
                backgroundColor: secondary ? c.card : c.button,
                borderWidth: 1,
                borderColor: secondary ? c.line : c.brand,
                transform: [{ scale: pressed ? 0.97 : 1 }],
                opacity: disabled && dim ? 0.45 : pressed ? 0.7 : 1,
            })}
        >
            <Text
                style={{
                    textAlign: "center",
                    flexShrink: 1,
                    color: secondary ? c.ink : c.dark ? "#35101f" : "#fff",
                    fontFamily:c.systemFont?undefined:fonts.bold,
                    fontSize: 14,
                }}
            >
                {t(title)}
            </Text>
        </Pressable>
    );
}
export function Field({
    label,
    error,
    ...props
}: TextInputProps & { label: string; error?: string }) {
    const ui = useUiText();
    const c = useTheme();
    return (
        <View style={{ gap: 6 }}>
            <Label size={13} bold>
                {ui(label)}
            </Label>
            <TextInput
                accessibilityLabel={ui(label)}
                placeholder={ui(label.startsWith("Confirm") || label.startsWith("Describe")
                        ? label
                        : "Enter " + label.toLowerCase())}
                placeholderTextColor={c.muted}
                autoCapitalize="none"
                {...props}
                style={[
                    {
                        color: c.ink,
                        borderWidth: 1,
                        borderColor: error ? "#c53948" : c.line,
                        backgroundColor: c.card,
                        borderRadius: 14,
                        padding: 11,
                        minHeight: 45,
                        fontSize: 14,
                        fontFamily:c.systemFont?undefined:fonts.body,
                    },
                    props.style,
                ]}
            />
            {error && <Label size={12}>{ui(error)}</Label>}
        </View>
    );
}
export function Card({
    children,
    compact = false,
}: React.PropsWithChildren<{ compact?: boolean }>) {
    const c = useTheme();
    return (
        <View
            style={{
                backgroundColor: c.card,
                borderWidth: 1,
                borderColor: c.line,
                borderRadius: c.radius,
                ...(!compact && shadow),
                padding: compact ? 10 : space.md,
                gap: compact ? 6 : 12,
            }}
        >
            {children}
        </View>
    );
}
export function Screen({
    children,
    title,
    scroll = true,
    top = false,
    tab = false,
}: React.PropsWithChildren<{
    title?: string;
    scroll?: boolean;
    top?: boolean;
    tab?: boolean;
}>) {
    const c = useTheme();
    const t = useUiText();
    const content = (
        <View
            style={{
                padding: space.md,
                gap: 12,
                width: "100%",
                maxWidth: 720,
                alignSelf: "center",
            }}
        >
            {title && (
                <Label size={23} bold>
                    {t(title)}
                </Label>
            )}
            {children}
        </View>
    );
    return (
        <SafeAreaView
            edges={
                tab
                    ? ["left", "right"]
                    : top
                      ? ["left", "right", "top", "bottom"]
                      : ["left", "right", "bottom"]
            }
            style={{ flex: 1, backgroundColor: c.bg }}
        >
            {scroll ? (
                <ScrollView
                    automaticallyAdjustKeyboardInsets
                    keyboardDismissMode="on-drag"
                    keyboardShouldPersistTaps="handled"
                    style={{ flex: 1 }}
                    contentContainerStyle={{ paddingBottom: 32 }}
                >
                    {content}
                </ScrollView>
            ) : (
                children
            )}
        </SafeAreaView>
    );
}
export function Logo() {
    const { theme } = useConfig();
    const entrance = useRef(new Animated.Value(0)).current;
    useEffect(() => {
        Animated.timing(entrance, {
            toValue: 1,
            duration: 650,
            useNativeDriver: true,
        }).start();
    }, []);
    return (
        <Animated.View
            style={{
                opacity: entrance,
                transform: [
                    {
                        scale: entrance.interpolate({
                            inputRange: [0, 1],
                            outputRange: [0.92, 1],
                        }),
                    },
                ],
            }}
        >
            <View
                style={{
                    width: 144,
                    height: 102,
                    overflow: "hidden",
                    alignSelf: "center",
                }}
            >
                <Image
                    source={
                        theme.logo
                            ? { uri: theme.logo }
                            : require("../../assets/logo.png")
                    }
                    contentFit="contain"
                    style={{
                        width: 162,
                        height: 216,
                        position: "absolute",
                        top: -30,
                        left: -9,
                    }}
                />
            </View>
        </Animated.View>
    );
}
export function Skeleton() {
    const ui = useUiText();
    const c = useTheme();
    const opacity = useRef(new Animated.Value(0.4)).current;
    useEffect(() => {
        const animation = Animated.loop(
            Animated.sequence([
                Animated.timing(opacity, {
                    toValue: 0.9,
                    duration: 700,
                    useNativeDriver: true,
                }),
                Animated.timing(opacity, {
                    toValue: 0.4,
                    duration: 700,
                    useNativeDriver: true,
                }),
            ]),
        );
        animation.start();
        return () => animation.stop();
    }, []);
    return (
        <Animated.View
            accessibilityLabel={ui("Loading")}
            style={{
                height: 180,
                borderRadius: c.radius,
                margin: 16,
                backgroundColor: c.line,
                opacity,
            }}
        />
    );
}
export function Failure({
    error,
    retry,
}: {
    error: unknown;
    retry?: () => void;
}) {
    const ui = useUiText();
    return (
        <Card>
            <Label>
                {ui(error instanceof Error
                    ? error.message
                    : "Something went wrong. Please try again.")}
            </Label>
            {retry && <Button title="Retry" onPress={retry} />}
        </Card>
    );
}
export function Empty({ title, message }: { title: string; message: string }) {
    const ui = useUiText();
    const c = useTheme();
    return (
        <Card>
            <Ionicons name="heart-outline" size={30} color={c.brand} />
            <Label size={17} bold>
                {ui(title)}
            </Label>
            <Label muted>{ui(message)}</Label>
        </Card>
    );
}
