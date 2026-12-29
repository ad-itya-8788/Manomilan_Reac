import { useUiText } from "../core/uiText";
import React from "react";
import { Alert } from "react-native";
import * as Picker from "expo-image-picker";
import { VideoView, useVideoPlayer } from "expo-video";
import { useQuery, useMutation } from "@tanstack/react-query";
import { api, introductionSource } from "../core/api";
import { Guard } from "../core/config";
import { Button, Card, Label, Failure } from "./index";

function Preview() {
    const player = useVideoPlayer(introductionSource());
    return (
        <VideoView
            player={player}
            contentFit="contain"
            nativeControls
            style={{ width: "100%", height: 210 }}
        />
    );
}

export default function IntroductionVideo() {
    const ui = useUiText();
    const path = "profile/introduction";
    const query = useQuery({
        queryKey: ["profile", "introduction"],
        queryFn: () => api(path),
    });
    const [preview, show] = React.useState(false);
    const mutation = useMutation({
        mutationFn: async (action: "upload" | "delete") => {
            if (action === "delete") return api(path, "DELETE");
            const result = await Picker.launchImageLibraryAsync({
                mediaTypes: ["videos"],
            });
            if (result.canceled) return;
            const asset = result.assets[0];
            if ((asset.fileSize || 0) > 30 * 1024 * 1024)
                throw new Error("Choose a video up to 30 MB.");
            const body = new FormData();
            body.append("video", {
                uri: asset.uri,
                type: asset.mimeType || "video/mp4",
                name: asset.fileName || "intro.mp4",
            } as any);
            return api(path, "POST", body);
        },
        onSuccess: async (result) => {
            if (result) {
                show(false);
                await query.refetch();
            }
        },
    });
    const exists = query.data?.data.available;
    return (
        <Card>
            <Label>{ui("Introduction video")}</Label>
            <Label muted>
                {ui("Private preview - MP4, MOV, WebM, M4V, 3GP, AVI, MKV, MPEG or OGV - Up to 30 MB")}</Label>
            {exists && preview && <Preview />}
            {exists && (
                <Button
                    secondary
                    title={preview ? "Close preview" : "Preview video"}
                    onPress={() => show(!preview)}
                />
            )}
            {!query.isPending && !query.error && (
                <Guard access="photos.upload">
                    <Button
                        title={
                            mutation.isPending &&
                            mutation.variables === "upload"
                                ? "Adding video..."
                                : exists
                                  ? "Replace introduction video"
                                  : "Add introduction video"
                        }
                        disabled={mutation.isPending}
                        dim={mutation.variables === "upload"}
                        onPress={() => mutation.mutate("upload")}
                    />
                </Guard>
            )}
            {exists && (
                <Guard access="photos.delete">
                    <Button
                        secondary
                        title="Remove video"
                        disabled={mutation.isPending}
                        dim={mutation.variables === "delete"}
                        onPress={() =>
                            Alert.alert(
                                ui("Remove introduction video?"),
                                ui("This cannot be undone."),
                                [
                                    { text: ui("Cancel") },
                                    {
                                        text: ui("Remove"),
                                        style: "destructive",
                                        onPress: () =>
                                            mutation.mutate("delete"),
                                    },
                                ],
                            )
                        }
                    />
                </Guard>
            )}
            {(query.error || mutation.error) && (
                <Failure error={query.error || mutation.error} />
            )}
        </Card>
    );
}
