import { Guard } from "../src/core/config";
import React from "react";
import { router } from "expo-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "../src/core/api";
import {
    Button,
    Card,
    Empty,
    Failure,
    Label,
    Screen,
    Skeleton,
} from "../src/ui";
export default function Saved() {
    const cache = useQueryClient();
    const query = useQuery({
        queryKey: ["saved-searches"],
        queryFn: () => api("saved-searches"),
    });
    const remove = useMutation({
        mutationFn: (id: number) => api(`saved-searches/${id}`, "DELETE"),
        onSuccess: () =>
            void cache.invalidateQueries({ queryKey: ["saved-searches"] }),
    });
    return (
        <Screen>
            {query.isPending ? (
                <Skeleton />
            ) : query.error ? (
                <Failure error={query.error} />
            ) : query.data?.data.length ? (
                query.data.data.map((s: any) => (
                    <Card key={s.id}>
                        <Label size={20} bold>
                            {s.name}
                        </Label>
                        <Guard access="matches.filters">
                            <Button
                                title="Search"
                                onPress={() =>
                                    router.push({
                                        pathname: "/(tabs)/matches",
                                        params: {
                                            filters: JSON.stringify(s.filters),
                                        },
                                    })
                                }
                            />
                        </Guard>
                        <Guard access="saved-searches.delete">
                            <Button
                                title="Remove"
                                secondary
                                disabled={remove.isPending}
                                onPress={() => remove.mutate(s.id)}
                            />
                        </Guard>
                    </Card>
                ))
            ) : (
                <Empty
                    title="Your search, remembered"
                    message="Save filters from Matches to use them again."
                />
            )}
            {remove.error && <Failure error={remove.error} />}
        </Screen>
    );
}
