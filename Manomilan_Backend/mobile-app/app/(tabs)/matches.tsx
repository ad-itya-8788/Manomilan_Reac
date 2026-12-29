import { useUiText } from "../../src/core/uiText";
import { SafeAreaProvider, SafeAreaView } from "react-native-safe-area-context";
import { KeyboardAvoidingView, Platform } from "react-native";
import { useConfig, Guard } from "../../src/core/config";
import { Action, row, between } from "../../src/ui/controls";
import { useTheme } from "../../src/ui";
import { Keyboard, TextInput, ScrollView, Pressable } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import React, { useCallback, useEffect, useState } from "react";
import { FlatList, Modal, View } from "react-native";
import {
    useQuery,
    useInfiniteQuery,
    useMutation,
    useQueryClient,
} from "@tanstack/react-query";
import { useFocusEffect, useLocalSearchParams, router } from "expo-router";
import { api, Match, queryString } from "../../src/core/api";
import { Empty, Failure, Field, Label, Screen, Skeleton } from "../../src/ui";
import ProfileCard from "../../src/features/matches/ProfileCard";
import SwipeMatchCard from "../../src/features/matches/SwipeMatchCard";
const groups: Record<string, string[]> = {
    Age: ["age", "height"],
    Location: ["city", "state", "country"],
    Career: ["education", "profession"],
    Background: ["mother_tongue", "religion", "caste", "marital_status"],
    Sort: [],
};
const fields: Record<string, [string, string, string?]> = {
    city: ["City", "Search city", "cities"],
    state: ["State", "Enter state"],
    country: ["Country", "Enter country"],
    education: ["Education", "Search degree or qualification", "educations"],
    profession: ["Profession", "Enter job title or profession"],
    mother_tongue: ["Mother tongue", "Enter language"],
    religion: ["Religion", "Search religion", "religions"],
    caste: ["Community", "Search community", "castes"],
    marital_status: [
        "Marital status",
        "Select or enter status",
        "marital_statuses",
    ],
};
const sorts: Record<string, string> = {
    best_match: "Best match",
    newest: "Newest first",
    age_asc: "Youngest first",
    age_desc: "Oldest first",
};
export default function Matches() {
    const ui = useUiText();
    const cfg = useConfig();

    const c = useTheme();
    const [focus, setFocus] = useState("");
    const show = (field = "") => {
        Keyboard.dismiss();
        save.reset();
        setFocus(
            field === "City"
                ? "Location"
                : ["Education", "Profession"].includes(field)
                  ? "Career"
                  : field || "Age",
        );
        setDraft(filters);
        setOpen(true);
    };
    const params = useLocalSearchParams<{ filters?: string }>();
    const cache = useQueryClient();
    const [filters, setFilters] = useState<Record<string, string>>({});
    const [draft, setDraft] = useState<Record<string, string>>({});
    const [search, setSearch] = useState("");
    const [q, setQ] = useState("");
    const [open, setOpen] = useState(false);
    const suggestions = useQuery({
        queryKey: ["discover-options"],
        enabled:
            cfg.can("matches.filters") &&
            open &&
            ["Location", "Career", "Background"].includes(focus),
        staleTime: 600000,
        queryFn: async ({ signal }) =>
            (
                await api(
                    "matches?per_page=6&include_filters=1",
                    "GET",
                    undefined,
                    signal,
                )
            ).data.filters,
    });
    const rangeError = (key: string, min: number, max: number) => {
        const a = draft[key + "_min"],
            b = draft[key + "_max"];
        if (
            [a, b].some(
                (v) =>
                    v &&
                    (!Number.isInteger(Number(v)) ||
                        Number(v) < min ||
                        Number(v) > max),
            )
        )
            return "Use values from " + min + " to " + max + ".";
        if (a && b && Number(a) > Number(b))
            return "Minimum must not exceed maximum.";
    };
    const error = rangeError("age", 18, 100) || rangeError("height", 100, 250);
    const [viewChoice, setViewChoice] = useState<"grid" | "list" | "swipe">(
        "list",
    );
    const view =
        (viewChoice === "grid" && !cfg.can("matches.grid")) ||
        (viewChoice === "swipe" && !cfg.can("matches.swipe"))
            ? "list"
            : viewChoice;
    const grid = view === "grid";
    const swipe = view === "swipe";
    const [swipeIndex, setSwipeIndex] = useState(0);
    useEffect(() => {
        const timer = setTimeout(() => setQ(search), 400);
        return () => clearTimeout(timer);
    }, [search]);
    useEffect(() => {
        if (params.filters) {
            try {
                const { q: term, ...saved } = JSON.parse(params.filters);
                setFilters(saved);
                setSearch(term || "");
                setQ(term || "");
            } catch {}
        }
    }, [params.filters]);
    const [seed, setSeed] = useState(
        () => 1 + Math.floor(Math.random() * 2147483646),
    );
    const canShuffle = cfg.can("index.shuffle");
    const reshuffle = useCallback(() => {
        setSeed((current) => {
            const next = 1 + Math.floor(Math.random() * 2147483646);
            return next === current ? (next % 2147483646) + 1 : next;
        });
    }, []);
    useFocusEffect(
        useCallback(() => {
            if (
                canShuffle &&
                (!filters.sort || filters.sort === "best_match")
            ) {
                reshuffle();
            }
        }, [canShuffle, filters.sort, reshuffle]),
    );
    useEffect(() => {
        setSwipeIndex(0);
    }, [filters, q, seed]);
    const matches = useInfiniteQuery({
        queryKey: [
            "matches",
            cfg.can("matches.filters") ? filters : {},
            cfg.can("matches.search") ? q : "",
            seed,
        ],
        initialPageParam: 1,
        queryFn: ({ pageParam, signal }) =>
            api(
                `matches?${queryString({ ...(cfg.can("matches.filters") ? filters : {}), shuffle_seed:                 canShuffle ? seed : undefined, q: cfg.can("matches.search") ? q.trim() : "", page: pageParam, per_page: 12, include_filters: 0 })}`,
                "GET",
                undefined,
                signal,
            ),
        getNextPageParam: (last) =>
            last.data.pagination.current_page < last.data.pagination.last_page
                ? last.data.pagination.current_page + 1
                : undefined,
    });
    const save = useMutation({
        mutationFn: () =>
            api("saved-searches", "POST", {
                name: search || draft.city || "My search",
                filters: { ...draft, q: search.trim() },
            }),
        onSuccess: () => {
            void cache.invalidateQueries({ queryKey: ["saved-searches"] });
        },
    });
    const data = matches.data?.pages.flatMap((page) => page.data.matches) || [];
    const swipeProfile = swipe ? data[swipeIndex] : undefined;
    const visibleData = swipe ? (swipeProfile ? [swipeProfile] : []) : data;
    const advanceSwipe = () => {
        const nextIndex = swipeIndex + 1;
        setSwipeIndex(nextIndex);
        if (
            nextIndex >= data.length - 2 &&
            matches.hasNextPage &&
            !matches.isFetchingNextPage
        ) {
            void matches.fetchNextPage();
        }
    };
    return (
        <Screen tab scroll={false}>
            <FlatList
                keyboardShouldPersistTaps="handled"
                keyboardDismissMode="on-drag"
                key={view}
                data={visibleData}
                numColumns={grid ? 2 : 1}
                keyExtractor={(p: Match) => String(p.id)}
                contentContainerStyle={{
                    padding: 12,
                    gap: 10,
                    flexGrow: visibleData.length ? undefined : 1,
                }}
                columnWrapperStyle={grid ? { gap: 12 } : undefined}
                renderItem={({ item }) => (
                    swipe ? (
                        <SwipeMatchCard
                            profile={item}
                            onAdvance={advanceSwipe}
                            onOpen={() => router.push(`/match/${item.id}`)}
                        />
                    ) : (
                        <View
                            style={{
                                flex: 1,
                                maxWidth: grid ? "50%" : "100%",
                            }}
                        >
                            <ProfileCard grid={grid} profile={item} />
                        </View>
                    )
                )}
                refreshing={matches.isRefetching}
                onRefresh={() => {
                    setSwipeIndex(0);
                    if (
                        canShuffle &&
                        (!filters.sort || filters.sort === "best_match")
                    ) {
                        reshuffle();
                    }
                    else void matches.refetch();
                }}
                onEndReached={() => {
                    if (
                        !swipe &&
                        matches.hasNextPage &&
                        !matches.isFetchingNextPage
                    )
                        void matches.fetchNextPage();
                }}
                onEndReachedThreshold={0.5}
                ListHeaderComponent={
                    <View style={{ gap: 8, marginBottom: 4 }}>
                        <View style={between}>
                            <View style={{flex:1}}/>
                            {(cfg.can("matches.grid") ||
                                cfg.can("matches.swipe")) && (
                                <View
                                    style={{
                                        ...row,
                                        gap: 1,
                                        backgroundColor: c.pink,
                                        borderRadius: 16,
                                    }}
                                >
                                    <Action
                                        plain
                                        icon="menu-outline"
                                        active={view === "list"}
                                        label="List"
                                        onPress={() => setViewChoice("list")}
                                    />
                                    {cfg.can("matches.grid") && (
                                        <Action
                                            icon="grid-outline"
                                            plain
                                            active={grid}
                                            label="Grid"
                                            onPress={() =>
                                                setViewChoice("grid")
                                            }
                                        />
                                    )}
                                    {cfg.can("matches.swipe") && (
                                        <Action
                                            icon="heart-circle-outline"
                                            plain
                                            active={swipe}
                                            label="Swipe"
                                            onPress={() =>
                                                setViewChoice("swipe")
                                            }
                                        />
                                    )}
                                </View>
                            )}
                        </View>
                        <View style={row}>
                            {cfg.can("matches.search") && (
                                <View
                                    style={{
                                        ...row,
                                        backgroundColor: c.card,
                                        borderRadius: 24,
                                        borderWidth: 1,
                                        borderColor: c.line,
                                        paddingHorizontal: 12,
                                        flex: 1,
                                    }}
                                >
                                    <Ionicons
                                        name="search-outline"
                                        color={c.muted}
                                        size={19}
                                    />
                                    <TextInput
                                        placeholder={ui("Search name or profile ID")}
                                        placeholderTextColor={c.muted}
                                        value={search}
                                        onChangeText={setSearch}
                                        style={{
                                            flex: 1,
                                            color: c.ink,
                                            height: 44,
                                            fontFamily: c.systemFont
                                                ? undefined
                                                : "Poppins_400Regular",
                                            fontSize: 13,
                                        }}
                                    />
                                </View>
                            )}
                            <Guard access="matches.filters">
                                <Action
                                    plain
                                    icon="funnel-outline"
                                    label="Filters"
                                    active={Object.values(filters).some(
                                        Boolean,
                                    )}
                                    onPress={() => show()}
                                />
                            </Guard>
                        </View>
                        {cfg.can("matches.filters") && (
                            <ScrollView
                                horizontal
                                showsHorizontalScrollIndicator={false}
                                contentContainerStyle={row}
                            >
                                <Action
                                    title="All"
                                    active={
                                        !Object.values(filters).some(Boolean)
                                    }
                                    onPress={() => setFilters({})}
                                />
                                <Action
                                    title="New"
                                    active={filters.sort === "newest"}
                                    onPress={() =>
                                        setFilters({
                                            ...filters,
                                            sort:
                                                filters.sort === "newest"
                                                    ? ""
                                                    : "newest",
                                        })
                                    }
                                />
                                <Action
                                    title="Verified"
                                    active={filters.verified === "1"}
                                    onPress={() =>
                                        setFilters({
                                            ...filters,
                                            verified: filters.verified
                                                ? ""
                                                : "1",
                                        })
                                    }
                                />
                                {["Age", "City", "Education", "Profession"]
                                    .filter((x) =>
                                        cfg.field(
                                            x === "Age"
                                                ? "birth_date"
                                                : x.toLowerCase(),
                                        ),
                                    )
                                    .map((x) => (
                                        <Action
                                            key={x}
                                            title={
                                                x === "Age" &&
                                                (filters.age_min ||
                                                    filters.age_max)
                                                    ? (filters.age_min ||
                                                          "18") +
                                                      " - " +
                                                      (filters.age_max || "100")
                                                    : filters[
                                                          x.toLowerCase()
                                                      ] || x
                                            }
                                            active={
                                                x === "Age"
                                                    ? !!(
                                                          filters.age_min ||
                                                          filters.age_max
                                                      )
                                                    : !!filters[x.toLowerCase()]
                                            }
                                            icon="chevron-down"
                                            onPress={() => show(x)}
                                        />
                                    ))}
                            </ScrollView>
                        )}
                        <View style={between}>
                            <Label size={12}>
                                {ui(matches.data?.pages[0]?.data.pagination
                                    .total ?? "...")}{" "}
                                {ui("matches")}</Label>
                            <View style={row}>
                                <Guard access="matches.filters">
                                    <Action
                                        plain
                                        title={
                                            sorts[filters.sort] || "Best match"
                                        }
                                        icon="swap-vertical"
                                        onPress={() => show("Sort")}
                                    />
                                </Guard>
                                {canShuffle &&
                                    (!filters.sort ||
                                        filters.sort === "best_match") && (
                                        <Action
                                            plain
                                            title="Shuffle"
                                            icon="shuffle"
                                            onPress={reshuffle}
                                        />
                                    )}
                                <Guard navigation access="saved-searches">
                                    <Action
                                        plain
                                        label="Saved searches"
                                        icon="bookmarks-outline"
                                        onPress={() =>
                                            router.push("/saved-searches")
                                        }
                                    />
                                </Guard>
                            </View>
                        </View>
                        {save.error && <Failure error={save.error} />}
                    </View>
                }
                ListEmptyComponent={
                    matches.isPending ? (
                        <Skeleton />
                    ) : swipe && matches.isFetchingNextPage ? (
                        <Skeleton />
                    ) : matches.error ? (
                        <Failure
                            error={matches.error}
                            retry={() => void matches.refetch()}
                        />
                    ) : swipe && data.length > 0 ? (
                        <View style={{ alignItems: "center", gap: 12 }}>
                            <Empty
                                title="You're all caught up"
                                message="You've seen every profile in this batch."
                            />
                            <Action
                                title={
                                    matches.hasNextPage
                                        ? "Load more"
                                        : "Start over"
                                }
                                onPress={() => {
                                    if (matches.hasNextPage) {
                                        void matches.fetchNextPage();
                                    } else {
                                        setSwipeIndex(0);
                                    }
                                }}
                            />
                        </View>
                    ) : (
                        <Empty
                            title="No profiles found"
                            message="Try a wider age range or another city."
                        />
                    )
                }
                ListFooterComponent={
                    matches.isFetchingNextPage ? <Skeleton /> : undefined
                }
            />
            <Modal
                transparent
                visible={open && cfg.can("matches.filters")}
                animationType="slide"
                onRequestClose={() => setOpen(false)}
            >
                <SafeAreaProvider>
                    <KeyboardAvoidingView
                        behavior={Platform.OS === "ios" ? "padding" : undefined}
                        style={{ flex: 1 }}
                    >
                        <SafeAreaView
                            edges={["top"]}
                            style={{
                                flex: 1,
                                justifyContent: "flex-end",
                                backgroundColor: "#21061366",
                            }}
                        >
                            <Pressable
                                accessibilityLabel={ui("Close filters")}
                                style={{ flex: 1 }}
                                onPress={() => setOpen(false)}
                            />
                            <View
                                style={{
                                    height: "86%",
                                    overflow: "hidden",
                                    borderTopLeftRadius: 24,
                                    borderTopRightRadius: 24,
                                }}
                            >
                                <Screen scroll={false}>
                                    <View style={{ padding: 16, gap: 12 }}>
                                        <View
                                            style={{
                                                width: 42,
                                                height: 4,
                                                alignSelf: "center",
                                                borderRadius: 3,
                                                backgroundColor: c.line,
                                            }}
                                        />
                                        <View style={between}>
                                            <Label size={19} bold>
                                                {ui("Filter matches")}</Label>
                                            <Action
                                                plain
                                                title="Reset"
                                                onPress={() => {
                                                    setDraft({});
                                                    save.reset();
                                                }}
                                            />
                                            <Action
                                                plain
                                                label="Close"
                                                icon="close"
                                                onPress={() => setOpen(false)}
                                            />
                                        </View>
                                        <View
                                            style={{
                                                ...row,
                                                flexWrap: "wrap",
                                                gap: 5,
                                            }}
                                        >
                                            {Object.keys(groups).map(
                                                (group) => (
                                                    <Action
                                                        key={group}
                                                        title={group}
                                                        active={focus === group}
                                                        onPress={() => {
                                                            Keyboard.dismiss();
                                                            setFocus(group);
                                                        }}
                                                    />
                                                ),
                                            )}
                                        </View>
                                    </View>
                                    <ScrollView
                                        key={focus}
                                        keyboardShouldPersistTaps="handled"
                                        style={{ flex: 1 }}
                                        contentContainerStyle={{
                                            paddingHorizontal: 16,
                                            paddingBottom: 22,
                                            gap: 15,
                                        }}
                                    >
                                        {focus === "Age" && (
                                            <View
                                                style={{
                                                    ...row,
                                                    flexWrap: "wrap",
                                                }}
                                            >
                                                {["verified", "with_photo"].map(
                                                    (key) => (
                                                        <Action
                                                            key={key}
                                                            title={
                                                                key ===
                                                                "verified"
                                                                    ? "Verified only"
                                                                    : "With photos"
                                                            }
                                                            icon={
                                                                key ===
                                                                "verified"
                                                                    ? "checkmark-circle-outline"
                                                                    : "image-outline"
                                                            }
                                                            active={
                                                                draft[key] ===
                                                                "1"
                                                            }
                                                            onPress={() => {
                                                                save.reset();
                                                                setDraft({
                                                                    ...draft,
                                                                    [key]: draft[
                                                                        key
                                                                    ]
                                                                        ? ""
                                                                        : "1",
                                                                });
                                                            }}
                                                        />
                                                    ),
                                                )}
                                            </View>
                                        )}
                                        {groups[focus]
                                            ?.filter((key) =>
                                                cfg.field(
                                                    key === "age"
                                                        ? "birth_date"
                                                        : key,
                                                ),
                                            )
                                            .map((key) => {
                                                if (
                                                    key === "age" ||
                                                    key === "height"
                                                )
                                                    return (
                                                        <View
                                                            key={key}
                                                            style={{ gap: 8 }}
                                                        >
                                                            <Label bold>
                                                                {ui(key === "age"
                                                                    ? "Age in years"
                                                                    : "Height in cm")}
                                                            </Label>
                                                            <View style={row}>
                                                                {[
                                                                    "min",
                                                                    "max",
                                                                ].map(
                                                                    (
                                                                        end,
                                                                        i,
                                                                    ) => {
                                                                        const k =
                                                                            key +
                                                                            "_" +
                                                                            end;
                                                                        return (
                                                                            <View
                                                                                key={
                                                                                    k
                                                                                }
                                                                                style={{
                                                                                    flex: 1,
                                                                                }}
                                                                            >
                                                                                <Field
                                                                                    label={
                                                                                        i
                                                                                            ? "Maximum"
                                                                                            : "Minimum"
                                                                                    }
                                                                                    keyboardType="number-pad"
                                                                                    maxLength={
                                                                                        3
                                                                                    }
                                                                                    placeholder={ui((key ===
                                                                                        "age"
                                                                                            ? [
                                                                                                  "18",
                                                                                                  "100",
                                                                                              ]
                                                                                            : [
                                                                                                  "100",
                                                                                                  "250",
                                                                                              ])[
                                                                                            i
                                                                                        ])}
                                                                                    value={
                                                                                        draft[
                                                                                            k
                                                                                        ] ||
                                                                                        ""
                                                                                    }
                                                                                    onChangeText={(
                                                                                        v,
                                                                                    ) => {
                                                                                        save.reset();
                                                                                        setDraft(
                                                                                            {
                                                                                                ...draft,
                                                                                                [k]: v.replace(
                                                                                                    /[^0-9]/g,
                                                                                                    "",
                                                                                                ),
                                                                                            },
                                                                                        );
                                                                                    }}
                                                                                />
                                                                            </View>
                                                                        );
                                                                    },
                                                                )}
                                                            </View>
                                                        </View>
                                                    );
                                                const [label, hint, source] =
                                                    fields[key];
                                                const value = draft[key] || "";
                                                const options: string[] = source
                                                    ? suggestions.data?.[
                                                          source
                                                      ] || []
                                                    : [];
                                                const change = (v: string) => {
                                                    save.reset();
                                                    setDraft({
                                                        ...draft,
                                                        [key]: v,
                                                    });
                                                };
                                                return (
                                                    <View
                                                        key={key}
                                                        style={{ gap: 7 }}
                                                    >
                                                        <Field
                                                            label={
                                                                cfg.items[
                                                                    "field." +
                                                                        key
                                                                ]?.label ||
                                                                label
                                                            }
                                                            placeholder={ui(cfg.items[
                                                                    "field." +
                                                                        key
                                                                ]
                                                                    ?.placeholder ||
                                                                hint)}
                                                            value={value}
                                                            onChangeText={
                                                                change
                                                            }
                                                        />
                                                        {options.length > 0 && (
                                                            <ScrollView
                                                                horizontal
                                                                keyboardShouldPersistTaps="handled"
                                                                showsHorizontalScrollIndicator={
                                                                    false
                                                                }
                                                                contentContainerStyle={
                                                                    row
                                                                }
                                                            >
                                                                {options
                                                                    .filter(
                                                                        (v) =>
                                                                            v
                                                                                .toLowerCase()
                                                                                .includes(
                                                                                    value
                                                                                        .trim()
                                                                                        .toLowerCase(),
                                                                                ),
                                                                    )
                                                                    .slice(
                                                                        0,
                                                                        12,
                                                                    )
                                                                    .map(
                                                                        (v) => (
                                                                            <Action
                                                                                key={
                                                                                    v
                                                                                }
                                                                                title={
                                                                                    v
                                                                                }
                                                                                active={
                                                                                    value ===
                                                                                    v
                                                                                }
                                                                                onPress={() =>
                                                                                    change(
                                                                                        value ===
                                                                                            v
                                                                                            ? ""
                                                                                            : v,
                                                                                    )
                                                                                }
                                                                            />
                                                                        ),
                                                                    )}
                                                            </ScrollView>
                                                        )}
                                                    </View>
                                                );
                                            })}
                                        {focus === "Sort" &&
                                            Object.entries(sorts).map(
                                                ([key, title]) => (
                                                    <Action
                                                        key={key}
                                                        title={title}
                                                        active={
                                                            (draft.sort ||
                                                                "best_match") ===
                                                            key
                                                        }
                                                        onPress={() => {
                                                            save.reset();
                                                            setDraft({
                                                                ...draft,
                                                                sort: key,
                                                            });
                                                        }}
                                                    />
                                                ),
                                            )}
                                        {save.error && (
                                            <Failure error={save.error} />
                                        )}
                                    </ScrollView>
                                    <View
                                        style={{
                                            padding: 14,
                                            borderTopWidth: 1,
                                            borderColor: c.line,
                                            backgroundColor: c.card,
                                            gap: 6,
                                        }}
                                    >
                                        {error && <Label>{ui(error)}</Label>}
                                        <View style={between}>
                                            <Guard access="saved-searches.save">
                                                <Action
                                                    title={
                                                        save.isSuccess
                                                            ? "Saved"
                                                            : "Save search"
                                                    }
                                                    icon="bookmark-outline"
                                                    busy={save.isPending}
                                                    disabled={!!error}
                                                    onPress={() =>
                                                        save.mutate()
                                                    }
                                                />
                                            </Guard>
                                            <Action
                                                title="Apply filters"
                                                icon="checkmark"
                                                active
                                                disabled={!!error}
                                                onPress={() => {
                                                    Keyboard.dismiss();
                                                    setFilters(
                                                        Object.fromEntries(
                                                            Object.entries(
                                                                draft,
                                                            )
                                                                .map(
                                                                    ([
                                                                        k,
                                                                        v,
                                                                    ]) => [
                                                                        k,
                                                                        v.trim(),
                                                                    ],
                                                                )
                                                                .filter(
                                                                    ([, v]) =>
                                                                        v,
                                                                ),
                                                        ),
                                                    );
                                                    setOpen(false);
                                                }}
                                            />
                                        </View>
                                    </View>
                                </Screen>
                            </View>
                        </SafeAreaView>
                    </KeyboardAvoidingView>
                </SafeAreaProvider>
            </Modal>
        </Screen>
    );
}
