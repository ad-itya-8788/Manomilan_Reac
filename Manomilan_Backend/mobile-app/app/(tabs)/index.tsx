import PhotoCompletionPopup from "../../src/features/profile/PhotoCompletionPopup";
import { useUiText } from "../../src/core/uiText";
import { SafeAreaView } from "react-native-safe-area-context";
import {

    HomeSkeleton,
    WelcomeSection,
    ProfileCompletionCard,
    QuickActionGrid,
    RecentlyJoinedSection,
    useHomeColors,
} from "../../src/features/home/Home";
import { ProgramFeed } from "../../src/ui/Programs";
import { useConfig } from "../../src/core/config";
import { Action, row, between } from "../../src/ui/controls";

import { Ionicons } from "@expo/vector-icons";
import React from "react";
import { ScrollView, View, RefreshControl, FlatList } from "react-native";
import { router } from "expo-router";
import { useQuery, useInfiniteQuery } from "@tanstack/react-query";

import { api, Match } from "../../src/core/api";
import { Empty, Failure, Label, Skeleton } from "../../src/ui";
import ProfileCard from "../../src/features/matches/ProfileCard";
function newSeed() {
    return 1 + Math.floor(Math.random() * 2147483646);
}
// Keep the order stable while scrolling, even when the API ranks a few members first.
function shuffled(items: Match[], seed: number) {
    const result = items.slice();
    for (let i = result.length - 1; i > 0; i--) {
        seed = (seed * 16807) % 2147483647;
        const j = Math.floor((seed / 2147483647) * (i + 1));
        [result[i], result[j]] = [result[j], result[i]];
    }
    return result;
}
export default function Home() {
    const ui = useUiText();
    const cfg = useConfig();
    const promptForProfile = cfg.matchingNeedsProfile && cfg.nav("edit-profile") &&
        cfg.can("edit-profile.create") && cfg.can("edit-profile.edit");

    const [shuffleSeed, setSeed] = React.useState(newSeed);
    const seed = cfg.can("index.shuffle") ? shuffleSeed : 1;
    const list = React.useRef<FlatList<Match>>(null);
    const shuffle = () => {
        if (cfg.can("index.shuffle")) setSeed(newSeed());
        else if (show) void feed.refetch();
    };
    const show = cfg.can("matches") && cfg.can("index.recommendations");
    const latest =
        cfg.can("matches") &&
        cfg.can("index.newest") &&
        cfg.can("matches.filters");
    const checked =
        cfg.can("matches") &&
        cfg.can("index.verified") &&
        cfg.can("matches.filters");
    const feed = useInfiniteQuery({
        enabled: show,
        queryKey: ["matches", "home-feed", seed],
        initialPageParam: 1,
        queryFn: async ({ pageParam, signal }) => {
            const response = await api(
                "matches?per_page=18&include_filters=0&shuffle_seed=" +
                    seed +
                    "&page=" +
                    pageParam,
                "GET",
                undefined,
                signal,
            );
            return {
                ...response.data,
                matches: cfg.can("index.shuffle")
                    ? shuffled(response.data.matches, seed + pageParam - 1)
                    : response.data.matches,
            };
        },
        getNextPageParam: (last) => last.pagination.next_page ?? undefined,
    });
    const profiles = React.useMemo(
        () =>
            Array.from(
                new Map<number, Match>(
                    feed.data?.pages.flatMap((page) =>
                        page.matches.map((p: Match) => [p.id, p] as const),
                    ) ?? [],
                ).values(),
            ),
        [feed.data],
    );

    const dashboard = useQuery({
        queryKey: ["dashboard"],
        queryFn: ({ signal }) => api("dashboard", "GET", undefined, signal),
    });
    const matches = {
        data: { data: { matches: profiles.slice(0, 6) } },
        isPending: feed.isPending,
        error: feed.isLoadingError ? feed.error : null,
        refetch: feed.refetch,
    };
    const newest = useQuery({
        enabled: latest,
        queryKey: ["matches", "newest"],
        queryFn: ({ signal }) =>
            api(
                "matches?sort=newest&per_page=6&include_filters=0",
                "GET",
                undefined,
                signal,
            ),
    });
    const verified = useQuery({
        enabled: checked,
        queryKey: ["matches", "verified"],
        queryFn: ({ signal }) =>
            api(
                "matches?verified=1&per_page=6&include_filters=0",
                "GET",
                undefined,
                signal,
            ),
    });
    const data = dashboard.data?.data;
    const c = useHomeColors();
    const percent = Number(data?.completion?.percentage ?? 0);
    return (
        <SafeAreaView
            edges={["left", "right"]}
            style={{ flex: 1, backgroundColor: c.bg }}
        >
            {data && cfg.can("profile") && cfg.can("photos") && cfg.can("photos.upload") &&
                cfg.policy?.photoPrompt !== false && !cfg.ackRequired && <PhotoCompletionPopup />}
            <FlatList
                style={{ backgroundColor: c.bg }}
                keyboardShouldPersistTaps="handled"
                keyboardDismissMode="on-drag"
                ref={list}
                data={show ? profiles.slice(6) : []}
                keyExtractor={(item) => String(item.id)}
                renderItem={({ item }) => <ProfileCard profile={item} />}
                onEndReachedThreshold={0.6}
                onEndReached={() => {
                    if (show && feed.hasNextPage && !feed.isFetching)
                        void feed.fetchNextPage();
                }}
                ListFooterComponent={
                    feed.isFetchingNextPage ? (
                        <Skeleton />
                    ) : feed.isFetchNextPageError ? (
                        <Failure
                            error={feed.error}
                            retry={() => void feed.fetchNextPage()}
                        />
                    ) : undefined
                }
                contentContainerStyle={{
                    paddingHorizontal: 14,
                    gap: 12,
                    paddingBottom: 40,
                }}
                refreshControl={
                    <RefreshControl
                        refreshing={dashboard.isRefetching}
                        onRefresh={() => {
                            void dashboard.refetch();
                            shuffle();
                            if (latest) void newest.refetch();
                            if (checked) void verified.refetch();
                        }}
                    />
                }
                ListHeaderComponent={
                    <View style={{ gap: 18 }}>
                        <View>
                            <ProgramFeed area="home" />
                        </View>
                        {promptForProfile && (
                            <View style={{ backgroundColor: c.pink, borderRadius: c.radius, padding: 16, gap: 10 }}>
                                <Label bold size={17}>{ui("Create your profile to see matches")}</Label>
                                <Label>{ui("Fill in the required details and save your profile. You can then see matches and view member profiles.")}</Label>
                                <Action title={ui("Create profile")} icon="person-add-outline" onPress={() => router.push("/edit-profile")} />
                            </View>
                        )}
                        {dashboard.error && (
                            <Failure
                                error={dashboard.error}
                                retry={() => void dashboard.refetch()}
                            />
                        )}
                        {[
                            ...[
                                "greeting",
                                "completion",
                                "visitors",
                                "quick",
                                "announcement",
                            ]
                                .map((x) => "index." + x)
                                .filter(cfg.can)
                                .sort((a, b) => cfg.order(a) - cfg.order(b))
                                .map((k) => {
                                    const item = cfg.items[k];
                                    const block =
                                        k === "index.greeting" ? (
                                            <WelcomeSection
                                                name={data?.user?.name}
                                                greeting={item.label}
                                                views={
                                                    cfg.can("index.visitors")
                                                        ? data?.stats
                                                              ?.profile_views
                                                        : undefined
                                                }
                                            />
                                        ) : k === "index.visitors" &&
                                          !cfg.can("index.greeting") &&
                                          data?.stats?.profile_views != null ? (
                                            <WelcomeSection
                                                views={data.stats.profile_views}
                                            />
                                        ) : k === "index.completion" && !promptForProfile &&
                                          data &&
                                          (percent >= 100
                                              ? cfg.can("matches")
                                              : cfg.can("edit-profile")) ? (
                                            <ProfileCompletionCard
                                                percent={percent}
                                                onPress={() =>
                                                    router.push(
                                                        percent >= 100
                                                            ? "/(tabs)/matches"
                                                            : "/edit-profile",
                                                    )
                                                }
                                            />
                                        ) : k === "index.announcement" &&
                                          cfg.theme.announcement ? (
                                            <View
                                                style={{
                                                    backgroundColor: c.pink,
                                                    paddingHorizontal: 14,
                                                    borderRadius: c.radius,
                                                }}
                                            >
                                                <Label bold>{ui(item.label)}</Label>
                                                <Label>
                                                    {cfg.theme.announcement}
                                                </Label>
                                            </View>
                                        ) : k === "index.quick" &&
                                          cfg.navigation.quick.length ? (
                                            <QuickActionGrid />
                                        ) : null;
                                    return block ? (
                                        <View key={k}>
                                            {block}
                                            {!!item.description && (
                                                <Label muted>
                                                    {ui(item.description)}
                                                </Label>
                                            )}
                                        </View>
                                    ) : null;
                                }),
                            ...[
                                ["index.recommendations", matches, show],
                                ["index.newest", newest, latest],
                                ["index.verified", verified, checked],
                            ]
                                .filter((x) => x[2])
                                .sort(
                                    (a, b) =>
                                        cfg.order(a[0] as string) -
                                        cfg.order(b[0] as string),
                                )
                                .map(([title, query]: any) => (
                                    <View key={title} style={{ gap: 10 }}>
                                        <View style={between}>
                                            <View style={[row, { flex: 1 }]}>
                                                {query === newest && (
                                                    <Ionicons
                                                        name="sparkles"
                                                        size={18}
                                                        color={c.brand}
                                                    />
                                                )}
                                                <View style={{ flex: 1 }}>
                                                    <Label size={16} bold>
                                                        {ui(cfg.items[title].label)}
                                                    </Label>
                                                </View>
                                            </View>
                                            <View style={row}>
                                                {query === matches &&
                                                    cfg.can(
                                                        "index.shuffle",
                                                    ) && (
                                                        <Action
                                                            plain
                                                            icon="shuffle-outline"
                                                            label="Shuffle recommendations"
                                                            onPress={shuffle}
                                                        />
                                                    )}
                                                <Action
                                                    plain
                                                    title="View all"
                                                    icon="chevron-forward"
                                                    onPress={() =>
                                                        router.push({
                                                            pathname:
                                                                "/(tabs)/matches",
                                                            params: {
                                                                filters:
                                                                    JSON.stringify(
                                                                        query ===
                                                                            verified
                                                                            ? {
                                                                                  verified:
                                                                                      "1",
                                                                              }
                                                                            : query ===
                                                                                newest
                                                                              ? {
                                                                                    sort: "newest",
                                                                                }
                                                                              : {},
                                                                    ),
                                                            },
                                                        })
                                                    }
                                                />
                                            </View>
                                        </View>
                                        {!!cfg.items[title].description && (
                                            <Label muted>
                                                {ui(cfg.items[title].description)}
                                            </Label>
                                        )}
                                        {query.isPending ? (
                                            query === newest ? (
                                                <HomeSkeleton />
                                            ) : (
                                                <Skeleton />
                                            )
                                        ) : query.error ? (
                                            <Failure
                                                error={query.error}
                                                retry={() =>
                                                    void query.refetch()
                                                }
                                            />
                                        ) : !query.data?.data.matches.length ? (
                                            <Empty
                                                title="Your next chapter is ahead"
                                                message="Pull down to refresh your matches."
                                            />
                                        ) : query === newest ? (
                                            <RecentlyJoinedSection
                                                profiles={
                                                    query.data.data.matches
                                                }
                                            />
                                        ) : (
                                            <ScrollView
                                                key={
                                                    query === matches
                                                        ? seed
                                                        : title
                                                }
                                                horizontal
                                                showsHorizontalScrollIndicator={
                                                    false
                                                }
                                                contentContainerStyle={{
                                                    gap: 10,
                                                }}
                                            >
                                                {query.data.data.matches.map(
                                                    (p: Match) => (
                                                        <ProfileCard
                                                            key={p.id}
                                                            profile={p}
                                                            compact
                                                        />
                                                    ),
                                                )}
                                            </ScrollView>
                                        )}
                                    </View>
                                )),
                        ]
                            .filter(Boolean)
                            .sort(
                                (a, b) =>
                                    cfg.order(String(a?.key)) -
                                    cfg.order(String(b?.key)),
                            )}
                        {show &&
                            cfg.can("index.shuffle") &&
                            profiles.length > 6 && (
                                <View style={between}>
                                    <Label size={17} bold>
                                        {ui("More matches")}</Label>
                                    <Action
                                        title="Shuffle"
                                        icon="shuffle-outline"
                                        onPress={() => {
                                            list.current?.scrollToOffset({
                                                offset: 0,
                                                animated: false,
                                            });
                                            shuffle();
                                        }}
                                    />
                                </View>
                            )}
                    </View>
                }
            />
        </SafeAreaView>
    );
}
