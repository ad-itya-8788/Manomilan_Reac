import React from "react";

import { Image } from "expo-image";
import { Program, useConfig } from "../core/config";
import { useOpenProgram } from "../ui/Programs";
import { Button, Label, Screen } from "../ui";

export const slots = ["custom", "custom2", "custom3", "custom4", "custom5"];
export function customTabs(entries: Program[]) {
    return entries
        .filter((e) => e.kind === "Pages" && e.placement === "navbar")
        .sort((a, b) => (a.order ?? 40) - (b.order ?? 40))
        .slice(0, slots.length);
}
export default function CustomScreen({ slot }: { slot: number }) {
    const { entries, can } = useConfig();

    const open = useOpenProgram();
    const page = customTabs(entries)[slot];
    if (!page || !can("index")) return null;
    return (
        <Screen tab key={page.id}>
            {!!page.description && <Label muted>{page.description}</Label>}
            {!!page.image && (
                <Image
                    source={page.image}
                    contentFit="contain"
                    style={{ width: "100%", height: 220, borderRadius: 16 }}
                />
            )}
            {!!page.body && <Label>{page.body}</Label>}
            {page.blocks?.map((id) => {
                const block = entries.find((e) => e.id === id);
                return block ? (
                    <Button
                        key={id}
                        title={block.title}
                        onPress={() => open(id)}
                    />
                ) : null;
            })}
        </Screen>
    );
}
