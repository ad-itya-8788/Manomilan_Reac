import { reportSheet } from "./reportSheet";
import CustomScreens from "./CustomScreens";
import FormMediaInput from "./FormMediaInput";
import {
    FormCard,
    SearchFilterToolbar,
    ConfirmationModal,
    EmptyState,
    statusOf,
} from "./ApplicationManagementLayout";
import {
    Eye,
    X,
    Trash2,
    CalendarDays,
    Image as ImageIcon,
    Plus,
    Copy,
    FileText,
    ChartColumn,
    GripVertical,
    ArrowLeft,
    PencilLine,
    ArrowRight,
    Wrench,
    ShieldCheck,
    Smartphone,
    Type,
    Sparkles,
} from "lucide-react";
import { ManagementIcon } from "./ManagementVisuals";
import { useRef, useEffect, useState } from "react";
import { Caption, Switch } from "./ApplicationControls";
import { managementPages } from "../applicationRoutes";
import { request, download } from "../../api";
const base = "/system/application";
const kinds = [
    "Forms",
    "Events",
    "Announcements",
    "Warnings",
    "Notifications",
    "Content",
    "Pages",
];
const uid = () =>
    crypto.randomUUID?.() ??
    "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (c) => {
        const n = crypto.getRandomValues(new Uint8Array(1))[0] & 15;
        return (c === "x" ? n : (n & 3) | 8).toString(16);
    });
const types =
    "text number mobile email textarea date time rating dropdown multi radio checkbox photo document address heading information consent payment".split(
        " ",
    );
function controls(data, update) {
    return (key, label, type = "text", hint, opts = {}) => {
        const value = data[key] ?? "";
        if (type === "switch")
            return (
                <Switch
                    key={key}
                    name={label}
                    value={!!value}
                    hint={
                        hint ||
                        "Turn " +
                            label.toLowerCase() +
                            " on or off for this item."
                    }
                    onChange={(v) => update({ [key]: v })}
                />
            );
        const props = {
            value,
            onChange: (e) =>
                update({
                    [key]:
                        type === "number"
                            ? e.target.value === ""
                                ? null
                                : Number(e.target.value)
                            : e.target.value,
                }),
            ...opts,
        };
        return (
            <label key={key} className="mp-control">
                <Caption
                    name={key}
                    text={label}
                    hint={
                        hint ||
                        (type === "datetime-local"
                            ? "India time. Leave blank for no time limit."
                            : "Set " + label.toLowerCase() + " for this item.")
                    }
                />
                {Array.isArray(type) ? (
                    <select {...props}>
                        {type.map((t) => {
                            const [v, title] = Array.isArray(t) ? t : [t, t];
                            return (
                                <option key={v} value={v}>
                                    {title}
                                </option>
                            );
                        })}
                    </select>
                ) : type === "textarea" ? (
                    <textarea rows="4" {...props} />
                ) : (
                    <input type={type} {...props} />
                )}
            </label>
        );
    };
}
export function Overview({ s, tab, state }) {
    return (
        <>
            <p className="am-description">
                Published version {state.version} · {s.entries.length} items in
                your workspace ·{" "}
                {state.drafts.filter((d) => d.status === "scheduled").length}{" "}
                scheduled updates
            </p>
            <div className="am-grid am-overview">
                {Object.keys(managementPages)
                    .slice(1)
                    .map((k) => (
                        <article key={k}>
                            <ManagementIcon name={k} />
                            <div>
                                <h3>{managementPages[k][1]}</h3>
                                {kinds.includes(k) && (
                                    <p>
                                        {
                                            s.entries.filter(
                                                (e) =>
                                                    e.kind === k &&
                                                    e.status === "published",
                                            ).length
                                        }{" "}
                                        marked for publication
                                    </p>
                                )}
                                <button onClick={() => tab(k)}>
                                    <span>Open {managementPages[k][1]}</span>
                                    <ArrowRight size={16} aria-hidden="true" />
                                </button>
                            </div>
                        </article>
                    ))}
            </div>
        </>
    );
}
export function DraftList({ state, set, edit, run, tab }) {
    return (
        <article>
            <h3>My drafts and scheduled releases</h3>
            {state.drafts.map((d) => (
                <div className="am-line" key={d.id}>
                    #{d.id} · v{d.version} · {d.status} ·{" "}
                    {d.publish_at || d.created_at}
                    <button
                        onClick={() =>
                            run(async () => {
                                if (
                                    confirm(
                                        "Replace your current workspace with this snapshot?",
                                    )
                                ) {
                                    edit(
                                        (
                                            await request(
                                                base + "/drafts/" + d.id,
                                            )
                                        ).data,
                                    );
                                    tab("Overview");
                                }
                            })
                        }
                    >
                        Load snapshot
                    </button>
                    {["draft", "scheduled"].includes(d.status) && (
                        <button
                            onClick={() =>
                                run(async () =>
                                    set(
                                        (
                                            await request(
                                                base + "/drafts/" + d.id,
                                                { method: "DELETE" },
                                            )
                                        ).data,
                                    ),
                                )
                            }
                        >
                            Cancel
                        </button>
                    )}
                </div>
            ))}
        </article>
    );
}
function SettingsCard({ icon: Icon, title, description, children }) {
    return (
        <article className="am-setting-card">
            <header className="am-setting-heading">
                <span className="am-setting-icon">
                    <Icon size={19} aria-hidden="true" />
                </span>
                <div>
                    <h2>{title}</h2>
                    <p>{description}</p>
                </div>
            </header>
            <div className="am-setting-fields">{children}</div>
        </article>
    );
}

export function PolicyEditor({ s, edit, patch }) {
    const input = controls(s.policy, (p) =>
            edit({ ...s, policy: { ...s.policy, ...p } }),
        ),
        theme = controls(s.theme, patch);
    const note = (key, control, applies) => (
        <div className="am-setting-control" key={key}>
            {control}
            <small className="am-setting-note">{applies}</small>
        </div>
    );
    const policyField = (key, label, type, hint, applies, options) =>
        note(key, input(key, label, type, hint, options), applies);
    const themeField = (key, label, type, hint, applies, options) =>
        note(key, theme(key, label, type, hint, options), applies);
    const toggle = (key, label, value, hint, applies, onChange) =>
        note(
            key,
            <div className="am-setting-toggle">
                <Switch
                    name={label}
                    value={value}
                    hint={hint}
                    onChange={onChange}
                />
                <span
                    className={
                        "am-setting-state " +
                        (value ? "is-enabled" : "is-disabled")
                    }
                >
                    {value ? "Enabled" : "Disabled"}
                </span>
            </div>,
            applies,
        );
    const registrationEnabled = s.items.register?.enabled !== false;
    return (
        <div className="am-settings">
            <div className="am-settings-intro">
                <div>
                    <strong>Published mobile app configuration</strong>
                    <p>
                        Drafts stay private. Settings take effect in the
                        existing mobile app after you publish; public website
                        settings remain separate.
                    </p>
                </div>
                <span className="am-settings-platform">
                    <Smartphone size={15} aria-hidden="true" />
                    Mobile app
                </span>
            </div>
            <div className="am-settings-grid">
                <SettingsCard
                    icon={FileText}
                    title="Terms & Privacy Content"
                    description="Write the content members read inside the app from Create Account and Settings."
                >
                    {policyField(
                        "termsContent",
                        "Terms & Conditions content",
                        "textarea",
                        "Write or paste your full terms here. Paragraphs and line breaks are preserved.",
                        "Published content is saved in the database and displayed inside the app. Up to 50,000 characters.",
                        { placeholder: "Enter your Terms & Conditions...", rows: 12, maxLength: 50000 },
                    )}
                    {policyField(
                        "privacyContent",
                        "Privacy Policy content",
                        "textarea",
                        "Write or paste your full privacy policy here. Paragraphs and line breaks are preserved.",
                        "Published content is saved in the database and displayed inside the app. Up to 50,000 characters.",
                        { placeholder: "Enter your Privacy Policy...", rows: 12, maxLength: 50000 },
                    )}
                    <p className="am-setting-note">
                        Publish changes to show this content in the app. Both documents are needed to enable registration consent. Enter plain text, including any headings and lists.
                    </p>
                </SettingsCard>
                <SettingsCard
                    icon={Wrench}
                    title="Maintenance & Support"
                    description="Control mobile availability and the contact links shown to members."
                >
                    {toggle(
                        "maintenance",
                        "Maintenance mode",
                        !!s.theme.maintenance,
                        "Block mobile app access and show the maintenance message.",
                        "Mobile app and its API only. Takes effect after publishing and configuration sync; public website maintenance is managed separately.",
                        (value) => patch({ maintenance: value }),
                    )}
                    {themeField(
                        "message",
                        "Maintenance message",
                        "textarea",
                        "Shown on the mobile maintenance screen while maintenance mode is enabled.",
                        "Mobile app maintenance screen only. Published message is used the next time app configuration syncs.",
                        {
                            placeholder:
                                "We are updating the app. Please try again shortly.",
                        },
                    )}
                    {themeField(
                        "whatsapp",
                        "WhatsApp number",
                        "text",
                        "Country code and digits only, for example 917030932526.",
                        "Mobile login screen WhatsApp support link. The existing support.whatsapp permission must also be enabled; no public website change.",
                        { placeholder: "Country code + number, digits only" },
                    )}
                    {themeField(
                        "email",
                        "Support email",
                        "email",
                        "Members can open their email app to contact this address.",
                        "Mobile login and Settings support links, subject to the existing support.email permission. Website contact settings are separate.",
                        { placeholder: "support@example.com" },
                    )}
                    <div className="am-settings-preview am-settings-preview-maintenance">
                        <span className="am-settings-preview-label">
                            Mobile maintenance preview
                        </span>
                        <strong>
                            {s.theme.maintenance
                                ? "Maintenance mode is on"
                                : "Maintenance mode is off"}
                        </strong>
                        <p>
                            {s.theme.message ||
                                "A maintenance message will appear here when enabled."}
                        </p>
                    </div>
                </SettingsCard>
                <SettingsCard
                    icon={ShieldCheck}
                    title="Authentication & Access"
                    description="Set who can sign in, register and browse mobile matches."
                >
                    {toggle(
                        "login",
                        "Mobile login",
                        s.policy.login !== false,
                        "Allow or block new mobile sign-ins.",
                        "Mobile sign-in screen and login API. Published setting blocks new sign-ins; existing sessions remain until they expire.",
                        (value) =>
                            edit({
                                ...s,
                                policy: { ...s.policy, login: value },
                            }),
                    )}
                    {toggle(
                        "register",
                        "Registration",
                        registrationEnabled,
                        "Allow or block new candidate registrations in the mobile app.",
                        "Mobile registration screen and registration API; direct requests are blocked too. Public website registration is unaffected.",
                        (enabled) =>
                            edit({
                                ...s,
                                items: {
                                    ...s.items,
                                    register: {
                                        ...s.items.register,
                                        enabled,
                                    },
                                },
                            }),
                    )}
                    {toggle(
                        "profileRequired",
                        "Require profile for matching",
                        !!s.policy.profileRequired,
                        "Require a candidate profile before using matchmaking features.",
                        "Mobile matching routes and screens for users without a profile. Published policy does not change public website access.",
                        (value) =>
                            edit({
                                ...s,
                                policy: {
                                    ...s.policy,
                                    profileRequired: value,
                                },
                            }),
                    )}
                    {policyField(
                        "candidateVisibility",
                        "Candidate profile visibility",
                        [
                            ["pending", "Pending / unverified only"],
                            ["verified", "Verified / approved only"],
                            ["both", "Both pending and verified"],
                        ],
                        "Choose which verification statuses are eligible to appear in the mobile app.",
                        "Mobile profile lists and profile access are filtered by the existing server-side visibility rule after publication. Website profile visibility is unchanged.",
                    )}
                    {policyField(
                        "sessionMinutes",
                        "New session lifetime",
                        "number",
                        "5 to 43200 minutes. Leave blank for the existing standard token lifetime.",
                        "Maximum lifetime for newly created mobile candidate sessions. It cannot extend the existing token limit; existing sessions are not shortened and blank uses the default.",
                        {
                            min: 5,
                            max: 43200,
                            step: 1,
                            placeholder: "Standard lifetime",
                        },
                    )}
                </SettingsCard>
                <SettingsCard
                    icon={Smartphone}
                    title="Application Version & Updates"
                    description="Configure the existing mandatory and optional update prompts."
                >
                    {policyField(
                        "minVersion",
                        "Minimum version",
                        "text",
                        "Enter a whole version such as 89 or a dotted version such as 1.2.0. Users below it must update to continue.",
                        "Mobile app startup. A version below this value sees the mandatory update screen; requires an HTTPS update page and publication.",
                        { placeholder: "For example, 89 or 1.2.0" },
                    )}
                    {policyField(
                        "latestVersion",
                        "Recommended version",
                        "text",
                        "Enter a whole version such as 89 or a dotted version such as 1.2.0. Users below it can choose to update.",
                        "Mobile Home screen only. Shows the existing optional update action when the installed version is older; requires an HTTPS update page and publication.",
                        { placeholder: "For example, 89 or 1.2.0" },
                    )}
                    {policyField(
                        "updateUrl",
                        "HTTPS update page",
                        "url",
                        "The page opened by both mandatory and optional update actions.",
                        "Mobile update prompts. Must be HTTPS; used by the existing update action after configuration sync.",
                        { placeholder: "https://example.com/app-update" },
                    )}
                    <div className="am-settings-preview">
                        <span className="am-settings-preview-label">
                            User-facing update previews
                        </span>
                        <div className="am-settings-update-previews">
                            {s.policy.minVersion && (
                                <div className="am-settings-update-preview">
                                    <span className="is-required">
                                        Required
                                    </span>
                                    <strong>Update required</strong>
                                    <p>
                                        App versions below{" "}
                                        {s.policy.minVersion} must update to
                                        continue.
                                    </p>
                                    <span className="am-settings-preview-button">
                                        Update application
                                    </span>
                                </div>
                            )}
                            {s.policy.latestVersion && (
                                <div className="am-settings-update-preview">
                                    <span className="is-recommended">
                                        Recommended
                                    </span>
                                    <strong>Update available</strong>
                                    <p>
                                        Users below {s.policy.latestVersion} can
                                        update from Home.
                                    </p>
                                    <span className="am-settings-preview-button is-secondary">
                                        Update available
                                    </span>
                                </div>
                            )}
                            {!s.policy.minVersion &&
                                !s.policy.latestVersion && (
                                    <p>
                                        Add a version above to preview its
                                        existing mobile update prompt.
                                    </p>
                                )}
                        </div>
                    </div>
                </SettingsCard>
                <SettingsCard
                    icon={Type}
                    title="App Font Style"
                    description="Choose how text appears in the mobile app."
                >
                    {policyField(
                        "font",
                        "Mobile App Font",
                        ["Poppins", "System"],
                        "Poppins is the app's custom font; System uses your phone's default font.",
                        "Mobile app text after configuration sync. Does not change the admin panel or public website.",
                    )}
                    <div
                        className={
                            "am-settings-preview am-settings-type-preview " +
                            (s.policy.font === "System"
                                ? "uses-system-font"
                                : "uses-poppins-font")
                        }
                    >
                        <span className="am-settings-preview-label">
                            Font preview
                        </span>
                        <strong>Aaryans Manomilan</strong>
                        <p>Find your life partner with confidence.</p>
                    </div>
                </SettingsCard>
                <SettingsCard
                    icon={Sparkles}
                    title="Profile Photo Completion"
                    description="Show a reminder on candidate Home when a required photo is missing."
                >
                    {input("photoPrompt", "Show photo reminder", "switch")}
                    {input("photoDismiss", "Allow Remind Me Later", "switch")}
                    {input("photoReminder", "Remind after dismissal", [
                        ["launch", "Next app launch"], ["daily", "After 24 hours"], ["weekly", "After 7 days"],
                    ])}
                    <p className="am-setting-note">Turn on each required category. Others stay optional. Additional photos require at least one image.</p>
                    {input("photoMain", "Require profile photo", "switch")}
                    {input("photoFull", "Require full body photo", "switch")}
                    {input("photoHalf", "Require half body photo", "switch")}
                    {input("photoExtra", "Require additional photo", "switch")}
                    {input("photoLimit", "Maximum additional media items", "number", "Includes existing gallery videos. Lowering this limit never removes uploads.", { min: 1, max: 4 })}
                    {input("photoTitle", "Popup title", "text", "Leave blank for the translated title.", { maxLength: 120 })}
                    {input("photoDescription", "Popup description", "textarea", "Leave blank for the translated description.", { maxLength: 500 })}
                </SettingsCard>
                <SettingsCard
                    icon={Sparkles}
                    title="Success Popup Configuration"
                    description="Set the existing confirmation message and celebration behavior."
                >
                    {policyField(
                        "successTitle",
                        "Popup title",
                        "text",
                        "Default title used by mobile success popups.",
                        "Mobile form and poll submission popups. This configured title is used for successful submissions.",
                        { placeholder: "Thanks!" },
                    )}
                    {policyField(
                        "successDescription",
                        "Default success message",
                        "textarea",
                        "Fallback confirmation message when a flow has no more specific text.",
                        "Mobile forms and polls. Entry-specific success text takes priority; this published value is the fallback.",
                        {
                            placeholder:
                                "Your response has been submitted successfully.",
                        },
                    )}
                    {policyField(
                        "melavaSuccess",
                        "Melava registration message",
                        "textarea",
                        "Confirmation shown after a successful Melava registration.",
                        "Mobile Melava registration success popup only. Does not alter public website registration.",
                    )}
                    {policyField(
                        "paymentSuccess",
                        "Verified payment message",
                        "text",
                        "Confirmation shown after payment verification.",
                        "Mobile paid form/event confirmation only, after the existing payment verification succeeds.",
                    )}
                    {policyField(
                        "pushSuccess",
                        "Notification opt-in message",
                        "text",
                        "Confirmation shown after notifications are enabled.",
                        "Mobile notification opt-in success popup only.",
                    )}
                    {policyField(
                        "successButton",
                        "Confirmation button",
                        "text",
                        "Label for the confirmation popup action.",
                        "Mobile success popup button only.",
                    )}
                    {policyField(
                        "successEffect",
                        "Celebration effect",
                        [
                            ["balloons", "Balloons and confetti"],
                            ["confetti", "Confetti"],
                            ["hearts", "Hearts"],
                            ["fireworks", "Fireworks"],
                            ["none", "No animation"],
                        ],
                        "Select the existing success animation.",
                        "Mobile success popup animation. A form's configured effect takes priority.",
                    )}
                    <div className="am-settings-preview am-settings-success-preview">
                        <span className="am-settings-preview-label">
                            Mobile popup preview
                        </span>
                        <strong>{s.policy.successTitle || "Thanks!"}</strong>
                        <p>
                            {s.policy.successDescription ||
                                "Your response has been submitted successfully."}
                        </p>
                        <span className="am-settings-preview-button">
                            {s.policy.successButton || "OK"}
                        </span>
                    </div>
                </SettingsCard>
            </div>
        </div>
    );
}
export function Cohorts({ s, edit, state }) {
    const groups = s.policy.cohorts || [];
    const change = (cohorts) =>
        edit({ ...s, policy: { ...s.policy, cohorts } });
    return (
        <details>
            <summary>Membership groups ({groups.length})</summary>
            <p>
                Assign membership groups manually by role or member. An empty
                group matches nobody.
            </p>
            {groups.map((g) => {
                const update = (p) =>
                    change(groups.map((x) => (x === g ? { ...g, ...p } : x)));
                return (
                    <article key={g.id}>
                        {controls(g, update)("title", "Group name")}
                        <Audience e={g} state={state} update={update} cohort />
                        <button
                            disabled={s.entries.some((e) => e.cohort === g.id)}
                            onClick={() =>
                                change(groups.filter((x) => x !== g))
                            }
                        >
                            Remove unused group
                        </button>
                    </article>
                );
            })}
            <button
                onClick={() =>
                    change([
                        ...groups,
                        {
                            title: "New membership group",
                            id: uid(),
                            users: [],
                            roles: [],
                        },
                    ])
                }
            >
                Add membership group
            </button>
        </details>
    );
}
function Audience({ e, update, state, cohort }) {
    const [q, search] = useState(""),
        [results, list] = useState([]);
    useEffect(() => {
        if (!q.trim()) {
            list([]);
            return;
        }
        let live = true;
        const timer = setTimeout(
            () =>
                request(base + "/members?q=" + encodeURIComponent(q))
                    .then((r) => {
                        if (live) list(r.data);
                    })
                    .catch(() => list([])),
            350,
        );
        return () => {
            live = false;
            clearTimeout(timer);
        };
    }, [q]);
    function toggle(k, id) {
        const a = e[k] || [];
        update({
            [k]: a.includes(id) ? a.filter((x) => x !== id) : [...a, id],
        });
    }
    return (
        <article>
            <h3>Audience</h3>
            <p>
                {cohort
                    ? "Select at least one role or member."
                    : "Empty selections include everyone."}{" "}
                Each additional filter narrows the audience.
            </p>
            <div className="am-line">
                {state.roles.map((r) => (
                    <button
                        key={r.id}
                        aria-pressed={e.roles?.includes(r.id) || false}
                        onClick={() => toggle("roles", r.id)}
                    >
                        {r.name}
                    </button>
                ))}
            </div>
            <input
                placeholder="Find by name, ID or username"
                value={q}
                onChange={(ev) => search(ev.target.value)}
            />
            <div className="am-line">
                {e.users?.map((id) => (
                    <button
                        key={id}
                        aria-pressed="true"
                        onClick={() => toggle("users", id)}
                    >
                        #{id} ×
                    </button>
                ))}
            </div>
            {q &&
                results.map((r) => (
                    <button key={r.id} onClick={() => toggle("users", r.id)}>
                        {r.name} #{r.id}
                    </button>
                ))}
        </article>
    );
}
const fieldName = (t) =>
    ({
        text: "Short text",
        document: "File upload (PDF)",
        photo: "Image upload",
        textarea: "Long text",
        radio: "Single choice",
        multi: "Multiple choice",
        dropdown: "Dropdown",
        mobile: "Phone number",
        heading: "Section heading",
        information: "Information text",
    })[t] || t.charAt(0).toUpperCase() + t.slice(1);
const commonTypes =
    "text textarea number email mobile date time dropdown radio multi rating document photo".split(
        " ",
    );
function Builder({ fields, update, event = false }) {
    const [fieldSearch, searchFields] = useState("");
    const fieldMenu = useRef(null);
    const [latest, focus] = useState(() => (event ? null : fields[0]?.id));
    const [type, choose] = useState("text");
    function addQuestion(kind, index = fields.length, source = null) {
        const id = "f" + uid().replaceAll("-", "");
        const next = [...fields];
        next.splice(
            index,
            0,
            source
                ? { ...source, id }
                : {
                      type: kind,
                      id,
                      label: fieldName(kind),
                      visible: true,
                      step: fields.at(-1)?.step || 1,
                  },
        );
        focus(id);
        update({ fields: next });
    }
    function move(i, j) {
        if (j < 0 || j >= fields.length) return;
        let a = [...fields];
        a.splice(j, 0, ...a.splice(i, 1));
        update({ fields: a });
    }
    return (
        <article className="fb-questions">
            <h3>
                Questions <small>{fields.length}</small>
            </h3>
            {!event && (
                <details className="form-field-menu" ref={fieldMenu}>
                    <summary><Plus size={15} /> Add Field</summary>
                    <div>
                    <input type="search" aria-label="Search field types" placeholder="Search field types" value={fieldSearch} onChange={(event) => searchFields(event.target.value)} />
                    {commonTypes.filter((kind) => fieldName(kind).toLowerCase().includes(fieldSearch.toLowerCase())).map((kind) => (
                        <button
                            key={kind}
                            type="button"
                            onClick={() => { addQuestion(kind); fieldMenu.current.open = false; searchFields(""); }}
                        >
                            <Plus size={14} />
                            {fieldName(kind)}
                        </button>
                    ))}
                    </div>
                </details>
            )}
            {fields.map((f, i) => {
                const input = controls(f, (p) =>
                    update({
                        fields: fields.map((x) =>
                            x === f ? { ...x, ...p } : x,
                        ),
                    }),
                );
                return (
                    <details
                        open={latest === f.id}
                        onToggle={(ev) => {
                            if (ev.currentTarget.open) focus(f.id);
                            else focus((id) => (id === f.id ? null : id));
                        }}
                        key={f.id}
                        onDragOver={(ev) => ev.preventDefault()}
                        onDrop={(ev) => {
                            ev.preventDefault();
                            const from = fields.findIndex(
                                (x) =>
                                    x.id ===
                                    ev.dataTransfer.getData("text/plain"),
                            );
                            if (from >= 0) move(from, i);
                        }}
                    >
                        <summary
                            draggable
                            onDragStart={(ev) =>
                                ev.dataTransfer.setData("text/plain", f.id)
                            }
                        >
                            <GripVertical size={16} />
                            <strong>
                                {i + 1}. {f.label}
                            </strong>
                            <span>{fieldName(f.type)}</span>
                        </summary>
                        <div className="am-grid">
                            {input(
                                "label",
                                "Question",
                                "text",
                                "The question shown to members.",
                                { onFocus: (event) => event.target.select() },
                            )}
                            {["multi", "dropdown", "radio"].includes(
                                f.type,
                            ) && (
                                <div className="mm-choices">
                                    {(f.options || "")
                                        .split(",")
                                        .map((value, n, options) => {
                                            const setChoices = (values) =>
                                                update({
                                                    fields: fields.map(
                                                        (field) =>
                                                            field === f
                                                                ? {
                                                                      ...field,
                                                                      options:
                                                                          values.join(
                                                                              ",",
                                                                          ),
                                                                  }
                                                                : field,
                                                    ),
                                                });
                                            return (
                                                <div key={n}>
                                                    <span aria-hidden>
                                                        {f.type === "multi"
                                                            ? "\u25a1"
                                                            : f.type === "radio"
                                                              ? "\u25cb"
                                                              : n + 1 + "."}
                                                    </span>
                                                    <input
                                                        aria-label={
                                                            "Option " + (n + 1)
                                                        }
                                                        placeholder={
                                                            "Option " + (n + 1)
                                                        }
                                                        value={value}
                                                        onChange={(ev) =>
                                                            setChoices(
                                                                options.map(
                                                                    (v, k) =>
                                                                        k === n
                                                                            ? ev
                                                                                  .target
                                                                                  .value
                                                                            : v,
                                                                ),
                                                            )
                                                        }
                                                    />
                                                    <button
                                                        aria-label={
                                                            "Remove option " +
                                                            (n + 1)
                                                        }
                                                        onClick={() =>
                                                            setChoices(
                                                                options.filter(
                                                                    (_, k) =>
                                                                        k !== n,
                                                                ),
                                                            )
                                                        }
                                                    >
                                                        <X size={15} />
                                                    </button>
                                                </div>
                                            );
                                        })}
                                    <button
                                        onClick={() =>
                                            update({
                                                fields: fields.map((field) =>
                                                    field === f
                                                        ? {
                                                              ...field,
                                                              options:
                                                                  (f.options ||
                                                                      "") + ",",
                                                          }
                                                        : field,
                                                ),
                                            })
                                        }
                                    >
                                        <Plus size={14} />
                                        Add option
                                    </button>
                                </div>
                            )}
                            {input(
                                "type",
                                "Field type",
                                (event
                                    ? types
                                    : [...new Set([...commonTypes, f.type])]
                                ).map((t) => [t, fieldName(t)]),
                                null,
                                {
                                    onChange: (ev) =>
                                        update({
                                            fields: fields.map((x) =>
                                                x === f
                                                    ? {
                                                          id: f.id,
                                                          label: f.label,
                                                          type: ev.target.value,
                                                          required:
                                                              f.required ??
                                                              false,
                                                          step: f.step || 1,
                                                          visible:
                                                              f.visible !==
                                                              false,
                                                          when: f.when,
                                                          equals: f.equals,
                                                      }
                                                    : x,
                                            ),
                                        }),
                                },
                            )}
                            {!["heading", "information", "payment"].includes(
                                f.type,
                            ) && input("required", "Required", "switch")}
                            {[
                                "text",
                                "textarea",
                                "mobile",
                                "email",
                                "number",
                                "dropdown",
                                "address",
                            ].includes(f.type) &&
                                input("placeholder", "Placeholder")}
                            {["photo", "document"].includes(f.type) && (
                                <>
                                    {input(
                                        "maxMB",
                                        f.type === "photo"
                                            ? "JPG, PNG or WebP limit (MB)"
                                            : "PDF limit (MB)",
                                        "number",
                                        "Up to 5 MB.",
                                        { min: 1, max: 5, placeholder: "5" },
                                    )}
                                </>
                            )}
                            {f.type === "date" && (
                                <>
                                    {input("minDate", "Earliest date", "date")}
                                    {input("maxDate", "Latest date", "date")}
                                </>
                            )}

                            {[
                                "number",
                                "text",
                                "multi",
                                "textarea",
                                "address",
                            ].includes(f.type) && (
                                <>
                                    {input("min", "Minimum", "number")}
                                    {input("max", "Maximum", "number")}
                                </>
                            )}
                        </div>
                        {(event ||
                            f.when ||
                            f.default ||
                            f.visible === false ||
                            f.step > 1) && (
                            <details className="fb-extra">
                                <summary>Additional settings</summary>
                                <div className="am-grid">
                                    {input("step", "Step", "number")}
                                    {input("visible", "Visible", "switch")}
                                    {input("default", "Default value")}
                                    {input("when", "Show when", [
                                        ["", "Always"],
                                        ...fields
                                            .slice(0, i)
                                            .map((x) => [x.id, x.label]),
                                    ])}
                                    {f.when && input("equals", "Answer equals")}
                                </div>
                            </details>
                        )}
                        <div className="am-line">
                            <button
                                onClick={() => addQuestion(f.type, i + 1, f)}
                            >
                                <Copy size={14} />
                                Duplicate
                            </button>
                            <button
                                disabled={i === 0}
                                onClick={() => move(i, i - 1)}
                            >
                                Move up
                            </button>
                            <button
                                disabled={i === fields.length - 1}
                                onClick={() => move(i, i + 1)}
                            >
                                Move down
                            </button>
                            <button
                                disabled={fields.some((x) => x.when === f.id)}
                                onClick={() =>
                                    update({
                                        fields: fields.filter((x) => x !== f),
                                    })
                                }
                            >
                                <Trash2 size={14} /> Delete
                            </button>
                        </div>
                    </details>
                );
            })}
            <div className="am-line">
                <select
                    aria-label="Field type"
                    value={type}
                    onChange={(ev) => choose(ev.target.value)}
                >
                    {(event ? types : commonTypes).map((t) => (
                        <option key={t} value={t}>
                            {fieldName(t)}
                        </option>
                    ))}
                </select>
                <button onClick={() => addQuestion(type)} className="publish">
                    <Plus size={15} />
                    Add field
                </button>
            </div>
        </article>
    );
}
function ResponseTable({
    entry,
    result,
    checked,
    choose,
    busy,
    remove,
    review,
    run,
}) {
    const columns = new Map(
        entry.fields
            .filter(
                (f) =>
                    f.visible !== false &&
                    !["heading", "information", "payment"].includes(f.type),
            )
            .map((f) => [f.id, f.label]),
    );
    for (const row of result.data)
        for (const key of Object.keys(row.answers))
            if (!columns.has(key)) columns.set(key, row.labels[key] || key);
    const keys = Array.from(columns.keys());
    return (
        <div
            className="fb-scroll"
            tabIndex={0}
            role="region"
            aria-label="Form responses"
        >
            <table aria-label={entry.title + " responses"}>
                <thead>
                    <tr>
                        <th>Select</th>
                        <th>Response</th>
                        <th>Member</th>
                        {keys.map((k) => (
                            <th key={k}>{columns.get(k)}</th>
                        ))}
                        <th>Submitted</th>
                        <th>Status</th>
                        <th>Actions</th>
                    </tr>
                </thead>
                <tbody>
                    {!result.data.length && (
                        <tr>
                            <td className="fb-empty" colSpan={keys.length + 6}>
                                No responses to display.
                            </td>
                        </tr>
                    )}
                    {result.data.map((r) => (
                        <tr key={r.id}>
                            <td>
                                {r.removable ? (
                                    <input
                                        type="checkbox"
                                        aria-label={"Select response " + r.id}
                                        disabled={busy}
                                        checked={checked.includes(r.id)}
                                        onChange={(ev) =>
                                            choose(
                                                ev.target.checked
                                                    ? [...checked, r.id]
                                                    : checked.filter(
                                                          (id) => id !== r.id,
                                                      ),
                                            )
                                        }
                                    />
                                ) : (
                                    "-"
                                )}
                            </td>
                            <td>
                                #{r.id}
                                <small>v{r.version}</small>
                            </td>
                            <td>
                                <strong>{r.name}</strong>
                                <small>
                                    {r.user_id && "ID #" + r.user_id + " - "}
                                    {r.source}
                                </small>
                            </td>
                            {keys.map((k) => {
                                const v = r.answers[k];
                                return (
                                    <td key={k}>
                                        {r.labels[k] &&
                                            r.labels[k] !== columns.get(k) && (
                                                <small>{r.labels[k]}</small>
                                            )}
                                        {v?.upload ? (
                                            <button
                                                onClick={() =>
                                                    run(() =>
                                                        download(
                                                            base +
                                                                "/responses/" +
                                                                r.id +
                                                                "/" +
                                                                k,
                                                        ),
                                                    )
                                                }
                                            >
                                                Download
                                            </button>
                                        ) : Array.isArray(v) ? (
                                            v.join(", ")
                                        ) : typeof v === "boolean" ? (
                                            v ? (
                                                "Yes"
                                            ) : (
                                                "No"
                                            )
                                        ) : (
                                            String(v ?? "-")
                                        )}
                                    </td>
                                );
                            })}
                            <td>{r.submitted_at}</td>
                            <td>
                                <span data-status={r.status}>{r.status}</span>
                                {r.remarks && <small>{r.remarks}</small>}
                                {r.payment_ref && (
                                    <small>
                                        INR {r.amount} / {r.payment_ref} /{" "}
                                        {r.verified_at ||
                                            "Awaiting bank verification"}
                                    </small>
                                )}
                            </td>
                            <td>
                                <div>
                                    {!["approved", "rejected"].includes(
                                        r.status,
                                    ) && (
                                        <>
                                            <button
                                                disabled={busy}
                                                onClick={() =>
                                                    review(r, "approved")
                                                }
                                            >
                                                Approve
                                            </button>
                                            <button
                                                disabled={busy}
                                                onClick={() =>
                                                    review(r, "rejected")
                                                }
                                            >
                                                Reject
                                            </button>
                                        </>
                                    )}
                                    {r.removable ? (
                                        <button
                                            className="fb-danger"
                                            disabled={busy}
                                            onClick={() => remove([r.id])}
                                        >
                                            Delete
                                        </button>
                                    ) : (
                                        <small>Payment record protected</small>
                                    )}
                                </div>
                            </td>
                        </tr>
                    ))}
                </tbody>
            </table>
        </div>
    );
}
function Records({ entry, fingerprint, form, run, busy }) {
    const report = form && entry.kind === "Forms" && !entry.poll;
    const [checked, choose] = useState([]);
    const [message, inform] = useState("");

    const [q, search] = useState(""),
        [status, filter] = useState(""),
        [result, set] = useState(null);
    const path = form
        ? base +
          "/responses/" +
          entry.id +
          "?q=" +
          encodeURIComponent(q) +
          "&status=" +
          encodeURIComponent(status)
        : base + "/tracking?fingerprint=" + fingerprint;
    const fetchPage = (page) =>
        request(path + "&page=" + page, { cacheBypass: true });
    const selectable =
        result?.data.filter((r) => r.removable).map((r) => r.id) || [];
    const load = (page) =>
        run(async () => {
            choose([]);
            inform("");
            set(await fetchPage(page));
        });
    useEffect(() => {
        if (report) load(1);
    }, [entry.id]);
    const remove = (ids) => {
        const count = ids.length;
        if (
            !count ||
            busy ||
            !confirm(
                "Permanently delete " +
                    count +
                    " response(s) and their attachments from " +
                    entry.title +
                    "? Members can submit again if eligible. This cannot be undone.",
            )
        )
            return;
        run(async () => {
            const response = await request(base + "/responses/" + entry.id, {
                method: "DELETE",
                body: { ids },
            });
            choose([]);
            inform(response.deleted + " response(s) deleted.");
            set(null);
            const page = await fetchPage(result.current_page);
            set(
                page.current_page > page.last_page
                    ? await fetchPage(page.last_page)
                    : page,
            );
        });
    };
    const review = (r, status) =>
        run(async () => {
            const remarks = prompt(
                "Remarks for the applicant",
                r.remarks || "",
            );
            if (remarks === null) return;
            const verifiedReference =
                r.payment_ref && !r.verified_at && status === "approved"
                    ? prompt(
                          "Check the settled amount in your bank account. Enter the matching transaction reference to confirm.",
                      )
                    : null;
            await request(base + "/responses/" + r.id, {
                method: "PATCH",
                body: { status, remarks, verifiedReference },
            });
            set(await fetchPage(result.current_page));
        });
    const excel = () =>
        run(async () => {
            const write = (await import("write-excel-file/browser")).default;
            const rows = [];
            let page = 1,
                data;
            do {
                data = await fetchPage(page++);
                rows.push(...data.data);
            } while (page <= data.last_page);
            await write([reportSheet(rows, form)]).toFile("report.xlsx");
        });
    return (
        <article>
            <h3>
                {report
                    ? entry.title + " / Responses"
                    : form
                      ? "Submissions"
                      : "Read and delivery activity"}
            </h3>
            {message && <p role="status">{message}</p>}
            <div className="am-line">
                {form && (
                    <>
                        <input
                            placeholder="Name or response ID"
                            value={q}
                            onChange={(ev) => search(ev.target.value)}
                        />
                        <select
                            value={status}
                            onChange={(ev) => filter(ev.target.value)}
                        >
                            <option value="">All statuses</option>
                            {[
                                "approved",
                                "rejected",
                                "pending",
                                "payment pending",
                            ].map((x) => (
                                <option key={x}>{x}</option>
                            ))}
                        </select>
                    </>
                )}
                <button onClick={() => load(1)}>Load records</button>
                <button onClick={excel}>Export Excel</button>
            </div>
            {result && (
                <>
                    <p>{result.total} records</p>
                    {report && selectable.length > 0 && (
                        <div className="am-line fb-delete">
                            <label>
                                <input
                                    type="checkbox"
                                    disabled={busy}
                                    checked={
                                        checked.length === selectable.length
                                    }
                                    onChange={(ev) =>
                                        choose(
                                            ev.target.checked ? selectable : [],
                                        )
                                    }
                                />{" "}
                                Select all on this page
                            </label>
                            <button
                                disabled={busy || !checked.length}
                                onClick={() => remove(checked)}
                            >
                                Delete selected ({checked.length})
                            </button>
                        </div>
                    )}
                    {report ? (
                        <ResponseTable
                            {...{
                                entry,
                                result,
                                checked,
                                choose,
                                busy,
                                remove,
                                review,
                                run,
                            }}
                        />
                    ) : (
                        result.data.map((r) => (
                            <article key={r.id || r.user_id}>
                                <b>
                                    {r.name} #{r.user_id}
                                </b>
                                {form ? (
                                    <>
                                        <p>
                                            #{r.id} · v{r.version} · {r.status}{" "}
                                            · {r.remarks}
                                        </p>
                                        {r.payment_ref && (
                                            <p>
                                                INR {r.amount} · {r.payment_ref}{" "}
                                                ·{" "}
                                                {r.verified_at ||
                                                    "Awaiting bank verification"}
                                            </p>
                                        )}
                                        {Object.entries(r.answers).map(
                                            ([k, v]) => (
                                                <p key={k}>
                                                    {r.labels[k]} ·{" "}
                                                    {v?.upload ? (
                                                        <button
                                                            onClick={() =>
                                                                run(() =>
                                                                    download(
                                                                        base +
                                                                            "/responses/" +
                                                                            r.id +
                                                                            "/" +
                                                                            k,
                                                                    ),
                                                                )
                                                            }
                                                        >
                                                            Download
                                                        </button>
                                                    ) : (
                                                        String(v)
                                                    )}
                                                </p>
                                            ),
                                        )}
                                        {!["rejected", "approved"].includes(
                                            r.status,
                                        ) && (
                                            <>
                                                <button
                                                    onClick={() =>
                                                        review(r, "approved")
                                                    }
                                                >
                                                    Approve
                                                </button>
                                                <button
                                                    onClick={() =>
                                                        review(r, "rejected")
                                                    }
                                                >
                                                    Reject
                                                </button>
                                            </>
                                        )}
                                    </>
                                ) : (
                                    <p>
                                        Read {r.read_at || "-"} · Acknowledged{" "}
                                        {r.ack_at || "-"} · Push {r.push || "-"}
                                    </p>
                                )}
                            </article>
                        ))
                    )}
                    <button
                        disabled={!result.prev_page_url}
                        onClick={() => load(result.current_page - 1)}
                    >
                        Previous
                    </button>
                    <button
                        disabled={!result.next_page_url}
                        onClick={() => load(result.current_page + 1)}
                    >
                        Next
                    </button>
                </>
            )}
        </article>
    );
}

function PollEditor({ entry, update, live, run }) {
    const [result, set] = useState(null);
    const field = entry.fields[0];
    const patch = (p) => update({ fields: [{ ...field, ...p }] });
    const input = controls(field, patch);
    const load = () =>
        run(async () =>
            set(
                await request(base + "/poll-results/" + entry.id, {
                    cacheBypass: true,
                }),
            ),
        );
    useEffect(() => {
        if (live) load();
    }, [entry.id, live]);
    return (
        <article>
            <h3>Poll</h3>
            <p>One vote per member. Duplicate this poll for a new round.</p>
            {input("label", "Question")}
            {input(
                "options",
                "Choices separated by commas",
                "textarea",
                "Add 2 to 20 different answers. Members select one.",
            )}
            {controls(entry, update)("success", "Thank-you message")}
            {live && (
                <>
                    <button onClick={load}>Refresh results</button>
                    {result && (
                        <>
                            <h3>{result.total} votes</h3>
                            {result.choices.map((c) => {
                                const percent = result.total
                                    ? Math.round((c.votes * 100) / result.total)
                                    : 0;
                                return (
                                    <div key={c.label}>
                                        <b>{c.label}</b> - {c.votes} ({percent}
                                        %)
                                        <progress
                                            style={{
                                                width: "100%",
                                                accentColor: "#880e4f",
                                            }}
                                            max={100}
                                            value={percent}
                                        />
                                    </div>
                                );
                            })}
                        </>
                    )}
                </>
            )}
        </article>
    );
}
function registrationPath(key) {
    const [type, id] = key.split(":");
    return type === "workshop"
        ? "/workshop-registration?workshop=" + id
        : "/melava-registration?campaign=" + id;
}
function RegistrationPicker({ state, onChoose, entries }) {
    const [workshops, setWorkshops] = useState([]);
    const [error, fail] = useState("");
    useEffect(() => {
        request("/workshop-events/active", { auth: false, cacheBypass: true })
            .then((r) => setWorkshops(r.data))
            .catch((e) => fail(e.message));
    }, []);
    return (
        <div className="am-grid">
            {[
                ["Melava", state.campaigns || [], "melava-campaigns", "melava"],
                ["Workshop", workshops, "workshop-events", "workshop"],
            ].map(([name, records, manage, list]) => {
                const active = records.filter(
                    (r) => !r.status || r.status === "active",
                );
                return (
                    <article key={name}>
                        <h3>{name} registration</h3>
                        <p>
                            Use the existing form, fees and registration list.
                        </p>
                        {name === "Workshop" && error && (
                            <p role="alert">{error}</p>
                        )}
                        {!active.length && <p>No active {name} events.</p>}
                        {active.map((r) => {
                            const key = name.toLowerCase() + ":" + r.id;
                            const linked = entries.find(
                                (x) => x.registration === key,
                            );
                            return (
                                <div key={key} className="am-line">
                                    <strong>{r.title}</strong>
                                    <button
                                        onClick={() => onChoose(key, r, linked)}
                                    >
                                        {linked
                                            ? "Configure"
                                            : "Use existing form"}
                                    </button>
                                </div>
                            );
                        })}
                        <div className="am-line">
                            <a href={"/admin/" + manage}>Manage events</a>
                            <a href={"/admin/" + list}>View registrations</a>
                        </div>
                    </article>
                );
            })}
        </div>
    );
}
export function Programs({
    s,
    edit,
    state,
    page,
    run,
    publishEntry,
    saveDraft,
    busy,
    onFormDeleted,
    scope,
    editorId,
    editorSection,
    onSelectForm,
}) {
    const [published, report] = useState(null);
    const [selected, setSelected] = useState("");
    const select = (id, section = "Basic") => page === "Forms" && onSelectForm ? onSelectForm(id, section) : setSelected(id);
    const [q, search] = useState(""),
        [filter, status] = useState(""),
        [category, setCategory] = useState("");
    const [list, setList] = useState(
        () => localStorage.getItem("aw-view") === "list",
    );
    const layout = (value) => {
        setList(value);
        localStorage.setItem("aw-view", value ? "list" : "grid");
    };
    const deleteRef = useRef(null);
    const [removal, reviewRemoval] = useState(null);
    const inspectRemoval = (item) =>
        run(async () => {
            const saved = state.settings.entries.some((x) => x.id === item.id);
            const impact = saved
                ? await request(base + "/forms/" + item.id + "/deletion", {
                      cacheBypass: true,
                  })
                : null;
            if (saved && impact.version !== state.version)
                throw new Error("Form changed. Reload before deleting.");
            reviewRemoval({ item, impact });
            deleteRef.current.showModal();
        });
    const removeForm = () =>
        run(async () => {
            const { item, impact } = removal;
            if (impact) {
                try {
                    const result = await request(base + "/forms/" + item.id, {
                        method: "DELETE",
                        body: { confirm: true, snapshot: impact.snapshot },
                    });
                    onFormDeleted(result.data);
                } catch (error) {
                    deleteRef.current.close();
                    throw error;
                }
            }
            edit((current) => ({
                ...current,
                entries: current.entries.filter((x) => x.id !== item.id),
            }));
            deleteRef.current.close();
        });

    const [section, show] = useState(editorSection || "Basic");
    const simple = page === "Forms";
    const entries = s.entries.filter(
            (e) => e.kind === page && (scope !== "Polls" || e.poll),
        ),
        categoryOf = (x) =>
            x.category || (x.poll ? "Poll" : simple ? "Form" : x.placement),
        categories = [...new Set(entries.map(categoryOf).filter(Boolean))],
        filtered = entries.filter(
            (x) =>
                (!filter || statusOf(x) === filter) &&
                (!category || categoryOf(x) === category) &&
                x.title.toLowerCase().includes(q.toLowerCase()),
        ),
        e = entries.find((x) => x.id === (page === "Forms" && onSelectForm ? editorId : selected)),
        form = ["Forms", "Events"].includes(page) && !e?.registration;
    const add = (source = {}) => {
        const id = uid();
        edit({
            ...s,
            entries: [
                ...s.entries,
                {
                    kind: page,
                    placement:
                        page === "Notifications"
                            ? "notifications"
                            : page === "Events"
                              ? "events"
                              : "home",
                    group: "all",
                    fields: [],
                    users: [],
                    roles: [],
                    dismissible: true,
                    enabled: true,
                    nav: true,
                    icon: "information-circle",
                    ...source,
                    ...(source.id && source.publicWebsite
                        ? { publicWebsite: false }
                        : {}),
                    title: source.registration
                        ? source.title
                        : source.title
                          ? source.title + " copy"
                          : source.poll
                            ? "New poll"
                            : page === "Forms"
                              ? "New form"
                              : page === "Announcements"
                                ? "New announcement"
                                : "New " + managementPages[page][1],
                    id,
                    status: "draft",
                },
            ],
        });
        show("Basic");
        select(id);
    };
    const update = (patch) => {
        edit((current) => {
        const currentEntry = current.entries.find((item) => item.id === e.id);
        if (!currentEntry) return current;
        const next = { ...currentEntry, ...patch };
        if (
            next.publicWebsite &&
            (next.users?.length ||
                next.roles?.length ||
                next.registered ||
                next.cohort ||
                next.registrationStatus ||
                (next.group && next.group !== "all") ||
                ["profile", "notifications"].includes(next.placement))
        )
            next.publicWebsite = false;
        return { ...current, entries: current.entries.map((x) => (x.id === e.id ? next : x)) };
        });
    };
    if (page === "Pages") return <CustomScreens {...{s,edit,state,run,busy,uid,Audience}} setState={onFormDeleted}/>;
    if (simple && editorId && !e) return (
        <section className="form-page">
            <button onClick={() => select("")}><ArrowLeft size={15} /> Back to Forms &amp; Polls</button>
            <h1>Form unavailable</h1>
            <p>This form is not in the current workspace. Open its saved draft from History, or return to Forms &amp; Polls.</p>
        </section>
    );
    if (!e)
        return (
            <div className={simple ? "fb-library" : undefined}>
                {simple && (
                    <ConfirmationModal
                        dialogRef={deleteRef}
                        className="fb-confirm"
                        aria-labelledby="fb-delete-heading"
                        onCancel={(event) => {
                            if (busy) event.preventDefault();
                        }}
                        onClose={() => reviewRemoval(null)}
                    >
                        {removal && (
                            <>
                                <h3 id="fb-delete-heading">
                                    Delete {removal.item.poll ? "poll" : "form"}
                                    ?
                                </h3>
                                <p>
                                    Are you sure you want to delete{" "}
                                    <strong>
                                        {removal.impact?.title ||
                                            removal.item.title ||
                                            "Untitled"}
                                    </strong>
                                    ?
                                </p>
                                <div className="fb-impact">
                                    <strong>
                                        1 {removal.item.poll ? "poll" : "form"}
                                    </strong>{" "}
                                    &middot; {removal.impact?.count ?? 0}{" "}
                                    responses (including votes) &middot;{" "}
                                    {removal.impact?.files ?? 0} attachments
                                </div>
                                <p>
                                    {removal.impact
                                        ? "This immediately removes it from the app and permanently deletes all its responses and uploaded files. This cannot be undone. Version history and saved drafts remain."
                                        : "This removes the unpublished item from this workspace. Saved drafts remain unchanged."}
                                </p>
                                <div className="am-line">
                                    <button
                                        autoFocus
                                        disabled={busy}
                                        onClick={() =>
                                            deleteRef.current.close()
                                        }
                                    >
                                        Cancel
                                    </button>
                                    <button
                                        className="fb-danger"
                                        disabled={busy}
                                        onClick={removeForm}
                                    >
                                        {busy ? "Deleting..." : "Yes, delete"}
                                    </button>
                                </div>
                            </>
                        )}
                    </ConfirmationModal>
                )}
                <div className="aw-create">
                    {scope === "Overview" && (
                        <div>
                            <h2>Recent Forms</h2>
                            <p>Create, configure and manage dynamic forms.</p>
                        </div>
                    )}
                    <div className="am-line">
                        {page !== "Events" && scope !== "Polls" && (
                            <button className="publish" onClick={() => add()}>
                                <Plus size={16} />
                                {simple ? "Create New Form" : "Create new"}
                            </button>
                        )}
                        {page === "Forms" && (
                            <button
                                onClick={() =>
                                    add({
                                        poll: true,
                                        fields: [
                                            {
                                                id: "fpollvote",
                                                label: "Your question",
                                                options: "Yes, No",
                                                required: true,
                                                visible: true,
                                                type: "radio",
                                                step: 1,
                                            },
                                        ],
                                    })
                                }
                            >
                                <ChartColumn size={16} />
                                Create Poll
                            </button>
                        )}
                    </div>
                </div>
                <SearchFilterToolbar
                    {...{
                        q,
                        search,
                        filter,
                        status,
                        list,
                        layout,
                        category,
                        setCategory,
                        categories,
                    }}
                />
                {page === "Events" && (
                    <RegistrationPicker
                        state={state}
                        entries={entries}
                        onChoose={(registration, record, linked) =>
                            linked
                                ? select(linked.id)
                                : add({
                                      registration,
                                      title: record.title,
                                      button: "Register",
                                      icon: "calendar",
                                  })
                        }
                    />
                )}
                {filtered.length ? (
                    <div className={"aw-cards" + (list ? " list" : "")}>
                        {(scope === "Overview"
                            ? filtered.slice().reverse()
                            : filtered
                        ).map((x) => (
                            <FormCard
                                key={x.id}
                                item={x}
                                busy={busy}
                                configure={() => {
                                    show("Basic");
                                    select(x.id);
                                }}
                                report={
                                    simple &&
                                    !x.poll &&
                                    state.fingerprints[x.id]
                                        ? () => {
                                              show("Responses");
                                              select(x.id, "Responses");
                                          }
                                        : null
                                }
                                duplicate={
                                    !x.registration ? () => add(x) : null
                                }
                                remove={
                                    simple && !x.registration
                                        ? () => inspectRemoval(x)
                                        : null
                                }
                            />
                        ))}
                    </div>
                ) : (
                    <EmptyState />
                )}
            </div>
        );
    const everyone =
        !e.users?.length &&
        !e.roles?.length &&
        !e.cohort &&
        !e.registered &&
        (!e.group || e.group === "all");
    const input = controls(e, update),
        fingerprint = state.fingerprints[e.id];
    const preview = (
        <aside>
            <small>Mobile preview · {e.placement}</small>
            <article
                style={{
                    background: s.theme.light.bg,
                    color: s.theme.light.ink,
                }}
            >
                {/^https?:\/\//i.test(e.image) && (
                    <img
                        src={e.image}
                        referrerPolicy="no-referrer"
                        alt=""
                        width="100%"
                    />
                )}
                <h3 style={{ color: s.theme.light.brand }}>{e.title}</h3>
                <p>{e.body}</p>
                {!!e.images?.filter(Boolean).length && <div className="form-preview-gallery">
                    {e.images.filter(Boolean).map((url, index) => <img key={index} src={url} alt={`Gallery image ${index + 1}`} referrerPolicy="no-referrer" />)}
                </div>}
                {e.video && <video key={e.video} src={e.video} controls preload="metadata" />}
                {e.document && /^https?:\/\//i.test(e.document) && <a href={e.document} target="_blank" rel="noopener noreferrer">View document (PDF)</a>}
                {e.eventDate} {e.venue}
                {e.fields
                    .filter((f) => f.visible !== false)
                    .map((f) => (
                        <p key={f.id}>
                            <strong>
                                {f.label}
                                {f.required ? " *" : ""}
                            </strong>
                            <br />
                            {simple ? (
                                ["heading", "information"].includes(
                                    f.type,
                                ) ? null : f.options ? (
                                    f.options.split(",").map((choice, i) => (
                                        <span className="fb-choice" key={i}>
                                            {choice.trim()}
                                        </span>
                                    ))
                                ) : (
                                    <span className="fb-answer">
                                        {f.default ||
                                            f.placeholder ||
                                            fieldName(f.type)}
                                    </span>
                                )
                            ) : (
                                f.options ||
                                f.default ||
                                f.placeholder ||
                                f.type
                            )}
                        </p>
                    ))}
                {(form || e.link || e.registration) && (
                    <div
                        style={{
                            background: s.theme.light.button,
                            color: "white",
                            padding: 12,
                            borderRadius: s.theme.radius,
                            textAlign: "center",
                        }}
                    >
                        {form
                            ? e.submitLabel || (e.poll ? "Vote" : "Submit")
                            : e.button || "Open"}
                    </div>
                )}
            </article>
        </aside>
    );
    if (simple) {
        const tabs = [
            ["Basic", "Basic Details"],
            ["Questions", "Questions"],
            ["Display", "Display & access"],
            ["Publish", "Submission settings"],
            ...(fingerprint && !e.poll ? [["Responses", "Responses"]] : []),
        ];
        const reportOpen = section === "Responses";
        const restricted = !everyone || !!e.registrationStatus;
        const paid = Number(e.amount) > 0;
        const invalid = !e.title.trim()
            ? "Enter a title."
            : !e.fields.length
              ? "Add a question before publishing."
              : e.fields.some((f) => !f.label?.trim())
                ? "Enter a label for each field."
                : e.fields.some(
                        (f) =>
                            ["radio", "multi", "dropdown"].includes(f.type) &&
                            !f.options?.trim(),
                    )
                  ? "Add choices for each selection field."
                  : e.starts && e.ends && e.starts >= e.ends
                    ? "End date must follow start date."
                    : "";
        const changeType = (poll) => {
            if (poll === !!e.poll) return;
            if (
                e.fields.length &&
                !confirm(
                    "Changing type will replace the questions in this draft. Continue?",
                )
            )
                return;
            update({
                poll,
                approval: false,
                multiple: false,
                fields: poll
                    ? [
                          {
                              id: "f" + uid().replaceAll("-", ""),
                              label: "Your question",
                              type: "radio",
                              options: "Yes, No",
                              required: true,
                              visible: true,
                              step: 1,
                          },
                      ]
                    : [],
            });
        };
        const done =
            published?.id === e.id &&
            published.version === state.version &&
            JSON.stringify(e) ===
                JSON.stringify(
                    state.settings.entries.find((x) => x.id === e.id),
                );
        return (
            <section className="form-page mm-form-editor" aria-label="Form editor">
                <header className="form-page-header">
                    <div>
                    <button onClick={() => select("")}>
                        <ArrowLeft size={15} />
                        Back to Forms &amp; Polls
                    </button>
                    <h1>{state.settings.entries.some((item) => item.id === e.id) ? "Edit Form" : "Create New Form"}</h1>
                    </div>
                    <div className="form-page-actions">
                    <details className="form-secondary-actions">
                        <summary aria-label="More form actions">•••</summary>
                        <button onClick={() => add(e)}>
                        <Copy size={15} />
                        Duplicate
                        </button>
                    </details>
                    {!reportOpen && (
                        <>
                            <button disabled={busy} onClick={() => saveDraft()}>
                                Save draft
                            </button>
                            <button
                                className="publish"
                                disabled={busy || !!invalid || done}
                                onClick={async () => {
                                    const version = await publishEntry(e);
                                    if (version)
                                        report({
                                            id: e.id,
                                            version,
                                        });
                                }}
                            >
                                {e.enabled === false
                                    ? "Publish as disabled"
                                    : e.poll
                                      ? "Publish poll"
                                      : "Publish form"}
                            </button>
                        </>
                    )}
                    </div>
                </header>
                <nav className="fb-tabs" aria-label="Form creation steps">
                    {tabs.map(([key, label]) => (
                        <button
                            key={key}
                            aria-pressed={section === key}
                            onClick={() => show(key)}
                        >
                            {label}
                        </button>
                    ))}
                </nav>
                {!reportOpen && invalid && (
                    <small role="status">{invalid}</small>
                )}
                {!reportOpen && done && (
                    <p role="status">Published in version {state.version}.</p>
                )}
                {reportOpen ? (
                    <div className="fb-report">
                        <Records
                            key={e.id}
                            {...{ entry: e, fingerprint, form, run, busy }}
                        />
                    </div>
                ) : (
                    <>
                        <div className="mm-create">
                            <div>
                                {section === "Basic" && (
                                    <section className="mm-form-heading">
                                        <label>
                                            Form type
                                            <select
                                                value={e.poll ? "poll" : "form"}
                                                disabled={!!fingerprint || paid}
                                                onChange={(ev) =>
                                                    changeType(
                                                        ev.target.value ===
                                                            "poll",
                                                    )
                                                }
                                            >
                                                <option value="form">
                                                    Form
                                                </option>
                                                <option value="poll">
                                                    Poll
                                                </option>
                                            </select>
                                        </label>
                                        <label htmlFor="form-title">Form title</label>
                                        <input id="form-title"
                                            className="mm-form-title"
                                            aria-label="Form title"
                                            placeholder="e.g. Melava registration or Member feedback"
                                            value={e.title}
                                            onFocus={(ev) => ev.target.select()}
                                            onChange={(ev) =>
                                                update({
                                                    title: ev.target.value,
                                                })
                                            }
                                        />
                                        <label htmlFor="form-description">Form description</label>
                                        <textarea id="form-description"
                                            aria-label="Description"
                                            rows={2}
                                            placeholder="Explain what this form is for and what members need to provide."
                                            value={e.body || ""}
                                            onChange={(ev) =>
                                                update({
                                                    body: ev.target.value,
                                                })
                                            }
                                        />
                                        <details>
                                            <summary>
                                                <ImageIcon size={16} /> Media &amp; links (optional)
                                            </summary>
                                            <div className="form-media-grid">
                                                <FormMediaInput label="Image or banner" kind="image" value={e.image} onChange={image => update({ image })} {...{ busy, run }} />
                                                <FormMediaInput label="Photo gallery" kind="image" multiple value={e.images} onChange={images => update({ images })} {...{ busy, run }} />
                                                <FormMediaInput label="Video" kind="video" value={e.video} onChange={video => update({ video })} {...{ busy, run }} />
                                                <FormMediaInput label="Document" kind="document" value={e.document} onChange={document => update({ document })} {...{ busy, run }} />
                                            </div>
                                            {input("link", "Action URL", "url", "Optional page to open when the action button is pressed.", { placeholder: "https://example.com/event-details" })}
                                            {e.link &&
                                                input("button", "Action label", "text", "Text shown on the action button.", { placeholder: "e.g. View event details" })}
                                        </details>
                                    </section>
                                )}
                                {section === "Questions" &&
                                    (e.poll ? (
                                        <PollEditor
                                            key={e.id}
                                            entry={e}
                                            update={update}
                                            live={!!fingerprint}
                                            run={run}
                                        />
                                    ) : (
                                        <Builder
                                            fields={e.fields}
                                            update={update}
                                        />
                                    ))}
                                {section === "Display" && (
                                    <>
                                        <article>
                                            <h3>Display &amp; access</h3>
                                            {input(
                                                "placement",
                                                "Display location",
                                                [
                                                    "home",
                                                    "profile",
                                                    "notifications",
                                                    "popup",
                                                    "fullscreen",
                                                    "events",
                                                    "announcements",
                                                ],
                                            )}
                                            <Switch
                                                name="Enable"
                                                value={e.enabled !== false}
                                                onChange={(enabled) =>
                                                    update({ enabled })
                                                }
                                            />
                                            <Switch
                                                name="Public website (no login)"
                                                value={e.publicWebsite}
                                                disabled={
                                                    !e.publicWebsite &&
                                                    (restricted ||
                                                        paid ||
                                                        [
                                                            "profile",
                                                            "notifications",
                                                        ].includes(e.placement))
                                                }
                                                onChange={(publicWebsite) =>
                                                    update({ publicWebsite })
                                                }
                                            />
                                            <small>
                                                {restricted
                                                    ? "Restricted to selected members."
                                                    : paid
                                                      ? "Payment requires a member account."
                                                      : [
                                                              "notifications",
                                                              "profile",
                                                          ].includes(
                                                              e.placement,
                                                          )
                                                        ? "Choose a public display location for guest access."
                                                        : e.publicWebsite
                                                          ? "Guests and members can respond."
                                                          : "All eligible signed-in members can respond."}
                                            </small>
                                            <div className="am-grid">
                                                {input(
                                                    "starts",
                                                    "Start date",
                                                    "datetime-local",
                                                )}
                                                {input(
                                                    "ends",
                                                    "End date",
                                                    "datetime-local",
                                                )}
                                            </div>
                                            {!e.poll && !paid && (
                                                <Switch
                                                    name="Allow multiple submissions"
                                                    value={e.multiple}
                                                    onChange={(multiple) =>
                                                        update({ multiple })
                                                    }
                                                />
                                            )}
                                            {!e.multiple &&
                                                input(
                                                    "showAfterSubmit",
                                                    "Show confirmation after submission",
                                                    "switch",
                                                )}
                                            <details>
                                                <summary>
                                                    Choose audience{" "}
                                                    {restricted
                                                        ? "(restricted)"
                                                        : "(everyone)"}
                                                </summary>
                                                <button
                                                    onClick={() =>
                                                        update({
                                                            users: [],
                                                            roles: [],
                                                            cohort: null,
                                                            group: "all",
                                                            registered: null,
                                                            registrationStatus:
                                                                null,
                                                        })
                                                    }
                                                >
                                                    Everyone
                                                </button>
                                                <Audience
                                                    {...{ e, state, update }}
                                                />
                                                <article>
                                                    {input(
                                                        "group",
                                                        "Candidate group",
                                                        [
                                                            "all",
                                                            "bride",
                                                            "groom",
                                                            "verified",
                                                            "unverified",
                                                            "with-profile",
                                                            "without-profile",
                                                        ],
                                                    )}
                                                    {input(
                                                        "cohort",
                                                        "Membership group",
                                                        [
                                                            [
                                                                "",
                                                                "Any membership",
                                                            ],
                                                            ...(
                                                                s.policy
                                                                    .cohorts ||
                                                                []
                                                            ).map((g) => [
                                                                g.id,
                                                                g.title,
                                                            ]),
                                                        ],
                                                    )}
                                                    {e.registered &&
                                                        input(
                                                            "registrationStatus",
                                                            "Registration status",
                                                            [
                                                                [
                                                                    "",
                                                                    "Any status",
                                                                ],
                                                                "pending",
                                                                "payment pending",
                                                                "approved",
                                                                "rejected",
                                                            ],
                                                        )}
                                                    {input(
                                                        "registered",
                                                        "Previously registered for",
                                                        [
                                                            [
                                                                "",
                                                                "Any registration",
                                                            ],
                                                            ...s.entries
                                                                .filter(
                                                                    (x) =>
                                                                        x !==
                                                                            e &&
                                                                        [
                                                                            "Forms",
                                                                            "Events",
                                                                        ].includes(
                                                                            x.kind,
                                                                        ),
                                                                )
                                                                .map((x) => [
                                                                    x.id,
                                                                    x.title,
                                                                ]),
                                                        ],
                                                    )}
                                                </article>
                                            </details>
                                            <details>
                                                <summary>
                                                    Display order and limits
                                                </summary>
                                                {input(
                                                    "order",
                                                    "Display order",
                                                    "number",
                                                )}
                                                {input(
                                                    "priority",
                                                    "Priority",
                                                    "number",
                                                )}
                                                {input(
                                                    "pinned",
                                                    "Pin first",
                                                    "switch",
                                                )}
                                                {input(
                                                    "dismissible",
                                                    "Allow dismissal",
                                                    "switch",
                                                )}
                                                {input("icon", "Icon", [
                                                    "information-circle",
                                                    "warning",
                                                    "heart",
                                                    "calendar",
                                                    "notifications",
                                                    "alert-circle",
                                                ])}
                                                {input(
                                                    "opens",
                                                    "Open submissions",
                                                    "datetime-local",
                                                )}
                                                {input(
                                                    "closes",
                                                    "Close submissions",
                                                    "datetime-local",
                                                )}
                                                {input(
                                                    "limit",
                                                    "Maximum responses",
                                                    "number",
                                                )}
                                                {!e.poll && (
                                                    <>
                                                        {input(
                                                            "approval",
                                                            "Require approval",
                                                            "switch",
                                                        )}
                                                        {input(
                                                            "terms",
                                                            "Terms",
                                                            "textarea",
                                                        )}
                                                        {!e.multiple &&
                                                            !e.publicWebsite &&
                                                            input(
                                                                "amount",
                                                                "Amount in INR",
                                                                "number",
                                                            )}
                                                        {paid &&
                                                            input(
                                                                "gateway",
                                                                "Payment verification",
                                                                [
                                                                    [
                                                                        "bank",
                                                                        "Bank transfer",
                                                                    ],
                                                                    [
                                                                        "razorpay",
                                                                        "Razorpay",
                                                                    ],
                                                                ],
                                                            )}
                                                        {paid &&
                                                            e.gateway !==
                                                                "razorpay" &&
                                                            input(
                                                                "paymentLink",
                                                                "Payment URL",
                                                                "url",
                                                            )}
                                                    </>
                                                )}
                                            </details>
                                        </article>
                                    </>
                                )}
                                {section === "Publish" && (
                                    <article>
                                        <h3>Submission settings</h3>
                                        {input(
                                            "submitLabel",
                                            "Submit button text",
                                        )}
                                        {input(
                                            "success",
                                            "Success message",
                                            "textarea",
                                        )}
                                        {input(
                                            "successEffect",
                                            "Mobile celebration",
                                            [
                                                ["", "Use application setting"],
                                                ["balloons", "Balloons"],
                                                ["confetti", "Confetti"],
                                                ["hearts", "Hearts"],
                                                ["fireworks", "Fireworks"],
                                                ["none", "None"],
                                            ],
                                        )}
                                        <details>
                                            <summary>Release settings</summary>
                                            {input("status", "Publication", [
                                                ["draft", "Unpublished"],
                                                [
                                                    "published",
                                                    "Publish with release",
                                                ],
                                                ["archived", "Archived"],
                                            ])}
                                        </details>
                                    </article>
                                )}
                            </div>
                            {preview}
                        </div>
                    </>
                )}
            </section>
        );
    }
    return (
        <div>
            <div className="am-line">
                <button onClick={() => select("")}>Back to list</button>
                {input("status", "Publication", [
                    ["draft", "Unpublished"],
                    ["published", "Publish with release"],
                    ["archived", "Archived"],
                ])}
                {!e.registration && (
                    <button onClick={() => add(e)}>Duplicate</button>
                )}
                {e.registration && (
                    <button
                        className="publish"
                        disabled={
                            busy ||
                            (e.status === "published" &&
                                e.enabled !== false &&
                                JSON.stringify(e) ===
                                    JSON.stringify(
                                        state.settings.entries.find(
                                            (x) => x.id === e.id,
                                        ),
                                    ))
                        }
                        onClick={async () => {
                            const version = await publishEntry(e);
                            if (version) report({ id: e.id, version });
                        }}
                    >
                        {busy
                            ? "Saving..."
                            : e.poll
                              ? "Publish poll"
                              : e.registration
                                ? "Publish registration link"
                                : "Publish form"}
                    </button>
                )}
            </div>
            {e.registration && (
                <p role="status">
                    {published?.id === e.id
                        ? "Registration link published. "
                        : ""}
                    The existing {e.registration.split(":")[0]} form handles
                    registration and payment.{" "}
                    <a
                        target="_blank"
                        rel="noopener"
                        href={registrationPath(e.registration)}
                    >
                        Preview form
                    </a>
                </p>
            )}
            <div className="mp-work">
                <div>
                    <article>
                        <div className="am-grid">
                            {input("title", "Title")}
                            {input("placement", "Display location", [
                                "home",
                                "profile",
                                "notifications",
                                "popup",
                                "fullscreen",
                                "events",
                                "announcements",
                            ])}
                            {input("starts", "Show from", "datetime-local")}
                            {input("ends", "Expire at", "datetime-local")}
                            {input("order", "Display order", "number")}
                            {input("priority", "Priority", "number")}
                            {input("pinned", "Pin first", "switch")}
                            {input("enabled", "Enable", "switch")}
                            {input("icon", "Icon", [
                                ["information-circle", "ⓘ Information"],
                                ["warning", "⚠ Warning"],
                                ["heart", "♥ Heart"],
                                ["calendar", "▣ Calendar"],
                                ["notifications", "◉ Notification"],
                                ["alert-circle", "! Important"],
                            ])}
                            {page === "Warnings" &&
                                input(
                                    "severity",
                                    "Warning type",
                                    [
                                        "Information",
                                        "Reminder",
                                        "Warning",
                                        "Important",
                                        "Restriction",
                                        "Suspension",
                                    ],
                                    "Restriction and Suspension block candidate access until expiry or revocation.",
                                )}
                            {[
                                "Announcements",
                                "Warnings",
                                "Notifications",
                            ].includes(page) &&
                                input(
                                    "ack",
                                    "Require acknowledgement",
                                    "switch",
                                )}
                            {input("dismissible", "Allow dismissal", "switch")}
                            {page === "Notifications" &&
                                input(
                                    "push",
                                    "Send push alert",
                                    "switch",
                                    "Sends a private alert to opted-in devices when the scheduler runs.",
                                )}
                            {page === "Content" &&
                                input("category", "Content type", [
                                    "Banner",
                                    "Welcome",
                                    "Promotion",
                                    "Information",
                                    "FAQ",
                                    "Support",
                                    "Terms",
                                    "Privacy",
                                    "Contact",
                                    "Empty state",
                                ])}
                        </div>
                        {input("body", "Message", "textarea")}
                        {input("image", "Poster or image URL", "url")}
                        <label className="mp-control">
                            Gallery URLs, one per line
                            <textarea
                                value={e.images?.join("\n") || ""}
                                onChange={(ev) =>
                                    update({
                                        images: ev.target.value.split("\n"),
                                    })
                                }
                            />
                        </label>
                        <div className="am-grid">
                            {input("video", "Video URL", "url")}
                            {input("document", "Document URL", "url")}
                            {!e.registration &&
                                input("link", "Action URL", "url")}
                            {(e.link || e.registration) &&
                                input("button", "Action label")}{" "}
                            {form &&
                                input("submitLabel", "Submit button label")}
                        </div>
                    </article>
                    {
                        <>
                            <Audience {...{ e, state, update }} />
                            <article>
                                {input("group", "Candidate group", [
                                    "all",
                                    "bride",
                                    "groom",
                                    "verified",
                                    "unverified",
                                    "with-profile",
                                    "without-profile",
                                ])}
                                {input("cohort", "Membership group", [
                                    ["", "Any membership"],
                                    ...(s.policy.cohorts || []).map((g) => [
                                        g.id,
                                        g.title,
                                    ]),
                                ])}
                                {e.registered &&
                                    input(
                                        "registrationStatus",
                                        "Registration status",
                                        [
                                            ["", "Any status"],
                                            "pending",
                                            "payment pending",
                                            "approved",
                                            "rejected",
                                        ],
                                    )}
                                {input(
                                    "registered",
                                    "Previously registered for",
                                    [
                                        ["", "Any registration"],
                                        ...s.entries
                                            .filter(
                                                (x) =>
                                                    x !== e &&
                                                    [
                                                        "Forms",
                                                        "Events",
                                                    ].includes(x.kind),
                                            )
                                            .map((x) => [x.id, x.title]),
                                    ],
                                )}
                            </article>
                        </>
                    }
                    {form && (
                        <>
                            <article>
                                <h3>Registration</h3>
                                <div className="am-grid">
                                    {page === "Events" && (
                                        <>
                                            {input(
                                                "campaign",
                                                "Link existing Melava",
                                                [
                                                    ["", "Standalone event"],
                                                    ...(
                                                        state.campaigns || []
                                                    ).map((c) => [
                                                        c.id,
                                                        c.title +
                                                            " · INR " +
                                                            c.registration_fee +
                                                            " · " +
                                                            c.status,
                                                    ]),
                                                ],
                                                "Approved members are added to this campaign. Use the same registration fee.",
                                            )}
                                            {input(
                                                "venue",
                                                "Venue and location",
                                            )}
                                            {input(
                                                "eventDate",
                                                "Event date",
                                                "datetime-local",
                                            )}
                                        </>
                                    )}
                                    {input(
                                        "opens",
                                        "Open registration",
                                        "datetime-local",
                                    )}
                                    {input(
                                        "closes",
                                        "Close registration",
                                        "datetime-local",
                                    )}
                                    {input(
                                        "limit",
                                        "Capacity",
                                        "number",
                                        "One response per user. Leave empty for unlimited attendees.",
                                    )}
                                    {input(
                                        "amount",
                                        "Amount in INR",
                                        "number",
                                        "Zero for free. Paid entries require bank reconciliation.",
                                    )}
                                    {!!e.amount &&
                                        input(
                                            "gateway",
                                            "Payment verification",
                                            [
                                                [
                                                    "bank",
                                                    "Manual bank verification",
                                                ],
                                                ["razorpay", "Razorpay"],
                                            ],
                                        )}
                                    {!!e.amount &&
                                        e.gateway !== "razorpay" &&
                                        input(
                                            "paymentLink",
                                            "Hosted payment URL",
                                            "url",
                                        )}
                                    {input(
                                        "approval",
                                        "Require approval",
                                        "switch",
                                    )}
                                    {page === "Events" &&
                                        input(
                                            "editable",
                                            "Allow resubmission",
                                            "switch",
                                            "Approved and verified responses are locked.",
                                        )}
                                </div>
                                {input("terms", "Terms", "textarea")}
                                {input("success", "Confirmation message")}
                                {input(
                                    "template",
                                    "Copy fields from",
                                    [
                                        ["", "Choose form"],
                                        ...s.entries
                                            .filter(
                                                (x) =>
                                                    x.kind === "Forms" &&
                                                    x !== e,
                                            )
                                            .map((x) => [x.id, x.title]),
                                    ],
                                    null,
                                    {
                                        value: "",
                                        onChange: (ev) => {
                                            const source = s.entries.find(
                                                (x) => x.id === ev.target.value,
                                            );
                                            if (
                                                source &&
                                                confirm(
                                                    "Replace fields with this form snapshot?",
                                                )
                                            )
                                                update({
                                                    fields: source.fields,
                                                });
                                        },
                                    },
                                )}
                            </article>
                            {
                                <Builder
                                    event
                                    fields={e.fields}
                                    update={update}
                                />
                            }
                        </>
                    )}
                    {fingerprint && !e.poll && !e.registration && (
                        <Records
                            key={e.id}
                            {...{ entry: e, fingerprint, form, run, busy }}
                        />
                    )}
                </div>
                {preview}
            </div>
        </div>
    );
}
