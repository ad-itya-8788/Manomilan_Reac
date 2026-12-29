import { useUiText } from "../src/core/uiText";
import IntroductionVideo from "../src/ui/IntroductionVideo";
import { Guard, useConfig } from "../src/core/config";
import React, { useEffect, useState } from "react";
import { Alert, View } from "react-native";
import Image from "../src/ui/ProfileImage";
import * as ImagePicker from "expo-image-picker";
import { manipulateAsync, SaveFormat } from "expo-image-manipulator";
import { VideoView, useVideoPlayer } from "expo-video";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "../src/core/api";
import { Button, Card, Failure, Label, Screen, Skeleton } from "../src/ui";

const portraits = [
    ["full_body_photo", "Full Body Photo"],
    ["half_body_photo", "Half Body Photo"],
    ["selfie_photo", "Selfie Photo"],
] as const;
type Portrait = (typeof portraits)[number][0];
type PhotoTarget = "main" | "full_body_photo" | "half_body_photo" | "selfie_photo" | "extra";
type PhotoDraft = ImagePicker.ImagePickerAsset;

const isVideo = (uri: string) => /\.(mp4|mov|webm|m4v|3gp|3g2|avi|mkv|mpeg|mpg|ogv)(?:$|[?#])/i.test(uri);
const allowedVideos = new Set(["video/mp4", "video/quicktime", "video/webm", "video/x-m4v", "video/3gpp", "video/3gpp2", "video/x-msvideo", "video/x-matroska", "video/mpeg", "video/ogg"]);

function GalleryVideo({ uri }: { uri: string }) {
    const player = useVideoPlayer(uri);
    return (
        <VideoView
            player={player}
            contentFit="contain"
            nativeControls
            style={{ width: "100%", height: 200 }}
        />
    );
}

export default function Photos() {
    const ui = useUiText();
    const cache = useQueryClient();
    const { policy } = useConfig();
    const [drafts, setDrafts] = useState<Partial<Record<PhotoTarget, PhotoDraft>>>({});
    const [uploadProgress, setUploadProgress] = useState<number | null>(null);
    const [notice, setNotice] = useState<{ message: string; error?: boolean } | null>(null);
    const query = useQuery({
        queryKey: ["profile"],
        queryFn: () => api("profile"),
    });

    useEffect(() => {
        if (!notice) return;
        const timeout = setTimeout(() => setNotice(null), 2600);
        return () => clearTimeout(timeout);
    }, [notice]);

    const mutation = useMutation({
        mutationFn: async ({
            action,
            index,
            field,
            target,
            asset,
        }: {
            action: "main" | "portrait" | "extra" | "remove" | "removePortrait" | "removeExtra" | "earlier";
            index?: number;
            field?: Portrait;
            target?: PhotoTarget;
            asset?: PhotoDraft;
        }) => {
            if (action === "removePortrait" && field)
                return api("profile/body-photos/" + field, "DELETE");
            if (action === "remove") return api("profile/photo", "DELETE");
            if (action === "removeExtra")
                return api(`profile/additional-photos/${index}`, "DELETE");
            if (action === "earlier" && index !== undefined && index > 0) {
                const order = (
                    query.data?.data.profile?.additional_photo_urls || []
                ).map((_: string, i: number) => i);
                [order[index - 1], order[index]] = [
                    order[index],
                    order[index - 1],
                ];
                return api("profile/additional-photos/order", "PUT", { order });
            }
            if (!asset || !target) throw new Error("Choose a photo before saving.");

            const video = asset.type === "video" || asset.mimeType?.startsWith("video/") === true;
            if (video && (action !== "extra" || !allowedVideos.has(asset.mimeType || ""))) {
                throw new Error("Choose a supported gallery video format.");
            }
            if (!video && asset.type !== "image" && !asset.mimeType?.startsWith("image/")) {
                throw new Error("Choose a supported image format.");
            }
            const maxBytes = video ? 30 * 1024 * 1024 : 5 * 1024 * 1024;
            if (asset.fileSize && asset.fileSize > maxBytes) {
                throw new Error(video ? "Choose a video up to 30 MB." : "Choose a photo up to 5 MB.");
            }
            const uploadAsset = video
                ? asset
                : await manipulateAsync(
                      asset.uri,
                      [
                          {
                              resize:
                                  asset.width > asset.height
                                      ? { width: Math.min(asset.width, 1600) }
                                      : { height: Math.min(asset.height, 1600) },
                          },
                      ],
                      { compress: 0.8, format: SaveFormat.JPEG },
                  );
            const form = new FormData();
            form.append(field ?? (action === "extra" ? "photos[]" : "photo"), {
                uri: uploadAsset.uri,
                name: video ? asset.fileName || "profile-video.mp4" : "profile.jpg",
                type: video ? asset.mimeType || "video/mp4" : "image/jpeg",
            } as any);
            const path = field
                ? "profile/body-photos"
                : action === "extra"
                  ? "profile/additional-photos"
                  : "profile/photo";
            return api(path, "POST", form, undefined, setUploadProgress);
        },
        onSuccess: async (_, variables) => {
            if (variables.target) {
                setDrafts(current => {
                    const next = { ...current };
                    delete next[variables.target!];
                    return next;
                });
            }
            setUploadProgress(null);
            setNotice({ message: "Photo changes saved." });
            await Promise.all(
                ["profile", "dashboard"].map((key) =>
                    cache.invalidateQueries({ queryKey: [key] }),
                ),
            );
        },
        onError: error => {
            setUploadProgress(null);
            setNotice({
                message: error instanceof Error ? error.message : "Unable to save photo changes.",
                error: true,
            });
        },
    });

    const choosePhoto = async (target: PhotoTarget, camera: boolean) => {
        setNotice(null);
        const mediaTypes: ("images" | "videos")[] =
            target === "extra" && !camera ? ["images", "videos"] : ["images"];
        const options = {
            mediaTypes,
            allowsEditing: target === "main",
            quality: 0.8,
            aspect: [4, 5] as [number, number],
        };
        const result = camera
            ? await ImagePicker.launchCameraAsync(options)
            : await ImagePicker.launchImageLibraryAsync(options);
        if (result.canceled) return;
        const asset = result.assets[0];
        const video = asset.type === "video" || asset.mimeType?.startsWith("video/") === true;
        if (video && (target !== "extra" || !allowedVideos.has(asset.mimeType || ""))) {
            setNotice({ message: "Choose a supported gallery video format.", error: true });
            return;
        }
        if (!video && asset.type !== "image" && !asset.mimeType?.startsWith("image/")) {
            setNotice({ message: "Choose a supported image format.", error: true });
            return;
        }
        const maxBytes = video ? 30 * 1024 * 1024 : 5 * 1024 * 1024;
        if (asset.fileSize && asset.fileSize > maxBytes) {
            setNotice({ message: video ? "Choose a video up to 30 MB." : "Choose a photo up to 5 MB.", error: true });
            return;
        }
        setDrafts(current => ({ ...current, [target]: asset }));
    };

    const chooseSource = (target: PhotoTarget) => {
        Alert.alert(ui("Choose a photo source"), undefined, [
            { text: ui("Camera"), onPress: () => void choosePhoto(target, true) },
            { text: ui("Gallery"), onPress: () => void choosePhoto(target, false) },
            { text: ui("Cancel"), style: "cancel" },
        ]);
    };

    const saveDraft = (target: PhotoTarget, field?: Portrait) => {
        const asset = drafts[target];
        if (!asset) return;
        mutation.mutate({
            action: field ? "portrait" : target === "extra" ? "extra" : "main",
            field,
            target,
            asset,
        });
    };

    const draftControls = (target: PhotoTarget, field?: Portrait) => {
        const asset = drafts[target];
        if (!asset) return null;
        const video = asset.type === "video" || asset.mimeType?.startsWith("video/") === true;
        return (
            <>
                {video ? (
                    <GalleryVideo uri={asset.uri} />
                ) : (
                    <Image source={{ uri: asset.uri }} style={{ height: 220, borderRadius: 14 }} contentFit="contain" />
                )}
                <Label muted>{ui("Preview before saving")}</Label>
                {mutation.isPending && mutation.variables?.target === target && uploadProgress !== null && (
                    <Label muted>{ui(`Uploading photo: ${uploadProgress}%`)}</Label>
                )}
                <Button
                    title="Save photo"
                    disabled={mutation.isPending}
                    onPress={() => saveDraft(target, field)}
                />
                <Button
                    title="Cancel"
                    secondary
                    disabled={mutation.isPending}
                    onPress={() => setDrafts(current => {
                        const next = { ...current };
                        delete next[target];
                        return next;
                    })}
                />
            </>
        );
    };

    const p = query.data?.data.profile;
    return (
        <Screen>
            {query.isPending ? (
                <Skeleton />
            ) : query.error ? (
                <Failure error={query.error} />
            ) : !p ? (
                <Label>{ui("Create your profile before adding photographs.")}</Label>
            ) : (
                <>
                    <Label muted>{ui("Photos up to 5 MB. Gallery videos up to 30 MB.")}</Label>
                    {notice && (
                        <View accessibilityLiveRegion="polite" style={{ borderRadius: 12, padding: 11, backgroundColor: notice.error ? "#FCE8EC" : "#E8F5E9" }}>
                            <Label>{ui(notice.message)}</Label>
                        </View>
                    )}
                    {!!p.photo_url && (
                        <Image
                            source={{ uri: p.photo_url }}
                            style={{ height: 240, borderRadius: 24 }}
                            contentFit="contain"
                        />
                    )}
                    <Guard access="photos.upload">
                        <Button
                            title={p.photo_url ? "Replace main photograph" : "Upload main photograph"}
                            disabled={mutation.isPending}
                            onPress={() => chooseSource("main")}
                        />
                        <Button title="Take main photo" secondary disabled={mutation.isPending} onPress={() => void choosePhoto("main", true)} />
                    </Guard>
                    {draftControls("main")}
                    {!!p.photo_url && (
                        <Guard access="photos.delete">
                            <Button
                                title="Remove main photograph"
                                secondary
                                disabled={mutation.isPending}
                                onPress={() =>
                                    Alert.alert(ui("Remove main photograph?"), ui("This removes the photo from your profile."), [
                                        { text: ui("Cancel"), style: "cancel" },
                                        { text: ui("Remove"), style: "destructive", onPress: () => mutation.mutate({ action: "remove" }) },
                                    ])
                                }
                            />
                        </Guard>
                    )}
                    <Label bold size={17}>{ui("Melava profile photos")}</Label>
                    <IntroductionVideo />
                    {portraits.map(([field, title]) => {
                        const uri = p[field + "_url"];
                        return (
                            <Card key={field}>
                                <Label bold>{ui(title)}</Label>
                                <View style={{ borderRadius: 12, overflow: "hidden" }}>
                                    <Image
                                        source={{ uri: uri || "" }}
                                        accessibilityLabel={ui(title)}
                                        style={{ height: uri ? (field === "full_body_photo" ? 300 : 210) : 78, width: "100%" }}
                                        contentFit="contain"
                                        cachePolicy="memory-disk"
                                    />
                                </View>
                                <Guard access="photos.upload">
                                    <Button
                                        title={uri ? "Change or replace photo" : "Upload photo"}
                                        disabled={mutation.isPending}
                                        onPress={() => chooseSource(field)}
                                    />
                                    <Button title="Take photo with camera" secondary disabled={mutation.isPending} onPress={() => void choosePhoto(field, true)} />
                                </Guard>
                                {draftControls(field, field)}
                                {!!uri && (
                                    <Guard access="photos.delete">
                                        <Button
                                            secondary
                                            title="Remove photo"
                                            disabled={mutation.isPending}
                                            onPress={() =>
                                                Alert.alert(ui("Remove " + title + "?"), ui("This removes the photo from your profile."), [
                                                    { text: ui("Cancel"), style: "cancel" },
                                                    { text: ui("Remove"), style: "destructive", onPress: () => mutation.mutate({ action: "removePortrait", field }) },
                                                ])
                                            }
                                        />
                                    </Guard>
                                )}
                            </Card>
                        );
                    })}
                    <Guard access="photos.upload">
                        <Button
                            title="Add gallery photo or video"
                            secondary
                            disabled={mutation.isPending || (p.additional_photo_urls?.length ?? 0) >= (policy?.photoLimit ?? 4)}
                            onPress={() => chooseSource("extra")}
                        />
                    </Guard>
                    {draftControls("extra")}
                    {p.additional_photo_urls?.map((uri: string, index: number) => (
                        <Card key={uri}>
                            {index > 0 && (
                                <Guard access="photos.reorder">
                                    <Button
                                        title="Move earlier"
                                        secondary
                                        disabled={!!mutation.isPending}
                                        onPress={() => mutation.mutate({ action: "earlier", index })}
                                    />
                                </Guard>
                            )}
                            {isVideo(uri) ? (
                                <GalleryVideo uri={uri} />
                            ) : (
                                <Image source={{ uri }} style={{ height: 200 }} contentFit="contain" />
                            )}
                            <Guard access="photos.delete">
                                <Button
                                    title="Remove media"
                                    secondary
                                    disabled={!!mutation.isPending}
                                    onPress={() =>
                                        Alert.alert(ui("Remove this media?"), ui("This removes the media from your profile."), [
                                            { text: ui("Cancel"), style: "cancel" },
                                            { text: ui("Remove"), style: "destructive", onPress: () => mutation.mutate({ action: "removeExtra", index }) },
                                        ])
                                    }
                                />
                            </Guard>
                        </Card>
                    ))}
                </>
            )}
        </Screen>
    );
}
