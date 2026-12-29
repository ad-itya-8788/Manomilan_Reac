import { useUiText } from "../src/core/uiText";
﻿import React, { useRef, useState } from "react";
import { router } from "expo-router";
import { useMutation } from "@tanstack/react-query";
import { Ionicons } from "@expo/vector-icons";
import { Alert, Pressable, View } from "react-native";
import { useConfig } from "../src/core/config";
import { api, ApiError } from "../src/core/api";
import { useSession } from "../src/core/session";
import { useAuthCooldown } from "../src/features/auth/useAuthCooldown";
import {
    loginIdentifierError,
    mobileNumberInput,
} from "../src/features/auth/registration";
import {
    auth,
    AuthBrand,
    AuthButton,
    AuthError,
    AuthField,
    AuthScreen,
    AuthText as Text,
    openAuthLink,
} from "../src/ui/Auth";

export default function Login() {
    const ui = useUiText();
    const cfg = useConfig();
    const [username, setUsername] = useState("");
    const [loginMode, setLoginMode] = useState<"phone" | "email">("phone");
    const [identifierTouched, setIdentifierTouched] = useState(false);
    const identifierError = loginIdentifierError(username, loginMode);
    const [password, setPassword] = useState("");
    const lock = useRef(false);
    const { signIn } = useSession();
    const mutation = useMutation({
        mutationFn: async () =>
            signIn(
                await api("login", "POST", {
                    username: username.trim(),
                    password,
                }),
            ),
    });
    const cooldown = useAuthCooldown(mutation.error);
    const submit = async () => {
        if (
            lock.current ||
            cooldown.remaining > 0 ||
            cfg.policy?.login === false ||
            !!identifierError ||
            !password
        )
            return;
        lock.current = true;
        try {
            await mutation.mutateAsync();
        } catch {
            /* Display mutation error below. */
        } finally {
            lock.current = false;
        }
    };
    const fields = (mutation.error as ApiError)?.fields;
    return (
        <AuthScreen>
            <AuthBrand />
            <View style={{ gap: 8, marginBottom: 8 }}>
                <Text style={auth.heading}>{ui("Welcome Back!")}</Text>
                <Text style={[auth.muted, { textAlign: "center" }]}>
                    {ui("Your journey to a beautiful relationship continues.")}</Text>
            </View>
            <View accessibilityRole="radiogroup" style={[auth.row, { gap: 8 }]}>
                {(["phone", "email"] as const).map((mode) => (
                    <Pressable
                        key={mode}
                        accessibilityRole="radio"
                        accessibilityState={{
                            checked: loginMode === mode,
                            disabled: mutation.isPending,
                        }}
                        disabled={mutation.isPending}
                        onPress={() => {
                            if (mode === loginMode) return;
                            setLoginMode(mode);
                            setUsername("");
                            setIdentifierTouched(false);
                            mutation.reset();
                        }}
                        style={{
                            flex: 1,
                            minHeight: 44,
                            padding: 10,
                            borderRadius: 12,
                            alignItems: "center",
                            justifyContent: "center",
                            backgroundColor:
                                loginMode === mode ? "#F5E2E9" : "transparent",
                            borderWidth: 1,
                            borderColor:
                                loginMode === mode ? "#BD7C94" : "#E9D7DC",
                        }}
                    >
                        <Text style={auth.link}>
                            {ui(mode === "phone" ? "Mobile number" : "Email")}
                        </Text>
                    </Pressable>
                ))}
            </View>
            <AuthField
                key={loginMode}
                label={
                    loginMode === "phone" ? "Mobile number" : "Email address"
                }
                icon={loginMode === "phone" ? "call-outline" : "mail-outline"}
                placeholder={ui(loginMode === "phone"
                        ? "10-digit mobile number"
                        : "Enter your email address")}
                value={username}
                onChangeText={(value) => {
                    setUsername(
                        loginMode === "phone"
                            ? mobileNumberInput(value)
                            : value,
                    );
                    if (mutation.error) mutation.reset();
                }}
                maxLength={loginMode === "phone" ? 10 : 255}
                keyboardType={
                    loginMode === "phone" ? "phone-pad" : "email-address"
                }
                autoComplete={loginMode === "phone" ? "tel" : "email"}
                onBlur={() => setIdentifierTouched(true)}
                autoCorrect={false}
                error={
                    (identifierTouched && identifierError) ||
                    fields?.username?.[0]
                }
                editable={!mutation.isPending}
            />
            <View style={{ gap: 2 }}>
                <AuthField
                    label="Password"
                    icon="lock-closed-outline"
                    placeholder={ui("Enter your password")}
                    value={password}
                    onChangeText={setPassword}
                    secureTextEntry
                    autoComplete="current-password"
                    returnKeyType="go"
                    onSubmitEditing={() => void submit()}
                    error={fields?.password?.[0]}
                    editable={!mutation.isPending}
                />
                <Pressable
                    accessibilityRole="button"
                    onPress={() =>
                        Alert.alert(
                            ui("Forgot password?"),
                            ui("Account recovery is handled by the Manomilan administrator. Please contact support for assistance."),
                            [
                                { text: ui("Close"), style: "cancel" },
                                ...(cfg.theme.email
                                    ? [
                                          {
                                              text: ui("Contact support"),
                                              onPress: () =>
                                                  void openAuthLink(
                                                      `mailto:${cfg.theme.email}`,
                                                  ),
                                          },
                                      ]
                                    : []),
                            ],
                        )
                    }
                    style={{
                        alignSelf: "flex-end",
                        minHeight: 44,
                        justifyContent: "center",
                    }}
                >
                    <Text style={auth.link}>{ui("Forgot Password?")}</Text>
                </Pressable>
            </View>
            <AuthError message={cooldown.message} />
            {cfg.policy?.login === false && (
                <View style={auth.notice}>
                    <Text style={auth.muted}>
                        {ui("Login is temporarily unavailable. Please contact the administrator.")}</Text>
                </View>
            )}
            <AuthButton
                title={
                    cooldown.remaining > 0
                        ? `Try again in ${cooldown.remaining}s`
                        : mutation.isPending
                          ? "Signing in..."
                          : "Login"
                }
                loading={mutation.isPending}
                disabled={
                    cooldown.remaining > 0 ||
                    cfg.policy?.login === false ||
                    !!identifierError ||
                    !password
                }
                onPress={() => void submit()}
            />
            {cfg.can("register") ? (
                <AuthButton
                    secondary
                    title="Create an Account"
                    onPress={() => router.push("/register")}
                />
            ) : (
                <View style={auth.notice}>
                    <Text style={auth.muted}>
                        {ui("New account registration is currently closed by the administrator.")}</Text>
                </View>
            )}
            {cfg.theme.whatsapp && (
                <Pressable
                    accessibilityRole="link"
                    accessibilityLabel={ui("WhatsApp support")}
                    onPress={() =>
                        void openAuthLink(
                            "https://wa.me/" +
                                cfg.theme.whatsapp.replace(/[^0-9]/g, ""),
                        )
                    }
                    style={({ pressed }) => [
                        auth.row,
                        {
                            justifyContent: "center",
                            minHeight: 44,
                            opacity: pressed ? 0.6 : 1,
                        },
                    ]}
                >
                    <Ionicons name="logo-whatsapp" color="#217449" size={20} />
                    <Text style={{ color: "#217449", fontSize: 13 }}>
                        {ui("WhatsApp Support")}</Text>
                </Pressable>
            )}
            {cfg.theme.email && (
                <Pressable
                    accessibilityRole="link"
                    onPress={() =>
                        void openAuthLink(`mailto:${cfg.theme.email}`)
                    }
                    style={{
                        alignItems: "center",
                        minHeight: 44,
                        justifyContent: "center",
                    }}
                >
                    <Text style={auth.muted}>{ui("Contact support")}</Text>
                </Pressable>
            )}
        </AuthScreen>
    );
}
