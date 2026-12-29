import { useConfig, Guard } from "../src/core/config";
import React, { useState } from "react";
import { LegalDocument, type LegalPage } from "../src/ui/LegalDocument";
import { Ionicons } from "@expo/vector-icons";
import { Linking, Pressable, Text, View } from "react-native";
import * as SecureStore from "expo-secure-store";
import { router } from "expo-router";
import { useQuery } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { api } from "../src/core/api";
import { useTheme } from "../src/ui/theme";
import { Button, Card, Failure, Label, Screen } from "../src/ui";
export default function Settings() {
    const cfg = useConfig();
    const [legalPage, setLegalPage] = useState<LegalPage | null>(null);

    const theme = useTheme();
    const { i18n, t } = useTranslation();
    const [saving, setSaving] = useState(false);
    const [failed, setFailed] = useState(false);
    const choose = async (language: string) => {
        if (saving || i18n.language === language) return;
        setSaving(true);
        setFailed(false);
        try {
            await SecureStore.setItemAsync("language", language);
            await i18n.changeLanguage(language);
        } catch {
            setFailed(true);
        } finally {
            setSaving(false);
        }
    };
    const query = useQuery({
        queryKey: ["capabilities", cfg.version],
        queryFn: () => api("capabilities"),
    });
    const c = query.data?.data;
    return (
        <Screen>
            <LegalDocument
                page={legalPage}
                terms={c?.terms_content}
                privacy={c?.privacy_content}
                onClose={() => setLegalPage(null)}
            />
            <Guard access="settings.language">
                <Card>
                    <Label size={22} bold>
                        {t("Language")}
                    </Label>
                    <Label muted>{t("Language hint")}</Label>
                    <View accessibilityRole="radiogroup" style={{ gap: 8 }}>
                        {[
                            ["en", "English", "English"],
                            ["mr", "मराठी", "Marathi"],
                            ["hi", "हिन्दी", "Hindi"],
                        ].map(([code, native, english]) => {
                            const selected = i18n.language === code;
                            return (
                                <Pressable
                                    key={code}
                                    disabled={saving}
                                    accessibilityRole="radio"
                                    accessibilityState={{
                                        checked: selected,
                                        disabled: saving,
                                    }}
                                    onPress={() => void choose(code)}
                                    style={{
                                        flexDirection: "row",
                                        alignItems: "center",
                                        gap: 10,
                                        padding: 13,
                                        borderWidth: 1,
                                        borderRadius: 14,
                                        backgroundColor: selected
                                            ? theme.pink
                                            : theme.card,
                                        borderColor: selected
                                            ? theme.brand
                                            : theme.line,
                                    }}
                                >
                                    <Text
                                        style={{
                                            fontSize: 17,
                                            lineHeight: 28,
                                            color: theme.ink,
                                            fontWeight: "600",
                                        }}
                                    >
                                        {native}
                                    </Text>
                                    {code !== "en" && (
                                        <Text
                                            style={{
                                                color: theme.muted,
                                                fontSize: 13,
                                            }}
                                        >
                                            {english}
                                        </Text>
                                    )}
                                    <Ionicons
                                        style={{ marginLeft: "auto" }}
                                        name={
                                            selected
                                                ? "checkmark-circle"
                                                : "ellipse-outline"
                                        }
                                        size={22}
                                        color={
                                            selected ? theme.brand : theme.muted
                                        }
                                    />
                                </Pressable>
                            );
                        })}
                    </View>
                    {failed && <Label>{t("Language error")}</Label>}
                </Card>
            </Guard>
            <Guard access="settings.appearance">
                <Card>
                    <Label size={22} bold>
                        {t("Appearance")}
                    </Label>
                    <Button
                        secondary
                        title={
                            theme.dark
                                ? "Switch to light mode"
                                : "Switch to dark mode"
                        }
                        onPress={theme.toggle}
                    />
                </Card>
            </Guard>
            <Card>
                <Label size={22} bold>
                    {t("Privacy")}
                </Label>
                <Label muted>{t("Privacy details")}</Label>
                <Label muted>{t("Privacy limits")}</Label>
            </Card>
            <Guard navigation access="password">
                <Button
                    title="Change password"
                    secondary
                    onPress={() => router.push("/password")}
                />
            </Guard>
            <Guard access="safety.feedback">
                <Button
                    title="Feedback"
                    secondary
                    onPress={() =>
                        router.push({
                            pathname: "/safety",
                            params: { type: "feedback" },
                        })
                    }
                />
            </Guard>
            <Guard access="safety.deletion">
                <Button
                    title="Request account deletion"
                    secondary
                    onPress={() =>
                        router.push({
                            pathname: "/safety",
                            params: { type: "deletion" },
                        })
                    }
                />
            </Guard>
            {cfg.can("settings.terms") && c?.terms_content && (
                <Button
                    title="Terms and Conditions"
                    secondary
                    onPress={() => setLegalPage("terms")}
                />
            )}
            {cfg.can("settings.privacy") && c?.privacy_content && (
                <Button
                    title="Privacy Policy"
                    secondary
                    onPress={() => setLegalPage("privacy")}
                />
            )}
            {cfg.theme.email && (
                <Button
                    title="Contact support"
                    secondary
                    onPress={() =>
                        void Linking.openURL(`mailto:${cfg.theme.email}`)
                    }
                />
            )}
            <Guard access="settings.about">
                <Card>
                    <Label size={22} bold>
                        {t("About app", { name: cfg.theme.name })}
                    </Label>
                    <Label>{t("App description")}</Label>
                    <Label muted>{t("Version")} 1.0.0</Label>
                </Card>
            </Guard>
            {query.error && (
                <Failure
                    error={query.error}
                    retry={() => void query.refetch()}
                />
            )}
        </Screen>
    );
}
