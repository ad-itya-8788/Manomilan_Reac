import { useUiText } from "../../core/uiText";
import { useConfig, Guard } from "../../core/config";
import { useInterest } from "./useInterest";
import { Action, row, between } from "../../ui/controls";
import { shadow, fonts } from "../../ui/theme";
import { Text, useWindowDimensions } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { Ionicons } from "@expo/vector-icons";
import React from "react";
import { Pressable, View } from "react-native";
import Image from "../../ui/ProfileImage";
import { router } from "expo-router";
import { useProfileLike } from "./useProfileLike";
import { Match } from "../../core/api";
import { Button, Failure, Label, useTheme } from "../../ui";
export default function ProfileCard({
    profile,
    tileWidth,
    compact = false,
    saved: shortlisted = false,
    grid = false,
    summary = false,
}: {
    profile: Match;
    tileWidth?: number;
    compact?: boolean;
    saved?: boolean;
    grid?: boolean;
    summary?: boolean;
}) {
    const ui = useUiText();
    const cfg = useConfig();

    const c = useTheme();
    const saved = profile.liked ?? shortlisted;
    const interest = useInterest(profile.id, profile.interest_id);
    const shortlist = useProfileLike(profile.id, saved);
    const { width } = useWindowDimensions();
    const visit = () => router.push(`/match/${profile.id}`);

    const name = [profile.full_name, profile.age].filter(Boolean).join(", ");
    const locked = saved && !cfg.can("shortlists.remove");
    const bookmark = (saved || cfg.can("shortlists.add")) && (
        <Action
            icon={
                saved ? "heart" : "heart-outline"
            }
            label={locked ? "Liked" : saved ? "Unlike" : "Like profile"}
            onPress={() => shortlist.mutate("bookmark")}
            disabled={locked || shortlist.isPending}
        />
    );
    const send = cfg.can("interests.send") && <Action {...interest.action} />;
    const badge = profile.verified ? (
        <View
            style={{
                ...row,
                alignSelf: "flex-start",
                backgroundColor: "#A60946",
                borderRadius: 12,
                paddingHorizontal: 8,
                paddingVertical: 2,
                gap: 3,
            }}
        >
            <Ionicons name="checkmark-circle" size={12} color="white" />
            <Text style={{ color: "white", fontSize: 11 }}>{ui("Verified")}</Text>
        </View>
    ) : null;
    const info = (
        [
            ["briefcase-outline", profile.profession || profile.education],
            ["location-outline", profile.city],
        ] as const
    ).map(([icon, v]) =>
        v ? (
            <View key={icon} style={row}>
                <Ionicons
                    name={icon}
                    color={compact ? "white" : c.ink}
                    size={14}
                />
                <Text
                    numberOfLines={1}
                    style={{
                        flex: 1,
                        color: compact ? "white" : c.ink,
                        fontFamily: c.systemFont ? undefined : fonts.body,
                        fontSize: 12,
                    }}
                >
                    {v}
                </Text>
            </View>
        ) : null,
    );
    const error = interest.error || shortlist.error;
    if (tileWidth)
        return (
            <View style={{ width: tileWidth, gap: 5 }}>
                <View style={{ borderRadius: 14, overflow: "hidden" }}>
                    <Pressable
                        disabled={!cfg.can("detail")}
                        onPress={visit}
                        accessibilityLabel={name}
                    >
                        <Image
                            source={{ uri: profile.photo_url || "" }}
                            cachePolicy="memory-disk"
                            contentFit="cover"
                            contentPosition="top"
                            style={{
                                width: tileWidth,
                                height: tileWidth * 1.1,
                            }}
                        />
                        {profile.is_new && (
                            <Text
                                style={{
                                    position: "absolute",
                                    top: 0,
                                    right: 3,
                                    backgroundColor: "#087936",
                                    color: "white",
                                    paddingHorizontal: 8,
                                    borderRadius: 14,
                                    fontFamily: c.systemFont
                                        ? undefined
                                        : fonts.bold,
                                    fontWeight: c.systemFont ? "600" : undefined,
                                    fontSize: 11,
                                }}
                            >
                                {ui("New")}</Text>
                        )}
                    </Pressable>
                    {(saved || cfg.can("shortlists.add")) && (
                        <Pressable
                            accessibilityLabel={ui(locked ? "Liked" : saved ? "Unlike" : "Like profile")}
                            hitSlop={5}
                            disabled={locked || shortlist.isPending}
                            onPress={() => shortlist.mutate("bookmark")}
                            style={{
                                position: "absolute",
                                bottom: 6,
                                right: 6,
                                padding: 6,
                                backgroundColor: c.card,
                                borderRadius: 22,
                            }}
                        >
                            <Ionicons
                                name={
                                    saved
                                        ? "heart"
                                        : "heart-outline"
                                }
                                color={c.brand}
                                size={18}
                            />
                        </Pressable>
                    )}
                </View>
                <Text
                    numberOfLines={1}
                    style={{
                        fontFamily: c.systemFont ? undefined : fonts.bold,
                        fontWeight: c.systemFont ? "600" : undefined,
                        color: c.ink,
                        fontSize: 12,
                    }}
                >
                    {name}
                </Text>
                {!!profile.city && (
                    <Text
                        numberOfLines={1}
                        style={{ color: c.muted, fontSize: 11 }}
                    >
                        {profile.city}
                    </Text>
                )}
                {!!shortlist.error && (
                    <Label size={11}>{ui("Could not shortlist")}</Label>
                )}
            </View>
        );
    return (
        <View
            style={{
                width: compact ? Math.min(width * 0.77, 330) : "100%",
                borderRadius: c.radius,
                backgroundColor: c.card,
                ...(!summary && shadow),
            }}
        >
            {compact ? (
                <View
                    style={{
                        height: 280,
                        borderRadius: c.radius,
                        overflow: "hidden",
                    }}
                >
                    <Pressable
                        disabled={!cfg.can("detail")}
                        onPress={visit}
                        style={{ flex: 1 }}
                    >
                        <Image
                            source={{ uri: profile.photo_url || "" }}
                            style={{ width: "100%", height: "100%" }}
                            contentPosition="top center"
                            contentFit="cover"
                            cachePolicy="memory"
                        />
                        <LinearGradient
                            colors={["transparent", "#240914ed"]}
                            style={{
                                position: "absolute",
                                inset: 0,
                                justifyContent: "flex-end",
                                padding: 15,
                                paddingBottom: 62,
                                gap: 3,
                            }}
                        >
                            <Text
                                numberOfLines={1}
                                style={{
                                    fontSize: 20,
                                    fontFamily: c.systemFont
                                        ? undefined
                                        : fonts.bold,
                                    fontWeight: c.systemFont ? "600" : undefined,
                                    color: "white",
                                }}
                            >
                                {name}
                            </Text>
                            {info}
                        </LinearGradient>
                    </Pressable>
                    <View style={{ position: "absolute", left: 12, top: 12 }}>
                        {badge}
                    </View>
                    <View style={{ position: "absolute", right: 12, top: 12 }}>
                        {bookmark}
                    </View>
                    <View
                        style={{
                            position: "absolute",
                            bottom: 12,
                            left: 14,
                            right: 14,
                        }}
                    >
                        {send}
                    </View>
                </View>
            ) : (
                <View
                    style={{
                        flexDirection: grid ? "column" : "row",
                        padding: summary ? 0 : 9,
                        gap: 10,
                    }}
                >
                    <Pressable
                        disabled={!cfg.can("detail")}
                        onPress={visit}
                        accessibilityLabel={name}
                        style={{ width: grid ? "100%" : summary ? 70 : "29%" }}
                    >
                        <Image
                            source={{ uri: profile.photo_url || "" }}
                            contentPosition="top center"
                            contentFit="cover"
                            cachePolicy="memory"
                            style={{
                                width: "100%",
                                flexGrow: 1,
                                minHeight: grid ? 154 : summary ? 82 : 128,
                                borderRadius: 12,
                            }}
                        />
                    </Pressable>
                    <View
                        style={{
                            flex: grid ? undefined : 1,
                            gap: 5,
                            justifyContent: "center",
                        }}
                    >
                        <Pressable
                            disabled={!cfg.can("detail")}
                            onPress={visit}
                            style={{ gap: 3 }}
                        >
                            {badge}
                            <Label size={16} bold>
                                {name}
                            </Label>
                            {info}
                            {!summary && !!profile.match_reasons?.length && (
                                <Label size={11} muted>
                                    {profile.match_reasons[0]}
                                </Label>
                            )}
                        </Pressable>
                        {!summary && (
                            <View style={{ ...row, flexWrap: "wrap" }}>
                                {bookmark}
                                {send}
                            </View>
                        )}
                    </View>
                </View>
            )}
            {error && <Failure error={error} />}
        </View>
    );
}
