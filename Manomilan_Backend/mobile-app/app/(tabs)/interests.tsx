import { useUiText } from "../../src/core/uiText";
import { Guard, useConfig } from "../../src/core/config";
import { Action, row } from "../../src/ui/controls";
import { syncInterest } from "../../src/features/matches/useInterest";
import React, { useState } from "react";
import { Alert, FlatList, ScrollView, View } from "react-native";
import {
    useInfiniteQuery,
    useMutation,
    useQueryClient,
} from "@tanstack/react-query";
import { api } from "../../src/core/api";
import {
    Button,
    Card,
    Empty,
    Failure,
    Label,
    Screen,
    Skeleton,
} from "../../src/ui";
import ProfileCard from "../../src/features/matches/ProfileCard";
export default function Interests() {
    const ui = useUiText();
    const cfg = useConfig();
    const tabs = ["Received", "Sent", "Accepted", "Pending", "Declined"]
        .filter((name) => cfg.can("interests." + name.toLowerCase()))
        .sort(
            (a, b) =>
                cfg.order("interests." + a.toLowerCase()) -
                cfg.order("interests." + b.toLowerCase()),
        );
    const [chosen, setTab] = useState("Received");
    const tab = tabs.includes(chosen) ? chosen : tabs[0];
    const cache = useQueryClient();
    const direction = tab === "Sent" ? "sent" : "received";
    const status =
        (
            {
                Accepted: "accepted",
                Pending: "pending",
                Declined: "declined",
            } as Record<string, string>
        )[tab] || "";
    const query = useInfiniteQuery({
        queryKey: ["interests", tab],
        enabled: !!tab,
        initialPageParam: 1,
        queryFn: ({ pageParam }) =>
            api(
                `interests${status ? "" : `/${direction}`}?page=${pageParam}&status=${status}`,
            ),
        getNextPageParam: (last) =>
            last.data.pagination.current_page < last.data.pagination.last_page
                ? last.data.pagination.current_page + 1
                : undefined,
    });
    const action = useMutation({
        mutationFn: ({ id, status }: { id: number; status: string }) =>
            status === "withdraw"
                ? api(`interests/${id}`, "DELETE")
                : api(`interests/${id}/respond`, "POST", { status }),
        onSuccess: (_, variables) => {
            if (variables.status === "withdraw") {
                const profileId = query.data?.pages
                    .flatMap((page) => page.data.interests)
                    .find((item) => item.id === variables.id)?.profile?.id;
                if (profileId) syncInterest(cache, profileId);
            }
            void cache.invalidateQueries({ queryKey: ["interests"] });
            void cache.invalidateQueries({ queryKey: ["notifications"] });
        },
    });
    const confirmWithdraw = (id: number) => {
        Alert.alert(
            ui("Withdraw interest?"),
            ui("This will withdraw your pending request. You can send a new request later."),
            [
                { text: ui("Keep request"), style: "cancel" },
                {
                    text: ui("Withdraw"),
                    style: "destructive",
                    onPress: () => action.mutate({ id, status: "withdraw" }),
                },
            ],
        );
    };
    if (!tab) return <Screen tab />;
    return (
        <Screen tab scroll={false}>
            <FlatList
                keyboardShouldPersistTaps="handled"
                keyboardDismissMode="on-drag"
                data={query.data?.pages.flatMap((p) => p.data.interests) || []}
                keyExtractor={(item) => String(item.id)}
                contentContainerStyle={{ padding: 14, gap: 10 }}
                refreshing={query.isRefetching}
                onRefresh={() => void query.refetch()}
                onEndReached={() => {
                    if (query.hasNextPage && !query.isFetchingNextPage)
                        void query.fetchNextPage();
                }}
                ListHeaderComponent={
                    <View style={{ gap: 12 }}>

                        <ScrollView
                            showsHorizontalScrollIndicator={false}
                            horizontal
                            contentContainerStyle={{ gap: 8 }}
                        >
                            {tabs.map((name) => (
                                <Action
                                    key={name}
                                    title={
                                        tab === name &&
                                        query.data?.pages[0]?.data.pagination
                                            .total != null
                                            ? name +
                                              " (" +
                                              query.data.pages[0].data
                                                  .pagination.total +
                                              ")"
                                            : name
                                    }
                                    active={name === tab}
                                    onPress={() => setTab(name)}
                                />
                            ))}
                        </ScrollView>
                        {tab === "Received" && (
                            <Label muted>
                                {ui("Interests received by your profile")}</Label>
                        )}
                        {action.error && <Failure error={action.error} />}
                    </View>
                }
                renderItem={({ item }) => (
                    <Card>
                        {item.profile?.id ? (
                            <ProfileCard summary profile={item.profile} />
                        ) : (
                            <Label>{ui("Profile unavailable")}</Label>
                        )}
                        <Label>
                            {item.direction} · {item.status}
                        </Label>
                        {String(item.status).toLowerCase() === "pending" &&
                            (item.direction === "sent" ? (
                                <Guard access="interests.withdraw">
                                    <Button
                                        title="Withdraw request"
                                        dim={action.variables?.id === item.id && action.variables?.status === "withdraw"} disabled={!!action.isPending}
                                        onPress={() => confirmWithdraw(item.id)}
                                    />
                                </Guard>
                            ) : (
                                <View style={row}>
                                    <Guard access="interests.accept">
                                        <Button
                                            title="Accept"
                                            dim={action.variables?.id === item.id && action.variables?.status === "accepted"} disabled={!!action.isPending}
                                            onPress={() =>
                                                action.mutate({
                                                    id: item.id,
                                                    status: "accepted",
                                                })
                                            }
                                        />
                                    </Guard>
                                    <Guard access="interests.decline">
                                        <Button
                                            secondary
                                            title="Decline"
                                            dim={action.variables?.id === item.id && action.variables?.status === "declined"} disabled={!!action.isPending}
                                            onPress={() =>
                                                action.mutate({
                                                    id: item.id,
                                                    status: "declined",
                                                })
                                            }
                                        />
                                    </Guard>
                                </View>
                            ))}
                    </Card>
                )}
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
                            title="A connection starts with hello"
                            message="Your interests will appear here."
                        />
                    )
                }
                ListFooterComponent={
                    query.isFetchingNextPage ? <Skeleton /> : undefined
                }
            />
        </Screen>
    );
}
