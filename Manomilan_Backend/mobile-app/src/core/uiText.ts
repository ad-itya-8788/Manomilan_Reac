import { useTranslation } from "react-i18next";
import i18n from "./i18n";

// Build the index only after i18next has installed a language bundle.
const indexes = new WeakMap<object, Map<string, string>>();
function translationKeys() {
    if (!i18n?.isInitialized || !i18n.language) return;
    const bundle = i18n.getResourceBundle(i18n.language, "translation");
    if (!bundle || typeof bundle !== "object") return;
    let index = indexes.get(bundle);
    if (!index) {
        index = new Map(Object.keys(bundle).map(key => [key.toLowerCase(), key]));
        indexes.set(bundle, index);
    }
    return index;
}

// Only pass interface labels here. Unknown admin copy stays verbatim.
export function uiText(value: string): string;
export function uiText<T>(value: T): T extends string ? string : T;
export function uiText(value: unknown): unknown {
    if (typeof value !== "string" || !value.trim()) return value;
    const keys = translationKeys();
    if (!keys) return value;
    const text = value.trim();
    const key = keys.get(text.toLowerCase());
    if (key) {
        const translated = key === text || i18n.language !== "en" ? i18n.t(key) : text;
        return value.replace(text, () => translated);
    }
    if (i18n.language === "en") return value;
    const count = text.match(/^(.+?)( \(\d+\))$/);
    if (count) return uiText(count[1]) + count[2];
    const age = text.match(/^Minimum age: (\d+) years$/);
    if (age) return i18n.t("Minimum age: {{age}} years", { age: age[1] });
    const wait = text.match(/^Try again in (\d+)s$/);
    if (wait) return i18n.t("Try again in {{count}}s", { count: Number(wait[1]) });
    const required = text.match(/^(.+) is required\.$/);
    if (required) return i18n.t("{{field}} is required.", { field: uiText(required[1]) });
    const total = text.match(/^(\d+) (unread notifications|stars|events coming up|event coming up)$/);
    if (total) return i18n.t("{{count}} " + total[2].replace(/^event /, "events "), { count: Number(total[1]) });
    const filled = text.match(/^(\d+) of (\d+) filled$/);
    if (filled) return i18n.t("{{filled}} of {{total}} filled", { filled: filled[1], total: filled[2] });
    const limit = text.match(/^(Maximum|Minimum) ([\d.]+)( characters| selections)?\.$/);
    if (limit) return [uiText(limit[1]), limit[2], uiText(limit[3]?.trim() || "")].join(" ").trim();
    const size = text.match(/^Choose a file up to (\d+) MB\.$/);
    if (size) return i18n.t("Choose a file up to {{size}} MB.", {size: size[1]});
    const step = text.match(/^Step (\d+) of (\d+)$/);
    if (step) return i18n.t("Step {{step}} of {{total}}", {step: step[1], total: step[2]});
    const remove = text.match(/^Remove (.+)\?$/);
    if (remove) return i18n.t("Remove {{photo}}?", {photo: uiText(remove[1])});
    const open = text.match(/^Open (.+)'s profile$/);
    if (open) return i18n.t("Open {{name}}'s profile", {name: open[1]});
    const amount = text.match(/^(Pay INR|Pay or verify INR|Open photo) (.+)$/);
    if (amount) return uiText(amount[1]) + " " + amount[2];
    const prompt = text.match(/^(Select|Enter|Search) (?:your |a preferred |the )?(.+)$/i);
    if (prompt && keys.has(prompt[2].toLowerCase()))
        return i18n.t("{{field}} " + prompt[1].toLowerCase(), { field: uiText(prompt[2]) });
    return value;
}

export function useUiText() {
    useTranslation();
    return uiText;
}
