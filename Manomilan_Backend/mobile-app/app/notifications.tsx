import { useUiText } from "../src/core/uiText";
import { ProgramFeed, PushOptIn, useOpenProgram } from "../src/ui/Programs";
import { useConfig, Guard } from "../src/core/config";
import React from "react";
import { Ionicons } from "@expo/vector-icons";
import { FlatList, View, Pressable, Text, Image } from "react-native";
import {
    useInfiniteQuery,
    useMutation,
    useQueryClient,
} from "@tanstack/react-query";
import { router } from "expo-router";
import { api } from "../src/core/api";
import {
    Button,
    Card,
    Empty,
    Failure,
    Label,
    useTheme,
    Screen,
    Skeleton,
} from "../src/ui";
export default function Notifications() {
    const ui = useUiText();
    const cfg = useConfig();

    const c = useTheme();
    const openProgram = useOpenProgram();
    const [filter, setFilter] = React.useState("all");
    const cache = useQueryClient();
    const query = useInfiniteQuery({
        queryKey: ["notifications", "list", filter, cfg.version],
        refetchInterval: 15000,
        initialPageParam: 1,
        queryFn: ({ pageParam }) =>
            api(`notifications?filter=${filter}&page=${pageParam}`),
        getNextPageParam: (last) =>
            last.data.pagination.current_page < last.data.pagination.last_page
                ? last.data.pagination.current_page + 1
                : undefined,
    });
    const read = useMutation({
        mutationFn: (id?: number) =>
            api(
                id ? `notifications/${id}/read` : "notifications/read-all",
                "POST",
            ),
        onSuccess: () =>
            void cache.invalidateQueries({ queryKey: ["notifications"] }),
    });
    const remove = useMutation({
        mutationFn: (id: number) => api("notifications/" + id, "DELETE"),
        onSuccess: () =>
            void cache.invalidateQueries({ queryKey: ["notifications"] }),
    });
    return (
        <Screen scroll={false}>
            <FlatList
                data={
                    query.data?.pages.flatMap(
                        (page) => page.data.notifications,
                    ) || []
                }
                keyExtractor={(item) => String(item.id)}
                contentContainerStyle={{ padding: 18, gap: 14 }}
                refreshing={query.isRefetching}
                onRefresh={() => void query.refetch()}
                onEndReached={() => {
                    if (query.hasNextPage && !query.isFetchingNextPage)
                        void query.fetchNextPage();
                }}
                ListHeaderComponent={
                    <>
                        <View
                            style={{
                                flexDirection: "row",
                                gap: 8,
                                marginBottom: 12,
                            }}
                        >
                            {["all", "unread"].map((key) => (
                                <Pressable
                                    key={key}
                                    accessibilityRole="tab"
                                    accessibilityState={{
                                        selected: filter === key,
                                    }}
                                    onPress={() => setFilter(key)}
                                    style={{
                                        flex: 1,
                                        padding: 11,
                                        borderRadius: 14,
                                        backgroundColor:
                                            filter === key ? c.brand : c.pink,
                                    }}
                                >
                                    <Text
                                        style={{
                                            textAlign: "center",
                                            fontWeight: "700",
                                            color:
                                                filter === key
                                                    ? c.dark
                                                        ? "#301020"
                                                        : "white"
                                                    : c.ink,
                                        }}
                                    >
                                        {ui(key === "all" ? "All" : "Unread")}
                                    </Text>
                                </Pressable>
                            ))}
                        </View>
                        {filter === "all" && (
                            <ProgramFeed area="notifications" />
                        )}
                        <Guard access="notifications.push">
                            <PushOptIn />
                        </Guard>
                        {remove.error && <Failure error={remove.error} />}
                        <Guard access="notifications.read-all">
                            <Button
                                title="Mark all as read"
                                dim={read.variables === undefined}
                                disabled={!!read.isPending}
                                onPress={() => read.mutate(undefined)}
                            />
                        </Guard>
                        {read.error && <Failure error={read.error} />}
                    </>
                }
                renderItem={({ item }) => {
                    const actor = Number(item.data?.actor_profile_id);
                    const entry = cfg.entries.find(
                        (e) => e.id === item.data?.entry,
                    );
                    const open = () => {
                        if (!item.read && cfg.can("notifications.read"))
                            read.mutate(item.id);
                        if (!cfg.can("notifications.open")) return;
                        if (entry) return openProgram(entry.id);
                        if (
                            item.type.includes("interest") &&
                            cfg.nav("interests")
                        )
                            return router.push("/(tabs)/interests");
                        if (actor > 0 && cfg.can("detail"))
                            return router.push(`/match/${actor}`);
                        if (
                            item.type === "preferences_saved" &&
                            cfg.nav("preferences")
                        )
                            return router.push("/preferences");
                        if (
                            /verification|documents|profile_updated/.test(
                                item.type,
                            ) &&
                            cfg.nav("profile")
                        )
                            router.push("/(tabs)/profile");
                    };
                    return (
                        <Card>
                            <Pressable
                                accessibilityRole="button"
                                onPress={open}
                                style={{ flexDirection: "row", gap: 11 }}
                            >
                                {cfg.can("detail.gallery") &&
                                item.data?.actor_photo_url ? (
                                    <Image
                                        source={{
                                            uri: item.data.actor_photo_url,
                                        }}
                                        style={{
                                            width: 44,
                                            height: 44,
                                            borderRadius: 22,
                                        }}
                                    />
                                ) : (
                                    <Ionicons
                                        name={
                                            actor
                                                ? "person-circle-outline"
                                                : "notifications-circle-outline"
                                        }
                                        size={42}
                                        color={c.brand}
                                    />
                                )}
                                <View style={{ flex: 1, gap: 5 }}>
                                    <Label size={15} bold={!item.read}>
                                        {item.title}
                                    </Label>
                                    <Label size={13}>{item.message}</Label>
                                    <Label size={11} muted>
                                        {new Date(
                                            item.created_at,
                                        ).toLocaleString()}
                                    </Label>
                                </View>
                                {!item.read && (
                                    <View
                                        accessibilityLabel={ui("Unread")}
                                        style={{
                                            width: 9,
                                            height: 9,
                                            borderRadius: 5,
                                            backgroundColor: c.accent,
                                        }}
                                    />
                                )}
                            </Pressable>
                            <View
                                style={{
                                    flexDirection: "row",
                                    justifyContent: "flex-end",
                                    alignItems: "center",
                                    gap: 18,
                                }}
                            >
                                {!item.read &&
                                    cfg.can("notifications.read") && (
                                        <Pressable
                                            disabled={read.isPending}
                                            onPress={() => read.mutate(item.id)}
                                            hitSlop={6}
                                        >
                                            <Text
                                                style={{
                                                    fontSize: 13,
                                                    color: c.brand,
                                                }}
                                            >
                                                {ui("Mark as read")}</Text>
                                        </Pressable>
                                    )}
                                <Guard access="notifications.delete">
                                    <Pressable
                                        accessibilityLabel={ui("Delete notification")}
                                        disabled={remove.isPending}
                                        onPress={() => remove.mutate(item.id)}
                                        style={{ padding: 8 }}
                                    >
                                        <Ionicons
                                            name="trash-outline"
                                            size={18}
                                            color={c.muted}
                                        />
                                    </Pressable>
                                </Guard>
                            </View>
                        </Card>
                    );
                }}
                ListEmptyComponent={
                    query.isPending ? (
                        <Skeleton />
                    ) : query.error ? (
                        <Failure
                            error={query.error}
                            retry={() => void query.refetch()}
                        />
                    ) : (
                        <Empty
                            title="You're all caught up"
                            message="Your account updates and interest notifications will appear here."
                        />
                    )
                }
            />
        </Screen>
    );
}
