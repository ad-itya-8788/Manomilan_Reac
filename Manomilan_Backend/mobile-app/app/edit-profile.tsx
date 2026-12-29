import { changeSelection, descendants, useProfileOptions } from "../src/features/profile/useProfileOptions";
import { useUiText } from "../src/core/uiText";
import React, { useEffect, useMemo, useRef, useState } from "react";
import {
    ActivityIndicator,
    Animated,
    KeyboardAvoidingView,
    LayoutAnimation,
    Modal,
    Platform,
    Pressable,
    ScrollView,
    type ScrollViewInstance,
    Text,
    UIManager,
    View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Image } from "expo-image";
import { Ionicons } from "@expo/vector-icons";
import * as ImagePicker from "expo-image-picker";
import { manipulateAsync, SaveFormat } from "expo-image-manipulator";
import { Stack, usePreventRemove, useRouter } from "expo-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useConfig } from "../src/core/config";
import { api, ApiError } from "../src/core/api";
import {
    ProfileFieldDefinition,
    ProfileSectionDefinition,
    preferenceFieldDefinitions,
    profileSections as sectionDefinitions,
} from "../src/features/profile/fields";
import { DynamicField } from "../src/ui/DynamicField";
import { Button, Failure, Label, Skeleton, useTheme } from "../src/ui";
import { fonts, shadow } from "../src/ui/theme";

type CompletionSections = Record<
    string,
    { filled: number; total: number; complete: boolean; missing?: string[] }
>;

type OwnProfile = {
    completion_sections?: CompletionSections;
    full_name?: string | null;
    gender?: string | null;
    birth_date?: string | null;
    email?: string | null;
    mobile?: string | null;
    photo_url?: string | null;
    profile_photo?: string | null;
    profile_completion?: number | null;
    details?: Record<string, unknown> | null;
    preference?: Record<string, unknown> | null;
};

type ProfileResponse = {
    data: {
        user?: {
            name?: string | null;
            gender?: string | null;
            birth_date?: string | null;
        };
        profile: OwnProfile | null;
    };
};

type PreferencesResponse = {
    data: {
        profile_completion?: number;
        completion_sections?: CompletionSections;
        preference: Record<string, unknown> | null;
    };
};

type PhotoDraft = {
    uri: string;
};

type SaveVariables = {
    sectionId: string | null;
    createProfile: boolean;
    photo?: PhotoDraft;
    profileKeys: string[];
    preferenceKeys: string[];
    profileValues: Record<string, string>;
    preferenceValues: Record<string, string>;
};

const PROFILE_MAROON = "#920044";
const CORE_REQUIRED = ["full_name", "gender", "birth_date"];
const profileDefinitions = sectionDefinitions.filter(
    (section) => section.id !== "partner-preferences",
);
const partnerPreferenceSection = sectionDefinitions.find(
    (section) => section.id === "partner-preferences",
)!;

function fieldAccess(sectionId: string, key: string) {
    return sectionId === "partner-preferences" ? `pref.${key}` : `field.${key}`;
}

function birthTime(value: string, period?: string) {
    const parts = /^([01]?\d|2[0-3]):([0-5]\d)(?::\d{2})?$/.exec(value);
    if (!parts) return value;
    const hour = Number(parts[1]);
    const adjusted = period ? hour % 12 + (period === "PM" ? 12 : 0) : hour;
    return String(adjusted).padStart(2, "0") + ":" + parts[2];
}

function formatDate(value: string) {
    const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(value);
    return match ? `${match[3]}/${match[2]}/${match[1]}` : value;
}

function ProfileEditSkeleton() {
    return (
        <View style={{ gap: 12 }}>
            <Skeleton />
            <Skeleton />
            <Skeleton />
        </View>
    );
}

const saveMessages = {
    section: "Information saved successfully",
    all: "Profile updated successfully",
    failed: "Unable to save changes. Please try again.",
    network: "Please check your internet connection.",
};
type Notice = keyof typeof saveMessages;

function SaveToast({ notice, dismiss }: { notice: Notice; dismiss: () => void }) {
    const progress = useRef(new Animated.Value(0)).current;
    const success = notice === "section" || notice === "all";
    const c = useTheme();
    useEffect(() => {
        const animation = Animated.sequence([
            Animated.timing(progress, { toValue: 1, duration: 180, useNativeDriver: true }),
            Animated.delay(2150),
            Animated.timing(progress, { toValue: 0, duration: 170, useNativeDriver: true }),
        ]);
        animation.start(({ finished }) => { if (finished) dismiss(); });
        return () => animation.stop();
    }, [progress, notice, dismiss]);
    return (
        <Animated.View pointerEvents="none" accessibilityLiveRegion="polite"
            style={{ position: "absolute", top: 10, alignSelf: "center", maxWidth: "94%",
                paddingHorizontal: 14, paddingVertical: 11, borderRadius: 16,
                flexDirection: "row", alignItems: "center", gap: 8, backgroundColor: c.card,
                borderWidth: 1, borderColor: c.line, elevation: 5, zIndex: 10,
                opacity: progress, transform: [{ translateY: progress.interpolate({
                    inputRange: [0, 1], outputRange: [-14, 0],
                }) }] }}>
            <Ionicons name={success ? "checkmark-circle" : "alert-circle"}
                color={success ? "#16A34A" : "#C6284E"} size={21} />
            <Text style={{ color: c.text, flexShrink: 1, fontSize: 14, fontWeight: "600" }}>
                {saveMessages[notice]}
            </Text>
        </Animated.View>
    );
}

function SaveChangesButton({
    locked = false,
    title = "Save changes",
    loading = false,
    disabled = false,
    onPress,
}: {
    locked?: boolean;
    title?: string;
    loading?: boolean;
    disabled?: boolean;
    onPress: () => void;
}) {
    const ui = useUiText();
    const c = useTheme();
    return (
        <Pressable
            accessibilityRole="button"
            accessibilityState={{ disabled: locked || disabled || loading, busy: loading }}
            disabled={locked || disabled || loading}
            onPress={onPress}
            style={({ pressed }) => ({
                minHeight: 48,
                paddingHorizontal: 18,
                borderRadius: 14,
                backgroundColor: PROFILE_MAROON,
                alignItems: "center",
                justifyContent: "center",
                flexDirection: "row",
                gap: 9,
                opacity: disabled || loading ? 0.56 : pressed ? 0.84 : 1,
                transform: [{ scale: pressed ? 0.985 : 1 }],
            })}
        >
            {loading ? (
                <ActivityIndicator color="white" />
            ) : (
                <Ionicons name="checkmark-circle-outline" size={19} color="white" />
            )}
            <Text
                style={{
                    color: "white",
                    fontSize: 14,
                    fontFamily: c.systemFont ? undefined : fonts.bold,
                    fontWeight: c.systemFont ? "600" : undefined,
                }}
            >
                {ui(loading ? "Saving..." : title)}
            </Text>
        </Pressable>
    );
}

function FormSection({
    id,
    title,
    icon,
    status,
    completed = false,
    showIndicator = true,
    summary,
    expanded,
    onToggle,
    onLayout,
    children,
}: React.PropsWithChildren<{
    id: string;
    title: string;
    icon: string;
    status: string;
    completed?: boolean;
    showIndicator?: boolean;
    summary?: string;
    expanded: boolean;
    onToggle: () => void;
    onLayout?: (event: { nativeEvent: { layout: { y: number } } }) => void;
}>) {
    const ui = useUiText();
    const c = useTheme();
    const indicatorScale = useRef(new Animated.Value(1)).current;
    useEffect(() => {
        if (!completed) {
            indicatorScale.setValue(1);
            return;
        }
        indicatorScale.setValue(0.65);
        Animated.spring(indicatorScale, {
            toValue: 1,
            speed: 22,
            bounciness: 5,
            useNativeDriver: true,
        }).start();
    }, [completed, indicatorScale]);
    return (
        <View
            onLayout={onLayout}
            style={{
                backgroundColor: c.card,
                borderRadius: 17,
                borderWidth: 1,
                borderColor: expanded ? "#E3C5D1" : c.line,
                overflow: "hidden",
                ...shadow,
            }}
        >
            <Pressable
                accessibilityRole="button"
                accessibilityState={{ expanded }}
                onPress={onToggle}
                style={({ pressed }) => ({
                    minHeight: 70,
                    paddingHorizontal: 14,
                    paddingVertical: 11,
                    flexDirection: "row",
                    alignItems: "center",
                    gap: 12,
                    opacity: pressed ? 0.84 : 1,
                })}
            >
                <View
                    style={{
                        width: 40,
                        height: 40,
                        borderRadius: 13,
                        backgroundColor: "#FFF0F5",
                        alignItems: "center",
                        justifyContent: "center",
                    }}
                >
                    <Ionicons
                        name={icon as keyof typeof Ionicons.glyphMap}
                        size={20}
                        color={PROFILE_MAROON}
                    />
                </View>
                <View style={{ flex: 1, gap: 3 }}>
                    <Text
                        style={{
                            color: c.ink,
                            fontSize: 15,
                            fontFamily: c.systemFont ? undefined : fonts.bold,
                            fontWeight: c.systemFont ? "600" : undefined,
                        }}
                    >
                        {ui(title)}
                    </Text>
                    <Text
                        numberOfLines={2}
                        style={{
                            color: c.muted,
                            fontSize: 11,
                            fontFamily: c.systemFont ? undefined : fonts.body,
                        }}
                    >
                        {ui(status)}
                        {ui(summary ? ` · ${summary}` : "")}
                    </Text>
                </View>
                {showIndicator && (
                    <Animated.View
                        accessible
                        accessibilityLabel={ui(
                            completed ? "Section completed" : "Required details incomplete",
                        )}
                        style={{ transform: [{ scale: indicatorScale }] }}
                    >
                        <Ionicons
                            name={completed ? "checkmark-circle" : "ellipse-outline"}
                            size={21}
                            color={completed ? "#16A34A" : "#AAB2BD"}
                        />
                    </Animated.View>
                )}
                <Ionicons
                    name={expanded ? "chevron-up" : "chevron-down"}
                    size={19}
                    color={c.muted}
                />
            </Pressable>
            {expanded && (
                <View
                    style={{
                        paddingHorizontal: 14,
                        paddingBottom: 15,
                        paddingTop: 2,
                        gap: 13,
                        borderTopWidth: 1,
                        borderTopColor: c.line,
                    }}
                >
                    {children}
                </View>
            )}
        </View>
    );
}

function ReadOnlyContact({ label, value }: { label: string; value?: string | null }) {
    const ui = useUiText();
    const c = useTheme();
    return (
        <View style={{ gap: 5 }}>
            <Label bold size={12}>
                {ui(label)}
            </Label>
            <View
                style={{
                    minHeight: 48,
                    justifyContent: "center",
                    borderWidth: 1,
                    borderColor: c.line,
                    backgroundColor: c.bg,
                    borderRadius: 12,
                    paddingHorizontal: 12,
                }}
            >
                <Label muted>{value || ui("Not provided")}</Label>
            </View>
        </View>
    );
}

export default function EditProfile() {
    const ui = useUiText();
    const cfg = useConfig();
    const router = useRouter();
    const c = useTheme();
    const cache = useQueryClient();
    const scrollRef = useRef<ScrollViewInstance | null>(null);
    const sectionOffsets = useRef<Record<string, number>>({});
    const fieldOffsets = useRef<Record<string, number>>({});
    const saveScope = useRef<"profile" | "preferences" | null>(null);
    const pendingAction = useRef<(() => void) | null>(null);
    const saving = useRef(false);
    const [expandedSection, setExpandedSection] = useState<string | null>(
        "personal",
    );
    const [values, setValues] = useState<Record<string, string>>({});
    const [baseline, setBaseline] = useState<Record<string, string>>({});
    const [preferenceValues, setPreferenceValues] = useState<
        Record<string, string>
    >({});
    const [preferenceBaseline, setPreferenceBaseline] = useState<
        Record<string, string>
    >({});
    const [loaded, setLoaded] = useState(false);
    const [preferencesLoaded, setPreferencesLoaded] = useState(false);
    const [exists, setExists] = useState(false);
    const [localErrors, setLocalErrors] = useState<Record<string, string>>({});
    const [photoDraft, setPhotoDraft] = useState<PhotoDraft | null>(null);
    const [photoError, setPhotoError] = useState<string | null>(null);
    const [leavePrompt, setLeavePrompt] = useState(false);
    const [allowLeave, setAllowLeave] = useState(false);
    const [notice, setNotice] = useState<Notice | null>(null);
    const dismiss = React.useCallback(() => setNotice(null), []);
    const optionsFor = useProfileOptions(values, preferenceValues);
    const preferencesAvailable = cfg.can("preferences");

    const query = useQuery({
        queryKey: ["profile"],
        queryFn: ({ signal }) => api<ProfileResponse>("profile", "GET", undefined, signal),
    });
    const preferenceQuery = useQuery({
        enabled: preferencesAvailable,
        queryKey: ["preferences"],
        queryFn: () => api<PreferencesResponse>("preferences"),
    });

    const visibleSections = useMemo(() => {
        const profileVisible = profileDefinitions
            .map((section) => ({
                ...section,
                fields: section.fields
                    .filter((field) => cfg.can(fieldAccess(section.id, field.key)))
                    .sort(
                        (a, b) =>
                            cfg.order(fieldAccess(section.id, a.key)) -
                            cfg.order(fieldAccess(section.id, b.key)),
                    ),
            }))
            .filter((section) => section.fields.length > 0);
        if (!preferencesAvailable) return profileVisible;
        const preferenceVisible = {
            ...partnerPreferenceSection,
            fields: preferenceFieldDefinitions
                .filter((field) => cfg.can(fieldAccess("partner-preferences", field.key)))
                .sort(
                    (a, b) =>
                        cfg.order(fieldAccess("partner-preferences", a.key)) -
                        cfg.order(fieldAccess("partner-preferences", b.key)),
                ),
        };
        return preferenceVisible.fields.length
            ? [...profileVisible, preferenceVisible]
            : profileVisible;
    }, [cfg.items, preferencesAvailable]);

    const allProfileFields = visibleSections
        .filter((section) => section.id !== "partner-preferences")
        .flatMap((section) => section.fields);
    const allPreferenceFields =
        visibleSections.find((section) => section.id === "partner-preferences")
            ?.fields || [];

    useEffect(() => {
        const data = query.data?.data;
        if (!data) return;
        const p = data.profile;
        const raw: Record<string, unknown> = {
            ...(p?.details || {}),
            full_name: p?.full_name || data.user?.name || "",
            birth_date: (p?.birth_date || data.user?.birth_date || "").slice(
                0,
                10,
            ),
            gender: (p?.gender || data.user?.gender || "bride").toLowerCase(),
        };
        if (typeof raw.time_of_birth === "string") {
            const period = String(raw.birth_time_ampm ?? "").toUpperCase();
            raw.time_of_birth = birthTime(raw.time_of_birth,
                period === "AM" || period === "PM" ? period : undefined);
        }
        for (const section of profileDefinitions) {
            for (const field of section.fields) {
                raw[field.key] ??= cfg.items[fieldAccess(section.id, field.key)]?.default ?? "";
            }
        }
        const nextValues = Object.fromEntries(
            Object.entries(raw).map(([key, value]) => [
                key,
                value == null ? "" : String(value),
            ]),
        );
        const initial = { ...nextValues };
        if (initial.profile_creator_relation?.toLowerCase() === "self" && cfg.can("field.profile_creator_name") && cfg.items["field.profile_creator_name"].editable !== false) {
            initial.profile_creator_name = initial.full_name;
        }
        if (!initial.religion && cfg.can("field.religion") && cfg.items["field.religion"].editable !== false) initial.religion = "Jain";
        // Refresh saved fields without replacing drafts in other sections.
        setValues(current => {
            if (!loaded) return initial;
            const next = { ...initial };
            for (const key of Object.keys(current)) {
                if (current[key] !== baseline[key]) next[key] = current[key];
            }
            return next;
        });
        setBaseline(nextValues);
        setExists(!!p);
        setLoaded(true);
    }, [query.data, cfg.items]);

    useEffect(() => {
        const data = preferenceQuery.data?.data;
        if (!data) return;
        const raw = data.preference || {};
        const nextValues = Object.fromEntries(
            preferenceFieldDefinitions
                .filter((field) =>
                    cfg.can(fieldAccess("partner-preferences", field.key)),
                )
                .map((field) => {
                    const value =
                        raw[field.key] ??
                        cfg.items[fieldAccess("partner-preferences", field.key)]
                            ?.default ??
                        "";
                    return [field.key, value == null ? "" : String(value)];
                }),
        );
        setPreferenceValues(current => {
            if (!preferencesLoaded) return nextValues;
            const next = { ...nextValues };
            for (const key of Object.keys(current)) {
                if (current[key] !== preferenceBaseline[key]) next[key] = current[key];
            }
            return next;
        });
        setPreferenceBaseline(nextValues);
        setPreferencesLoaded(true);
    }, [preferenceQuery.data, cfg.items]);

    const profile = query.data?.data.profile || null;
    const showPhoto = cfg.can("photos.upload") || !!profile?.photo_url;
    const showContact = !!(profile?.email || profile?.mobile) &&
        visibleSections.some((section) => section.id === "personal");
    useEffect(() => {
        if (
            expandedSection &&
            !(expandedSection === "profile-photo" && showPhoto) &&
            !(expandedSection === "contact" && showContact) &&
            !visibleSections.some((section) => section.id === expandedSection)
        ) {
            setExpandedSection(visibleSections[0]?.id || null);
        }
    }, [expandedSection, visibleSections, showPhoto, showContact]);

    const changedProfileKeys = allProfileFields
        .filter((field) => {
            const access = fieldAccess(
                visibleSections.find((section) =>
                    section.fields.some((item) => item.key === field.key),
                )?.id || "",
                field.key,
            );
            return (
                cfg.items[access]?.editable !== false &&
                (values[field.key] || "") !== (baseline[field.key] || "")
            );
        })
        .map((field) => field.key);
    const changedPreferenceKeys = allPreferenceFields
        .filter(
            (field) =>
                cfg.can("preferences.edit") &&
                cfg.items[fieldAccess("partner-preferences", field.key)]
                    ?.editable !== false &&
                (preferenceValues[field.key] || "") !==
                    (preferenceBaseline[field.key] || ""),
        )
        .map((field) => field.key);
    const hasFormChanges =
        changedProfileKeys.length > 0 || changedPreferenceKeys.length > 0;
    const hasUnsavedChanges =
        (!exists && cfg.can("edit-profile.create")) ||
        hasFormChanges ||
        photoDraft !== null;

    const scrollToField = (access: string) => {
        const y = fieldOffsets.current[access];
        if (typeof y === "number")
            scrollRef.current?.scrollTo({ y: Math.max(0, y - 18), animated: true });
    };

    const revealField = (access: string) => {
        const [scope, ...fieldPath] = access.split(".");
        const key = fieldPath.join(".");
        const section = visibleSections.find((candidate) =>
            candidate.id ===
                (scope === "pref" ? "partner-preferences" : candidate.id) &&
            candidate.fields.some(
                (field) =>
                    field.key === key &&
                    fieldAccess(candidate.id, field.key) === access,
            ),
        );
        if (section) setExpandedSection(section.id);
        requestAnimationFrame(() => {
            setTimeout(() => {
                if (typeof fieldOffsets.current[access] === "number") {
                    scrollToField(access);
                    return;
                }
                const sectionY = sectionOffsets.current[section?.id || ""];
                if (typeof sectionY === "number")
                    scrollRef.current?.scrollTo({
                        y: sectionY,
                        animated: true,
                    });
            }, 80);
        });
    };

    usePreventRemove(
        hasUnsavedChanges && !allowLeave,
        ({ repeat }) => {
            pendingAction.current = repeat;
            setLeavePrompt(true);
        },
    );

    const save = useMutation({
        networkMode: "always",
        retry: false,
        mutationFn: async (variables: SaveVariables) => {
            await cache.cancelQueries({ queryKey: ["profile"], exact: true });
            const writeProfile = async (path: string, method: string, body: unknown) => {
                const result = await api<ProfileResponse & { success: boolean }>(path, method, body);
                if (!result.success || !result.data?.profile) throw new Error();
                cache.setQueryData<ProfileResponse>(["profile"], previous => ({
                    data: { ...previous?.data, ...result.data },
                }));
                setExists(true);
            };
            if (variables.createProfile) {
                saveScope.current = "profile";
                await writeProfile("profile", "POST", {
                    full_name: variables.profileValues.full_name,
                    gender: variables.profileValues.gender,
                    birth_date: variables.profileValues.birth_date,
                });
                if (cfg.matchingNeedsProfile) void cfg.reload?.();
            }
            if (variables.profileKeys.length) {
                saveScope.current = "profile";
                const fields = Object.fromEntries(variables.profileKeys.map(key =>
                    [key, variables.profileValues[key] || ""]));
                await writeProfile("profile", "PUT", Object.fromEntries(
                    Object.entries(fields).map(([key, value]) => [key, value || null]),
                ));
                setBaseline(current => ({ ...current, ...fields }));
            }
            if (variables.preferenceKeys.length) {
                saveScope.current = "preferences";
                const fields = Object.fromEntries(variables.preferenceKeys.map(key =>
                    [key, variables.preferenceValues[key] || ""]));
                const result = await api<PreferencesResponse & { success: boolean }>(
                    "preferences", "PUT", Object.fromEntries(
                        Object.entries(fields).map(([key, value]) => [key, value || null]),
                    ),
                );
                if (!result.success || !result.data) throw new Error();
                cache.setQueryData(["preferences"], result);
                const { profile_completion, completion_sections } = result.data;
                if (profile_completion != null && completion_sections) {
                    cache.setQueryData<ProfileResponse>(["profile"], old => {
                        if (!old?.data.profile) return old;
                        return { data: { ...old.data, profile: {
                            ...old.data.profile, profile_completion, completion_sections,
                            preference: result.data.preference,
                        } } };
                    });
                } else {
                    void cache.invalidateQueries({ queryKey: ["profile"] });
                }
                setPreferenceBaseline(current => ({ ...current, ...fields }));
                void cache.invalidateQueries({ queryKey: ["matches"], refetchType: "none" });
            }
            if (variables.photo) {
                saveScope.current = null;
                const optimized = await manipulateAsync(
                    variables.photo.uri,
                    [{ resize: { width: 1600 } }],
                    { compress: 0.82, format: SaveFormat.JPEG },
                );
                const body = new FormData();
                body.append(
                    "photo",
                    {
                        uri: optimized.uri,
                        name: "profile.jpg",
                        type: "image/jpeg",
                    } as any,
                );
                await writeProfile("profile/photo", "POST", body);
                setPhotoDraft(null);
                setPhotoError(null);
            }
        },
        onSuccess: (_, variables) => {
            saveScope.current = null;
            setNotice(variables.sectionId === null ? "all" : "section");
        },
        onError: (error) => {
            const network = (error instanceof ApiError && error.status === 0) ||
                (!(error instanceof ApiError) && error instanceof Error &&
                (error.name === "AbortError" || /network|failed to fetch|fetch failed|timed? out|offline/i.test(error.message)));
            setNotice(network ? "network" : "failed");
            if (error instanceof ApiError && error.status === 422) {
                const firstField = Object.keys(error.fields || {})[0];
                if (firstField && saveScope.current) {
                    revealField(fieldAccess(saveScope.current === "preferences" ? "partner-preferences" : "", firstField));
                }
                if (!saveScope.current && error.fields?.photo?.[0]) setPhotoError(error.fields.photo[0]);
            }
        },
        onSettled: (_, __, variables) => {
            saving.current = false;
            void cache.invalidateQueries({ queryKey: ["dashboard"] });
        },
    });
    const savingSection = (id: string | null) => save.isPending && save.variables?.sectionId === id;

    const pickPhoto = async () => {
        setPhotoError(null);
        try {
            const result = await ImagePicker.launchImageLibraryAsync({
                mediaTypes: ["images"],
                allowsEditing: true,
                aspect: [1, 1],
                quality: 0.85,
            });
            if (result.canceled) return;
            const asset = result.assets[0];
            if (asset.type === "video" || (asset.mimeType && !/^image\/(jpeg|png|webp|gif|bmp|avif|heic|heif)$/i.test(asset.mimeType))) {
                setPhotoError("Choose a supported image file.");
                return;
            }
            if (asset.fileSize && asset.fileSize > 5 * 1024 * 1024) {
                setPhotoError("Choose a profile photo up to 5 MB.");
                return;
            }
            setPhotoDraft({ uri: asset.uri });
            save.reset();
        } catch (error) {
            setPhotoError(
                error instanceof Error
                    ? error.message
                    : "Unable to open your photo library.",
            );
        }
    };

    const handleFieldChange = (
        sectionId: string,
        key: string,
        value: string,
    ) => {
        if (save.isError) save.reset();
        setLocalErrors((current) => {
            const next = { ...current };
            delete next[fieldAccess(sectionId, key)];
            if (key === "time_of_birth") delete next["field.birth_time_ampm"];
            for (const child of descendants[key] ?? []) delete next[fieldAccess(sectionId, child)];
            return next;
        });
        if (sectionId === "partner-preferences") {
            setPreferenceValues(current => changeSelection(current, key, value));
            return;
        }
        setValues((current) => {
            const next = changeSelection(current, key, value);
            if (key === "time_of_birth" && cfg.can("field.birth_time_ampm") &&
                cfg.items["field.birth_time_ampm"]?.editable !== false) {
                return { ...next, birth_time_ampm: value ? (Number(value.slice(0, 2)) >= 12 ? "PM" : "AM") : "" };
            }
            if (key === "birth_time_ampm" && current.time_of_birth &&
                cfg.can("field.time_of_birth") && cfg.items["field.time_of_birth"]?.editable !== false) {
                return { ...next, time_of_birth: birthTime(current.time_of_birth, value) };
            }
            if (next === current) return current;
            if (cfg.can("field.profile_creator_name") && cfg.items["field.profile_creator_name"].editable !== false) {
                if (next.profile_creator_relation?.toLowerCase() === "self") {
                    next.profile_creator_name = next.full_name || "";
                } else if (key === "profile_creator_relation" && current.profile_creator_relation?.toLowerCase() === "self") {
                    next.profile_creator_name = "";
                }
            }
            return next;
        });
    };

    const validate = (
        profileKeys: string[],
        preferenceKeys: string[],
        createProfile: boolean,
        profileValues: Record<string, string>,
    ) => {
        const errors: Record<string, string> = {};
        const requiredProfileKeys = allProfileFields
            .filter((field) => {
                const access = fieldAccess(
                    visibleSections.find((section) =>
                        section.fields.some((item) => item.key === field.key),
                    )?.id || "",
                    field.key,
                );
                return (
                    (field.required || cfg.items[access]?.required) &&
                    cfg.items[access]?.editable !== false
                );
            })
            .map((field) => field.key);
        const requiredPreferenceKeys = allPreferenceFields
            .filter(
                (field) =>
                    cfg.items[fieldAccess("partner-preferences", field.key)]
                        ?.required &&
                    cfg.items[fieldAccess("partner-preferences", field.key)]
                        ?.editable !== false,
            )
            .map((field) => field.key);
        const checkField = (
            key: string,
            field: ProfileFieldDefinition | undefined,
            isPreference: boolean,
            requiredByCreate = false,
        ) => {
            const value = (
                isPreference ? preferenceValues[key] : profileValues[key]
            ) || "";
            const access = `${isPreference ? "pref" : "field"}.${key}`;
            const isRequired =
                requiredByCreate ||
                !!field?.required ||
                !!cfg.items[access]?.required;
            if (isRequired && !value.trim()) {
                errors[access] = "This field is required.";
                return;
            }
            if (!value) return;
            const choices = optionsFor(key, isPreference);
            const previous = isPreference ? preferenceBaseline[key] : baseline[key];
            if (choices.options && value !== previous && !choices.options.includes(value)) {
                errors[access] = choices.hint || "Select a valid option.";
                return;
            }
            if (!value.trim() || /^(?:--|select\b|choose\b|undefined$|null$)/i.test(value.trim())) {
                errors[access] = "Enter a valid value or clear this field.";
                return;
            }
            if (["full_name", "father_name", "mother_name", "profile_creator_name"].includes(key)
                && !/\p{L}/u.test(value)) errors[access] = "Enter a valid name.";
            if (["height", "height_from", "height_to"].includes(key) && value !== previous &&
                (!/^\d+(?:\.\d+)?$/.test(value) || Number(value) < 100 || Number(value) > 250))
                errors[access] = "Enter a height between 100 and 250 cm.";
            if (key === "annual_income" && !/^\d+(?:\.\d{1,2})?$/.test(value))
                errors[access] = "Enter a non-negative annual income.";

            const max = cfg.items[access]?.max || field?.maxLength;
            if (max && value.length > max) {
                errors[access] = `Please use no more than ${max} characters.`;
                return;
            }
            if (key === "birth_date") {
                if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
                    errors[access] = "Select a valid date of birth.";
                } else if (!Number.isFinite(Date.parse(value)) || new Date(value).toISOString().slice(0, 10) !== value) {
                    errors[access] = "Select a valid date of birth.";
                } else if (value >= new Date().toISOString().slice(0, 10)) {
                    errors[access] = "Date of birth must be in the past.";
                } else {
                    const minimum = profileValues.gender?.toLowerCase() === "groom" ? 21 : 18;
                    const today = new Date();
                    const cutoff = new Date(today.getFullYear() - minimum, today.getMonth(), today.getDate());
                    if (new Date(value + "T00:00:00") > cutoff)
                        errors[access] = "Minimum age is " + minimum + " years.";
                }
            } else if (key === "time_of_birth" && !/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(value)) {
                errors[access] = "Enter the time in HH:MM format.";
            } else if (
                ["brothers", "sisters", "age_from", "age_to"].includes(key) &&
                (!/^\d+$/.test(value) ||
                    Number(value) < (key.startsWith("age_") ? 18 : 0) ||
                    Number(value) > (key.startsWith("age_") ? 100 : 20))
            ) {
                errors[access] = key.startsWith("age_")
                    ? "Enter an age from 18 to 100."
                    : "Enter a whole number from 0 to 20.";
            }
        };
        const profileToCheck = new Set([
            ...profileKeys,
            ...(profileKeys.length ? requiredProfileKeys : []),
            ...(createProfile ? CORE_REQUIRED : []),
        ]);
        for (const key of profileToCheck) {
            checkField(
                key,
                allProfileFields.find((field) => field.key === key),
                false,
                createProfile && CORE_REQUIRED.includes(key),
            );
        }
        const preferencesToCheck = new Set([
            ...preferenceKeys,
            ...(preferenceKeys.length ? requiredPreferenceKeys : []),
        ]);
        for (const key of preferencesToCheck) {
            checkField(
                key,
                preferenceFieldDefinitions.find((field) => field.key === key),
                true,
            );
        }
        const minimumAge = Number(preferenceValues.age_from);
        const maximumAge = Number(preferenceValues.age_to);
        if (
            preferenceKeys.length &&
            preferenceValues.age_from &&
            preferenceValues.age_to &&
            maximumAge < minimumAge
        ) {
            errors["pref.age_to"] =
                "Maximum age must be at least the minimum age.";
        }
        if (profileKeys.includes("gender") && !profileKeys.includes("birth_date")) {
            checkField("birth_date", allProfileFields.find(field => field.key === "birth_date"), false);
        }
        if (preferenceKeys.length && preferenceValues.height_from && preferenceValues.height_to &&
            Number(preferenceValues.height_to) < Number(preferenceValues.height_from)) {
            errors["pref.height_to"] = "Maximum height must be at least the minimum height.";
        }
        return errors;
    };

    const saveSection = (sectionId: string | null) => {
        if (saving.current || save.isPending) return;
        save.reset();
        saveScope.current = null;
        setNotice(null);
        const section = sectionId
            ? visibleSections.find((item) => item.id === sectionId)
            : null;
        const sectionIsPreferences =
            section?.id === "partner-preferences";
        const selectedProfileKeys = section
            ? sectionIsPreferences
                ? []
                : section.fields
                      .filter(
                          (field) =>
                              (!exists || changedProfileKeys.includes(field.key)) &&
                              cfg.items[fieldAccess(section.id, field.key)]
                                  ?.editable !== false,
                      )
                      .map((field) => field.key)
            : sectionId ? [] : changedProfileKeys;
        const selectedPreferenceKeys = section
            ? sectionIsPreferences
                ? section.fields
                      .filter(
                          (field) =>
                              changedPreferenceKeys.includes(field.key) &&
                              cfg.can("preferences.edit") &&
                              cfg.items[
                                  fieldAccess(section.id, field.key)
                              ]?.editable !== false,
                      )
                      .map((field) => field.key)
                : []
            : sectionId ? [] : changedPreferenceKeys;
        const profileRequiredKeys = allProfileFields
            .filter((field) => {
                const access = fieldAccess(
                    visibleSections.find((item) =>
                        item.fields.some((candidate) => candidate.key === field.key),
                    )?.id || "",
                    field.key,
                );
                return (
                    (field.required || cfg.items[access]?.required) &&
                    cfg.items[access]?.editable !== false
                );
            })
            .map((field) => field.key);
        const preferenceRequiredKeys = allPreferenceFields
            .filter(
                (field) =>
                    cfg.can("preferences.edit") &&
                    cfg.items[fieldAccess("partner-preferences", field.key)]
                        ?.required &&
                    cfg.items[fieldAccess("partner-preferences", field.key)]
                        ?.editable !== false,
            )
            .map((field) => field.key);
        const profileKeys = new Set(selectedProfileKeys);
        const preferenceKeys = new Set(selectedPreferenceKeys);
        if (selectedProfileKeys.length)
            profileRequiredKeys.forEach((key) => profileKeys.add(key));
        if (selectedPreferenceKeys.length)
            preferenceRequiredKeys.forEach((key) => preferenceKeys.add(key));
        const createProfile = !exists;
        const photo = (!sectionId || sectionId === "profile-photo") && cfg.can("photos.upload") && photoDraft ? photoDraft : undefined;
        // The API also requires core fields. Keep edits in other sections as drafts.
        const profileValues = { ...values };
        if (section && exists) {
            for (const key of profileRequiredKeys) {
                if (!selectedProfileKeys.includes(key) && baseline[key]?.trim()) {
                    profileValues[key] = baseline[key];
                }
            }
        }
        const errors = validate(
            [...profileKeys],
            [...preferenceKeys],
            createProfile,
            profileValues,
        );
        setLocalErrors(errors);
        if (Object.keys(errors).length) {
            const firstKey = Object.keys(errors)[0];
            revealField(firstKey);
            return;
        }
        if (
            !createProfile &&
            !profileKeys.size &&
            !preferenceKeys.size &&
            !photo
        ) {
            return;
        }
        saving.current = true;
        save.mutate({
            sectionId,
            createProfile,
            photo,
            profileKeys: [...profileKeys],
            preferenceKeys: [...preferenceKeys],
            profileValues,
            preferenceValues,
        });
    };

    if (
        query.isPending ||
        !loaded ||
        (preferencesAvailable && preferenceQuery.isPending)
    ) {
        return (
            <>
                <Stack.Screen
                    options={{
                        title: "Edit profile",
                        headerStyle: { backgroundColor: PROFILE_MAROON },
                        headerTintColor: "white",
                        headerTitleStyle: {
                            fontFamily: c.systemFont ? undefined : fonts.bold,
                            fontSize: 17,
                        },
                        headerShadowVisible: false,
                    }}
                />
                <SafeAreaView
                    edges={["left", "right", "bottom"]}
                    style={{ flex: 1, backgroundColor: c.bg }}
                >
                    <ScrollView contentContainerStyle={{ padding: 16 }}>
                        <ProfileEditSkeleton />
                    </ScrollView>
                </SafeAreaView>
            </>
        );
    }

    if (query.error && !query.data)
        return (
            <>
                <Stack.Screen
                    options={{
                        title: "Edit profile",
                        headerStyle: { backgroundColor: PROFILE_MAROON },
                        headerTintColor: "white",
                        headerShadowVisible: false,
                    }}
                />
                <SafeAreaView
                    edges={["left", "right", "bottom"]}
                    style={{
                        flex: 1,
                        backgroundColor: c.bg,
                        justifyContent: "center",
                        padding: 16,
                    }}
                >
                    <Failure
                        error={query.error}
                        retry={() => void query.refetch()}
                    />
                </SafeAreaView>
            </>
        );

    if (
        !cfg.can("edit-profile.edit") ||
        (!exists && !cfg.can("edit-profile.create"))
    ) {
        return (
            <>
                <Stack.Screen
                    options={{
                        title: "Edit profile",
                        headerStyle: { backgroundColor: PROFILE_MAROON },
                        headerTintColor: "white",
                        headerShadowVisible: false,
                    }}
                />
                <SafeAreaView
                    edges={["left", "right", "bottom"]}
                    style={{
                        flex: 1,
                        backgroundColor: c.bg,
                        justifyContent: "center",
                        padding: 20,
                    }}
                >
                    <Label>{ui("Profile editing is unavailable for your account.")}</Label>
                </SafeAreaView>
            </>
        );
    }

    const serverErrors =
        save.error instanceof ApiError && save.error.status === 422 ? save.error.fields || {} : {};
    const photoUrl = photoDraft?.uri || profile?.photo_url || "";
    const canUploadPhoto = cfg.can("photos.upload") && exists;
    const sectionIsEditable = (section: ProfileSectionDefinition) =>
        section.fields.some((field) => {
            const access = fieldAccess(section.id, field.key);
            return (
                cfg.can(access) &&
                (section.id !== "partner-preferences" ||
                    cfg.can("preferences.edit")) &&
                cfg.items[access]?.editable !== false
            );
        });

    const sections = profile?.completion_sections;
    const completion = profile?.profile_completion ?? 0;
    const sectionIsComplete = (section: ProfileSectionDefinition) =>
        sections?.[section.id]?.complete === true;
    const sectionStatus = (section: ProfileSectionDefinition) => {
        const counts = sections?.[section.id];
        if (counts?.complete) return "Complete";
        if (!counts) return "Completion unavailable";
        const labels = (counts.missing || [])
            .map((key) => {
                const field = section.fields.find((candidate) => candidate.key === key);
                return field
                    ? cfg.items[fieldAccess(section.id, field.key)]?.label || field.label
                    : key;
            })
            .slice(0, 2);
        const remaining = (counts.missing?.length || 0) - labels.length;
        return labels.length
            ? `Missing: ${labels.join(", ")}${remaining > 0 ? ` +${remaining} more` : ""}`
            : `${counts.filled} of ${counts.total} filled`;
    };
    const photosStatus = () => {
        const counts = sections?.photos;
        if (!counts) return "Photo uploads are optional";
        if (counts.complete) return "Complete";
        const labels: Record<string, string> = {
            full_body_photo: "Full Body Photo",
            half_body_photo: "Half Body Photo",
            extra: "Additional photos",
        };
        const missing = (counts.missing || []).map((key) => labels[key] || key);
        return missing.length ? `Missing: ${missing.slice(0, 2).join(", ")}${missing.length > 2 ? ` +${missing.length - 2} more` : ""}` : `${counts.filled} of ${counts.total} filled`;
    };

    const sectionSummary = (section: ProfileSectionDefinition) => {
        const source =
            section.id === "partner-preferences"
                ? preferenceValues
                : values;
        const labels = section.fields
            .filter((field) => source[field.key])
            .slice(0, 2)
            .map((field) => {
                const access = fieldAccess(section.id, field.key);
                const label = cfg.items[access]?.label || field.label;
                const value =
                    field.key === "birth_date"
                        ? formatDate(source[field.key])
                        : source[field.key];
                return `${label}: ${value}`;
            });
        return labels.join(" · ");
    };

    const renderField = (
        section: ProfileSectionDefinition,
        field: ProfileFieldDefinition,
    ) => {
        const access = fieldAccess(section.id, field.key);
        const isPreference = section.id === "partner-preferences";
        const source = isPreference ? preferenceValues : values;
        const choices = optionsFor(field.key, isPreference);
        const dependent = !!choices.hint;
        const placeholder = choices.hint || field.placeholder;
        const editable =
            cfg.can(access) &&
            (isPreference ? cfg.can("preferences.edit") : true) &&
            cfg.items[access]?.editable !== false &&
            !(field.key === "profile_creator_name" && values.profile_creator_relation?.toLowerCase() === "self") &&
            !dependent;
        const apiScope = isPreference ? "preferences" : "profile";
        const invalidSelection = source[field.key] && choices.options && !choices.hint
            && !choices.options.includes(source[field.key]);
        const error =
            localErrors[access] ||
            (invalidSelection ? "This saved option is unavailable. Choose a valid option." : undefined) ||
            (saveScope.current === apiScope
                ? serverErrors[field.key]?.[0]
                : undefined);
        const fixedOptions =
            field.key === "gender"
                ? (["bride", "groom"] as const)
                : field.key === "birth_time_ampm"
                  ? (["AM", "PM"] as const)
                  : null;
        if (fixedOptions && !isPreference) {
            const label = cfg.items[access]?.label || field.label;
            return (
                <View
                    key={field.key}
                    onLayout={(event) => {
                        const sectionY =
                            sectionOffsets.current[section.id] || 0;
                        fieldOffsets.current[access] =
                            sectionY + 84 + event.nativeEvent.layout.y;
                    }}
                    style={{ gap: 7 }}
                >
                    <Text
                        style={{
                            color: c.ink,
                            fontSize: 13,
                            fontFamily: c.systemFont ? undefined : fonts.bold,
                            fontWeight: c.systemFont ? "600" : undefined,
                        }}
                    >
                        {ui(label)}
                        {(field.key === "gender" ||
                            field.required ||
                            cfg.items[access]?.required) && (
                            <Text style={{ color: "#C6284E" }}> *</Text>
                        )}
                    </Text>
                    <View style={{ flexDirection: "row", gap: 10 }}>
                        {fixedOptions.map((option) => {
                            const selected = values[field.key] === option;
                            return (
                                <Pressable
                                    key={option}
                                    accessibilityRole="radio"
                                    accessibilityState={{
                                        checked: selected,
                                        disabled: !editable,
                                    }}
                                    disabled={!editable}
                                    onPress={() =>
                                        handleFieldChange(
                                            section.id,
                                            field.key,
                                            option,
                                        )
                                    }
                                    style={{
                                        minHeight: 46,
                                        flex: 1,
                                        flexDirection: "row",
                                        alignItems: "center",
                                        justifyContent: "center",
                                        gap: 7,
                                        borderWidth: 1,
                                        borderColor: selected
                                            ? PROFILE_MAROON
                                            : c.line,
                                        backgroundColor: selected
                                            ? "#FFF0F5"
                                            : c.card,
                                        borderRadius: 12,
                                        opacity: editable ? 1 : 0.65,
                                    }}
                                >
                                    <Ionicons
                                        name={
                                            selected
                                                ? "radio-button-on"
                                                : "radio-button-off"
                                        }
                                        size={17}
                                        color={
                                            selected ? PROFILE_MAROON : c.muted
                                        }
                                    />
                                    <Label bold={selected}>
                                        {ui(field.key === "gender"
                                            ? option === "bride"
                                                ? "Bride"
                                                : "Groom"
                                            : option)}
                                    </Label>
                                </Pressable>
                            );
                        })}
                    </View>
                    {!!error && (
                        <Text
                            accessibilityRole="alert"
                            style={{ color: "#C6284E", fontSize: 12 }}
                        >
                            {ui(error)}
                        </Text>
                    )}
                </View>
            );
        }
        return (
            <DynamicField
                key={field.key}
                choices={choices.options}
                suggestedOptions={choices.suggestedOptions}
                onBlur={() => {
                    const errors = validate(isPreference ? [] : [field.key],
                        isPreference ? [field.key] : [], false, values);
                    setLocalErrors(current => ({ ...current, [access]: errors[access] || "" }));
                }}
                retryOptions={choices.retry}
                optionHint={choices.hint}
                access={access}
                label={field.label}
                placeholder={ui(placeholder)}
                value={source[field.key] || ""}
                onChangeText={(value) =>
                    handleFieldChange(section.id, field.key, value)
                }
                onLayout={(event) => {
                    const sectionY = sectionOffsets.current[section.id] || 0;
                    fieldOffsets.current[access] =
                        sectionY + 84 + event.nativeEvent.layout.y;
                }}
                editable={editable}
                required={field.required}
                multiline={field.multiline}
                maxLength={field.maxLength}
                keyboardType={field.keyboardType}
                error={error}
            />
        );
    };

    return (
        <>
            <Stack.Screen
                options={{
                    title: "Edit profile",
                    headerStyle: { backgroundColor: PROFILE_MAROON },
                    headerTintColor: "white",
                    headerTitleStyle: {
                        fontFamily: c.systemFont ? undefined : fonts.bold,
                        fontSize: 17,
                    },
                    headerShadowVisible: false,
                }}
            />
            <SafeAreaView
                edges={["left", "right"]}
                style={{ flex: 1, backgroundColor: c.bg }}
            >
                <KeyboardAvoidingView
                    style={{ flex: 1 }}
                    behavior={Platform.OS === "ios" ? "padding" : undefined}
                >
                    <ScrollView
                        ref={scrollRef}
                        keyboardDismissMode="on-drag"
                        keyboardShouldPersistTaps="handled"
                        contentContainerStyle={{
                            padding: 14,
                            paddingBottom: 20,
                            gap: 12,
                        }}
                    >
                        <View
                            style={{
                                backgroundColor: "#FFF0F5",
                                borderRadius: 17,
                                padding: 15,
                                gap: 11,
                                borderWidth: 1,
                                borderColor: "#F0D8E2",
                            }}
                        >
                            <View
                                style={{
                                    flexDirection: "row",
                                    alignItems: "center",
                                    justifyContent: "space-between",
                                }}
                            >
                                <View style={{ flex: 1, gap: 3 }}>
                                    <Label bold size={16}>
                                        {ui(!exists && cfg.matchingNeedsProfile ? "Create your profile to see matches" : "Profile completion")}</Label>
                                    <Label muted size={12}>
                                        {ui(!exists && cfg.matchingNeedsProfile
                                            ? "Fill in the required details and save your profile. You can then see matches and view member profiles."
                                            : "A complete profile helps others get to know you.")}</Label>
                                </View>
                                <Text
                                    style={{
                                        color: PROFILE_MAROON,
                                        fontSize: 20,
                                        fontFamily: c.systemFont
                                            ? undefined
                                            : fonts.bold,
                                        fontWeight: c.systemFont
                                            ? "700"
                                            : undefined,
                                    }}
                                >
                                    {completion}%
                                </Text>
                            </View>
                            <View
                                accessibilityRole="progressbar"
                                accessibilityValue={{
                                    min: 0,
                                    max: 100,
                                    now: completion,
                                }}
                                style={{
                                    height: 7,
                                    borderRadius: 5,
                                    overflow: "hidden",
                                    backgroundColor: "#EBD9E1",
                                }}
                            >
                                <View
                                    style={{
                                        width: `${completion}%`,
                                        height: "100%",
                                        backgroundColor: PROFILE_MAROON,
                                        borderRadius: 5,
                                    }}
                                />
                            </View>
                        </View>

                        {showPhoto && (
                            <FormSection
                                id="profile-photo"
                                title="Profile photo"
                                icon="camera-outline"
                                completed={sections?.["profile-photo"]?.complete === true}
                                showIndicator={!!sections?.["profile-photo"]?.total}
                                status={
                                    photoDraft
                                        ? "Photo ready to save"
                                        : sections?.["profile-photo"]?.complete
                                          ? "Complete"
                                          : "Missing: Main Profile Photo"
                                }
                                expanded={expandedSection === "profile-photo"}
                                onToggle={() => {
                                    LayoutAnimation.configureNext(
                                        LayoutAnimation.Presets.easeInEaseOut,
                                    );
                                    setExpandedSection(
                                        expandedSection === "profile-photo"
                                            ? null
                                            : "profile-photo",
                                    );
                                }}
                            >
                                {photoUrl ? (
                                    <Image
                                        source={{ uri: photoUrl }}
                                        contentFit="cover"
                                        style={{
                                            width: 132,
                                            height: 132,
                                            borderRadius: 66,
                                            alignSelf: "center",
                                            backgroundColor: c.pink,
                                        }}
                                    />
                                ) : (
                                    <View
                                        style={{
                                            width: 132,
                                            height: 132,
                                            alignSelf: "center",
                                            borderRadius: 66,
                                            alignItems: "center",
                                            justifyContent: "center",
                                            backgroundColor: c.pink,
                                        }}
                                    >
                                        <Ionicons
                                            name="person-outline"
                                            size={48}
                                            color={PROFILE_MAROON}
                                        />
                                    </View>
                                )}
                                {cfg.can("photos.upload") && (
                                    <>
                                        <Label muted>
                                            {ui("Choose a clear photo. Images are limited to 5 MB.")}</Label>
                                        <Button
                                            title={
                                                photoDraft || profile?.photo_url
                                                    ? "Choose another photo"
                                                    : "Choose profile photo"
                                            }
                                            secondary
                                            disabled={save.isPending}
                                            onPress={() => void pickPhoto()}
                                        />
                                        {!!photoError && (
                                            <Text
                                                accessibilityRole="alert"
                                                style={{
                                                    color: "#C6284E",
                                                    fontSize: 12,
                                                }}
                                            >
                                                {ui(photoError)}
                                            </Text>
                                        )}
                                        {photoDraft && canUploadPhoto && (
                                            <SaveChangesButton
                                                title="Save photo"
                                                locked={save.isPending}
                                                loading={savingSection("profile-photo")}
                                                onPress={() =>
                                                    saveSection("profile-photo")
                                                }
                                            />
                                        )}
                                        {photoDraft && !exists && (
                                            <Label muted>{ui("Your photo will be saved when you create your profile.")}</Label>
                                        )}

                                    </>
                                )}
                            </FormSection>
                        )}

                        {exists && cfg.can("photos") && (
                            <FormSection
                                id="photos"
                                title="Profile photos"
                                icon="images-outline"
                                completed={sections?.photos?.complete === true}
                                showIndicator={!!sections?.photos?.total}
                                status={photosStatus()}
                                expanded={expandedSection === "photos"}
                                onToggle={() => {
                                    LayoutAnimation.configureNext(
                                        LayoutAnimation.Presets.easeInEaseOut,
                                    );
                                    setExpandedSection(
                                        expandedSection === "photos" ? null : "photos",
                                    );
                                }}
                            >
                                <Label muted>
                                    {ui("Manage Full Body, Half Body, selfie, and additional profile photos.")}
                                </Label>
                                <Button
                                    title="Manage all profile photos"
                                    secondary
                                    onPress={() => router.push("/photos")}
                                />
                            </FormSection>
                        )}

                        {visibleSections.map((section) => {
                            const expanded =
                                expandedSection === section.id;
                            const status = sectionStatus(section);
                            const isPreference =
                                section.id === "partner-preferences";
                            const editable = sectionIsEditable(section);
                            const sectionChanged = section.fields.some(
                                (field) =>
                                    (isPreference
                                        ? preferenceValues[field.key]
                                        : values[field.key]) !==
                                    (isPreference
                                        ? preferenceBaseline[field.key]
                                        : baseline[field.key]),
                            );
                            const showSave =
                                editable &&
                                (isPreference
                                    ? cfg.can("preferences.edit")
                                    : cfg.can("edit-profile.edit"));
                            const saveDisabled =
                                exists && !sectionChanged;
                            return (
                                <React.Fragment key={section.id}>
                                    <FormSection
                                        id={section.id}
                                        title={section.title}
                                        icon={section.icon}
                                        status={status}
                                        completed={sectionIsComplete(section)}
                                        summary={sectionSummary(section)}
                                        expanded={expanded}
                                        onLayout={(event) => {
                                            sectionOffsets.current[section.id] =
                                                event.nativeEvent.layout.y;
                                        }}
                                        onToggle={() => {
                                            LayoutAnimation.configureNext(
                                                LayoutAnimation.Presets
                                                    .easeInEaseOut,
                                            );
                                            setExpandedSection(
                                                expanded ? null : section.id,
                                            );
                                        }}
                                    >
                                        {isPreference &&
                                        preferenceQuery.error && !preferenceQuery.data ? (
                                            <Failure
                                                error={preferenceQuery.error}
                                                retry={() =>
                                                    void preferenceQuery.refetch()
                                                }
                                            />
                                        ) : (
                                            section.fields.map((field) =>
                                                renderField(section, field),
                                            )
                                        )}
                                        {showSave && (
                                            <SaveChangesButton
                                                locked={save.isPending}
                                                loading={savingSection(section.id)}
                                                disabled={saveDisabled}
                                                onPress={() =>
                                                    saveSection(section.id)
                                                }
                                            />
                                        )}
                                    </FormSection>
                                    {section.id === "personal" && showContact && (
                                            <FormSection
                                                id="contact"
                                                title="Contact information"
                                                icon="call-outline"
                                                completed={sections?.contact?.complete === true}
                                                showIndicator={false}
                                                status="Account details"
                                                summary=""
                                                expanded={
                                                    expandedSection === "contact"
                                                }
                                                onToggle={() => {
                                                    LayoutAnimation.configureNext(
                                                        LayoutAnimation.Presets
                                                            .easeInEaseOut,
                                                    );
                                                    setExpandedSection(
                                                        expandedSection ===
                                                            "contact"
                                                            ? null
                                                            : "contact",
                                                    );
                                                }}
                                            >
                                                <ReadOnlyContact
                                                    label="Mobile number"
                                                    value={profile.mobile}
                                                />
                                                <ReadOnlyContact
                                                    label="Email address"
                                                    value={profile.email}
                                                />
                                                <Label muted size={12}>
                                                    {ui("These account contact details are read-only here.")}</Label>
                                            </FormSection>
                                        )}
                                </React.Fragment>
                            );
                        })}

                        {!visibleSections.length && (
                            <View
                                style={{
                                    backgroundColor: c.card,
                                    borderRadius: 16,
                                    padding: 16,
                                    borderWidth: 1,
                                    borderColor: c.line,
                                }}
                            >
                                <Label>
                                    {ui("No profile fields are currently available to edit.")}</Label>
                            </View>
                        )}


                    </ScrollView>
                    <SafeAreaView
                        edges={["bottom"]}
                        style={{
                            paddingHorizontal: 14,
                            paddingTop: 10,
                            paddingBottom: 8,
                            backgroundColor: c.card,
                            borderTopWidth: 1,
                            borderTopColor: c.line,
                        }}
                    >
                        <SaveChangesButton
                            title={!exists ? "Create profile" : "Save all changes"}
                            locked={save.isPending}
                            loading={savingSection(null)}
                            disabled={
                                (exists && !hasFormChanges && !(photoDraft && canUploadPhoto))
                            }
                            onPress={() => saveSection(null)}
                        />
                    </SafeAreaView>
                </KeyboardAvoidingView>
                {notice && <SaveToast notice={notice} dismiss={dismiss} />}
            </SafeAreaView>

            <Modal
                visible={leavePrompt}
                transparent
                animationType="fade"
                onRequestClose={() => {
                    pendingAction.current = null;
                    setLeavePrompt(false);
                }}
            >
                <View
                    style={{
                        flex: 1,
                        justifyContent: "center",
                        padding: 22,
                        backgroundColor: "#16040D88",
                    }}
                >
                    <View
                        style={{
                            width: "100%",
                            maxWidth: 390,
                            alignSelf: "center",
                            padding: 20,
                            borderRadius: 20,
                            gap: 12,
                            backgroundColor: c.card,
                        }}
                    >
                        <Label bold size={19}>
                            {ui("Leave without saving?")}</Label>
                        <Label muted>
                            {ui("Your unsaved profile changes will be lost.")}</Label>
                        <View
                            style={{
                                flexDirection: "row",
                                gap: 10,
                                marginTop: 4,
                            }}
                        >
                            <View style={{ flex: 1 }}>
                                <Button
                                    title="Stay"
                                    secondary
                                    onPress={() => {
                                        pendingAction.current = null;
                                        setLeavePrompt(false);
                                    }}
                                />
                            </View>
                            <View style={{ flex: 1 }}>
                                <Button
                                    title="Leave"
                                    onPress={() => {
                                        const action = pendingAction.current;
                                        pendingAction.current = null;
                                        setAllowLeave(true);
                                        setLeavePrompt(false);
                                        requestAnimationFrame(() => action?.());
                                    }}
                                />
                            </View>
                        </View>
                    </View>
                </View>
            </Modal>

        </>
    );
}
