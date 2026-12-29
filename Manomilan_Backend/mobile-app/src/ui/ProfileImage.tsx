import { useUiText } from "../core/uiText";
import React, { useState } from "react";
import { Image, ImageProps } from "expo-image";
import { View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useTheme } from "./index";

type Props = Omit<ImageProps, "source"> & { source: { uri: string } };

export default function ProfileImage(props: Props) {
    return <Photo key={props.source.uri} {...props} />;
}

function Photo({ source, style, ...props }: Props) {
    const ui = useUiText();
    const c = useTheme();
    const [attempt, setAttempt] = useState(0);
    const root = process.env.EXPO_PUBLIC_API_URL?.replace(/\/api\/?$/, "");
    // Legacy profiles may use either public/uploads or the Laravel storage link.
    const paths =
        root && source.uri.startsWith(root + "/uploads/")
            ? [root + "/storage" + source.uri.slice(root.length), source.uri]
            : [source.uri];
    if (root && source.uri.startsWith(root + "/uploads/profile_photos/")) {
        paths.splice(
            1,
            0,
            root +
                "/storage/" +
                source.uri.slice(root.length + "/uploads/".length),
        );
    }
    const uri = paths[attempt];
    if (!uri)
        return (
            <View
                accessible
                accessibilityLabel={ui("Photo unavailable")}
                style={[
                    style,
                    {
                        backgroundColor: c.line,
                        alignItems: "center",
                        justifyContent: "center",
                    },
                ]}
            >
                <Ionicons name="person-outline" size={36} color={c.muted} />
            </View>
        );
    return (
        <Image
            {...props}
            key={uri}
            source={{ uri }}
            style={style}
            onError={() => setAttempt(attempt + 1)}
        />
    );
}
