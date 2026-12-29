import { useProfileOptions, changeSelection } from "../src/features/profile/useProfileOptions";
import { useUiText } from "../src/core/uiText";
import { DynamicField } from "../src/ui/DynamicField";
import { useConfig, Guard } from "../src/core/config";
import React, { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api, ApiError } from "../src/core/api";
import { Button, Failure, Field, Label, Screen, Skeleton } from "../src/ui";
import { preferenceFields } from "../src/features/profile/fields";
export default function Preferences() {
    const ui = useUiText();
    const cfg = useConfig();

    const [values, setValues] = useState<Record<string, string>>({});
    const [loaded, setLoaded] = useState(false);
    const optionsFor = useProfileOptions({}, values);
    const cache = useQueryClient();
    const query = useQuery({
        queryKey: ["preferences"],
        queryFn: () => api("preferences"),
    });
    useEffect(() => {
        if (query.data && !loaded) {
            setValues(
                Object.fromEntries(
                    preferenceFields
                        .filter(([k]) => cfg.can("pref." + k))
                        .map(([k]) => [
                            k,
                            query.data.data.preference?.[k] ??
                                cfg.items["pref." + k]?.default,
                        ])
                        .map(([k, v]) => [k, v == null ? "" : String(v)]),
                ),
            );
            setLoaded(true);
        }
    }, [query.data, loaded]);
    const save = useMutation({
        mutationFn: () =>
            api(
                "preferences",
                "PUT",
                Object.fromEntries(
                    Object.entries(values)
                        .filter(
                            ([k]) =>
                                cfg.can("pref." + k) &&
                                cfg.items["pref." + k].editable !== false,
                        )
                        .map(([k, v]) => [k, v || null]),
                ),
            ),
        onSuccess: () => {
            void cache.invalidateQueries({ queryKey: ["preferences"] });
            void cache.invalidateQueries({ queryKey: ["profile"] });
            void cache.invalidateQueries({ queryKey: ["dashboard"] });
            void cache.invalidateQueries({ queryKey: ["matches"] });
        },
    });
    return (
        <Screen>
            {query.isPending ? (
                <Skeleton />
            ) : query.error ? (
                <Failure
                    error={query.error}
                    retry={() => void query.refetch()}
                />
            ) : (
                <>
                    <Label muted>
                        {ui("Optional preferences help explain your recommendations. We never invent a compatibility percentage.")}</Label>
                    {preferenceFields
                        .filter(([k]) => cfg.can("pref." + k))
                        .sort(
                            ([a], [b]) =>
                                cfg.order("pref." + a) - cfg.order("pref." + b),
                        )
                        .map(([key, label]) => (
                            <DynamicField
                                editable={cfg.can("preferences.edit")}
                                access={"pref." + key}
                                choices={optionsFor(key, true).options}
                                optionHint={optionsFor(key, true).hint}
                                retryOptions={optionsFor(key, true).retry}
                                key={key}
                                label={label}
                                value={values[key] || ""}
                                onChangeText={(value) =>
                                    setValues(current => changeSelection(current, key, value))
                                }
                                error={
                                    (save.error as ApiError)?.fields?.[key]?.[0]
                                }
                            />
                        ))}
                    {save.error && <Failure error={save.error} />}
                    <Guard access="preferences.edit">
                        <Button
                            title={
                                save.isSuccess ? "Preferences saved" : "Save"
                            }
                            disabled={save.isPending}
                            onPress={() => save.mutate()}
                        />
                    </Guard>
                </>
            )}
        </Screen>
    );
}
