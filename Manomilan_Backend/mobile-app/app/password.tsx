import { useUiText } from "../src/core/uiText";
import React, { useState } from "react";
import { useMutation } from "@tanstack/react-query";

import { useSession } from "../src/core/session";
import { request } from "../src/core/api";
import { Button, Failure, Field, Label, Screen } from "../src/ui";
export default function Password() {
    const ui = useUiText();
    const [current, setCurrent] = useState("");
    const [password, setPassword] = useState("");
    const [confirm, setConfirm] = useState("");
    const { passwordChangeRequired, completePasswordChange, signOut } =
        useSession();
    const logout = useMutation({ mutationFn: signOut });
    const mutation = useMutation({
        mutationFn: async () => {
            await request("v1/mobile/change-password", "PUT", {
                current_password: current,
                new_password: password,
                new_password_confirmation: confirm,
            });
            await completePasswordChange();
        },
        onSuccess: () => {
            setCurrent("");
            setPassword("");
            setConfirm("");
        },
    });
    return (
        <Screen>
            {passwordChangeRequired && (
                <Label>
                    {ui("Your account requires a new password before you can view matches or use your profile. Set your own password below to continue.")}</Label>
            )}
            {!passwordChangeRequired && (
                <Field
                    label="Current password"
                    secureTextEntry
                    value={current}
                    onChangeText={setCurrent}
                />
            )}
            <Field
                label="New password (6+ characters)"
                secureTextEntry
                value={password}
                onChangeText={setPassword}
            />
            <Field
                label="Confirm new password"
                secureTextEntry
                value={confirm}
                onChangeText={setConfirm}
            />
            {mutation.error && <Failure error={mutation.error} />}
            {mutation.isSuccess && (
                <Label>{ui("Password changed successfully.")}</Label>
            )}
            <Button
                title={
                    passwordChangeRequired
                        ? "Set password and continue"
                        : "Change password"
                }
                disabled={
                    mutation.isPending ||
                    logout.isPending ||
                    password.length < 6 ||
                    password !== confirm ||
                    (!passwordChangeRequired && !current)
                }
                onPress={() => mutation.mutate()}
            />
            {passwordChangeRequired && (
                <Button
                    title="Logout"
                    secondary
                    disabled={logout.isPending || mutation.isPending}
                    onPress={() => logout.mutate()}
                />
            )}
            {logout.error && <Failure error={logout.error} />}
        </Screen>
    );
}
