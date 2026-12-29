import React, { useEffect, useRef, useState } from "react";
import { ActivityIndicator, Alert, Modal, Pressable, ScrollView, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Ionicons } from "@expo/vector-icons";
import { Image } from "expo-image";
import { File } from "expo-file-system";
import * as Picker from "expo-image-picker";
import { manipulateAsync, SaveFormat } from "expo-image-manipulator";
import * as SecureStore from "expo-secure-store";
import { router, useFocusEffect } from "expo-router";
import { api } from "../../core/api";
import { useSession } from "../../core/session";
import { useConfig } from "../../core/config";
import { useUiText } from "../../core/uiText";
import { Button, Label, useTheme } from "../../ui";
import { ProgramModalVisible } from "../../ui/Programs";
import ProfileImage from "../../ui/ProfileImage";
import { categories, Category, PhotoProfile, photoForm, photoState, reminderDue } from "./photoCompletion";

const dismissed = new Set<number>();
type Draft = { uri: string; replace?: string; failed?: boolean };
type Drafts = Partial<Record<Category["key"], Draft>>;

export default function PhotoCompletionPopup() {
    const { session } = useSession();
    return session ? <Reminder key={session.user.id} user={session.user.id} /> : null;
}

function Reminder({ user }: { user: number }) {
    const ui = useUiText();
    const c = useTheme();
    const cfg = useConfig();
    const covered = React.useContext(ProgramModalVisible);
    const policy = cfg.policy ?? {};
    const cache = useQueryClient();
    const [focused, setFocused] = useState(false);
    useFocusEffect(React.useCallback(() => {
        setFocused(true);
        return () => setFocused(false);
    }, []));
    const query = useQuery({
        queryKey: ["profile"],
        queryFn: ({ signal }) => api("profile", "GET", undefined, signal),
        // Home may regain focus while another screen's profile cache is still fresh.
        staleTime: 0,
        enabled: focused,
        refetchOnMount: "always",
    });
    const profile: PhotoProfile | undefined = query.data?.data.profile;
    const storageKey = "photo_reminder_" + user;
    const [last, setLast] = useState<number>();
    const [drafts, setDrafts] = useState<Drafts>({});
    const [busy, setBusy] = useState<Category["key"]>();
    const [percent, setPercent] = useState(0);
    const [hidden, setHidden] = useState(dismissed.has(user));
    const alive = useRef(true);
    const saving = useRef(false);
    useEffect(() => {
        alive.current = true;
        SecureStore.getItemAsync(storageKey).then(value => {
            if (alive.current) setLast(Number(value) || 0);
        }).catch(() => setLast(0));
        return () => { alive.current = false; };
    }, [storageKey]);

    if (covered || !profile || !focused || hidden || last === undefined || !query.isFetchedAfterMount ||
        ((query.isFetching || query.isError) && !busy && !Object.keys(drafts).length) ||
        (policy.photoDismiss !== false && !reminderDue(policy, last, Date.now()))) return null;
    const state = photoState(profile, policy);
    const pending = Object.keys(drafts).length;
    if (!state.missing.length && !pending && !busy) return null;
    const full = !state.room && !state.urls.photoExtra;
    // A full video-only gallery cannot be fixed here without delete access.
    const blocked = full && policy.photoExtra && !cfg.can("photos.delete");
    if (blocked && state.missing.length === 1) return null;
    const dismiss = () => {
        if (busy || policy.photoDismiss === false) return;
        dismissed.add(user);
        setHidden(true);
        void SecureStore.setItemAsync(storageKey, String(Date.now())).catch(() => {});
    };
    function discard(key: Category["key"]) {
        setDrafts(current => {
            const next = { ...current };
            delete next[key];
            return next;
        });
    }
    async function pick(category: Category, camera: boolean, replace?: string) {
        if (saving.current) return;
        setBusy(category.key);
        try {
            if (camera && !(await Picker.requestCameraPermissionsAsync()).granted) {
                Alert.alert(ui("Allow camera access or choose a photo from your gallery."));
                return;
            }
            const options: Picker.ImagePickerOptions = {
                mediaTypes: ["images"], allowsEditing: true,
                aspect: category.key === "photoFull" ? [2, 3] : [4, 5], quality: 0.9,
            };
            const result = camera ? await Picker.launchCameraAsync(options) : await Picker.launchImageLibraryAsync(options);
            if (result.canceled) return;
            const asset = result.assets[0];
            if (asset.type === "video" || (asset.mimeType && !/^image\/(jpeg|jpg|png|webp|heic|heif)$/i.test(asset.mimeType))) {
                Alert.alert(ui("Choose a JPG, PNG, WebP or HEIC photo."));
                return;
            }
            const resize = asset.width > asset.height
                ? { width: Math.min(asset.width, 1600) }
                : { height: Math.min(asset.height, 1600) };
            const image = await manipulateAsync(asset.uri, [{ resize }], { compress: 0.82, format: SaveFormat.JPEG });
            const size = new File(image.uri).size;
            if (!size || size > 5 * 1024 * 1024) {
                Alert.alert(ui("Choose a photo up to 5 MB."));
                return;
            }
            setDrafts(old => ({ ...old, [category.key]: { uri: image.uri, replace } }));
        } catch {
            Alert.alert(ui("Unable to prepare this photo. Please try again."));
        } finally {
            setBusy(undefined);
        }
    }
    function choose(category: Category, replace?: string) {
        Alert.alert(ui(category.title), undefined, [
            { text: ui("Camera"), onPress: () => void pick(category, true, replace) },
            { text: ui("Gallery"), onPress: () => void pick(category, false, replace) },
            { text: ui("Cancel"), style: "cancel" },
        ]);
    }
    async function save(only?: Category) {
        if (saving.current || busy) return;
        saving.current = true;
        // Each endpoint returns the full profile. Serialize writes to keep every successful upload.
        try {
            for (const category of only ? [only] : categories) {
                const draft = drafts[category.key];
                if (!draft || !alive.current) continue;
                setPercent(0);
                setBusy(category.key);
                try {
                    const result = await api("profile/" + category.path, "POST",
                        photoForm(category, draft.uri, draft.replace), undefined, setPercent);
                    if (!alive.current) return;
                    const updated: PhotoProfile = result.data.profile;
                    if (!updated || updated.id !== profile?.id) throw new Error();
                    cache.setQueryData(["profile"], (old: any) => ({
                        ...old, data: { ...old?.data, profile: updated },
                    }));
                    if (updated.profile_completion != null) {
                        cache.setQueryData(["dashboard"], (old: any) => old && ({
                            ...old, data: { ...old.data, completion: {
                                ...old.data.completion, percentage: updated.profile_completion,
                            } },
                        }));
                    }
                    discard(category.key);
                } catch {
                    if (!alive.current) return;
                    setDrafts(old => ({ ...old, [category.key]: { ...draft, failed: true } }));
                }
            }
        } finally {
            saving.current = false;
            setBusy(undefined);
            if (alive.current) {
                void cache.invalidateQueries({ queryKey: ["dashboard"] });
                void cache.invalidateQueries({ queryKey: ["profile"] });
            }
        }
    }

    return (
        <Modal transparent animationType="fade" visible onRequestClose={dismiss}>
            <SafeAreaView style={{ flex: 1, backgroundColor: "#240D20AA", justifyContent: "center", alignItems: "center", padding: 14 }}>
                <View style={{ width: "100%", maxWidth: 460, maxHeight: "96%", backgroundColor: c.bg, borderRadius: 24, overflow: "hidden" }}>
                    <ScrollView contentContainerStyle={{ padding: 16, gap: 10 }}>
                        <Image source={cfg.theme.logo ? {uri: cfg.theme.logo} : require("../../../assets/logo.png")}
                            contentFit="contain" style={{width: 98, height: 42, alignSelf: "center"}} />
                        <Label size={19} bold>{ui(policy.photoTitle || "Complete Your Profile Photos")}</Label>
                        <Label muted size={13}>{ui(policy.photoDescription || "Add your photos to make your profile more attractive and help potential matches know you better.")}</Label>
                        <Label bold size={12}>{state.done}/{state.required.length} · {ui("Required photos uploaded")}</Label>
                        <View accessibilityRole="progressbar" accessibilityValue={{ min: 0, max: state.required.length, now: state.done }}
                            style={{ height: 6, borderRadius: 6, backgroundColor: c.line }}>
                            <View style={{ width: `${100 * state.done / Math.max(1, state.required.length)}%`, height: 6, borderRadius: 6, backgroundColor: c.brand }} />
                        </View>
                        {categories.map(category => {
                            const key = category.key;
                            const draft = drafts[key];
                            const uri = draft?.uri || state.urls[key];
                            const required = state.required.includes(category);
                            const missing = state.missing.includes(category);
                            const extra = key === "photoExtra";
                            const canAdd = !extra || state.room;
                            const replace = extra ? draft?.replace : undefined;
                            return (
                                <View key={key} style={{ backgroundColor: missing ? c.pink : c.card, borderRadius: 16, borderWidth: 1,
                                    borderColor: missing ? c.brand : c.line, padding: 10, flexDirection: "row", gap: 12, alignItems: "center" }}>
                                    <View style={{ width: 60, height: 76, borderRadius: 12, overflow: "hidden", backgroundColor: c.bg, justifyContent: "center", alignItems: "center" }}>
                                        {uri ? <ProfileImage source={{uri}} contentFit="contain" style={{width: 60, height: 76}} />
                                            : <Ionicons name="camera-outline" color={c.brand} size={26} />}
                                    </View>
                                    <View style={{ flex: 1, gap: 3 }}>
                                        <Label bold>{ui(category.title)}</Label>
                                        <Label muted size={12}>{ui(extra && required ? "Add at least one photo" : category.hint)}</Label>
                                        <Label size={12}>{ui(draft?.failed ? "Upload failed" : draft ? "Ready to upload" : state.urls[key] ? "Uploaded" : "Missing")}
                                            {!required && !extra ? " · " + ui("Optional") : ""}</Label>
                                        {busy === key ? <View style={{flexDirection:"row", gap:8, flexWrap:"wrap"}}>
                                            <ActivityIndicator color={c.brand} /><Label size={12}>{saving.current ? ui("Uploading...") + " " + percent + "%" : ui("Preparing...")}</Label>
                                        </View> : (
                                            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
                                                {(canAdd || draft) && <Pressable accessibilityRole="button" disabled={!!busy}
                                                    onPress={() => choose(category, replace)}
                                                    style={{ flexDirection: "row", alignItems: "center", gap: 5, minHeight: 36, maxWidth: "100%" }}>
                                                    <Ionicons name="cloud-upload-outline" color={c.brand} size={18}/>
                                                    <Text style={{ color: c.brand, fontWeight: "700", flexShrink: 1 }}>{ui(draft || (!extra && uri) ? "Change Photo" : "Upload")}</Text>
                                                </Pressable>}
                                                {draft?.failed && <Button secondary title="Retry" disabled={!!busy} onPress={() => void save(category)} />}
                                                {draft && <Button secondary title="Cancel" disabled={!!busy} onPress={() => discard(key)} />}
                                            </View>
                                        )}
                                        {extra && !draft && !!state.extras.length && (
                                            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
                                                {state.extras.map((url, i) => (
                                                    <Pressable key={url + i} accessibilityRole="button" accessibilityLabel={ui("Change Photo") + " " + (i+1)}
                                                        disabled={!!busy || !cfg.can("photos.delete")} onPress={() => choose(category, url)}>
                                                        <ProfileImage source={{ uri: url }} style={{ width: 42, height: 50, borderRadius: 8 }} />
                                                        {cfg.can("photos.delete") && <Text style={{ color: c.brand, fontSize: 12 }}>{ui("Change Photo")}</Text>}
                                                    </Pressable>
                                                ))}
                                            </View>
                                        )}
                                        {extra && full && <Label muted size={12}>{ui("Your gallery is full. Remove a video to add a photo.")}</Label>}
                                        {extra && full && cfg.can("photos.delete") && <Button title="Manage photos" disabled={!!busy} onPress={() => router.push("/photos")} />}
                                    </View>
                                </View>
                            );
                        })}
                        <Button title="Upload & Save Photos" disabled={!pending || !!busy} onPress={() => void save()} />
                        {policy.photoDismiss !== false && <Button secondary title="Remind Me Later" disabled={!!busy} onPress={dismiss} />}
                    </ScrollView>
                </View>
            </SafeAreaView>
        </Modal>
    );
}
