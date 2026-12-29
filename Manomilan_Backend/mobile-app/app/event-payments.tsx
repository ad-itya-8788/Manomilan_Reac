import { useUiText } from "../src/core/uiText";
import React, { useState } from "react";
import { View, Pressable, Modal, Linking, Text, Platform } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { WebView } from "react-native-webview";
import { Ionicons } from "@expo/vector-icons";
import { useQuery } from "@tanstack/react-query";
import { api, request } from "../src/core/api";
import {
    Card,
    Empty,
    Failure,
    Label,
    Screen,
    Skeleton,
    Button,
    useTheme,
} from "../src/ui";
import {
    Registration,
    available,
    money,
    date,
} from "../src/features/payments/receipt";
import { prepare, saveReceipt } from "../src/features/payments/download";
import { fonts } from "../src/ui/theme";

function Detail({
    label,
    value,
    icon,
}: {
    label: string;
    value: string;
    icon: keyof typeof Ionicons.glyphMap;
}) {
    const ui = useUiText();
    const c = useTheme();
    return (
        <View
            style={{ flexDirection: "row", gap: 7, flex: 1, minWidth: "45%" }}
        >
            <Ionicons name={icon} color={c.brand} size={17} />
            <View style={{ flex: 1 }}>
                <Label muted size={11}>
                    {ui(label)}
                </Label>
                <Label bold size={12}>
                    {value}
                </Label>
            </View>
        </View>
    );
}
function ReceiptCard({ r }: { r: Registration }) {
    const ui = useUiText();
    const c = useTheme();
    const [preview, show] = useState(""),
        [busy, setBusy] = useState(false),
        [info, message] = useState("");
    const lock = React.useRef(false);
    const ready = available(r);
    const act = async (view: boolean) => {
        if (lock.current || !ready) return;
        lock.current = true;
        setBusy(true);
        message("");
        try {
            const html = await prepare(r);
            if (view) show(html);
            else message(await saveReceipt(r, html));
        } catch (err) {
            message(
                /cancel|dismiss/i.test(String(err))
                    ? ""
                    : "Could not prepare the receipt. Please try again.",
            );
        } finally {
            lock.current = false;
            setBusy(false);
        }
    };
    const download = (
        <Button
            title={busy ? "Preparing..." : "Download Receipt PDF"}
            disabled={busy}
            onPress={() => void act(false)}
        />
    );
    return (
        <Card>
            <View
                style={{ flexDirection: "row", alignItems: "center", gap: 8 }}
            >
                <Ionicons name="receipt-outline" size={26} color={c.brand} />
                <View style={{ flex: 1 }}>
                    <Label size={16} bold>
                        {r.event_name}
                    </Label>
                    <Label muted size={11}>
                        {ui("Registration ID:")} {r.registration_id}
                    </Label>
                </View>
                <Text
                    style={{
                        fontSize: 11,
                        fontFamily: c.systemFont ? undefined : fonts.bold,
                        fontWeight: c.systemFont ? "600" : undefined,
                        color: ready ? "#126336" : "#864713",
                        backgroundColor: ready ? "#e1f7ec" : "#fff1d8",
                        padding: 7,
                        borderRadius: 12,
                    }}
                >
                    {ui(ready ? "Paid" : "Payment pending")}
                </Text>
            </View>
            <View
                style={{
                    flexDirection: "row",
                    flexWrap: "wrap",
                    gap: 13,
                    marginVertical: 7,
                }}
            >
                <Detail
                    label="Registered on"
                    value={date(r.registered_at)}
                    icon="calendar-outline"
                />
                <Detail
                    label="Event date"
                    value={date(r.event_start_date)}
                    icon="time-outline"
                />
                <Detail
                    label="Venue"
                    value={r.venue || "Not available"}
                    icon="location-outline"
                />
                <Detail
                    label="Booklet"
                    value={r.booklet_required ? "Requested" : "Not requested"}
                    icon="book-outline"
                />
                <Detail
                    label="Registration fee"
                    value={money(r.registration_fee, r.currency)}
                    icon="cash-outline"
                />
                <Detail
                    label="Booklet fee"
                    value={
                        r.booklet_required
                            ? money(r.booklet_fee, r.currency)
                            : "Not included"
                    }
                    icon="book-outline"
                />
            </View>
            <View
                style={{
                    backgroundColor: c.pink,
                    padding: 12,
                    borderRadius: 12,
                    flexDirection: "row",
                    justifyContent: "space-between",
                    flexWrap: "wrap",
                }}
            >
                <Label bold>{ui("Total amount")}</Label>
                <Label bold>{money(r.amount, r.currency)}</Label>
            </View>
            {ready ? (
                <>
                    <Button
                        secondary
                        title="View Receipt"
                        disabled={busy}
                        onPress={() => void act(true)}
                    />
                    {download}
                    {!!preview && (
                        <Modal
                            visible
                            animationType="slide"
                            onRequestClose={() => show("")}
                        >
                            <SafeAreaView
                                style={{
                                    flex: 1,
                                    backgroundColor: c.card,
                                    padding: 14,
                                    gap: 12,
                                }}
                            >
                                <View
                                    style={{
                                        flexDirection: "row",
                                        justifyContent: "space-between",
                                        alignItems: "center",
                                    }}
                                >
                                    <Label bold size={17}>
                                        {ui("Payment Receipt")}</Label>
                                    <Pressable
                                        accessibilityLabel={ui("Close receipt")}
                                        hitSlop={10}
                                        onPress={() => show("")}
                                    >
                                        <Ionicons
                                            name="close"
                                            color={c.brand}
                                            size={26}
                                        />
                                    </Pressable>
                                </View>
                                <WebView
                                    source={{ html: preview }}
                                    originWhitelist={["*"]}
                                    javaScriptEnabled={false}
                                    allowFileAccess={false}
                                    scalesPageToFit
                                />
                                {!!info && <Label>{ui(info)}</Label>}
                                {Platform.OS === "ios" && (
                                    <Label muted>
                                        {ui("Choose Save to Files in the share sheet.")}</Label>
                                )}
                                {download}
                            </SafeAreaView>
                        </Modal>
                    )}
                </>
            ) : (
                <Label muted>
                    {ui(r.payment_submitted
                        ? "Payment submitted. Receipt pending verification."
                        : "Receipt not available yet.")}
                </Label>
            )}
            {!!info && !preview && <Label>{ui(info)}</Label>}
        </Card>
    );
}
const tabs = ["All", "Paid", "Pending"] as const;
export default function EventPayments() {
    const ui = useUiText();
    const c = useTheme();
    const [tab, select] = useState<(typeof tabs)[number]>("All");
    const query = useQuery({
        queryKey: ["event-payments"],
        queryFn: ({ signal }) =>
            api<{ data: { registrations: Registration[] } }>(
                "event-payments",
                "GET",
                undefined,
                signal,
            ),
        refetchInterval: 60000,
    });
    const campaigns = useQuery({
        queryKey: ["active-melava"],
        queryFn: ({ signal }) =>
            request<{ data: { id: number }[] }>(
                "melava-campaigns/active",
                "GET",
                undefined,
                signal,
            ),
        staleTime: 60000,
    });
    const campaign = campaigns.data?.data?.[0]?.id;
    const base = process.env.EXPO_PUBLIC_API_URL?.replace(/\/api\/?$/, "");
    const [linkError, setError] = useState(false);
    const all = query.data?.data.registrations ?? [];
    const records = all.filter(
        (r) => tab === "All" || available(r) === (tab === "Paid"),
    );
    return (
        <Screen>
            <Label muted>
                {ui("View registered Melava events and download your payment receipts.")}</Label>
            {!!campaign && !!base && (
                <Button
                    secondary
                    title="Apply for Melava"
                    onPress={() => {
                        setError(false);
                        void Linking.openURL(
                            base + "/melava-registration?campaign=" + campaign,
                        ).catch(() => setError(true));
                    }}
                />
            )}
            {linkError && <Label>{ui("Unable to open registration.")}</Label>}
            <View
                style={{
                    flexDirection: "row",
                    backgroundColor: c.pink,
                    padding: 4,
                    borderRadius: 13,
                }}
            >
                {tabs.map((t) => (
                    <Pressable
                        accessibilityRole="tab"
                        accessibilityState={{ selected: tab === t }}
                        key={t}
                        onPress={() => select(t)}
                        style={{
                            flex: 1,
                            alignItems: "center",
                            paddingVertical: 10,
                            borderRadius: 10,
                            backgroundColor:
                                tab === t ? c.button : "transparent",
                        }}
                    >
                        <Text
                            style={{
                                fontFamily: c.systemFont
                                    ? undefined
                                    : fonts.bold,
                                fontWeight: c.systemFont ? "600" : undefined,
                                color: tab === t ? "white" : c.ink,
                                fontSize: 13,
                            }}
                        >
                            {ui(t)}
                        </Text>
                    </Pressable>
                ))}
            </View>
            {query.isPending ? (
                <Skeleton />
            ) : query.error ? (
                <Failure
                    error={query.error}
                    retry={() => void query.refetch()}
                />
            ) : records.length ? (
                records.map((r) => <ReceiptCard key={r.id} r={r} />)
            ) : (
                <Empty
                    title="No event registrations"
                    message={
                        tab === "All"
                            ? "Your existing Melava registrations and their payment status appear here."
                            : "No registrations match this filter."
                    }
                />
            )}
        </Screen>
    );
}
