import { useUiText } from "../core/uiText";
import React, { useEffect, useRef, useState } from "react";
import {
    AccessibilityInfo,
    Animated,
    Keyboard,
    Modal,
    Pressable,
    ScrollView,
    StyleSheet,
    Text,
    View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import * as SecureStore from "expo-secure-store";
import { AuthButton } from "./Auth";
import { useAuthPalette } from "./AuthPalette";

const storageKey = "registration_tour_v1";
let seenThisSession = false;
const steps = [
    {
        icon: "heart-outline",
        eyebrow: "A lovely beginning",
        title: "Your story starts here",
        body: "A little hello before your next big chapter. Choose Bride or Groom for the person this profile belongs to.",
        hint: "Bride: 18+ years · Groom: 21+ years",
        rows: [
            ["female-outline", "Bride"],
            ["male-outline", "Groom"],
        ],
    },
    {
        icon: "flower-outline",
        eyebrow: "A little about you",
        title: "Make your first introduction",
        body: "Add your full name, choose your birth date, and enter your mobile number and email address.",
        hint: "Your mobile number needs exactly 10 digits.",
        rows: [
            ["person-outline", "Full name"],
            ["calendar-outline", "Birth date"],
            ["call-outline", "Mobile number"],
            ["mail-outline", "Email address"],
        ],
    },
    {
        icon: "lock-closed-outline",
        eyebrow: "Just for you",
        title: "Give your account a key",
        body: "Choose a password with at least 8 characters, then enter it again to confirm. Tap the eye to check what you typed.",
        hint: "Both passwords need to match.",
        rows: [
            ["lock-closed-outline", "Password · 8+ characters"],
            ["eye-outline", "Show or hide your password"],
        ],
    },
    {
        icon: "sparkles-outline",
        eyebrow: "One last little step",
        title: "Ready for a new chapter?",
        body: "Read the Terms & Conditions and Privacy Policy, then tick the agreement checkbox. Create Account lights up when your details are ready.",
        hint: "You can reopen this tour using the help icon above the form.",
        rows: [
            ["document-text-outline", "Read Terms & Conditions"],
            ["shield-checkmark-outline", "Read Privacy Policy"],
            ["square-outline", "Tick the agreement checkbox"],
        ],
    },
] as const;

export function RegistrationTour({
    enabled,
    replay,
}: {
    enabled: boolean;
    replay: number;
}) {
    const ui = useUiText();
    const c = useAuthPalette();
    const styles = {
        ...baseStyles,
        backdrop: { ...baseStyles.backdrop, backgroundColor: c.heading + "A6" },
        sheet: {
            ...baseStyles.sheet,
            backgroundColor: c.bg,
            borderColor: c.line,
        },
        eyebrow: { ...baseStyles.eyebrow, color: c.icon },
        link: { ...baseStyles.link, color: c.primary },
        medallion: { ...baseStyles.medallion, borderColor: c.decorationLine },
        title: { ...baseStyles.title, color: c.heading },
        body: { ...baseStyles.body, color: c.muted },
        preview: {
            ...baseStyles.preview,
            backgroundColor: c.card,
            borderColor: c.line,
        },
        icon: { ...baseStyles.icon, backgroundColor: c.soft },
    };
    const [visible, setVisible] = useState(false);
    const [step, setStep] = useState(0);
    const [reducedMotion, setReducedMotion] = useState(true);
    const entrance = useRef(new Animated.Value(1)).current;
    const previousReplay = useRef(replay);

    useEffect(() => {
        let alive = true;
        void AccessibilityInfo.isReduceMotionEnabled()
            .then((value) => {
                if (alive) setReducedMotion(value);
            })
            .catch(() => {});
        const subscription = AccessibilityInfo.addEventListener(
            "reduceMotionChanged",
            setReducedMotion,
        );
        return () => {
            alive = false;
            subscription.remove();
        };
    }, []);

    useEffect(() => {
        if (!enabled || seenThisSession) return;
        let alive = true;
        void SecureStore.getItemAsync(storageKey)
            .then((seen) => {
                if (!alive || seen || seenThisSession) return;
                Keyboard.dismiss();
                setStep(0);
                setVisible(true);
            })
            .catch(() => {
                // A storage problem must never block account creation.
            });
        return () => {
            alive = false;
        };
    }, [enabled]);

    useEffect(() => {
        if (!enabled) {
            setVisible(false);
            return;
        }
        if (replay === previousReplay.current) return;
        previousReplay.current = replay;
        Keyboard.dismiss();
        setStep(0);
        setVisible(true);
    }, [replay, enabled]);

    useEffect(() => {
        if (!visible) return;
        entrance.setValue(reducedMotion ? 1 : 0);
        const animation = Animated.timing(entrance, {
            toValue: 1,
            duration: reducedMotion ? 0 : 220,
            useNativeDriver: true,
        });
        animation.start();
        AccessibilityInfo.announceForAccessibility(
            `Step ${step + 1} of ${steps.length}. ${steps[step].title}. ${steps[step].body}`,
        );
        return () => animation.stop();
    }, [step, visible, reducedMotion, entrance]);

    const close = () => {
        setVisible(false);
        seenThisSession = true;
        void SecureStore.setItemAsync(storageKey, "1").catch(() => {});
    };
    const current = steps[step];
    return (
        <Modal
            visible={visible && enabled}
            transparent
            animationType={reducedMotion ? "none" : "fade"}
            onRequestClose={close}
            statusBarTranslucent
        >
            <SafeAreaView style={styles.backdrop}>
                <View accessibilityViewIsModal style={styles.sheet}>
                    <ScrollView
                        key={step}
                        bounces={false}
                        contentContainerStyle={styles.content}
                    >
                        <View style={styles.navigation}>
                            <Text style={styles.eyebrow}>
                                {ui("A LITTLE GUIDED TOUR")}</Text>
                            <Pressable
                                accessibilityRole="button"
                                accessibilityLabel={ui("Skip the tour")}
                                onPress={close}
                                style={styles.smallButton}
                            >
                                <Text style={styles.link}>{ui("Skip")}</Text>
                            </Pressable>
                        </View>
                        <Animated.View style={{ opacity: entrance, gap: 16 }}>
                            <View
                                accessible={false}
                                importantForAccessibility="no-hide-descendants"
                                style={styles.art}
                            >
                                <Ionicons
                                    name="heart"
                                    size={18}
                                    color={c.ornament}
                                    style={{
                                        position: "absolute",
                                        left: 28,
                                        top: 15,
                                        transform: [{ rotate: "-18deg" }],
                                    }}
                                />
                                <Ionicons
                                    name="sparkles"
                                    size={22}
                                    color={c.gold}
                                    style={{
                                        position: "absolute",
                                        right: 30,
                                        top: 5,
                                    }}
                                />
                                <LinearGradient
                                    colors={[c.soft, c.bg]}
                                    style={styles.medallion}
                                >
                                    <Ionicons
                                        name={current.icon}
                                        size={44}
                                        color={c.primary}
                                    />
                                </LinearGradient>
                                <Ionicons
                                    name="heart-outline"
                                    size={14}
                                    color={c.ornament}
                                    style={{
                                        position: "absolute",
                                        right: 18,
                                        bottom: 8,
                                    }}
                                />
                            </View>
                            <View style={{ gap: 7 }}>
                                <Text
                                    style={[
                                        styles.eyebrow,
                                        { textAlign: "center" },
                                    ]}
                                >
                                    {ui(current.eyebrow)}
                                </Text>
                                <Text
                                    accessibilityRole="header"
                                    style={styles.title}
                                >
                                    {ui(current.title)}
                                </Text>
                                <Text style={styles.body}>{ui(current.body)}</Text>
                            </View>
                            <View style={styles.preview}>
                                {current.rows.map(([icon, title]) => (
                                    <View key={title} style={styles.previewRow}>
                                        <View style={styles.icon}>
                                            <Ionicons
                                                name={icon}
                                                size={19}
                                                color={c.primary}
                                            />
                                        </View>
                                        <Text
                                            style={{
                                                color: c.ink,
                                                fontSize: 13,
                                                flex: 1,
                                            }}
                                        >
                                            {ui(title)}
                                        </Text>
                                    </View>
                                ))}
                            </View>
                            <Text style={styles.hint}>{ui(current.hint)}</Text>
                        </Animated.View>
                        <View
                            style={[
                                styles.navigation,
                                { justifyContent: "center", gap: 7 },
                            ]}
                            accessible
                            accessibilityLabel={ui(`Step ${step + 1} of ${steps.length}`)}
                        >
                            {steps.map((_, index) => (
                                <View
                                    key={index}
                                    style={{
                                        width: index === step ? 23 : 7,
                                        height: 7,
                                        borderRadius: 4,
                                        backgroundColor:
                                            index === step
                                                ? c.primary
                                                : c.decorationLine,
                                    }}
                                />
                            ))}
                        </View>
                        <AuthButton
                            title={
                                step === steps.length - 1
                                    ? "Let's create your account"
                                    : "Next"
                            }
                            onPress={() =>
                                step === steps.length - 1
                                    ? close()
                                    : setStep(step + 1)
                            }
                        />
                        {step > 0 && (
                            <Pressable
                                accessibilityRole="button"
                                onPress={() => setStep(step - 1)}
                                style={styles.smallButton}
                            >
                                <Text style={styles.link}>{ui("Back")}</Text>
                            </Pressable>
                        )}
                    </ScrollView>
                </View>
            </SafeAreaView>
        </Modal>
    );
}

const baseStyles = StyleSheet.create({
    backdrop: {
        flex: 1,
        backgroundColor: "#30121FA6",
        paddingHorizontal: 18,
        paddingVertical: 12,
        alignItems: "center",
        justifyContent: "center",
    },
    sheet: {
        width: "100%",
        maxWidth: 430,
        maxHeight: "100%",
        backgroundColor: "#FFF7F5",
        borderRadius: 26,
        borderWidth: 1,
        borderColor: "#F3DDE4",
        overflow: "hidden",
    },
    content: { padding: 20, gap: 16 },
    navigation: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        gap: 8,
        flexWrap: "wrap",
    },
    eyebrow: {
        color: "#9F6077",
        fontSize: 11,
        letterSpacing: 1.1,
        fontWeight: "600",
    },
    smallButton: {
        minHeight: 44,
        minWidth: 44,
        alignItems: "center",
        justifyContent: "center",
        paddingHorizontal: 8,
    },
    link: { color: "#900536", fontSize: 13, fontWeight: "600" },
    art: {
        height: 112,
        width: 230,
        maxWidth: "100%",
        alignSelf: "center",
        alignItems: "center",
        justifyContent: "center",
    },
    medallion: {
        height: 96,
        width: 96,
        borderRadius: 48,
        alignItems: "center",
        justifyContent: "center",
        borderWidth: 1,
        borderColor: "#EDC8D5",
    },
    title: {
        fontSize: 23,
        lineHeight: 30,
        fontWeight: "600",
        color: "#610B2C",
        textAlign: "center",
    },
    body: {
        fontSize: 14,
        lineHeight: 22,
        color: "#79656D",
        textAlign: "center",
    },
    preview: {
        gap: 9,
        padding: 12,
        backgroundColor: "#FFFCFA",
        borderWidth: 1,
        borderColor: "#EFDBE2",
        borderRadius: 16,
    },
    previewRow: { flexDirection: "row", gap: 10, alignItems: "center" },
    icon: {
        height: 32,
        width: 32,
        borderRadius: 10,
        backgroundColor: "#F8E9EE",
        justifyContent: "center",
        alignItems: "center",
    },
    hint: {
        color: "#947044",
        fontSize: 12,
        lineHeight: 18,
        textAlign: "center",
    },
});
