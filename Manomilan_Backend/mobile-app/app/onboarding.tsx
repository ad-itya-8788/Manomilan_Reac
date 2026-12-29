import { useUiText } from "../src/core/uiText";
import { useConfig, Guard } from "../src/core/config";
import React, { useState } from "react";
import { LinearGradient } from "expo-linear-gradient";
import { SafeAreaView } from "react-native-safe-area-context";
import { router } from "expo-router";
import {
    ImageBackground,
    Text,
    ScrollView,
    Pressable,
    View,
} from "react-native";
import { useTranslation } from "react-i18next";
import { useSession } from "../src/core/session";
import { Button, Label, Logo, Screen } from "../src/ui";
export default function Onboarding() {
    const ui = useUiText();
    const cfg = useConfig();

    const { finishOnboarding } = useSession();
    return (
        <ImageBackground
            source={require("../assets/wedding.jpeg")}
            style={{ flex: 1 }}
        >
            <LinearGradient
                colors={["#47051def", "#78052855", "#45051dda", "#350116"]}
                style={{ flex: 1 }}
            >
                <SafeAreaView style={{ flex: 1 }}>
                    <ScrollView
                        contentContainerStyle={{
                            flexGrow: 1,
                            padding: 24,
                            justifyContent: "space-between",
                            gap: 24,
                        }}
                    >
                        <Logo />
                        <View style={{ gap: 14 }}>
                            <Text
                                style={{
                                    textAlign: "center",
                                    fontFamily: "serif",
                                    fontStyle: "italic",
                                    fontSize: 36,
                                    color: "#fff8f5",
                                    marginBottom: 24,
                                }}
                            >
                                {ui(cfg.theme.welcome)}
                            </Text>
                            <Button
                                secondary
                                title="Continue with Mobile"
                                onPress={() => void finishOnboarding()}
                            />
                            {cfg.can("register") && (
                                <Pressable
                                    style={{
                                        borderRadius: 14,
                                        borderWidth: 1,
                                        borderColor: "white",
                                        padding: 12,
                                    }}
                                    onPress={async () => {
                                        await finishOnboarding();
                                        requestAnimationFrame(() =>
                                            router.push("/register"),
                                        );
                                    }}
                                >
                                    <Text
                                        style={{
                                            color: "white",
                                            textAlign: "center",
                                        }}
                                    >
                                        {ui("Create Account")}</Text>
                                </Pressable>
                            )}
                            <Text
                                onPress={() => void finishOnboarding()}
                                style={{
                                    color: "white",
                                    textAlign: "center",
                                    padding: 10,
                                }}
                            >
                                {ui("Already have an account? Login")}</Text>
                        </View>
                    </ScrollView>
                </SafeAreaView>
            </LinearGradient>
        </ImageBackground>
    );
}
