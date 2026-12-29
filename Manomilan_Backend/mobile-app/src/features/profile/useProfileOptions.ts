import { useQuery } from "@tanstack/react-query";
import { api } from "../../core/api";

type Values = Record<string, string>;
type Lists = Record<"country" | "state" | "district" | "taluka" | "city", string[]> & {
    communities?: Record<string, string[]>;
    qualifications?: Record<string, string[]>;
};
export const descendants: Record<string, string[]> = {
    country: ["state", "district", "taluka", "city"], state: ["district", "taluka", "city"],
    district: ["taluka", "city"], preferred_country: ["preferred_state", "preferred_city"],
    preferred_state: ["preferred_city"],
    religion: ["caste", "sub_caste", "horoscope_caste", "horoscope_sub_caste"],
    caste: ["sub_caste"], horoscope_caste: ["horoscope_sub_caste"],
    preferred_religion: ["preferred_caste", "preferred_sub_caste"],
    preferred_caste: ["preferred_sub_caste"], education: ["degree"],
};
export function changeSelection(current: Values, key: string, value: string) {
    if ((current[key] ?? "") === value) return current;
    const next = { ...current, [key]: value };
    for (const child of descendants[key] ?? []) next[child] = "";
    return next;
}

function useRegions(country = "", state = "", district = "", enabled = true, preferences = false) {
    const params = [country, state, district].map(encodeURIComponent);
    return useQuery({
        queryKey: ["profile-options", country, state, district, preferences], enabled,
        staleTime: 86400000, gcTime: 1800000,
        queryFn: async ({ signal }) => (await api<{ data: Lists }>(
            "profile/options?country=" + params[0] + "&state=" + params[1] + "&district=" + params[2] + (preferences ? "&preferences=1" : ""),
            "GET", undefined, signal,
        )).data,
    });
}

export function useProfileOptions(values: Values, prefs: Values) {
    const master = useRegions();
    const home = useRegions(values.country, values.state, values.district, !!values.country);
    const partner = useRegions(prefs.preferred_country, prefs.preferred_state, "",
        !!prefs.preferred_country && prefs.preferred_country !== "Any", true);
    return (key: string, pref: boolean): { options?: string[]; suggestedOptions?: string[]; hint?: string; retry?: () => unknown } => {
        const source = pref ? prefs : values;
        const prefix = pref ? "preferred_" : "";
        const part = key.replace(/^preferred_/, "");
        const country = source[prefix + "country"];
        const state = source[prefix + "state"];
        const region = pref ? partner : home;
        const groups = master.data?.communities ?? {};
        const caste = source[key.replace("sub_caste", "caste")];
        if (key === "degree") {
            if (!source.education) return { options: [], hint: "Select education first" };
            return { suggestedOptions: master.data?.qualifications?.[source.education] };
        }
        if (part === "religion") return { options: pref ? ["Any", "Jain"] : ["Jain"] };
        let options: string[];
        let parent = "";
        let query = master;
        if (part === "state" || part === "district" || part === "taluka" || part === "city") {
            query = region;
            if (!country || country === "Any") parent = "country";
            else if (part !== "state" && region.data?.state?.length && (!state || state === "Any")) parent = "state";
            else if (!pref && ["taluka", "city"].includes(part) && region.data?.district?.length && !values.district) parent = "district";
            options = region.data?.[part] ?? [];
        } else if (part === "country") options = master.data?.country ?? [];
        else if (part === "caste" || part === "horoscope_caste") {
            if (!source[prefix + "religion"]) parent = "religion";
            options = Object.keys(groups);
        } else if (part === "sub_caste" || part === "horoscope_sub_caste") {
            if (!caste) parent = "caste";
            options = groups[caste] ?? [];
        } else if (key === "marital_status") {
            return { options: ["Unmarried", "Divorced", "Widowed", "Separated"] };
        } else return {};
        if (parent) return { options: [], hint: "Select " + parent + " first" };
        if (query.isError) return { options: [], hint: "Options unavailable", retry: query.refetch };
        if (!query.data) return { options: [], hint: "Loading options..." };
        if (pref && (options.length || caste === "Any")) options = ["Any", ...options];
        return { options, hint: options.length ? undefined : "Not applicable" };
    };
}
