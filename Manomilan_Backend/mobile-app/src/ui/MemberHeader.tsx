import { useUiText } from "../core/uiText";
import React from "react";
import { Pressable, Text, View, useWindowDimensions } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { LinearGradient } from "expo-linear-gradient";
import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import { useQuery } from "@tanstack/react-query";
import { api } from "../core/api";
import { useConfig } from "../core/config";
import { useHomeColors } from "../features/home/Home";
import { Image } from "expo-image";
import { fonts } from "./theme";

export default function MemberHeader({
    name,
    title,
    back = false,
    children,
}: React.PropsWithChildren<{ name: string; title: string; back?: boolean }>) {
    const ui = useUiText();
    const cfg = useConfig(),
        c = useHomeColors();
    const home = name === "index",
        compact = useWindowDimensions().width < 380;
    const ink = "white";
    const notifications = cfg.nav("notifications") && name !== "notifications";
    const count = useQuery({
        queryKey: ["notifications", "count"],
        enabled: notifications,
        queryFn: () =>
            api<{ data: { unread_count: number } }>(
                "notifications/unread-count",
            ),
        staleTime: 10000,
        refetchInterval: 15000,
    });
    const unread = count.data?.data.unread_count ?? 0;
    const icon = {
        width: 44,
        height: 44,
        alignItems: "center",
        justifyContent: "center",
    } as const;
    return (
        <SafeAreaView
            edges={["top", "left", "right"]}
            style={{ backgroundColor: "#50052C" }}
        >
            <View style={{ overflow: "hidden" }}>
                <LinearGradient
                    pointerEvents="none"
                    colors={["#50052C", "#920044", c.pink, c.bg]}
                    locations={[0, 0.29, 0.67, 1]}
                    style={{
                        position: "absolute",
                        top: 0,
                        left: 0,
                        right: 0,
                        height: 240,
                    }}
                />
                <View
                    style={{
                        flexDirection: "row",
                        alignItems: "center",
                        width: "100%",
                        maxWidth: 720,
                        alignSelf: "center",
                        paddingHorizontal: 10,
                        minHeight: home ? 86 : 58,
                    }}
                >
                    {back && (
                        <Pressable
                            accessibilityRole="button"
                            accessibilityLabel={ui("Back")}
                            style={icon}
                            onPress={() =>
                                router.canGoBack()
                                    ? router.back()
                                    : router.replace("/")
                            }
                        >
                            <Ionicons
                                name="chevron-back"
                                size={24}
                                color={ink}
                            />
                        </Pressable>
                    )}
                    {home ? (
                        <View
                            pointerEvents="none"
                            style={{
                                width: 116,
                                height: 72,
                                overflow: "hidden",
                                alignItems: "center",
                                justifyContent: "center",
                            }}
                        >
                            <Image
                                accessibilityLabel={ui(cfg.theme.name || "Aaryans Manomilan")}
                                source={
                                    cfg.theme.logo
                                        ? { uri: cfg.theme.logo }
                                        : require("../../assets/logo.png")
                                }
                                contentFit="contain"
                                style={
                                    cfg.theme.logo
                                        ? { width: 106, height: 64 }
                                        : // Only trim the transparent margins around the bundled artwork.
                                          {
                                              position: "absolute",
                                              width: 120,
                                              height: 120,
                                              top: -21,
                                              left: -3,
                                          }
                                }
                            />
                        </View>
                    ) : (
                        <Text
                            accessibilityRole="header"
                            numberOfLines={2}
                            style={{
                                flex: 1,
                                paddingLeft: back ? 0 : 7,
                                fontFamily: c.systemFont
                                    ? undefined
                                    : fonts.bold,
                                fontWeight: c.systemFont ? "600" : undefined,
                                fontSize: compact || back ? 18 : 22,
                                color: ink,
                            }}
                        >
                            {name === "profile" && title === ui("Profile")
                                ? ui("My Profile")
                                : name.startsWith("custom")
                                  ? title
                                  : ui(title)}
                        </Text>
                    )}
                    <View
                        style={{
                            flexDirection: "row",
                            alignItems: "center",
                            justifyContent: "flex-end",
                            flex: home ? 1 : undefined,
                        }}
                    >
                        {children}
                        {notifications && (
                            <Pressable
                                accessibilityRole="button"
                                accessibilityLabel={ui(unread + " unread notifications")}
                                style={icon}
                                onPress={() =>
                                    router.navigate("/notifications")
                                }
                            >
                                <Ionicons
                                    name="notifications-outline"
                                    size={24}
                                    color={ink}
                                />
                                {unread > 0 && (
                                    <Text
                                        style={{
                                            position: "absolute",
                                            right: 0,
                                            top: 0,
                                            minWidth: 18,
                                            lineHeight: 18,
                                            borderRadius: 9,
                                            paddingHorizontal: 4,
                                            textAlign: "center",
                                            backgroundColor: "#ff3365",
                                            color: "white",
                                            fontSize: 11,
                                            fontWeight: "700",
                                        }}
                                    >
                                        {ui(unread > 99 ? "99+" : unread)}
                                    </Text>
                                )}
                            </Pressable>
                        )}
                        {home && cfg.nav("preferences") && (
                            <Pressable
                                accessibilityRole="button"
                                accessibilityLabel={ui("What Matters to You")}
                                style={icon}
                                onPress={() => router.navigate("/preferences")}
                            >
                                <Ionicons
                                    name="options-outline"
                                    color={ink}
                                    size={23}
                                />
                            </Pressable>
                        )}
                    </View>
                </View>
            </View>
        </SafeAreaView>
    );
}
