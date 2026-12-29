import { useUiText } from "../../src/core/uiText";
import { customTabs, slots } from "../../src/features/customScreens";
import MemberHeader from "../../src/ui/MemberHeader";
import { useConfig } from "../../src/core/config";
import React from "react";
import { Text } from "react-native";
import { Tabs } from "expo-router";
import { Ionicons } from "@expo/vector-icons";

import { useQuery } from "@tanstack/react-query";
import { api } from "../../src/core/api";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useHomeColors } from "../../src/features/home/Home";

export default function BottomNavigation() {
    const ui = useUiText();
    const c = useHomeColors();
    const inset = useSafeAreaInsets();
    const { nav, items, navigation, can, entries } = useConfig();
    const pages = customTabs(entries);

    const count = useQuery({
        queryKey: ["interests", "count"],
        queryFn: () => api("interests/unread-count"),
        enabled: nav("interests") && can("interests.received"),
        refetchInterval: 60000,
    });
    const tabs = [
        ...[...navigation.tabs, ...slots.slice(0, pages.length)].sort(
            (a, b) => {
                const rank = (name: string) =>
                    pages[slots.indexOf(name)]?.order ??
                    items[name]?.order ??
                    40;
                return rank(a) - rank(b);
            },
        ),
        ...slots.slice(pages.length),
        ...["index", "matches", "interests", "profile"].filter(
            (key) => !navigation.tabs.includes(key),
        ),
    ];
    return (
        <Tabs
            screenOptions={{
                headerShown: true,
                header: ({route,options}) => <MemberHeader name={route.name} title={options.title || route.name}/>,
                tabBarHideOnKeyboard: true,
                animation: "fade",

                tabBarItemStyle: {
                    paddingVertical: 3,
                },
                tabBarLabelStyle: {
                    fontFamily: c.systemFont ? undefined : "Poppins_400Regular",
                    fontSize: 10,
                },
                headerStyle: { backgroundColor: c.bg },
                headerTintColor: c.ink,
                headerShadowVisible: false,
                tabBarActiveTintColor: c.brand,
                tabBarInactiveTintColor: c.ink,
                tabBarStyle: {
                    display:
                        navigation.tabs.length || pages.length
                            ? "flex"
                            : "none",
                    backgroundColor: c.card,
                    borderTopWidth: 1,
                    borderTopColor: c.line,
                    height: 56 + inset.bottom,
                    paddingTop: 4,
                    paddingBottom: inset.bottom,
                },
                lazy: true,
            }}
        >
            {tabs.map((name) => {
                const custom = slots.includes(name);
                const page = pages[slots.indexOf(name)];
                const label =
                    page?.screenName ||
                    page?.title ||
                    ui(items[name]?.label || name);
                return (
                    <Tabs.Protected
                        key={name}
                        guard={custom ? can("index") && !!page : can(name)}
                    >
                        <Tabs.Screen
                            name={name}
                            options={{
                                href:
                                    page || navigation.tabs.includes(name)
                                        ? undefined
                                        : null,
                                title: page?.title || label,
                                ...(custom
                                    ? {
                                          tabBarLabel: () => (
                                              <Text
                                                  numberOfLines={1}
                                                  style={{
                                                      fontSize: 10,
                                                      maxWidth: "96%",
                                                      color: c.ink,
                                                  }}
                                              >
                                                  {label}
                                              </Text>
                                          ),
                                      }
                                    : {}),
                                tabBarBadge:
                                    name === "interests" &&
                                    can("interests.received")
                                        ? count.data?.data.unread_count ||
                                          undefined
                                        : undefined,
                                tabBarIcon: ({ focused }) => (
                                    <Ionicons
                                        name={
                                            (page?.icon ||
                                                items[name]?.icon ||
                                                "grid-outline") as keyof typeof Ionicons.glyphMap
                                        }
                                        color={focused ? c.brand : c.ink}
                                        size={21}
                                    />
                                ),
                            }}
                        />
                    </Tabs.Protected>
                );
            })}
        </Tabs>
    );
}
