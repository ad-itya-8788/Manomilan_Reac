import { useState } from "react";
import {
    House,
    Search,
    Heart,
    User,
    SquarePen,
    Images,
    Bookmark,
    Eye,
    Bell,
    Wallet,
    Settings,
    ShieldCheck,
    Lock,
    BookMarked,
    UserPlus,
    CircleHelp,
    ChevronDown,
    GripVertical,
    SlidersHorizontal,
    Layers,
    Type,
} from "lucide-react";

const icons = {
    "home-outline": [House, "Home"],
    "search-outline": [Search, "Search"],
    "heart-outline": [Heart, "Heart"],
    "person-outline": [User, "Person"],
    "create-outline": [SquarePen, "Edit"],
    "images-outline": [Images, "Gallery"],
    "bookmark-outline": [Bookmark, "Bookmark"],
    "eye-outline": [Eye, "Views"],
    "notifications-outline": [Bell, "Notifications"],
    "wallet-outline": [Wallet, "Wallet"],
    "settings-outline": [Settings, "Settings"],
    "shield-checkmark-outline": [ShieldCheck, "Privacy"],
    "lock-closed-outline": [Lock, "Lock"],
    "bookmarks-outline": [BookMarked, "Saved"],
    "person-add-outline": [UserPlus, "Add person"],
    "help-circle-outline": [CircleHelp, "Help"],
};
const help = {
    enabled:
        "Allow this feature in the app and its API. Turning it off also hides it and its shortcuts.",
    visible:
        "Show this feature to authorized users. Hidden features are removed from the app and direct access is blocked.",
    nav: "Include the screen in available menus and shortcuts. Turning this off keeps the screen accessible through other links.",
    public: "Allow this value on match profiles, subject to existing privacy rules.",
    editable: "Allow candidates to change this value.",
    required: "Require a value when saving this form.",
    label: "The name members see in the app.",
    order: "Lower numbers appear first. You can also drag cards to reorder them.",
    placeholder: "Hint shown while the field is empty.",
    help: "Instructions displayed below this field.",
    description: "Additional information shown with the section.",
    default: "Initial value for an empty field.",
    max: "Maximum length or numeric limit.",
    options: "Separate available choices with commas.",
    input: "Choose how the app collects this value.",
    icon: "Search the supported app icons and select a symbol.",
    name: "App name shown to members.",
    logo: "Public HTTPS image address. Leave blank for the original logo.",
    welcome: "Headline on the welcome screen.",
    login: "Heading above the sign-in form.",
    announcement: "Text shown in the Home announcement section.",
    whatsapp: "Support number with country code, digits only.",
    email: "Public support email address.",
    maintenance:
        "Temporarily restrict app access and show the maintenance message.",
    message: "Message shown during maintenance.",
    dark: "Default to dark mode unless the member has chosen a theme.",
    radius: "Corner radius between 0 and 36.",
    light: "Colors for the light theme.",
    night: "Colors for the dark theme.",
};
const labels = {
    enabled: "Enable Feature",
    visible: "Show in Application",
    nav: "Show in Navigation",
    public: "Show on match profiles",
    label: "Display name",
    order: "Display order",
    help: "Help text",
    default: "Default value",
    max: "Maximum",
    input: "Input type",
    dark: "Default dark mode",
    maintenance: "Maintenance mode",
    night: "Dark theme",
    light: "Light theme",
    radius: "Corner radius",
    message: "Maintenance message",
    whatsapp: "WhatsApp",
    logo: "Logo URL",
};
export function Caption({ name, text, hint }) {
    const tip = hint || help[name];
    return (
        <span className="am-caption">
            {text ||
                labels[name] ||
                name.charAt(0).toUpperCase() + name.slice(1)}
            {tip && (
                <span
                    className="am-tip"
                    tabIndex={0}
                    role="note"
                    aria-label={tip}
                >
                    <CircleHelp size={14} />
                    <span role="tooltip">{tip}</span>
                </span>
            )}
        </span>
    );
}
export function Switch({ name, value, hint, disabled = false, onChange }) {
    return (
        <div className="am-switch">
            <Caption name={name} hint={hint} />
            <button
                type="button"
                role="switch"
                aria-label={labels[name] || name}
                aria-checked={!!value}
                disabled={disabled}
                onClick={() => onChange(!value)}
            >
                <i />
            </button>
        </div>
    );
}
function IconPicker({ value, change, choices }) {
    const [query, set] = useState("");
    const [Icon, label] = icons[value] || [Layers, "Select icon"];
    const available = choices.filter(
        (key) =>
            icons[key] &&
            icons[key][1].toLowerCase().includes(query.trim().toLowerCase()),
    );
    return (
        <details className="am-picker">
            <summary>
                <Caption name="icon" />
                <Icon size={18} />
                {label}
                <ChevronDown size={14} />
            </summary>
            <input
                type="search"
                placeholder="Search icons"
                aria-label="Search icons"
                value={query}
                onChange={(e) => set(e.target.value)}
            />
            <div>
                {available.map((key) => {
                    const [Glyph, name] = icons[key];
                    return (
                        <button
                            key={key}
                            aria-pressed={key === value}
                            title={name}
                            onClick={(e) => {
                                change(key);
                                set("");
                                e.currentTarget.closest("details").open = false;
                            }}
                        >
                            <Glyph size={19} />
                            {name}
                        </button>
                    );
                })}
            </div>
            {!available.length && <small>No icons found</small>}
        </details>
    );
}
export function FeatureCard({
    id,
    v,
    update,
    choices,
    parent,
    access,
    dirty,
    dragProps,
    mode,
    children,
}) {
    const [open, expand] = useState(false);
    const enabled = v.enabled !== false,
        visible = enabled && v.visible !== false;
    const Icon =
        icons[v.icon]?.[0] ||
        { Fields: Type, Actions: SlidersHorizontal }[v.kind] ||
        Layers;
    const toggle = (key, def = true, disabled = false) => (
        <Switch
            name={key}
            disabled={disabled}
            value={!disabled && (v[key] ?? def)}
            onChange={(value) => update({ [key]: value })}
        />
    );
    const input = (key, type = "text") => (
        <label>
            <Caption name={key} />
            <input
                type={type}
                min={type === "number" ? 0 : undefined}
                value={v[key] ?? ""}
                onChange={(e) =>
                    update({
                        [key]:
                            type === "number" && e.target.value !== ""
                                ? Number(e.target.value)
                                : e.target.value,
                    })
                }
            />
        </label>
    );
    return (
        <article
            className={"am-feature" + (dirty ? " changed" : "")}
            {...dragProps}
        >
            <header>
                <span className="am-glyph">
                    <Icon size={21} />
                </span>
                <div>
                    <strong>{v.label || id}</strong>
                    <small>
                        {parent || v.kind}
                        {dirty ? " / Edited" : ""}
                    </small>
                </div>
                <GripVertical size={17} />
            </header>
            {v.critical ? <small>Protected field</small> : toggle("enabled")}
            <button
                className="am-expand"
                aria-expanded={open}
                onClick={() => expand(!open)}
            >
                {open ? "Close settings" : "Configure"}
                <ChevronDown size={16} />
            </button>
            {open && (
                <div className="am-options">
                    {!v.critical && toggle("visible", true, !enabled)}
                    {mode !== "Screens" &&
                        v.kind === "Screens" &&
                        toggle("nav", true, !visible)}
                    {mode !== "Screens" && v.kind === "Screens" && (
                        <>
                            {v.tab && (
                                <Switch
                                    name="Bottom tab"
                                    hint="Display this screen in the bottom navigation."
                                    disabled={!visible || !v.nav}
                                    value={v.bottom ?? true}
                                    onChange={(bottom) => update({ bottom })}
                                />
                            )}
                            {[
                                "matches",
                                "interests",
                                "edit-profile",
                                "preferences",
                                "photos",
                                "shortlists",
                                "recently-viewed",
                                "event-payments",
                                "notifications",
                                "safety",
                                "settings",
                                "password",
                            ].includes(id) &&
                                ["quick", "menu"].map((k) => (
                                    <Switch
                                        key={k}
                                        name={
                                            k === "quick"
                                                ? "Home shortcut"
                                                : "Menu & profile"
                                        }
                                        hint={
                                            k === "quick"
                                                ? "Show a shortcut on Home."
                                                : "The Home menu opens the Profile options."
                                        }
                                        disabled={!visible || !v.nav}
                                        value={v[k]}
                                        onChange={(value) =>
                                            update({ [k]: value })
                                        }
                                    />
                                ))}
                            <label>
                                Audience
                                <select
                                    value={v.condition || "all"}
                                    onChange={(e) =>
                                        update({ condition: e.target.value })
                                    }
                                >
                                    {[
                                        "all",
                                        "with-profile",
                                        "without-profile",
                                        "verified",
                                        "unverified",
                                        "bride",
                                        "groom",
                                    ].map((k) => (
                                        <option key={k}>{k}</option>
                                    ))}
                                </select>
                            </label>
                        </>
                    )}
                    {input("label")}
                    {input("order", "number")}
                    {mode !== "Screens" && v.icon && (
                        <IconPicker
                            value={v.icon}
                            choices={choices}
                            change={(icon) => update({ icon })}
                        />
                    )}
                    {v.kind === "Sections" && input("description")}
                    {v.kind === "Fields" && (
                        <>
                            {input("placeholder")}
                            {input("help")}
                            {id.startsWith("field.") && toggle("public")}
                            {!v.critical && (
                                <>
                                    {toggle("editable")}
                                    {toggle("required", false)}
                                    {input("default")}
                                    {input("max", "number")}
                                    <label>
                                        <Caption name="input" />
                                        <select
                                            value={v.input || "text"}
                                            onChange={(e) =>
                                                update({
                                                    input: e.target.value,
                                                })
                                            }
                                        >
                                            {[
                                                "text",
                                                "multiline",
                                                "number",
                                                "select",
                                            ].map((x) => (
                                                <option value={x} key={x}>
                                                    {x === "select"
                                                        ? "Dropdown"
                                                        : x}
                                                </option>
                                            ))}
                                        </select>
                                    </label>
                                    {v.input === "select" && input("options")}
                                </>
                            )}
                        </>
                    )}
                    {!v.critical && (
                        <button onClick={access}>
                            Manage role and user access
                        </button>
                    )}
                    {children}
                </div>
            )}
        </article>
    );
}
