import { useUiText } from "../core/uiText";
import React, { useState } from "react";
import { View, Text, Pressable } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useTheme } from "./theme";

const pad = (n: number) => String(n).padStart(2, "0");
const months = [
    "January",
    "February",
    "March",
    "April",
    "May",
    "June",
    "July",
    "August",
    "September",
    "October",
    "November",
    "December",
];
export default function FormCalendar({
    value,
    minDate = "0001-01-01",
    maxDate = "9999-12-31",
    onChange,
}: {
    value?: string;
    minDate?: string;
    maxDate?: string;
    onChange: (date: string) => void;
}) {
    const ui = useUiText();
    const c = useTheme();
    const today = new Date();
    const selected =
        value ||
        [
            today.getFullYear(),
            pad(today.getMonth() + 1),
            pad(today.getDate()),
        ].join("-");
    const start =
        selected < minDate ? minDate : selected > maxDate ? maxDate : selected;
    const [year, setYear] = useState(Number(start.slice(0, 4))),
        [month, setMonth] = useState(Number(start.slice(5, 7)) - 1);
    const [mode, setMode] = useState<"days" | "months" | "years">("days");
    const [base, page] = useState(year - (year % 12));
    const y = String(year).padStart(4, "0");
    const prefix = y + "-" + pad(month + 1);
    const first = new Date(prefix + "-01T12:00:00");
    const last = new Date(first);
    last.setMonth(month + 1, 0);
    const move = (step: number) => {
        if (mode === "years") {
            page(base + step * 12);
            return;
        }
        if (mode === "months") {
            setYear(year + step);
            return;
        }
        const next = new Date(first);
        next.setMonth(month + step);
        setYear(next.getFullYear());
        setMonth(next.getMonth());
    };
    const arrow = (n: number) => {
        const before = n < 0;
        const limit = before ? minDate : maxDate;
        const bound =
            mode === "years"
                ? String(before ? base : base + 11).padStart(4, "0")
                : mode === "months"
                  ? y
                  : prefix;
        const disabled = before
            ? bound <= limit.slice(0, bound.length)
            : bound >= limit.slice(0, bound.length);
        return (
            <Pressable
                accessibilityLabel={ui(before ? "Previous period" : "Next period")}
                disabled={disabled}
                onPress={() => move(n)}
                style={() => ({
                    padding: 9,
                    opacity: disabled ? 0.35 : 1,
                })}
            >
                <Ionicons
                    name={before ? "chevron-back" : "chevron-forward"}
                    size={19}
                    color={c.brand}
                />
            </Pressable>
        );
    };
    const days = mode === "days";
    return (
        <View
            style={{
                backgroundColor: c.card,
                borderRadius: 14,
                padding: 8,
                borderWidth: 1,
                borderColor: c.line,
            }}
        >
            <View
                style={{
                    flexDirection: "row",
                    alignItems: "center",
                    justifyContent: "space-between",
                }}
            >
                {arrow(-1)}
                <Pressable
                    onPress={() =>
                        setMode(mode === "months" ? "days" : "months")
                    }
                    style={{ padding: 8 }}
                >
                    <Text style={{ color: c.brand, fontWeight: "700" }}>
                        {ui(months[month])}
                    </Text>
                </Pressable>
                <Pressable
                    onPress={() => {
                        page(year - (year % 12));
                        setMode(mode === "years" ? "days" : "years");
                    }}
                    style={{ padding: 8 }}
                >
                    <Text style={{ color: c.brand, fontWeight: "700" }}>
                        {ui(mode === "years" ? base + " - " + (base + 11) : year)}
                    </Text>
                </Pressable>
                {arrow(1)}
            </View>
            <View style={{ flexDirection: "row", flexWrap: "wrap" }}>
                {days &&
                    ["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"].map((d) => (
                        <Text
                            key={ui(d)}
                            style={{
                                width: "14.285%",
                                textAlign: "center",
                                paddingVertical: 7,
                                color: c.muted,
                            }}
                        >
                            {ui(d)}
                        </Text>
                    ))}
                {Array.from(
                    { length: days ? first.getDay() + last.getDate() : 12 },
                    (_, i) => {
                        const day = i - first.getDay() + 1;
                        if (days && day < 1)
                            return (
                                <View key={i} style={{ width: "14.285%" }} />
                            );
                        const key = days
                            ? prefix + "-" + pad(day)
                            : mode === "months"
                              ? y + "-" + pad(i + 1)
                              : String(base + i).padStart(4, "0");
                        const disabled =
                            key < minDate.slice(0, key.length) ||
                            key > maxDate.slice(0, key.length);
                        const active = days
                            ? key === value
                            : mode === "months"
                              ? i === month
                              : base + i === year;
                        return (
                            <Pressable
                                key={i}
                                accessibilityRole="button"
                                accessibilityLabel={ui(key)}
                                accessibilityState={{
                                    selected: active,
                                    disabled,
                                }}
                                disabled={disabled}
                                onPress={() => {
                                    if (days) return onChange(key);
                                    if (mode === "months") {
                                        setMonth(i);
                                        setMode("days");
                                    } else {
                                        setYear(base + i);
                                        setMode("months");
                                    }
                                }}
                                style={{
                                    width: days ? "14.285%" : "33.33%",
                                    minHeight: 40,
                                    borderRadius: 20,
                                    alignItems: "center",
                                    justifyContent: "center",
                                    opacity: disabled ? 0.28 : 1,
                                    backgroundColor: active
                                        ? c.button
                                        : undefined,
                                }}
                            >
                                <Text
                                    style={{ color: active ? "white" : c.ink }}
                                >
                                    {ui(days
                                        ? day
                                        : mode === "months"
                                          ? months[i].slice(0, 3)
                                          : base + i)}
                                </Text>
                            </Pressable>
                        );
                    },
                )}
            </View>
        </View>
    );
}
