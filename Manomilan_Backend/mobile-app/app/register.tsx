import { useUiText } from "../src/core/uiText";
﻿import React, { useEffect, useRef, useState } from "react";
import { Animated, Keyboard, Platform, Pressable, View } from "react-native";
import { Stack, router } from "expo-router";
import DateTimePicker from "@react-native-community/datetimepicker";
import { Ionicons } from "@expo/vector-icons";
import { useMutation, useQuery } from "@tanstack/react-query";
import { useConfig } from "../src/core/config";
import { api, ApiError } from "../src/core/api";
import { useSession } from "../src/core/session";
import { LegalDocument, type LegalPage } from "../src/ui/LegalDocument";
import { DynamicField } from "../src/ui/DynamicField";
import { RegistrationTour } from "../src/ui/RegistrationTour";
import { AuthPaletteContext, useAuthPalette } from "../src/ui/AuthPalette";
import { useRegistrationTheme } from "../src/ui/useRegistrationTheme";
import { RegistrationBrand } from "../src/ui/RegistrationBrand";
import {
    registrationErrors,
    mobileNumberInput,
} from "../src/features/auth/registration";
import { useAuthCooldown } from "../src/features/auth/useAuthCooldown";
import {
    themedAuthStyles,
    AuthButton,
    AuthError,
    AuthField,
    AuthScreen,
    AuthText as Text,
} from "../src/ui/Auth";

const fields = [
    {
        key: "name",
        label: "Full Name",
        icon: "person-outline",
        placeholder: "Enter your full name",
    },
    {
        key: "birth_date",
        label: "Birth Date",
        icon: "calendar-outline",
        placeholder: "Select your birth date",
    },
    {
        key: "phone",
        label: "Mobile Number",
        icon: "call-outline",
        placeholder: "10-digit mobile number",
    },
    {
        key: "email",
        label: "Email Address",
        icon: "mail-outline",
        placeholder: "Enter your email address",
    },
    {
        key: "password",
        label: "Password",
        icon: "lock-closed-outline",
        placeholder: "At least 8 characters",
    },
    {
        key: "password_confirmation",
        label: "Confirm Password",
        icon: "shield-checkmark-outline",
        placeholder: "Re-enter your password",
    },
] as const;
const dateString = (date: Date) =>
    `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;

function GenderOption({
    gender,
    selected,
    disabled,
    onPress,
}: {
    gender: string;
    selected: boolean;
    disabled: boolean;
    onPress: () => void;
}) {
    const ui = useUiText();
    const colors = useAuthPalette();
    const auth = themedAuthStyles(colors);
    const progress = useRef(new Animated.Value(selected ? 1 : 0)).current;
    React.useEffect(() => {
        Animated.timing(progress, {
            toValue: selected ? 1 : 0,
            duration: 280,
            useNativeDriver: false,
        }).start();
    }, [selected, progress]);
    return (
        <Pressable
            accessibilityRole="radio"
            accessibilityState={{ checked: selected, disabled }}
            disabled={disabled}
            onPress={onPress}
            style={{ flex: 1 }}
        >
            <Animated.View
                style={[
                    auth.row,
                    {
                        justifyContent: "center",
                        minHeight: 46,
                        padding: 8,
                        borderRadius: 10,
                        backgroundColor: progress.interpolate({
                            inputRange: [0, 1],
                            outputRange: [colors.soft, colors.primary],
                        }),
                    },
                ]}
            >
                <Ionicons
                    name={
                        gender === "bride" ? "female-outline" : "male-outline"
                    }
                    size={19}
                    color={selected ? "white" : colors.primary}
                />
                <Text
                    style={{
                        color: selected ? "white" : colors.primary,
                        fontWeight: "600",
                    }}
                >
                    {ui(gender === "bride" ? "Bride" : "Groom")}
                </Text>
            </Animated.View>
        </Pressable>
    );
}

export default function Register() {
    const ui = useUiText();
    const cfg = useConfig();
    const [data, setData] = useState<Record<string, string>>({
        gender: "bride",
    });
    const { colors, progress } = useRegistrationTheme(data.gender);
    const auth = themedAuthStyles(colors);
    const [accepted, setAccepted] = useState(false);
    const [tourReplay, setTourReplay] = useState(0);
    const [legalPage, setLegalPage] = useState<LegalPage | null>(null);
    const [dateOpen, setDateOpen] = useState(false);
    const [errors, setErrors] = useState<Record<string, string>>({});
    const lock = useRef(false);
    const { signIn } = useSession();
    const config = useQuery({
        queryKey: ["capabilities", cfg.version],
        queryFn: () => api("capabilities"),
    });
    const mutation = useMutation({
        mutationFn: async () =>
            signIn(
                await api("register", "POST", {
                    ...data,
                    terms_accepted: accepted,
                }),
            ),
    });
    const legal = config.data?.data;
    const cooldown = useAuthCooldown(mutation.error);
    const validation = registrationErrors(data);
    const formReady = Object.keys(validation).length === 0;
    const available = cfg.can("register");
    const legalReady =
        !!legal?.terms_content?.trim() && !!legal?.privacy_content?.trim();
    useEffect(() => {
        setAccepted(false);
    }, [legal?.terms_content, legal?.privacy_content]);
    const age = data.gender === "groom" ? 21 : 18;
    const latest = new Date();
    latest.setFullYear(latest.getFullYear() - age);
    const update = (key: string, value: string) => {
        if (key === "phone") value = mobileNumberInput(value);
        setData((previous) => ({ ...previous, [key]: value }));
        const nextErrors = registrationErrors({ ...data, [key]: value });
        setErrors((previous) => ({
            ...Object.fromEntries(
                Object.keys(previous).map((field) => [
                    field,
                    nextErrors[field] || "",
                ]),
            ),
            ...(["birth_date", "gender"].includes(key) &&
            (data.birth_date || key === "birth_date")
                ? { birth_date: nextErrors.birth_date || "" }
                : {}),
        }));
        if (mutation.error) mutation.reset();
    };
    const errorFor = (key: string) =>
        errors[key] || (mutation.error as ApiError)?.fields?.[key]?.[0];
    const submit = async () => {
        if (
            lock.current ||
            cooldown.remaining > 0 ||
            !available ||
            !accepted ||
            !legalReady
        )
            return;
        setErrors(validation);
        if (!formReady) return;
        lock.current = true;
        Keyboard.dismiss();
        try {
            await mutation.mutateAsync();
        } catch {
            /* Field and request errors are rendered below. */
        } finally {
            lock.current = false;
        }
    };
    const renderField = ({
        key,
        label: defaultLabel,
        icon,
        placeholder,
    }: (typeof fields)[number]) => {
        const access = `signup.${key}`;
        const rule = cfg.items[access];
        if (!rule) return null;
        const label =
            (rule.label || defaultLabel) + (rule.required ? " *" : "");
        const editable = rule.editable !== false && !mutation.isPending;
        const error = errorFor(key);
        if (key === "birth_date")
            return (
                <View key={key} style={{ gap: 6 }}>
                    <Text style={{ fontSize: 13, fontWeight: "600" }}>
                        {ui(label)}
                    </Text>
                    <Pressable
                        accessibilityRole="button"
                        accessibilityLabel={ui(`${label}, ${data[key] || "Select birth date"}`)}
                        accessibilityState={{ disabled: !editable }}
                        disabled={!editable}
                        onPress={() => {
                            Keyboard.dismiss();
                            setDateOpen(true);
                        }}
                        style={[
                            auth.field,
                            {
                                borderColor: error ? colors.error : colors.line,
                                opacity: editable ? 1 : 0.6,
                            },
                        ]}
                    >
                        <Ionicons name={icon} size={19} color={colors.icon} />
                        <Text
                            style={{
                                flex: 1,
                                color: data[key]
                                    ? colors.ink
                                    : colors.placeholder,
                                paddingVertical: 12,
                            }}
                        >
                            {data[key]
                                ? data[key].split("-").reverse().join(" / ")
                                : ui(rule.placeholder || placeholder)}
                        </Text>
                        <Ionicons
                            name="chevron-down"
                            size={16}
                            color={colors.icon}
                        />
                    </Pressable>
                    {dateOpen && (
                        <View style={{ gap: 6 }}>
                            <DateTimePicker
                                value={
                                    data[key]
                                        ? new Date(`${data[key]}T12:00:00`)
                                        : latest
                                }
                                mode="date"
                                display={
                                    Platform.OS === "ios"
                                        ? "spinner"
                                        : "default"
                                }
                                maximumDate={new Date()}
                                themeVariant="light"
                                accentColor={colors.primary}
                                onChange={(event, date) => {
                                    if (Platform.OS !== "ios")
                                        setDateOpen(false);
                                    if (event.type === "set" && date)
                                        update(key, dateString(date));
                                }}
                            />
                            {Platform.OS === "ios" && (
                                <AuthButton
                                    secondary
                                    title="Done"
                                    onPress={() => {
                                        if (!data[key])
                                            update(key, dateString(latest));
                                        setDateOpen(false);
                                    }}
                                />
                            )}
                        </View>
                    )}
                    <Text style={auth.muted}>
                        {ui(`Minimum age: ${age} years`)}
                        {ui(rule.help ? ` · ${rule.help}` : "")}
                    </Text>
                    <AuthError message={error} />
                </View>
            );
        // Keep administrator-defined select controls and options functional.
        if (rule.input === "select" && rule.options)
            return (
                <DynamicField
                    key={key}
                    access={access}
                    colorOverride={{
                        card: colors.card,
                        brand: colors.primary,
                        line: colors.line,
                        ink: colors.ink,
                        muted: colors.muted,
                        button: colors.primary,
                    }}
                    label={defaultLabel}
                    value={data[key] || ""}
                    onChangeText={(value) => update(key, value)}
                    onBlur={() =>
                        setErrors((previous) => ({
                            ...previous,
                            [key]: validation[key] || "",
                        }))
                    }
                    editable={editable}
                    error={error}
                    secureTextEntry={key.includes("password")}
                />
            );
        return (
            <View key={key} style={{ gap: 5 }}>
                <AuthField
                    label={label}
                    icon={icon}
                    value={data[key] || ""}
                    onChangeText={(value) => update(key, value)}
                    onBlur={() =>
                        setErrors((previous) => ({
                            ...previous,
                            [key]: validation[key] || "",
                        }))
                    }
                    placeholder={ui(rule.placeholder || placeholder)}
                    editable={editable}
                    error={error}
                    maxLength={key === "phone" ? 10 : rule.max || undefined}
                    multiline={rule.input === "multiline"}
                    secureTextEntry={key.includes("password")}
                    autoCapitalize={key === "name" ? "words" : "none"}
                    autoCorrect={false}
                    autoComplete={
                        key === "email"
                            ? "email"
                            : key === "phone"
                              ? "tel"
                              : key === "name"
                                ? "name"
                                : "new-password"
                    }
                    keyboardType={
                        rule.input === "number"
                            ? "numeric"
                            : key === "phone"
                              ? "phone-pad"
                              : key === "email"
                                ? "email-address"
                                : "default"
                    }
                />
                {rule.help && <Text style={auth.muted}>{ui(rule.help)}</Text>}
            </View>
        );
    };
    return (
        <AuthPaletteContext.Provider value={colors}>
            <AuthScreen header compact>
                <RegistrationTour
                    enabled={
                        available && !mutation.isPending && legalPage === null
                    }
                    replay={tourReplay}
                />
                <LegalDocument
                    page={legalPage}
                    terms={legal?.terms_content}
                    privacy={legal?.privacy_content}
                    onClose={() => setLegalPage(null)}
                />
                <Stack.Screen
                    options={{
                        title: "Create Account",
                        headerStyle: { backgroundColor: colors.bg },
                        headerTintColor: colors.heading,
                        headerShadowVisible: false,
                        headerRight: () =>
                            available ? (
                                <Pressable
                                    accessibilityRole="button"
                                    accessibilityLabel={ui("Show Create Account tour")}
                                    disabled={mutation.isPending}
                                    onPress={() => {
                                        Keyboard.dismiss();
                                        setTourReplay((value) => value + 1);
                                    }}
                                    style={{
                                        minWidth: 44,
                                        minHeight: 44,
                                        alignItems: "center",
                                        justifyContent: "center",
                                    }}
                                >
                                    <Ionicons
                                        name="help-circle-outline"
                                        size={24}
                                        color={colors.primary}
                                    />
                                </Pressable>
                            ) : null,
                        headerLeft: () => (
                            <Pressable
                                accessibilityRole="button"
                                accessibilityLabel={ui("Back to login")}
                                onPress={() =>
                                    router.canGoBack()
                                        ? router.back()
                                        : router.replace("/login")
                                }
                                style={{
                                    minWidth: 44,
                                    minHeight: 44,
                                    justifyContent: "center",
                                }}
                            >
                                <Ionicons
                                    name="chevron-back"
                                    size={24}
                                    color={colors.primary}
                                />
                            </Pressable>
                        ),
                    }}
                />
                <RegistrationBrand progress={progress} />
                {!available ? (
                    <View style={auth.notice}>
                        <Text style={auth.section}>
                            {ui("Registration is currently closed")}</Text>
                        <Text style={auth.muted}>
                            {ui("The administrator has temporarily disabled new accounts. Please try again later.")}</Text>
                    </View>
                ) : (
                    <>
                        <View style={{ gap: 8 }}>
                            <Text style={{ fontSize: 13, fontWeight: "600" }}>
                                {ui("Create a profile for")}</Text>
                            <View
                                accessibilityRole="radiogroup"
                                style={{
                                    flexDirection: "row",
                                    padding: 4,
                                    borderRadius: 14,
                                    backgroundColor: colors.soft,
                                    gap: 4,
                                }}
                            >
                                {["bride", "groom"].map((gender) => (
                                    <GenderOption
                                        key={gender}
                                        gender={gender}
                                        selected={data.gender === gender}
                                        disabled={
                                            mutation.isPending ||
                                            cfg.items["signup.gender"]
                                                ?.editable === false
                                        }
                                        onPress={() => update("gender", gender)}
                                    />
                                ))}
                            </View>
                            <AuthError message={errorFor("gender")} />
                        </View>
                        {[
                            { title: "Basic Information", security: false },
                            { title: "Account Security", security: true },
                        ].map((section) => (
                            <View key={section.title} style={{ gap: 14 }}>
                                <Text style={auth.section}>
                                    {ui(section.title)}
                                </Text>
                                {fields
                                    .filter(
                                        (field) =>
                                            field.key.includes("password") ===
                                            section.security,
                                    )
                                    .sort(
                                        (a, b) =>
                                            cfg.order(`signup.${a.key}`) -
                                            cfg.order(`signup.${b.key}`),
                                    )
                                    .map(renderField)}
                            </View>
                        ))}
                        <View
                            style={{
                                flexDirection: "row",
                                alignItems: "flex-start",
                                gap: 4,
                            }}
                        >
                            <Pressable
                                accessibilityRole="checkbox"
                                accessibilityLabel={ui("Accept Terms and Conditions and Privacy Policy")}
                                accessibilityState={{
                                    checked: accepted,
                                    disabled: !legalReady || mutation.isPending,
                                }}
                                disabled={!legalReady || mutation.isPending}
                                onPress={() => setAccepted(!accepted)}
                                style={{
                                    minWidth: 44,
                                    minHeight: 44,
                                    alignItems: "center",
                                    justifyContent: "center",
                                }}
                            >
                                <Ionicons
                                    name={
                                        accepted ? "checkbox" : "square-outline"
                                    }
                                    size={25}
                                    color={
                                        legalReady
                                            ? colors.primary
                                            : colors.disabled
                                    }
                                />
                            </Pressable>
                            <Text
                                style={[
                                    auth.muted,
                                    { flex: 1, paddingTop: 10 },
                                ]}
                            >
                                {ui("I agree to the")}{" "}
                                <Text
                                    accessibilityRole="link"
                                    accessibilityState={{
                                        disabled: !legal?.terms_content,
                                    }}
                                    onPress={
                                        legal?.terms_content
                                            ? () => setLegalPage("terms")
                                            : undefined
                                    }
                                    style={auth.link}
                                >
                                    {ui("Terms & Conditions")}</Text>
                                {ui(" and ")}
                                <Text
                                    accessibilityRole="link"
                                    accessibilityState={{
                                        disabled: !legal?.privacy_content,
                                    }}
                                    onPress={
                                        legal?.privacy_content
                                            ? () => setLegalPage("privacy")
                                            : undefined
                                    }
                                    style={auth.link}
                                >
                                    {ui("Privacy Policy")}</Text>
                                .
                            </Text>
                        </View>
                        <AuthError message={errorFor("terms_accepted")} />
                        {!legalReady && (
                            <View style={auth.notice}>
                                <Text style={auth.muted}>
                                    {ui(config.isPending
                                        ? "Loading registration availability..."
                                        : config.isError
                                          ? "Unable to load the registration terms. Please retry."
                                          : "Registration opens after the administrator publishes the Terms & Conditions and Privacy Policy content.")}
                                </Text>
                                {config.isError && (
                                    <AuthButton
                                        secondary
                                        title="Retry"
                                        onPress={() => void config.refetch()}
                                    />
                                )}
                            </View>
                        )}
                        <AuthError
                            message={
                                Object.values(errors).some(Boolean)
                                    ? "Please review the highlighted fields above."
                                    : cooldown.message
                            }
                        />
                        <AuthButton
                            title={
                                cooldown.remaining > 0
                                    ? `Try again in ${cooldown.remaining}s`
                                    : mutation.isPending
                                      ? "Creating account..."
                                      : "Create Account"
                            }
                            loading={mutation.isPending}
                            disabled={
                                !formReady ||
                                !accepted ||
                                !legalReady ||
                                !available ||
                                cooldown.remaining > 0
                            }
                            onPress={() => void submit()}
                        />
                    </>
                )}
                <Pressable
                    accessibilityRole="link"
                    onPress={() => router.replace("/login")}
                    style={{
                        minHeight: 44,
                        alignItems: "center",
                        justifyContent: "center",
                    }}
                >
                    <Text style={auth.muted}>
                        {ui("Already have an account?")}{" "}
                        <Text style={auth.link}>{ui("Log in")}</Text>
                    </Text>
                </Pressable>
            </AuthScreen>
        </AuthPaletteContext.Provider>
    );
}
