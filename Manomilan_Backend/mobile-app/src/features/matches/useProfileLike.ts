import { useIsMutating, useMutation, useQueryClient } from "@tanstack/react-query";
import { api } from "../../core/api";
import { syncMatch } from "./useInterest";

export const profileQueries = ["matches", "match", "recently-viewed", "shortlists", "interests"];

export function useProfileLike(id: number, liked: boolean) {
    const client = useQueryClient();
    const mutationKey = ["profile-like", id];
    const pending = useIsMutating({ mutationKey }) > 0;
    const mutation = useMutation({
        mutationKey,
        mutationFn: (action: "like" | "bookmark") =>
            action === "like"
                ? api(`matches/${id}/like`, liked ? "DELETE" : "POST")
                : api(`shortlists/${id}`, liked ? "DELETE" : "PUT"),
        onSuccess: async () => {
            syncMatch(client, id, { liked: !liked });
            await Promise.all(profileQueries.map(key =>
                client.invalidateQueries({
                    queryKey: [key],
                    refetchType: ["shortlists", "interests"].includes(key) ? "active" : "none",
                }),
            ));
        },
    });
    return { ...mutation, isPending: pending || mutation.isPending };
}
