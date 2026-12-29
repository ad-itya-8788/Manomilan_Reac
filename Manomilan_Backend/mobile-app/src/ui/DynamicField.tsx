import { useUiText } from "../core/uiText";
import React, { useMemo, useState } from "react";
import {
    Modal,
    Pressable,
    FlatList,
    KeyboardAvoidingView,
    Platform,
    Keyboard,
    Text,
    TextInput,
    type TextInputProps,
    View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { useConfig } from "../core/config";
import { Label } from "./index";
import { fonts, useTheme } from "./theme";
import DateTimePicker from "@react-native-community/datetimepicker";
import FormCalendar from "./FormCalendar";
import { profileChoices, profileSuggestions } from "../features/profile/fields";

type DynamicFieldProps = TextInputProps & {
    label: string;
    error?: string;
    access: string;
    suggestedOptions?: string[];
    choices?: string[];
    retryOptions?: () => unknown;
    optionHint?: string;
    required?: boolean;
    datePicker?: boolean;
    colorOverride?: Partial<
        Pick<
            ReturnType<typeof useTheme>,
            "card" | "brand" | "line" | "ink" | "muted" | "button"
        >
    >;
};

const pad = (value: number) => String(value).padStart(2, "0");

function displayDate(value: string) {
    const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(value);
    return match ? `${match[3]}/${match[2]}/${match[1]}` : value;
}

function calendarMaximum() {
    const yesterday = new Date();
    yesterday.setDate(yesterday.getDate() - 1);
    return `${yesterday.getFullYear()}-${pad(yesterday.getMonth() + 1)}-${pad(yesterday.getDate())}`;
}

export function DynamicField({
    access,
    suggestedOptions,
    choices,
    optionHint,
    retryOptions,
    required: requiredOverride,
    datePicker,
    colorOverride,
    ...fieldProps
}: DynamicFieldProps) {
    const ui = useUiText();
    const {
        label: defaultLabel,
        error,
        value,
        onChangeText,
        onFocus,
        onBlur,
        onLayout,
        style,
        placeholder: providedPlaceholder,
        ...inputProps
    } = fieldProps;
    const cfg = useConfig();
    const baseTheme = useTheme();
    const c = { ...baseTheme, ...colorOverride };
    const rule = cfg.items[access];
    const [focused, setFocused] = useState(false);
    const [timeDraft, setTimeDraft] = useState<Date | null>(null);
    const [sheetOpen, setSheetOpen] = useState(false);
    const [search, setSearch] = useState("");
    const suggestions = !choices && !rule?.input ? (suggestedOptions ?? profileSuggestions[access]) : undefined;
    const defaults = choices ?? suggestions ?? (!rule?.input ? profileChoices[access] : undefined);
    const height = !!defaults && ["field.height", "pref.height_from", "pref.height_to"].includes(access);
    const income = !!defaults && access === "field.annual_income";
    const displayOption = (option: string) => {
        if (height && /^\d+(\.\d+)?$/.test(option)) return option + " cm";
        if (income && /^\d+$/.test(option)) return "₹" + Number(option).toLocaleString("en-IN");
        return ui(option);
    };
    const options = useMemo(() => {
        const configured = defaults ? [...defaults] : (rule?.options || "")
            .split(",")
            .map((value) => value.trim())
            .filter(Boolean);
        if (choices && rule?.input === "select") {
            const allowed = rule.options?.split(",").map(item => item.trim());
            return configured.filter(item => allowed?.includes(item));
        }
        if (!choices && rule?.input !== "select" && value && !configured.includes(String(value))) configured.unshift(String(value));
        return Array.from(new Set(configured));
    }, [value, rule?.options, rule?.input, defaults, choices]);
    if (!rule) return null;

    const label = rule.label || defaultLabel;
    const required = requiredOverride || rule.required === true;
    const editable = (!choices || options.length > 0) && rule.editable !== false && inputProps.editable !== false;
    const dateField =
        datePicker ||
        access === "field.birth_date" ||
        access === "signup.birth_date";
    const filteredOptions = !sheetOpen || !search.trim() ? options : options.filter((option) =>
        option.toLowerCase().includes(search.trim().toLowerCase()) ||
        displayOption(option).toLowerCase().includes(search.trim().toLowerCase()),
    );
    const selectField = (rule.input === "select" || !!defaults) && options.length > 0;
    const custom = search.trim();
    const allowCustom = suggestions && custom && (!height || /^\d{2,3}(\.\d{1,2})?$/.test(custom))
        && (!income || /^\d+(\.\d{1,2})?$/.test(custom))
        && !options.some(option => option.toLowerCase() === custom.toLowerCase());
    const multiline =
        rule.input === "multiline" || inputProps.multiline === true;
    const maxLength =
        rule.max || inputProps.maxLength || (multiline ? 5000 : undefined);
    const placeholder =
        optionHint || rule.placeholder ||
        providedPlaceholder ||
        (selectField || dateField
            ? `Select ${label.toLowerCase()}`
            : `Enter ${label.toLowerCase()}`);
    const fieldStyle = {
        minHeight: multiline ? 112 : 50,
        textAlignVertical: multiline ? ("top" as const) : ("center" as const),
        borderColor: error ? "#C6284E" : focused ? c.brand : c.line,
        borderRadius: 13,
        paddingHorizontal: 13,
        paddingVertical: multiline ? 12 : 9,
    };

    const timeField = access === "field.time_of_birth";
    const time = /^(\d{2}):(\d{2})/.exec(value || "");
    const timeLabel = time ? (Number(time[1]) % 12 || 12) + ":" + time[2] +
        (Number(time[1]) >= 12 ? " PM" : " AM") : placeholder;
    const commitTime = (date: Date) => {
        setTimeDraft(null);
        onChangeText?.(pad(date.getHours()) + ":" + pad(date.getMinutes()));
    };

    const labelNode = (
        <Text
            style={{
                color: c.ink,
                fontFamily: c.systemFont ? undefined : fonts.bold,
                fontWeight: c.systemFont ? "600" : undefined,
                fontSize: 13,
            }}
        >
            {ui(label)}
            {required ? <Text style={{ color: "#C6284E" }}> *</Text> : null}
        </Text>
    );

    return (
        <View onLayout={onLayout} style={{ gap: 6 }}>
            {labelNode}
            {timeField ? (
                <>
                    <Pressable accessibilityRole="button" disabled={!editable}
                        accessibilityLabel={ui(label) + ", " + ui(timeLabel)}
                        onPress={() => {
                            Keyboard.dismiss();
                            setTimeDraft(new Date(2000, 0, 1, Number(time?.[1] ?? 12), Number(time?.[2] ?? 0)));
                        }}
                        style={{ ...fieldStyle, borderWidth: 1, backgroundColor: c.card,
                            flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
                        <Text style={{ color: value ? c.ink : c.muted, fontSize: 15 }}>{ui(timeLabel)}</Text>
                        <Ionicons name="time-outline" size={20} color={c.brand} />
                    </Pressable>
                    {timeDraft && (Platform.OS === "ios" ? (
                        <Modal transparent animationType="slide" onRequestClose={() => setTimeDraft(null)}>
                            <View style={{ flex: 1, justifyContent: "flex-end", backgroundColor: "#16040D77" }}>
                                <SafeAreaView edges={["bottom"]} style={{ backgroundColor: c.card, padding: 16 }}>
                                    <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
                                        <Pressable accessibilityRole="button" onPress={() => setTimeDraft(null)} style={{ paddingVertical: 14 }}>
                                            <Text style={{ color: c.ink }}>{ui("Cancel")}</Text>
                                        </Pressable>
                                        <Label bold>{ui(label)}</Label>
                                        <Pressable accessibilityRole="button" onPress={() => commitTime(timeDraft)} style={{ paddingVertical: 14 }}>
                                            <Text style={{ color: c.brand, fontWeight: "700" }}>{ui("Done")}</Text>
                                        </Pressable>
                                    </View>
                                    <DateTimePicker mode="time" display="spinner" value={timeDraft}
                                        textColor={c.ink} onValueChange={(_, date) => setTimeDraft(date)} />
                                </SafeAreaView>
                            </View>
                        </Modal>
                    ) : (
                        <DateTimePicker mode="time" display="clock" is24Hour={false} value={timeDraft}
                            onDismiss={() => setTimeDraft(null)} onValueChange={(_, date) => commitTime(date)} />
                    ))}
                    {value && editable && !required && (
                        <Pressable accessibilityRole="button" onPress={() => onChangeText?.("")}
                            style={{ minHeight: 44, justifyContent: "center", alignSelf: "flex-start" }}>
                            <Label muted>{ui("Clear selection")}</Label>
                        </Pressable>
                    )}
                </>
            ) : dateField ? (
                <>
                    <Pressable
                        accessibilityRole="button"
                        accessibilityLabel={ui(`${label}, ${value ? displayDate(value) : placeholder}`)}
                        accessibilityState={{ disabled: !editable }}
                        disabled={!editable}
                        onPress={() => setSheetOpen(true)}
                        style={{
                            minHeight: 50,
                            borderWidth: 1,
                            borderColor: error ? "#C6284E" : c.line,
                            borderRadius: 13,
                            paddingHorizontal: 13,
                            backgroundColor: c.card,
                            flexDirection: "row",
                            alignItems: "center",
                            justifyContent: "space-between",
                            opacity: editable ? 1 : 0.75,
                        }}
                    >
                        <Text
                            style={{
                                color: value ? c.ink : c.muted,
                                fontFamily: c.systemFont
                                    ? undefined
                                    : fonts.body,
                                fontSize: 14,
                            }}
                        >
                            {ui(value ? displayDate(value) : placeholder)}
                        </Text>
                        <Ionicons
                            name="calendar-outline"
                            size={19}
                            color={c.brand}
                        />
                    </Pressable>
                    <Modal
                        visible={sheetOpen}
                        transparent
                        animationType="slide"
                        onRequestClose={() => setSheetOpen(false)}
                    >
                        <View
                            style={{
                                flex: 1,
                                justifyContent: "flex-end",
                                backgroundColor: "#16040D77",
                            }}
                        >
                            <SafeAreaView
                                edges={["bottom"]}
                                style={{
                                    backgroundColor: c.card,
                                    borderTopLeftRadius: 24,
                                    borderTopRightRadius: 24,
                                    padding: 16,
                                    gap: 12,
                                }}
                            >
                                <View
                                    style={{
                                        flexDirection: "row",
                                        alignItems: "center",
                                        justifyContent: "space-between",
                                    }}
                                >
                                    <Label bold size={17}>
                                        {ui(label)}
                                    </Label>
                                    <Pressable
                                        accessibilityRole="button"
                                        accessibilityLabel={ui("Close date picker")}
                                        onPress={() => setSheetOpen(false)}
                                        hitSlop={10}
                                    >
                                        <Ionicons
                                            name="close"
                                            size={24}
                                            color={c.ink}
                                        />
                                    </Pressable>
                                </View>
                                <FormCalendar
                                    value={value}
                                    minDate="1900-01-01"
                                    maxDate={calendarMaximum()}
                                    onChange={(value) => {
                                        onChangeText?.(value);
                                        setSheetOpen(false);
                                    }}
                                />
                            </SafeAreaView>
                        </View>
                    </Modal>
                </>
            ) : selectField && editable ? (
                <>
                    <Pressable
                        accessibilityRole="button"
                        accessibilityLabel={ui(`${label}, ${value || placeholder}`)}
                        onPress={() => {
                            Keyboard.dismiss();
                            setSearch("");
                            setSheetOpen(true);
                        }}
                        style={{
                            minHeight: 50,
                            borderWidth: 1,
                            borderColor: error ? "#C6284E" : c.line,
                            borderRadius: 13,
                            paddingHorizontal: 13,
                            backgroundColor: c.card,
                            flexDirection: "row",
                            alignItems: "center",
                            justifyContent: "space-between",
                        }}
                    >
                        <Text
                            style={{
                                flex: 1,
                                color: value ? c.ink : c.muted,
                                fontFamily: c.systemFont
                                    ? undefined
                                    : fonts.body,
                                fontSize: 14,
                            }}
                        >
                            {value ? displayOption(value) : ui(placeholder)}
                        </Text>
                        <Ionicons
                            name="chevron-down"
                            size={19}
                            color={c.brand}
                        />
                    </Pressable>
                    <Modal
                        visible={sheetOpen}
                        transparent
                        animationType="slide"
                        onRequestClose={() => setSheetOpen(false)}
                    >
                        <KeyboardAvoidingView
                            behavior={Platform.OS === "ios" ? "padding" : "height"}
                            style={{
                                flex: 1,
                                justifyContent: "flex-end",
                                backgroundColor: "#16040D77",
                            }}
                        >
                            <SafeAreaView
                                edges={["left", "right", "bottom"]}
                                style={{
                                    maxHeight: "82%",
                                    backgroundColor: c.card,
                                    borderTopLeftRadius: 24,
                                    borderTopRightRadius: 24,
                                    padding: 16,
                                    gap: 12,
                                }}
                            >
                                <View
                                    style={{
                                        flexDirection: "row",
                                        alignItems: "center",
                                        justifyContent: "space-between",
                                    }}
                                >
                                    <Label bold size={17}>
                                        {ui(label)}
                                    </Label>
                                    <Pressable
                                        accessibilityRole="button"
                                        accessibilityLabel={ui("Close options")}
                                        onPress={() => setSheetOpen(false)}
                                        hitSlop={10}
                                    >
                                        <Ionicons
                                            name="close"
                                            size={24}
                                            color={c.ink}
                                        />
                                    </Pressable>
                                </View>
                                {(suggestions || options.length > 8) && (
                                    <TextInput
                                        accessibilityLabel={ui(`Search ${label.toLowerCase()}`)}
                                        value={search}
                                        onChangeText={setSearch}
                                        placeholder={suggestions ? ui("Search or enter your own value") : ui(`Search ${label.toLowerCase()}`)}
                                        maxLength={suggestions ? rule.max || inputProps.maxLength || 255 : undefined}
                                        keyboardType={height || income ? "decimal-pad" : "default"}
                                        placeholderTextColor={c.muted}
                                        autoCapitalize="none"
                                        style={{
                                            minHeight: 46,
                                            borderWidth: 1,
                                            borderColor: c.line,
                                            borderRadius: 12,
                                            paddingHorizontal: 12,
                                            color: c.ink,
                                            fontFamily: c.systemFont
                                                ? undefined
                                                : fonts.body,
                                        }}
                                    />
                                )}
                                <FlatList
                                    data={filteredOptions}
                                    keyExtractor={item => item}
                                    initialNumToRender={12}
                                    keyboardShouldPersistTaps="handled"
                                    contentContainerStyle={{ gap: 6 }}
                                    ListHeaderComponent={<>
                                    {!required && (
                                        <Pressable
                                            accessibilityRole="button"
                                            onPress={() => {
                                                onChangeText?.("");
                                                setSheetOpen(false);
                                            }}
                                            style={{
                                                minHeight: 48,
                                                justifyContent: "center",
                                                paddingHorizontal: 12,
                                            }}
                                        >
                                            <Label muted>{ui("Clear selection")}</Label>
                                        </Pressable>
                                    )}
                                    {allowCustom && (
                                        <Pressable
                                            accessibilityRole="button"
                                            onPress={() => {
                                                onChangeText?.(custom);
                                                setSheetOpen(false);
                                            }}
                                            style={{ minHeight: 48, justifyContent: "center", paddingHorizontal: 12 }}
                                        >
                                            <Label bold>{ui("Use this value")} · {displayOption(custom)}</Label>
                                        </Pressable>
                                    )}
                                    </>}
                                    renderItem={({ item: option }) => {
                                        const selected = value === option;
                                        return (
                                            <Pressable
                                                key={option}
                                                accessibilityRole="button"
                                                accessibilityState={{
                                                    selected,
                                                }}
                                                onPress={() => {
                                                    onChangeText?.(option);
                                                    setSheetOpen(false);
                                                }}
                                                style={{
                                                    minHeight: 48,
                                                    borderRadius: 12,
                                                    paddingHorizontal: 12,
                                                    flexDirection: "row",
                                                    alignItems: "center",
                                                    justifyContent:
                                                        "space-between",
                                                    backgroundColor: selected
                                                        ? c.pink
                                                        : "transparent",
                                                }}
                                            >
                                                <Text style={{ flex: 1, color: c.ink, paddingVertical: 12,
                                                    fontSize: 16, lineHeight: 23, fontWeight: selected ? "700" : "400" }}>
                                                    {displayOption(option)}
                                                </Text>
                                                {selected && (
                                                    <Ionicons
                                                        name="checkmark"
                                                        size={19}
                                                        color={c.brand}
                                                    />
                                                )}
                                            </Pressable>
                                        );
                                    }}
                                    ListEmptyComponent={allowCustom ? undefined : (
                                        <Label muted>
                                            {ui("No matching options.")}</Label>
                                    )}
                                />
                            </SafeAreaView>
                        </KeyboardAvoidingView>
                    </Modal>
                </>
            ) : (
                <TextInput
                    accessibilityLabel={ui(label)}
                    {...inputProps}
                    value={value}
                    onChangeText={onChangeText}
                    placeholder={ui(placeholder)}
                    placeholderTextColor={c.muted}
                    editable={editable}
                    maxLength={maxLength}
                    multiline={multiline}
                    keyboardType={
                        rule.input === "number"
                            ? "numeric"
                            : inputProps.keyboardType
                    }
                    autoCapitalize={inputProps.autoCapitalize || "sentences"}
                    onFocus={(event) => {
                        setFocused(true);
                        onFocus?.(event);
                    }}
                    onBlur={(event) => {
                        setFocused(false);
                        onBlur?.(event);
                    }}
                    style={[
                        {
                            color: c.ink,
                            borderWidth: 1,
                            backgroundColor: c.card,
                            fontSize: 14,
                            fontFamily: c.systemFont ? undefined : fonts.body,
                        },
                        style,
                        fieldStyle,
                    ]}
                />
            )}
            {multiline && (
                <Text
                    style={{
                        alignSelf: "flex-end",
                        color: c.muted,
                        fontSize: 11,
                    }}
                >
                    {(value || "").length}/{maxLength || 5000}
                </Text>
            )}
            {!!error && (
                <Text
                    accessibilityRole="alert"
                    style={{
                        color: "#C6284E",
                        fontSize: 12,
                        fontFamily: c.systemFont ? undefined : fonts.body,
                    }}
                >
                    {ui(error)}
                </Text>
            )}
            {!!rule.help && (
                <Label muted size={12}>
                    {ui(rule.help)}
                </Label>
            )}
            {retryOptions && (
                <Pressable accessibilityRole="button" onPress={() => retryOptions()} style={{ minHeight: 44, justifyContent: "center" }}>
                    <Text style={{ color: c.ink }}>{ui("Unable to load options. Tap to retry.")}</Text>
                </Pressable>
            )}
        </View>
    );
}
