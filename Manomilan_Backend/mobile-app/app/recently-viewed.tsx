import React from "react";
import { FlatList } from "react-native";
import { useInfiniteQuery } from "@tanstack/react-query";
import { api } from "../src/core/api";
import { Empty, Failure, Screen, Skeleton } from "../src/ui";
import ProfileCard from "../src/features/matches/ProfileCard";
export default function Recent() {
    const query = useInfiniteQuery({
        queryKey: ["recently-viewed"],
        initialPageParam: 1,
        queryFn: ({ pageParam }) => api(`recently-viewed?page=${pageParam}`),
        getNextPageParam: (last) =>
            last.data.pagination.current_page < last.data.pagination.last_page
                ? last.data.pagination.current_page + 1
                : undefined,
    });
    return (
        <Screen scroll={false}>
            <FlatList
                data={query.data?.pages.flatMap((p) => p.data.matches) || []}
                contentContainerStyle={{ padding: 18, gap: 18 }}
                keyExtractor={(p) => String(p.id)}
                renderItem={({ item }) => <ProfileCard profile={item} />}
                refreshing={query.isRefetching}
                onRefresh={() => void query.refetch()}
                onEndReached={() => {
                    if (query.hasNextPage && !query.isFetchingNextPage)
                        void query.fetchNextPage();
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
                            title="A familiar face"
                            message="Profiles you view will appear here."
                        />
                    )
                }
            />
        </Screen>
    );
}
