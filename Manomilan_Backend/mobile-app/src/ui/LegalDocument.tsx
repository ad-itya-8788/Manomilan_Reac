import { useUiText } from "../core/uiText";
import { useTranslation } from "react-i18next";
import React from "react";
import { Modal, Pressable, ScrollView, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { useAuthPalette } from "./AuthPalette";

export type LegalPage = "terms" | "privacy";

export function LegalDocument({
    page,
    terms,
    privacy,
    onClose,
}: {
    page: LegalPage | null;
    terms?: string | null;
    privacy?: string | null;
    onClose: () => void;
}) {
    const ui = useUiText();
    const c = useAuthPalette();
    const { t } = useTranslation();
    const title = t(page === "terms" ? "Terms & Conditions" : "Privacy Policy");
    const content = page === "terms" ? terms : privacy;
    return (
        <Modal
            visible={page !== null}
            animationType="slide"
            onRequestClose={onClose}
            presentationStyle="fullScreen"
        >
            <SafeAreaView style={{ flex: 1, backgroundColor: c.bg }}>
                <View
                    style={{
                        flexDirection: "row",
                        alignItems: "center",
                        paddingHorizontal: 16,
                        paddingVertical: 8,
                        borderBottomWidth: 1,
                        borderBottomColor: c.line,
                        gap: 8,
                    }}
                >
                    <Pressable
                        accessibilityRole="button"
                        accessibilityLabel={t("Close document")}
                        onPress={onClose}
                        style={{
                            minWidth: 44,
                            minHeight: 44,
                            justifyContent: "center",
                            alignItems: "center",
                        }}
                    >
                        <Ionicons
                            name="chevron-back"
                            size={24}
                            color={c.primary}
                        />
                    </Pressable>
                    <Text
                        accessibilityRole="header"
                        style={{
                            flex: 1,
                            fontSize: 18,
                            fontWeight: "600",
                            color: c.heading,
                        }}
                    >
                        {ui(title)}
                    </Text>
                </View>
                <ScrollView
                    key={page}
                    contentContainerStyle={{ padding: 20, paddingBottom: 36 }}
                >
                    <Text
                        selectable
                        style={{
                            fontSize: 15,
                            lineHeight: 25,
                            color: c.ink,
                            width: "100%",
                            maxWidth: 720,
                            alignSelf: "center",
                        }}
                    >
                        {ui(content?.trim()
                            ? content
                            : "This document has not been published yet. Please try again later.")}
                    </Text>
                </ScrollView>
            </SafeAreaView>
        </Modal>
    );
}
