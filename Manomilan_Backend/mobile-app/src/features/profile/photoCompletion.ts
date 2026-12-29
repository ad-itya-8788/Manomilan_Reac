export const categories = [
    { key: "photoMain", title: "Profile Photo", hint: "Clear face photo", field: "photo", path: "photo" },
    { key: "photoFull", title: "Full Body Photo", hint: "Full-length photograph", field: "full_body_photo", path: "body-photos" },
    { key: "photoHalf", title: "Half Body Photo", hint: "Waist-up photograph", field: "half_body_photo", path: "body-photos" },
    { key: "photoExtra", title: "Additional Photos", hint: "Optional photographs", field: "photos[]", path: "additional-photos" },
] as const;
export type Category = typeof categories[number];
export type PhotoPolicy = Partial<Record<Category["key"], boolean>> & {
    photoLimit?: number;
    photoReminder?: "launch" | "daily" | "weekly";
};
export type PhotoProfile = {
    id: number;
    photo_url?: string;
    full_body_photo_url?: string;
    half_body_photo_url?: string;
    additional_photo_urls?: string[];
    profile_completion?: number;
};

export function photoState(profile: PhotoProfile, policy: PhotoPolicy) {
    const gallery = profile.additional_photo_urls ?? [];
    const extras = gallery.filter(uri => !/\.(mp4|mov|webm|m4v|3gp|3g2|avi|mkv|mpeg|mpg|ogv)(?:$|[?#])/i.test(uri));
    const urls = {
        photoMain: profile.photo_url,
        photoFull: profile.full_body_photo_url,
        photoHalf: profile.half_body_photo_url,
        photoExtra: extras[0],
    };
    const required = categories.filter(({key}) => policy[key] ?? key !== "photoExtra");
    const missing = required.filter(({key}) => !urls[key]);
    const room = gallery.length < (policy.photoLimit ?? 4);
    return { urls, extras, room, required, missing, done: required.length - missing.length };
}

export function reminderDue(policy: PhotoPolicy, last: number, now: number) {
    const days = policy.photoReminder === "weekly" ? 7 : policy.photoReminder === "daily" ? 1 : 0;
    return !last || !days || now - last >= days * 86400000;
}

export function photoForm(category: Category, uri: string, replace?: string) {
    const form = new FormData();
    form.append(category.field, { uri, name: "profile.jpg", type: "image/jpeg" } as any);
    if (category.key === "photoExtra" && replace) form.append("replace_url", replace);
    return form;
}
