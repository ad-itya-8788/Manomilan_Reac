import { useUiText } from "../src/core/uiText";
import { useConfig, Guard } from "../src/core/config";
import React, { useState } from "react";
import { useLocalSearchParams } from "expo-router";
import { useMutation } from "@tanstack/react-query";
import { api } from "../src/core/api";
import { Button, Card, Failure, Field, Label, Screen } from "../src/ui";
export default function Safety() {
    const ui = useUiText();
    const cfg = useConfig();

    const params = useLocalSearchParams<{
        type: string;
        profile_id?: string;
    }>();
    const type = ["report", "feedback", "deletion"].includes(params.type)
        ? params.type
        : "feedback";
    const [message, setMessage] = useState("");
    const [password, setPassword] = useState("");
    const submit = useMutation({
        mutationFn: () =>
            api("safety-requests", "POST", {
                type,
                message,
                ...(params.profile_id
                    ? { profile_id: Number(params.profile_id) }
                    : {}),
                ...(type === "deletion" ? { password } : {}),
            }),
    });
    if (!cfg.can("safety." + type))
        return (
            <Screen>
                <Label>{ui("This option is unavailable.")}</Label>
            </Screen>
        );
    return (
        <Screen
            title={
                type === "deletion"
                    ? "Request account deletion"
                    : type === "report"
                      ? "Report a concern"
                      : "Your feedback"
            }
        >
            <Label muted>
                {ui(type === "deletion"
                    ? "This submits a request for administrator review. It does not immediately erase your account."
                    : "Your message is submitted privately to the service administrator.")}
            </Label>
            {submit.isSuccess ? (
                <Card>
                    <Label size={22} bold>
                        {ui("Request #")} {submit.data.data.id} {ui("received")}</Label>
                    <Label>{ui("Status: pending administrator review.")}</Label>
                </Card>
            ) : (
                <>
                    <Field
                        label="Describe your request"
                        value={message}
                        onChangeText={setMessage}
                        multiline
                        style={{ minHeight: 140, textAlignVertical: "top" }}
                    />
                    {type === "deletion" && (
                        <Field
                            label="Confirm your password"
                            value={password}
                            onChangeText={setPassword}
                            secureTextEntry
                        />
                    )}
                    {submit.error && <Failure error={submit.error} />}
                    <Button
                        title="Submit request"
                        disabled={
                            submit.isPending ||
                            message.trim().length < 5 ||
                            (type === "deletion" && !password)
                        }
                        onPress={() => submit.mutate()}
                    />
                </>
            )}
        </Screen>
    );
}
