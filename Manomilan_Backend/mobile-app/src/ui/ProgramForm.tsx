import { useUiText } from "../core/uiText";
import React from "react";
import {
    View,
    Platform,
    Alert,
    Text,
    TextInput,
    Pressable,
    Animated,
    ActivityIndicator,
    Keyboard,
} from "react-native";
import DateTimePicker from "@react-native-community/datetimepicker";
import * as Documents from "expo-document-picker";
import * as Photos from "expo-image-picker";
import { Program, ProgramField, useConfig } from "../core/config";
import { api } from "../core/api";
import { Button, Label, Field, useTheme } from "./index";

import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import FormCalendar from "./FormCalendar";
import { fonts } from "./theme";
type Icon = keyof typeof Ionicons.glyphMap;
const icons: Record<string, Icon> = {
    mobile: "call-outline",
    email: "mail-outline",
    number: "calculator-outline",
    textarea: "document-text-outline",
    address: "location-outline",
    text: "pencil-outline",
};
export function validation(f: ProgramField, v: any) {
    const empty =
        v == null ||
        v === false ||
        (typeof v === "string" && !v.trim()) ||
        (Array.isArray(v) && !v.length);
    if (["heading", "information", "payment"].includes(f.type)) return "";
    if (empty) return f.required ? "This field is required." : "";
    if (["photo","document"].includes(f.type) && v.size > (f.maxMB ?? 5) * 1024 * 1024)
        return "Choose a file up to " + (f.maxMB ?? 5) + " MB.";
    if (f.type === "email" && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v))
        return "Enter a valid email address.";
    if (f.type === "mobile" && !/^\+?[0-9]{8,15}$/.test(v))
        return "Enter 8 to 15 digits.";
    if (f.type === "number" && !Number.isFinite(Number(v)))
        return "Enter a valid number.";
    if (
        f.type === "date" &&
        ((f.minDate && v < f.minDate) || (f.maxDate && v > f.maxDate))
    )
        return "Choose an available date.";
    if (["number", "text", "textarea", "address", "multi"].includes(f.type)) {
        const amount = f.type === "number" ? Number(v) : v.length;
        const unit =
            f.type === "number"
                ? ""
                : f.type === "multi"
                  ? " selections"
                  : " characters";
        if (f.min != null && amount < f.min)
            return "Minimum " + f.min + unit + ".";
        if (f.max != null && amount > f.max)
            return "Maximum " + f.max + unit + ".";
    }
    return "";
}
function Control({
    f,
    value,
    change,
    error,
}: {
    f: ProgramField;
    value: any;
    change: (value: any) => void;
    error?: string;
}) {
    const ui = useUiText();
    const [show, pick] = React.useState(false),
        [touched, touch] = React.useState(false);
    const c = useTheme(),
        focus = React.useRef(new Animated.Value(0)).current;
    const message = error || (touched && validation(f, value));
    const animate = (toValue: number) =>
        Animated.timing(focus, {
            toValue,
            duration: 160,
            useNativeDriver: false,
        }).start();
    const type = f.type,
        multi = type === "multi",
        date = type === "date",
        multiline = ["textarea", "address"].includes(type);
    const options = (f.options || "")
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean);
    const borderColor = message ? "#ce2644" : show ? c.brand : c.line;
    const box = {
        borderRadius: 13,
        borderColor,
        borderWidth: 1,
        backgroundColor: c.card,
        flexDirection: "row" as const,
        alignItems: "center" as const,
        paddingHorizontal: 13,
        minHeight: 48,
        gap: 10,
    };
    const button = (
        title: string,
        icon: Icon,
        onPress: () => void,
        active = false,
    ) => (
        <Pressable
            key={title}
            accessibilityRole="button"
            accessibilityState={{ selected: active }}
            onPress={onPress}
            style={[
                box,
                active && { borderColor: c.brand, backgroundColor: c.pink },
            ]}
        >
            <Text
                style={{
                    flex: 1,
                    color: c.ink,
                    fontFamily: c.systemFont ? undefined : fonts.body,
                    fontSize: 14,
                    paddingVertical: 8,
                }}
            >
                {ui(title)}
            </Text>
            <Ionicons name={icon} size={20} color={c.brand} />
        </Pressable>
    );
    if (["heading", "information", "payment"].includes(type))
        return (
            <Label
                bold={type === "heading"}
                size={type === "heading" ? 17 : 14}
            >
                {ui(f.label)}
            </Label>
        );
    const label = (
        <Text
            style={{
                fontFamily: c.systemFont ? undefined : fonts.bold,
                fontWeight: c.systemFont ? "600" : undefined,
                fontSize: 14,
                color: c.ink,
            }}
        >
            {ui(f.label)}
            {f.required && <Text style={{ color: "#ce1646" }}> *</Text>}
        </Text>
    );
    const toggle = () => {
        Keyboard.dismiss();
        pick(!show);
    };
    const select = (v: any) => {
        change(v);
        pick(false);
        touch(true);
    };
    const pad = (n: number) => String(n).padStart(2, "0");
    function input() {
        if (type === "checkbox" || type === "consent")
            return (
                <Pressable
                    accessibilityRole="checkbox"
                    accessibilityState={{ checked: !!value }}
                    style={box}
                    onPress={() => select(!value)}
                >
                    <Ionicons
                        name={value ? "checkbox" : "square-outline"}
                        size={22}
                        color={c.brand}
                    />
                    <View style={{ flex: 1 }}>{label}</View>
                </Pressable>
            );
        if (type === "rating")
            return (
                <View style={[box, { justifyContent: "space-around" }]}>
                    {[1, 2, 3, 4, 5].map((n) => (
                        <Pressable
                            key={n}
                            accessibilityLabel={ui(n + " stars")}
                            accessibilityRole="button"
                            onPress={() => select(String(n))}
                        >
                            <Ionicons
                                name={
                                    Number(value) >= n ? "star" : "star-outline"
                                }
                                size={26}
                                color={c.brand}
                            />
                        </Pressable>
                    ))}
                </View>
            );
        if (["multi", "radio", "dropdown"].includes(type))
            return (
                <>
                    {type === "dropdown" &&
                        button(
                            value || f.placeholder || "Choose",
                            "chevron-down",
                            toggle,
                        )}
                    {(show || type !== "dropdown") &&
                        options.map((opt) => {
                            const active = multi
                                ? value?.includes(opt)
                                : value === opt;
                            return button(
                                opt,
                                multi
                                    ? active
                                        ? "checkbox"
                                        : "square-outline"
                                    : active
                                      ? "radio-button-on"
                                      : "radio-button-off",
                                () =>
                                    select(
                                        multi
                                            ? active
                                                ? value.filter(
                                                      (v: string) => v !== opt,
                                                  )
                                                : [...(value || []), opt]
                                            : opt,
                                    ),
                                active,
                            );
                        })}
                </>
            );
        if (type === "photo" || type === "document")
            return button(
                value?.name ||
                    f.placeholder ||
                    (type === "photo" ? "Choose image" : "Choose PDF"),
                type === "photo" ? "image-outline" : "cloud-upload-outline",
                async () => {
                    try {
                        if (f.type === "photo") {
                            const r = await Photos.launchImageLibraryAsync({
                                mediaTypes: ["images"],
                                quality: 0.8,
                            });
                            if (!r.canceled) {
                                const a = r.assets[0];
                                change({
                                    uri: a.uri, size:a.fileSize,
                                    type: a.mimeType || "image/jpeg",
                                    name: a.fileName || "photo.jpg",
                                });
                            }
                        } else {
                            const r = await Documents.getDocumentAsync({
                                type: "application/pdf",
                                copyToCacheDirectory: true,
                            });
                            if (!r.canceled)
                                change({
                                    uri: r.assets[0].uri, size:r.assets[0].size,
                                    type: "application/pdf",
                                    name: r.assets[0].name,
                                });
                        }
                    } catch {
                        Alert.alert(ui("Unable to select a file."));
                    }
                },
            );
        if (date || type === "time")
            return (
                <>
                    {button(
                        value
                            ? date
                                ? value.split("-").reverse().join("/")
                                : value
                            : f.placeholder || (date ? "DD/MM/YYYY" : "HH:MM"),
                        date ? "calendar-outline" : "time-outline",
                        toggle,
                    )}
                    {show &&
                        (date ? (
                            <FormCalendar
                                value={value}
                                minDate={f.minDate || undefined}
                                maxDate={f.maxDate || undefined}
                                onChange={select}
                            />
                        ) : (
                            <>
                                <DateTimePicker
                                    mode="time"
                                    accentColor={c.brand}
                                    value={
                                        value
                                            ? new Date(
                                                  "2000-01-01T" + value + ":00",
                                              )
                                            : new Date()
                                    }
                                    onChange={(event, d) => {
                                        if (Platform.OS !== "ios") pick(false);
                                        if (d && event.type !== "dismissed")
                                            change(
                                                pad(d.getHours()) +
                                                    ":" +
                                                    pad(d.getMinutes()),
                                            );
                                    }}
                                />
                                {Platform.OS === "ios" &&
                                    button("Done", "checkmark", toggle)}
                            </>
                        ))}
                </>
            );
        return (
            <Animated.View
                style={[
                    box,
                    {
                        borderColor: message
                            ? borderColor
                            : focus.interpolate({
                                  inputRange: [0, 1],
                                  outputRange: [c.line, c.brand],
                              }),
                    },
                ]}
            >
                <Ionicons
                    name={icons[type] || "pencil-outline"}
                    color={c.brand}
                    size={18}
                />
                <TextInput
                    accessibilityLabel={ui(f.label)}
                    style={{
                        flex: 1,
                        color: c.ink,
                        fontFamily: c.systemFont ? undefined : fonts.body,
                        fontSize: 14,
                        minHeight: multiline ? 94 : 46,
                        paddingVertical: 10,
                        textAlignVertical: multiline ? "top" : "center",
                    }}
                    onFocus={() => animate(1)}
                    onBlur={() => {
                        animate(0);
                        touch(true);
                    }}
                    autoCapitalize={type === "email" ? "none" : "sentences"}
                    placeholderTextColor={c.muted}
                    placeholder={ui(f.placeholder || f.label)}
                    value={String(value ?? "")}
                    onChangeText={change}
                    multiline={multiline}
                    keyboardType={
                        type === "mobile"
                            ? "phone-pad"
                            : type === "number"
                              ? "decimal-pad"
                              : type === "email"
                                ? "email-address"
                                : "default"
                    }
                />
            </Animated.View>
        );
    }
    return (
        <View style={{ gap: 6 }}>
            {!["checkbox", "consent"].includes(type) && label}
            {input()}
            {!!message && (
                <Text accessibilityRole="alert" style={{ color: "#c81f41" }}>
                    {ui(message)}
                </Text>
            )}
        </View>
    );
}
function SubmitButton({
    title,
    busy,
    disabled,
    onPress,
}: {
    title: string;
    busy: boolean;
    disabled: boolean;
    onPress: () => void;
}) {
    const ui = useUiText();
    const c = useTheme();
    return (
        <Pressable
            accessibilityRole="button"
            accessibilityLabel={ui(title)}
            accessibilityState={{ disabled, busy }}
            disabled={disabled}
            onPress={onPress}
            style={({ pressed }) => ({
                opacity: disabled || pressed ? 0.65 : 1,
            })}
        >
            <LinearGradient
                colors={[c.button, "#580025"]}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={{
                    flexDirection: "row",
                    alignItems: "center",
                    justifyContent: "center",
                    gap: 9,
                    padding: 13,
                    borderRadius: 28,
                }}
            >
                {busy ? (
                    <ActivityIndicator color="white" />
                ) : (
                    <Ionicons
                        name="paper-plane-outline"
                        size={19}
                        color="white"
                    />
                )}
                <Text
                    style={{
                        fontFamily: c.systemFont ? undefined : fonts.bold,
                        fontWeight: c.systemFont ? "600" : undefined,
                        fontSize: 16,
                        color: "white",
                        flexShrink: 1,
                    }}
                >
                    {ui(title)}
                </Text>
            </LinearGradient>
        </Pressable>
    );
}
export default function ProgramForm({
    entry: e,
    onSubmitted,
}: {
    entry: Program;
    onSubmitted: (result: {
        id: number;
        status: string;
        message: string;
    }) => void;
}) {
    const ui = useUiText();
    const { refresh } = useConfig();
    const c = useTheme(),
        sending = React.useRef(false);
    const [errors, mark] = React.useState<Record<string, string>>({});
    const [failure, fail] = React.useState("");
    const [values, set] = React.useState<Record<string, any>>(() =>
        Object.fromEntries(
            e.fields.map((f) => [
                f.id,
                f.type === "multi"
                    ? f.default?.split(",") || []
                    : ["consent", "checkbox", "photo", "document"].includes(
                            f.type,
                        )
                      ? undefined
                      : f.default || undefined,
            ]),
        ),
    );
    const [step, jump] = React.useState(0),
        [terms, agree] = React.useState(false),
        [reference, ref] = React.useState(""),
        [busy, wait] = React.useState(false);
    const visible: ProgramField[] = [];
    for (const f of e.fields)
        if (
            f.visible !== false &&
            (!f.when ||
                (visible.some((x) => x.id === f.when) &&
                    [values[f.when]].flat().map(String).includes(f.equals!)))
        )
            visible.push(f);
    const steps = [...new Set(visible.map((f) => f.step || 1))],
        index = Math.min(step, Math.max(0, steps.length - 1));
    const response = e.response;
    if (
        (response &&
            (!e.editable ||
                response.verified_at ||
                response.status === "approved")) ||
        !e.open
    )
        return (
            <Label>
                {response
                    ? ui("Registration #") + " " +
                      response.id +
                      " · " +
                      ui(response.status) +
                      "\n" +
                      (response.remarks || e.success || "")
                    : ui("Registration is closed.")}
            </Label>
        );
    function valid(all = false) {
        const invalid = visible.filter(
            (f) =>
                (all || (f.step || 1) === steps[index]) &&
                validation(f, values[f.id]),
        );
        mark(
            Object.fromEntries(
                invalid.map((f) => [f.id, validation(f, values[f.id])]),
            ),
        );
        if (invalid.length) jump(steps.indexOf(invalid[0].step || 1));
        return !invalid.length;
    }
    async function submit() {
        if (sending.current || !valid(true)) return;
        Keyboard.dismiss();
        fail("");
        const form = new FormData(),
            answers: Record<string, unknown> = {};
        for (const f of visible) {
            const v = values[f.id];
            if (
                v === undefined ||
                v === "" ||
                ["payment", "heading", "information"].includes(f.type)
            )
                continue;
            if (["photo", "document"].includes(f.type)) form.append(f.id, v);
            else answers[f.id] = v;
        }
        form.append("answers", JSON.stringify(answers));
        form.append("fingerprint", e.fingerprint);
        if (terms) form.append("terms", "1");
        if (e.amount) form.append("reference", reference);
        sending.current = true;
        wait(true);
        try {
            const r = await api("programs/" + e.id + "/submit", "POST", form);
            const done =
                e.kind === "Forms" && r.data.status !== "payment pending";
            refresh?.(done ? e.id : undefined);
            onSubmitted(r.data);
        } catch (err: any) {
            fail(err.message);
            if (err.fields)
                mark(
                    Object.fromEntries(
                        Object.entries(err.fields).map(([k, v]) => [
                            k,
                            Array.isArray(v) ? v[0] : String(v),
                        ]),
                    ),
                );
        } finally {
            sending.current = false;
            wait(false);
        }
    }
    return (
        <View
            style={{
                gap: 15,
                borderRadius: 20,
                padding: 15,
                borderWidth: 1,
                borderColor: c.line,
                backgroundColor: c.card,
            }}
        >
            {response && (
                <Label>
                    #{response.id} · {ui(response.status)} {response.remarks} {ui("· Submitting again replaces your answers.")}</Label>
            )}
            {steps.length > 1 && (
                <Label>
                    {ui("Step")} {index + 1} {ui("of")} {steps.length}
                </Label>
            )}
            {visible
                .filter((f) => (f.step || 1) === steps[index])
                .map((f) => (
                    <Control
                        key={f.id}
                        f={f}
                        value={values[f.id]}
                        error={errors[f.id]}
                        change={(v) => {
                            mark((old) => ({ ...old, [f.id]: "" }));
                            set({ ...values, [f.id]: v });
                        }}
                    />
                ))}
            {index > 0 && (
                <Button
                    secondary
                    title="Previous"
                    onPress={() => jump(index - 1)}
                />
            )}
            {index < steps.length - 1 ? (
                <Button
                    title="Next"
                    onPress={() => {
                        if (valid()) jump(index + 1);
                    }}
                />
            ) : (
                <>
                    {!!e.amount && e.gateway !== "razorpay" && (
                        <Field
                            label="Bank transaction reference"
                            value={reference}
                            onChangeText={ref}
                        />
                    )}
                    {!!e.terms && (
                        <>
                            <Label>{e.terms}</Label>
                            <Button
                                secondary={!terms}
                                title={terms ? "Agreed" : "Agree to terms"}
                                onPress={() => agree(!terms)}
                            />
                        </>
                    )}
                    {!!failure && (
                        <Text
                            accessibilityRole="alert"
                            style={{ color: "#c81f41" }}
                        >
                            {ui(failure)}
                        </Text>
                    )}
                    <SubmitButton
                        busy={busy}
                        title={
                            e.submitLabel ||
                            (!e.link && e.button) ||
                            (e.poll ? "Vote" : "Submit")
                        }
                        disabled={
                            busy ||
                            (!!e.poll && !values[e.fields[0].id]) ||
                            (!!e.terms && !terms)
                        }
                        onPress={submit}
                    />
                </>
            )}
        </View>
    );
}
