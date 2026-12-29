import {
    useMutation,
    useIsMutating,
    useQueryClient,
    QueryClient,
} from "@tanstack/react-query";
import { useConfig } from "../../core/config";
import { api, ApiError, Match } from "../../core/api";

// Match lists use regular, paginated and Home feed response shapes.
export function syncInterest(
    client: QueryClient,
    profileId: number,
    interestId?: number,
) {
    syncMatch(client, profileId, { interest_id: interestId });
}

export function syncMatch(client: QueryClient, profileId: number, patch: Partial<Match>) {
    function update(value: any): any {
        if (!value) return value;
        if (value.pages) {
            const pages = value.pages.map(update);
            return pages.some((p: unknown, i: number) => p !== value.pages[i])
                ? { ...value, pages }
                : value;
        }
        if (value.data) {
            const data = update(value.data);
            return data === value.data ? value : { ...value, data };
        }
        if (value.profile?.id === profileId)
            return {
                ...value,
                profile: { ...value.profile, ...patch },
            };
        if (value.matches?.some((p: Match) => p.id === profileId))
            return {
                ...value,
                matches: value.matches.map((p: Match) =>
                    p.id === profileId ? { ...p, ...patch } : p,
                ),
            };
        return value;
    }
    for (const key of ["matches", "match", "recently-viewed", "shortlists"])
        client.setQueriesData({ queryKey: [key] }, (old) => {
            const next = update(old);
            return next === old ? undefined : next;
        });
}
export function useInterest(id: number, existing?: number) {
    const { items } = useConfig();
    const client = useQueryClient();
    const mutationKey = ["send-interest", id];
    const pending = useIsMutating({ mutationKey }) > 0;
    const mutation = useMutation({
        mutationKey,
        mutationFn: async () => {
            const result = await api("interests", "POST", {
                to_profile_id: id,
            });
            if (!result.data?.interest?.id)
                throw new Error(
                    result.message || "Interest could not be confirmed.",
                );
            return result.data.interest.id as number;
        },
        onSuccess: (interestId) => {
            syncInterest(client, id, interestId);
            void client.invalidateQueries({
                queryKey: ["interests"],
                predicate: (query) =>
                    ["Sent", "Pending"].includes(String(query.queryKey[1])),
            });
            void client.invalidateQueries({
                queryKey: ["dashboard"],
                refetchType: "none",
            });
        },
    });
    const sent =
        !!existing ||
        (mutation.error instanceof ApiError && mutation.error.status === 409);
    const busy = pending || mutation.isPending;
    return {
        error: sent ? null : mutation.error,
        busy,
        sent,
        send: () => mutation.mutateAsync(),
        action: {
            active: true,
            busy,
            disabled: sent || busy,
            icon: sent
                ? ("checkmark-circle" as const)
                : ("paper-plane-outline" as const),
            title: busy
                ? "Sending..."
                : sent
                  ? "Sent"
                  : mutation.isError
                    ? "Retry"
                    : items["interests.send"]?.label || "Send Interest",
            onPress: () => {
                if (!sent && !client.isMutating({ mutationKey }))
                    mutation.mutate();
            },
        },
    };
}
