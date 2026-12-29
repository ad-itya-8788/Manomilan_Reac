import { useProfileLike } from "../../src/features/matches/useProfileLike";
import { useUiText } from "../../src/core/uiText";
import { useConfig, Guard } from "../../src/core/config";
import { useInterest } from "../../src/features/matches/useInterest";
import {
    SafeAreaProvider,
    SafeAreaView,
    useSafeAreaInsets,
} from "react-native-safe-area-context";
import { Action, row } from "../../src/ui/controls";
import { Pressable, Alert } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import React, { useState } from "react";
import {
    Modal,
    ScrollView,
    Share,
    View,
    useWindowDimensions,
} from "react-native";
import Image from "../../src/ui/ProfileImage";
import { router, useLocalSearchParams } from "expo-router";
import { useQuery } from "@tanstack/react-query";
import { api, Match } from "../../src/core/api";
import {
    Button,
    Card,
    Failure,
    Label,
    Screen,
    Skeleton,
    useTheme,
} from "../../src/ui";
export default function Detail() {
    const ui = useUiText();
    const cfg = useConfig();

    const { id } = useLocalSearchParams<{ id: string }>();
    const insets = useSafeAreaInsets();
    const window = useWindowDimensions();
    const width = window.width - insets.left - insets.right;
    const height = Math.round(
        (window.height - insets.top - insets.bottom) * 0.37,
    );
    const c = useTheme();
    const [photo, setPhoto] = useState<string | null>(null);
    const [page, setPage] = useState(0);
    const [selected, setTab] = useState("About");
    const tabs = ["About", "Education", "Lifestyle"]
        .filter((x) => cfg.can("detail." + x.toLowerCase()))
        .sort(
            (a, b) =>
                cfg.order("detail." + a.toLowerCase()) -
                cfg.order("detail." + b.toLowerCase()),
        );
    const tab = tabs.includes(selected) ? selected : tabs[0];
    const query = useQuery({
        queryKey: ["match", id],
        queryFn: () => api(`matches/${id}`),
        enabled: /^\d+$/.test(id || ""),
    });
    const interest = useInterest(
        Number(id),
        query.data?.data.profile?.interest_id,
    );
    const p: Match | undefined = query.data?.data.profile;
    const like = useProfileLike(Number(id), !!p?.liked);
    if (query.isPending)
        return (
            <Screen>
                <Skeleton />
            </Screen>
        );
    if (query.error || !p)
        return (
            <Screen>
                <Failure
                    error={query.error || new Error("Profile unavailable")}
                    retry={() => void query.refetch()}
                />
            </Screen>
        );
    const photos = cfg.can("detail.gallery")
        ? Array.from(
              new Set(
                  [
                      p.photo_url,
                      p.full_body_photo_url,
                      p.half_body_photo_url,
                      p.selfie_photo_url,
                      ...(p.additional_photo_urls || []),
                      ...(p.candidate_photo_urls || []),
                  ].filter((uri): uri is string => !!uri),
              ),
          )
        : [];
    const save = cfg.can(p.liked ? "shortlists.remove" : "shortlists.add"),
        showFallbackLike = save && !cfg.can("detail.like"),
        send = cfg.can("interests.send");
    const fields = (
        tab === "Education"
            ? (["education", "profession"] as const)
            : tab === "Lifestyle"
              ? ([
                    "height",
                    "religion",
                    "caste",
                    "mother_tongue",
                    "marital_status",
                ] as const)
              : (["profession", "education", "city"] as const)
    )
        .filter((key) => cfg.field(key) && !!tab)
        .sort((a, b) => cfg.order("field." + a) - cfg.order("field." + b));
    return (
        <Screen scroll={false}>
            <View style={{alignItems:"flex-end",paddingHorizontal:12}}>
                {(cfg.can("detail.share") || cfg.can("safety.report")) && (
                    <Action
                        icon="ellipsis-vertical"
                        label="Options"
                        onPress={() =>
                            Alert.alert(ui("Profile options"), undefined, [
                                ...(cfg.can("detail.share")
                                    ? [
                                          {
                                              text: ui("Share profile ID"),
                                              onPress: () =>
                                                  void Share.share({
                                                      message:
                                                          cfg.theme.name +
                                                          " profile " +
                                                          (p.registration_number ||
                                                              p.id),
                                                  }),
                                          },
                                      ]
                                    : []),
                                ...(cfg.can("safety.report")
                                    ? [
                                          {
                                              text: ui("Report profile"),
                                              onPress: () =>
                                                  router.push({
                                                      pathname: "/safety",
                                                      params: {
                                                          type: "report",
                                                          profile_id: id,
                                                      },
                                                  }),
                                          },
                                      ]
                                    : []),
                                { text: ui("Cancel"), style: "cancel" },
                            ])
                        }
                    />
                )}
            </View>

            <ScrollView
                style={{ flex: 1 }}
                contentContainerStyle={{ paddingBottom: 12 }}
            >
                {photos.length > 0 && (
                    <View style={{ height, backgroundColor: c.pink }}>
                        <ScrollView
                            horizontal
                            pagingEnabled
                            showsHorizontalScrollIndicator={false}
                            key={width}
                            contentOffset={{
                                x: Math.min(page, photos.length - 1) * width,
                                y: 0,
                            }}
                            onMomentumScrollEnd={(e) =>
                                setPage(
                                    Math.max(
                                        0,
                                        Math.round(
                                            e.nativeEvent.contentOffset.x /
                                                width,
                                        ),
                                    ),
                                )
                            }
                        >
                            {photos.map((uri, i) => (
                                <Pressable
                                    key={uri}
                                    accessibilityRole="button"
                                    accessibilityLabel={ui("Open photo " + (i + 1))}
                                    onPress={() => setPhoto(uri)}
                                >
                                    <Image
                                        source={{ uri }}
                                        style={{ width, height }}
                                        contentFit="contain"
                                        contentPosition="center"
                                        cachePolicy="memory"
                                    />
                                </Pressable>
                            ))}
                        </ScrollView>
                        {photos.length > 1 && (
                            <View
                                pointerEvents="none"
                                style={{
                                    position: "absolute",
                                    bottom: 8,
                                    right: 10,
                                    backgroundColor: c.card,
                                    borderRadius: 16,
                                    paddingHorizontal: 10,
                                    paddingVertical: 4,
                                }}
                            >
                                <Label size={11}>
                                    {Math.min(page + 1, photos.length)} /{" "}
                                    {photos.length}
                                </Label>
                            </View>
                        )}
                    </View>
                )}
                <View style={{ padding: 12, gap: 9 }}>
                    <View style={{ ...row, flexWrap: "wrap", gap: 5 }}>
                        {!!p.full_name && (
                            <Label size={19} bold>
                                {p.full_name}
                            </Label>
                        )}
                        {p.verified && (
                            <Ionicons
                                name="checkmark-circle"
                                accessibilityLabel={ui("Verified by Manomilan")}
                                size={19}
                                color={c.brand}
                            />
                        )}
                    </View>
                    <Label size={13} muted>
                        {[
                            p.registration_number || p.profile_id,
                            p.age && String(p.age) + " years",
                            p.city,
                        ]
                            .filter(Boolean)
                            .join(" \u00b7 ")}
                    </Label>
                    {tabs.length > 0 && (
                        <ScrollView
                            horizontal
                            showsHorizontalScrollIndicator={false}
                            contentContainerStyle={row}
                        >
                            {tabs.map((name) => (
                                <Action
                                    key={name}
                                    title={
                                        cfg.items[
                                            "detail." + name.toLowerCase()
                                        ].label
                                    }
                                    active={tab === name}
                                    onPress={() => setTab(name)}
                                />
                            ))}
                        </ScrollView>
                    )}
                    {tab === "About" && (
                        <Card compact>
                            <Label size={15} bold>
                                {ui(cfg.items["detail.about"]?.label)}
                            </Label>
                            <Label>
                                {p.about || ui("No introduction shared.")}
                            </Label>
                        </Card>
                    )}
                    {fields.length > 0 && (
                        <Card compact>
                            {fields.map((key) => (
                                <View
                                    key={key}
                                    style={{
                                        ...row,
                                        borderBottomWidth: 1,
                                        borderColor: c.line,
                                        paddingVertical: 5,
                                    }}
                                >
                                    <Ionicons
                                        name={
                                            key === "education"
                                                ? "school-outline"
                                                : key === "profession"
                                                  ? "briefcase-outline"
                                                  : key === "city"
                                                    ? "location-outline"
                                                    : "person-outline"
                                        }
                                        size={18}
                                        color={c.brand}
                                    />
                                    <View style={{ flex: 1 }}>
                                        <Label size={13} bold>
                                            {ui(cfg.items["field." + key]?.label)}
                                        </Label>
                                    </View>
                                    <View style={{ flex: 1 }}>
                                        <Label size={13}>
                                            {p[key] || ui("Not shared")}
                                        </Label>
                                    </View>
                                </View>
                            ))}
                        </Card>
                    )}
                    {cfg.can("detail.reasons") && !!p.match_reasons?.length && (
                        <Card compact>
                            <Label size={15} bold>
                                {ui("Why this introduction?")}</Label>
                            {p.match_reasons.map((reason) => (
                                <Label key={reason}>• {reason}</Label>
                            ))}
                        </Card>
                    )}
                    {cfg.can("detail.like") && <Action
                        icon={p.liked ? "heart" : "heart-outline"}
                        title={p.liked ? (save ? "Unlike" : "Liked") : "Like profile"}
                        busy={like.isPending}
                        disabled={!!p.liked && !save}
                        onPress={() => like.mutate("like")}
                    />}
                    {like.error && <Failure error={like.error}/>}
                    {(interest.error) && (
                        <Failure error={interest.error} />
                    )}
                </View>
            </ScrollView>
            {(showFallbackLike || send) && (
                <View
                    style={{
                        flexDirection: "row",
                        gap: 8,
                        paddingHorizontal: 12,
                        paddingVertical: 9,
                        backgroundColor: c.card,
                        borderTopWidth: 1,
                        borderTopColor: c.line,
                    }}
                >
                    {showFallbackLike && (
                        <Action
                            expand
                            icon={p.liked ? "heart" : "heart-outline"}
                            title={
                                p.liked
                                    ? cfg.items["shortlists.remove"].label
                                    : cfg.items["shortlists.add"].label
                            }
                            onPress={() => like.mutate("bookmark")}
                            busy={like.isPending}
                        />
                    )}
                    {send && <Action expand {...interest.action} />}
                </View>
            )}
            {photo && photos.includes(photo) && (
                <Modal
                    visible
                    onRequestClose={() => setPhoto(null)}
                    presentationStyle="fullScreen"
                >
                    <SafeAreaProvider>
                        <SafeAreaView
                            style={{
                                flex: 1,
                                backgroundColor: c.bg,
                                padding: 10,
                                gap: 8,
                            }}
                        >
                            <Image
                                source={{ uri: photo }}
                                style={{ flex: 1 }}
                                contentFit="contain"
                                cachePolicy="memory"
                            />
                            <Button
                                title="Close photograph"
                                onPress={() => setPhoto(null)}
                            />
                        </SafeAreaView>
                    </SafeAreaProvider>
                </Modal>
            )}
        </Screen>
    );
}
