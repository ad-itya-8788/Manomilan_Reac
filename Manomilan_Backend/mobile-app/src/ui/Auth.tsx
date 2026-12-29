import { useUiText, uiText } from "../core/uiText";
import React, { useEffect, useRef, useState } from "react";
import {
    AccessibilityInfo,
    ActivityIndicator,
    Animated,
    KeyboardAvoidingView,
    Linking,
    Alert,
    Platform,
    Pressable,
    ScrollView,
    StyleSheet,
    Text,
    TextInput,
    View,
    type TextInputProps,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { StatusBar } from "expo-status-bar";
import { useHeaderHeight } from "expo-router/react-navigation";
import { Logo } from "./index";
import { useTheme } from "./theme";
import { useAuthPalette, type AuthPalette } from "./AuthPalette";

export const auth = StyleSheet.create({
    text: { color: "#38202A", fontSize: 14 },
    muted: { color: "#79656D", fontSize: 13, lineHeight: 21 },
    link: { color: "#900536", fontSize: 13, fontWeight: "600" },
    heading: {
        color: "#610B2C",
        fontSize: 25,
        fontWeight: "600",
        textAlign: "center",
    },
    section: {
        color: "#610B2C",
        fontSize: 16,
        fontWeight: "600",
        marginTop: 8,
    },
    row: { flexDirection: "row", alignItems: "center", gap: 10 },
    field: {
        minHeight: 52,
        borderWidth: 1,
        borderColor: "#E9D7DC",
        borderRadius: 13,
        backgroundColor: "#FFFFFF",
        paddingHorizontal: 13,
        flexDirection: "row",
        alignItems: "center",
        gap: 10,
    },
    error: { color: "#AF2146", fontSize: 12, lineHeight: 18 },
    notice: {
        backgroundColor: "#F8E8EC",
        borderRadius: 12,
        padding: 14,
        gap: 6,
    },
});

export const themedAuthStyles = (c: AuthPalette) => ({
    ...auth,
    text: { ...auth.text, color: c.ink },
    muted: { ...auth.muted, color: c.muted },
    link: { ...auth.link, color: c.primary },
    heading: { ...auth.heading, color: c.heading },
    section: { ...auth.section, color: c.heading },
    field: { ...auth.field, backgroundColor: c.card, borderColor: c.line },
    notice: { ...auth.notice, backgroundColor: c.notice },
});

export function AuthText({
    style,
    ...props
}: React.ComponentProps<typeof Text>) {
    const theme = useTheme();
    const c = useAuthPalette();
    return (
        <Text
            {...props}
            style={[
                auth.text,
                {
                    color: c.ink,
                    fontFamily: theme.systemFont
                        ? undefined
                        : "Poppins_400Regular",
                },
                style,
            ]}
        />
    );
}

export function AuthScreen({
    children,
    header = false,
    compact = false,
}: React.PropsWithChildren<{ header?: boolean; compact?: boolean }>) {
    const c = useAuthPalette();
    const headerHeight = useHeaderHeight();
    const fade = useRef(new Animated.Value(0)).current;
    useEffect(() => {
        let alive = true;
        void AccessibilityInfo.isReduceMotionEnabled()
            .then((reduced) => {
                if (alive)
                    Animated.timing(fade, {
                        toValue: 1,
                        duration: reduced ? 0 : 300,
                        useNativeDriver: true,
                    }).start();
            })
            .catch(() => fade.setValue(1));
        return () => {
            alive = false;
            fade.stopAnimation();
        };
    }, [fade]);
    return (
        <SafeAreaView
            edges={
                header
                    ? ["left", "right", "bottom"]
                    : ["top", "left", "right", "bottom"]
            }
            style={{ flex: 1, backgroundColor: c.bg }}
        >
            <StatusBar style="dark" />
            <View
                pointerEvents="none"
                accessibilityElementsHidden
                importantForAccessibility="no-hide-descendants"
                style={StyleSheet.absoluteFill}
            >
                <View
                    style={{
                        position: "absolute",
                        top: -100,
                        right: -110,
                        width: 270,
                        height: 270,
                        borderRadius: 140,
                        borderWidth: 1,
                        borderColor: c.decorationLine,
                        backgroundColor: c.decoration,
                    }}
                />
                <View
                    style={{
                        position: "absolute",
                        bottom: 50,
                        left: -130,
                        width: 210,
                        height: 210,
                        borderRadius: 110,
                        borderWidth: 1,
                        borderColor: c.goldLine,
                    }}
                />
            </View>
            <KeyboardAvoidingView
                style={{ flex: 1 }}
                behavior={Platform.OS === "ios" ? "padding" : "height"}
                keyboardVerticalOffset={
                    Platform.OS === "ios" ? headerHeight : 0
                }
            >
                <ScrollView
                    keyboardShouldPersistTaps="handled"
                    keyboardDismissMode="on-drag"
                    automaticallyAdjustKeyboardInsets={false}
                    contentContainerStyle={{
                        flexGrow: 1,
                        paddingHorizontal: 20,
                        paddingTop: compact ? 4 : 20,
                        paddingBottom: 20,
                    }}
                >
                    <Animated.View
                        style={{
                            opacity: fade,
                            width: "100%",
                            maxWidth: 460,
                            alignSelf: "center",
                            gap: compact ? 12 : 16,
                        }}
                    >
                        {children}
                    </Animated.View>
                </ScrollView>
            </KeyboardAvoidingView>
        </SafeAreaView>
    );
}

export function AuthBrand() {
    return (
        <View style={{ alignItems: "center", paddingVertical: 6, gap: 6 }}>
            <Logo />
            <View accessible={false} style={auth.row}>
                <View
                    style={{ width: 36, height: 1, backgroundColor: "#D6B77C" }}
                />
                <Ionicons name="heart-outline" size={15} color="#BE8D9E" />
                <View
                    style={{ width: 36, height: 1, backgroundColor: "#D6B77C" }}
                />
            </View>
        </View>
    );
}

export function AuthError({ message }: { message?: string }) {
    const ui = useUiText();
    return message ? (
        <AuthText
            accessibilityRole="alert"
            accessibilityLiveRegion="polite"
            style={auth.error}
        >
            {ui(message)}
        </AuthText>
    ) : null;
}

export function AuthField({
    label,
    icon,
    error,
    secureTextEntry,
    ...props
}: TextInputProps & {
    label: string;
    icon: React.ComponentProps<typeof Ionicons>["name"];
    error?: string;
}) {
    const ui = useUiText();
    const [visible, setVisible] = useState(false);
    const focus = useRef(new Animated.Value(0)).current;
    const theme = useTheme();
    const c = useAuthPalette();
    const animate = (toValue: number) =>
        Animated.timing(focus, {
            toValue,
            duration: 140,
            useNativeDriver: false,
        }).start();
    return (
        <View style={{ gap: 6 }}>
            <AuthText style={{ fontSize: 13, fontWeight: "600" }}>
                {ui(label)}
            </AuthText>
            <Animated.View
                style={[
                    auth.field,
                    {
                        opacity: props.editable === false ? 0.6 : 1,
                        backgroundColor: c.card,
                        borderColor: error
                            ? "#AF2146"
                            : focus.interpolate({
                                  inputRange: [0, 1],
                                  outputRange: [c.line, c.primary],
                              }),
                    },
                ]}
            >
                <Ionicons name={icon} size={19} color={c.icon} />
                <TextInput
                    {...props}
                    placeholder={ui(props.placeholder)}
                    accessibilityLabel={ui(label)}
                    placeholderTextColor={c.placeholder}
                    secureTextEntry={secureTextEntry && !visible}
                    autoCapitalize={props.autoCapitalize ?? "none"}
                    onFocus={(event) => {
                        animate(1);
                        props.onFocus?.(event);
                    }}
                    onBlur={(event) => {
                        animate(0);
                        props.onBlur?.(event);
                    }}
                    style={[
                        {
                            flex: 1,
                            minWidth: 0,
                            minHeight: 50,
                            paddingVertical: 12,
                            color: c.ink,
                            fontSize: 14,
                            fontFamily: theme.systemFont
                                ? undefined
                                : "Poppins_400Regular",
                        },
                        props.style,
                    ]}
                />
                {secureTextEntry && (
                    <Pressable
                        accessibilityRole="button"
                        accessibilityLabel={ui(`${visible ? "Hide" : "Show"} ${label.toLowerCase()}`)}
                        onPress={() => setVisible(!visible)}
                        style={{
                            minWidth: 44,
                            minHeight: 48,
                            alignItems: "center",
                            justifyContent: "center",
                            marginRight: -10,
                        }}
                    >
                        <Ionicons
                            name={visible ? "eye-off-outline" : "eye-outline"}
                            size={20}
                            color={c.eye}
                        />
                    </Pressable>
                )}
            </Animated.View>
            <AuthError message={error} />
        </View>
    );
}

export function AuthButton({
    title,
    onPress,
    disabled,
    loading,
    secondary = false,
}: {
    title: string;
    onPress: () => void;
    disabled?: boolean;
    loading?: boolean;
    secondary?: boolean;
}) {
    const ui = useUiText();
    const c = useAuthPalette();
    return (
        <Pressable
            accessibilityRole="button"
            accessibilityState={{
                disabled: disabled || loading,
                busy: loading,
            }}
            disabled={disabled || loading}
            onPress={onPress}
            style={({ pressed }) => ({
                opacity: pressed ? 0.78 : 1,
                transform: [{ scale: pressed ? 0.99 : 1 }],
                borderRadius: 14,
                overflow: "hidden",
            })}
        >
            <LinearGradient
                colors={
                    disabled && !loading
                        ? ["#E4DFE1", "#E4DFE1"]
                        : secondary
                          ? [c.bg, c.bg]
                          : [c.buttonStart, c.primary, c.buttonEnd]
                }
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={{
                    minHeight: 52,
                    borderRadius: 14,
                    borderWidth: secondary ? 1 : 0,
                    borderColor: c.buttonBorder,
                    padding: 13,
                    alignItems: "center",
                    justifyContent: "center",
                    flexDirection: "row",
                    gap: 10,
                }}
            >
                {loading && <ActivityIndicator color="white" />}
                <AuthText
                    style={{
                        color:
                            disabled && !loading
                                ? "#746B70"
                                : secondary
                                  ? c.primary
                                  : "white",
                        fontWeight: "600",
                    }}
                >
                    {ui(title)}
                </AuthText>
            </LinearGradient>
        </Pressable>
    );
}

export async function openAuthLink(url: string) {
    try {
        await Linking.openURL(url);
    } catch {
        Alert.alert(
            uiText("Unable to open link"),
            uiText("Please try again or contact the Manomilan administrator."),
        );
    }
}
