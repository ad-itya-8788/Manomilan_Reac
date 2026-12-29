import { useUiText } from "../../core/uiText";
import React, { useState, useRef } from "react";
import { Animated, Pressable, Text, View } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { Image } from "expo-image";
import { Ionicons } from "@expo/vector-icons";
import { Program, useConfig } from "../../core/config";
import { fonts, shadow } from "../../ui/theme";
import { useHomeColors } from "./Home";

type Props = { open: (id: string) => void };
export function AnnouncementCard({
    entry,
    open,
    width,
}: { entry: Program; width: number } & Props) {
    const ui = useUiText();
    const c = useHomeColors(),
        { theme } = useConfig();
    const image = [entry.image, ...(entry.images ?? [])].find(
        (url) =>
            url &&
            url !== theme.logo &&
            !/logo|mano[_-]?milan[_-]?final[_-]?website/i.test(
                url.split("?")[0],
            ),
    );
    const [broken, fail] = useState("");
    const long = (entry.body?.length ?? 0) > 80 || entry.title.length > 36;
    const icon = (
        entry.icon && entry.icon in Ionicons.glyphMap
            ? entry.icon
            : entry.poll
              ? "stats-chart"
              : entry.kind === "Forms"
                ? "clipboard-outline"
                : entry.kind === "Warnings"
                  ? "warning-outline"
                  : "megaphone-outline"
    ) as keyof typeof Ionicons.glyphMap;
    return (
        <Pressable
            accessibilityRole="button"
            onPress={() => open(entry.id)}
            style={{ width, padding: 3 }}
        >
            <LinearGradient
                colors={[c.card, c.pink]}
                style={{
                    ...shadow,
                    flex: 1,
                    flexDirection: "row",
                    alignItems: "center",
                    padding: 15,
                    borderWidth: 2,
                    borderColor: c.card,
                    borderRadius: 19,
                }}
            >
                <View style={{ flex: 1.25, gap: 7 }}>
                    <Text
                        numberOfLines={2}
                        style={{
                            fontFamily: c.systemFont ? undefined : fonts.bold,
                            fontWeight: c.systemFont ? "600" : undefined,
                            fontSize: width < 350 ? 17 : 20,
                            lineHeight: 24,
                            color: c.ink,
                        }}
                    >
                        {entry.title}
                    </Text>
                    {!!entry.body && (
                        <Text
                            numberOfLines={3}
                            style={{
                                fontFamily: c.systemFont ? undefined : fonts.body,
                                color: c.ink,
                                fontSize: 12,
                                lineHeight: 16,
                            }}
                        >
                            {entry.body}
                        </Text>
                    )}
                    <View
                        style={{
                            alignSelf: "flex-start",
                            flexDirection: "row",
                            alignItems: "center",
                            gap: 8,
                            backgroundColor: c.button,
                            borderRadius: 24,
                            paddingVertical: 8,
                            paddingHorizontal: 14,
                        }}
                    >
                        <Text
                            numberOfLines={1}
                            style={{
                                flexShrink: 1,
                                fontFamily: c.systemFont
                                    ? undefined
                                    : fonts.bold,
                                fontWeight: c.systemFont ? "600" : undefined,
                                fontSize: 12,
                                color: "white",
                            }}
                        >
                            {ui(long
                                ? "Read more"
                                : entry.button || "View details")}
                        </Text>
                        <Ionicons
                            name="arrow-forward"
                            size={16}
                            color="white"
                        />
                    </View>
                </View>
                <View
                    style={{
                        flex: 1,
                        alignItems: "center",
                        justifyContent: "center",
                    }}
                >
                    {image && image !== broken ? (
                        <Image
                            source={image}
                            cachePolicy="memory-disk"
                            contentFit="contain"
                            transition={180}
                            onError={() => fail(image)}
                            style={{ width: "100%", height: 135 }}
                        />
                    ) : (
                        <View
                            style={{
                                backgroundColor: c.pink,
                                borderRadius: 80,
                                width: "90%",
                                maxWidth: 138,
                                aspectRatio: 1,
                                alignItems: "center",
                                justifyContent: "center",
                            }}
                        >
                            <View
                                style={{
                                    ...shadow,
                                    transform: [{ rotate: "10deg" }],
                                    padding: 10,
                                    borderWidth: 4,
                                    borderColor: c.brand,
                                    backgroundColor: c.card,
                                    borderRadius: 15,
                                }}
                            >
                                <Ionicons
                                    name={icon}
                                    size={width < 350 ? 36 : 53}
                                    color={c.accent}
                                />
                            </View>
                            <Ionicons
                                name="heart-circle"
                                size={37}
                                color={c.brand}
                                style={{
                                    position: "absolute",
                                    bottom: 4,
                                    left: 0,
                                }}
                            />
                        </View>
                    )}
                </View>
            </LinearGradient>
        </Pressable>
    );
}
export function AnnouncementCarousel({
    entries,
    open,
}: { entries: Program[] } & Props) {
    const [width, measure] = useState(0),
        scroll = useRef(new Animated.Value(0)).current;
    if (!entries.length) return null;
    return (
        <View onLayout={(e) => measure(e.nativeEvent.layout.width)}>
            {width > 0 && (
                <Animated.FlatList
                    key={width}
                    data={entries}
                    horizontal
                    pagingEnabled
                    showsHorizontalScrollIndicator={false}
                    keyExtractor={(e) => e.id}
                    scrollEventThrottle={16}
                    onScroll={Animated.event(
                        [{ nativeEvent: { contentOffset: { x: scroll } } }],
                        { useNativeDriver: true },
                    )}
                    renderItem={({ item }) => (
                        <AnnouncementCard
                            width={width}
                            entry={item}
                            open={open}
                        />
                    )}
                />
            )}
            {entries.length > 1 && width > 0 && (
                <View
                    style={{
                        flexDirection: "row",
                        flexWrap: "wrap",
                        justifyContent: "center",
                        gap: 7,
                        marginTop: 9,
                    }}
                >
                    {entries.map((e, i) => (
                        <Animated.View
                            key={e.id}
                            style={{
                                width: 8,
                                height: 8,
                                borderRadius: 5,
                                backgroundColor: "#920044",
                                opacity: scroll.interpolate({
                                    inputRange: [
                                        (i - 1) * width,
                                        i * width,
                                        (i + 1) * width,
                                    ],
                                    outputRange: [0.2, 1, 0.2],
                                    extrapolate: "clamp",
                                }),
                            }}
                        />
                    ))}
                </View>
            )}
        </View>
    );
}
