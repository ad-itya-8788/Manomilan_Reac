import { useUiText } from "../../src/core/uiText";
import React from "react";
import { router } from "expo-router";
import { useConfig } from "../../src/core/config";
import { Button } from "../../src/ui";
import { LinearGradient } from "expo-linear-gradient";
import { ScrollView, View } from "react-native";

import { SafeAreaView } from "react-native-safe-area-context";
import { useQuery, useMutation } from "@tanstack/react-query";
import { api, ApiError } from "../../src/core/api";
import { useSession } from "../../src/core/session";
import { Failure, Label } from "../../src/ui";
import { ProgramFeed } from "../../src/ui/Programs";
import { useHomeColors } from "../../src/features/home/Home";
import {
    ProfileSkeleton,
    UserProfileCard,
    ProfileActionGrid,
    LogoutButton,
    useProfileMotion,
    type OwnProfile,
} from "../../src/features/profile/ProfileOverview";

export default function Profile() {
    const ui = useUiText();
    const cfg = useConfig();
    const motion = useProfileMotion(),
        c = useHomeColors();
    const { signOut } = useSession();
    const logout = useMutation({ mutationFn: signOut });
    const query = useQuery({
        queryKey: ["profile"],
        queryFn: ({ signal }) =>
            api<{
                data: { profile: OwnProfile | null; user: { name: string } };
            }>("profile", "GET", undefined, signal),
    });
    const data = query.data?.data;
    return (
        <SafeAreaView
            edges={["left", "right"]}
            style={{ flex: 1, backgroundColor: c.bg }}
        >
            <LinearGradient
                pointerEvents="none"
                colors={["#50052C", "#920044", c.pink, c.bg]}
                locations={[0, 0.29, 0.67, 1]}
                style={{
                    position: "absolute",
                    top: -58,
                    left: 0,
                    right: 0,
                    height: 240,
                }}
            />
            <ScrollView showsVerticalScrollIndicator={false}>
                <View
                    style={{
                        maxWidth: 720,
                        width: "100%",
                        alignSelf: "center",
                        paddingHorizontal: 9,
                        paddingTop: 12,
                        paddingBottom: 24,
                        gap: 12,
                    }}
                >
                    {query.isPending ? (
                        <ProfileSkeleton />
                    ) : data ? (
                        <UserProfileCard
                            motion={motion}
                            profile={data.profile}
                            name={data.user?.name}
                        />
                    ) : null}
                    {query.error && (
                        <Failure
                            error={query.error}
                            retry={() => void query.refetch()}
                        />
                    )}
                    <ProgramFeed area="profile" />
                    <ProfileActionGrid
                        motion={motion}
                        exists={!!data?.profile}
                    />
                    {(query.error as ApiError)?.passwordRequired && (
                        <Label>
                            {ui("Change your initial password to unlock your account.")}</Label>
                    )}
                    {cfg.nav("settings") && (
                        <Button
                            secondary
                            title={cfg.items.settings.label || "Settings"}
                            onPress={() => router.navigate("/settings")}
                        />
                    )}
                    <LogoutButton
                        busy={logout.isPending}
                        onLogout={() => logout.mutate()}
                    />
                    {logout.error && <Failure error={logout.error} />}
                </View>
            </ScrollView>
        </SafeAreaView>
    );
}
