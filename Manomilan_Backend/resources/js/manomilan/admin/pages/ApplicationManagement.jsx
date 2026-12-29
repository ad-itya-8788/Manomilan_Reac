import { Cohorts } from "../components/Programs";
import {
    FeatureCard,
    Caption,
    Switch,
} from "../components/ApplicationControls";

import { LayoutGrid, List, Search } from "lucide-react";
import { useState, useEffect, useRef } from "react";
import { request } from "../../api";
import "./application-management.css";
import ApplicationManagementLayout, {
    LoadingSkeleton,
    WorkspaceSummary,
} from "../components/ApplicationManagementLayout";
const base = "/system/application";
import { useLocation, useNavigate } from "react-router-dom";
import { managementPages, managementUrl } from "../applicationRoutes";
import { Programs, PolicyEditor, DraftList } from "../components/Programs";
const sections = Object.keys(managementPages);
function changes(a, b, path = "") {
    if (a === b) return [];
    if ((a && typeof a === "object") || (b && typeof b === "object"))
        return [
            ...new Set([...Object.keys(a || {}), ...Object.keys(b || {})]),
        ].flatMap((k) => changes(a?.[k], b?.[k], path ? path + " / " + k : k));
    return [[path, String(a ?? "Default"), String(b ?? "Default")]];
}
function auditValues(value) {
    if (typeof value !== "string") return value || {};
    try {
        return JSON.parse(value) || {};
    } catch {
        return { value };
    }
}
function readableChange(path, before, after, catalog, settings) {
    const parts = path.split(" / ");
    const entry = settings.entries?.[parts[1]];
    const names = parts.map((key, index) => {
        if (index === 1 && parts[0] === "entries")
            return entry?.title || "Item " + (Number(key) + 1);
        if (index === 3 && parts[2] === "fields")
            return (
                entry?.fields?.[key]?.label || "Question " + (Number(key) + 1)
            );
        return (
            catalog[key]?.label ||
            key.replace(/([a-z])([A-Z])/g, "$1 $2").replaceAll("_", " ")
        );
    });
    const label = names.join(" / ");
    const value = (v) => ({ true: "On", false: "Off" })[v] || v;
    return ["id", "when", "blocks", "cohort", "registered"].some((k) =>
        parts.includes(k),
    )
        ? names.slice(0, -1).join(" / ") + " updated"
        : label + " - " + value(before) + " to " + value(after);
}
export default function ApplicationManagement() {
    const [filter, status] = useState("All"),
        [layout, display] = useState("grid");

    const [state, set] = useState(null),
        [s, setSettings] = useState(null),
        [schedule, scheduleAt] = useState(""),
        [term, search] = useState(""),
        [error, fail] = useState(""),
        [notice, notify] = useState(""),
        [busy, wait] = useState(false);
    const [members, list] = useState([]),
        [member, select] = useState(""),
        [role, choose] = useState(""),
        [preview, view] = useState(null),
        [audit, inspect] = useState(null),
        [q, find] = useState("");
    const { pathname, search: routeSearch } = useLocation(),
        navigate = useNavigate();
    const editorId = new URLSearchParams(routeSearch).get("form") || "";
    const editorSection = new URLSearchParams(routeSearch).get("section") === "Responses" ? "Responses" : "Basic";
    const page =
        sections.find((k) => managementUrl(k) === pathname) || "Overview";
    const tab = (k) => {
        search("");
        status("All");
        navigate(managementUrl(k));
    };
    const edit = (next) => {
        setSettings((current) =>
            typeof next === "function" ? next(current) : next,
        );
        view(null);
        notify("");
    };
    const drag = useRef(null);
    const load = (data) => {
        set(data);
        setSettings(data.settings);
        view(null);
    };
    useEffect(() => {
        request(base)
            .then((r) => load(r.data))
            .catch((e) => fail(e.message));
    }, []);
    useEffect(() => {
        if (page !== "Access") return;
        let live = true;
        const timer = setTimeout(
            () =>
                request(base + "/members?q=" + encodeURIComponent(q))
                    .then((r) => {
                        if (live) list(r.data);
                    })
                    .catch((e) => fail(e.message)),
            350,
        );
        return () => {
            live = false;
            clearTimeout(timer);
        };
    }, [page, q]);
    async function run(fn) {
        wait(true);
        fail("");
        try {
            return await fn();
        } catch (e) {
            fail(e.message);
        } finally {
            wait(false);
        }
    }
    if (!s)
        return (
            <ApplicationManagementLayout {...{ page, tab }} editorId={editorId}>
                {error ? <p role="alert">{error}</p> : <LoadingSkeleton />}
            </ApplicationManagementLayout>
        );
    const roles = state.roles || [];
    function applyItem(items, key, patch) {
        const next = { ...items[key], ...patch };
        const defaults = {
            enabled: true,
            visible: true,
            ...state.catalog[key],
        };
        // Preserve explicit published values and undo edits to inherited defaults.
        for (const field of Object.keys(patch)) {
            if (
                state.settings.items[key]?.[field] === undefined &&
                next[field] === defaults[field]
            )
                delete next[field];
        }
        if (Object.keys(next).length) items[key] = next;
        else delete items[key];
    }
    const update = (key, patch) => {
        const items = { ...s.items };
        applyItem(items, key, patch);
        edit({ ...s, items });
    };
    const patch = (values) => edit({ ...s, theme: { ...s.theme, ...values } });
    const item = (k) => ({ ...state.catalog[k], ...s.items[k] });
    const scope = Object.keys(state.catalog).filter(
        (k) =>
            page === "Access" ||
            item(k).kind === (page === "Menu" ? "Screens" : page),
    );
    const enabled = scope.filter((k) => item(k).enabled !== false).length;
    const choices = [
        ...new Set(
            Object.values(state.catalog)
                .map((x) => x.icon)
                .filter(Boolean),
        ),
    ];
    const keys = scope
        .filter(
            (k) =>
                filter === "All" ||
                (filter === "Enabled"
                    ? item(k).enabled !== false
                    : filter === "Disabled"
                      ? item(k).enabled === false
                      : item(k).visible === false),
        )
        .filter(
            (k) =>
                (page === "Access" ||
                    item(k).kind === (page === "Menu" ? "Screens" : page)) &&
                (k + " " + item(k).label)
                    .toLowerCase()
                    .includes(term.toLowerCase()),
        )
        .sort((a, b) => item(a).order - item(b).order);
    const bulk = (enabled) => {
        const items = { ...s.items };
        for (const k of keys)
            if (!item(k).critical) applyItem(items, k, { enabled });
        edit({ ...s, items });
    };
    const who = members.find((m) => String(m.id) === member);
    const matrix = (scope, id, k) => {
        const map = s[scope][id] || {};
        return (
            <select
                aria-label={scope + " " + k}
                title="Inherit follows the default. Candidate overrides take priority over role settings within global restrictions."
                disabled={!id || item(k).critical}
                value={map[k] === undefined ? "" : String(!!map[k])}
                onChange={(e) => {
                    const next = { ...map };
                    if (e.target.value === "") delete next[k];
                    else next[k] = e.target.value === "true";
                    edit({ ...s, [scope]: { ...s[scope], [id]: next } });
                }}
            >
                <option value="">Inherit</option>
                <option value="true">Grant</option>
                <option value="false">Deny</option>
            </select>
        );
    };
    const diff = changes(state.settings, s);
    const publishEntry = (entry) =>
        run(async () => {
            const live = state.settings;
            const item = {
                ...entry,
                status: "published",
                enabled: entry.enabled !== false,
            };
            const entries = live.entries.filter((x) => x.id !== entry.id);
            const i = live.entries.findIndex((x) => x.id === entry.id);
            entries.splice(i < 0 ? entries.length : i, 0, item);
            const data = (
                await request(base, {
                    method: "PUT",
                    body: {
                        version: state.version,
                        settings: { ...live, entries },
                    },
                })
            ).data;
            set(data);
            const saved = data.settings.entries.find((x) => x.id === entry.id);
            edit((current) => ({
                ...current,
                entries: current.entries.map((x) => (x === entry ? saved : x)),
            }));
            return data.version;
        });
    const saveDraft = (publish_at) =>
        run(async () => {
            const r = await request(base + "/drafts", {
                method: "POST",
                body: { version: state.version, settings: s, publish_at },
            });
            set(r.data);
            scheduleAt("");
            const draftId = r.data.drafts?.[0]?.id;
            notify(publish_at
                ? "Publication scheduled. Check History for status."
                : draftId
                  ? `Draft #${draftId} saved in History. Media will appear in the app after you publish these changes.`
                  : "Draft saved in History. Media will appear in the app after you publish these changes.");
        });
    return (
        <ApplicationManagementLayout
            editorId={editorId}
            page={page}
            tab={(k) => {
                tab(k);
                status("All");
                search("");
            }}
            actions={{
                busy,
                diff,
                edit,
                state,
                publish: () =>
                    run(async () => {
                        const r = await request(base, {
                            method: "PUT",
                            body: {
                                version: state.version,
                                settings: s,
                            },
                        });
                        load(r.data);
                        inspect(null);
                        notify("Changes published successfully.");
                    }),
                saveDraft,
                schedule,
                scheduleAt,
            }}
        >
            {error && <p role="alert">{error}</p>}
            {notice && <p role="status">{notice}</p>}
            {[
                [
                    ["Screens", "App screens"],
                    ["Pages", "Custom screens"],
                ],
                [
                    ["Announcements", "Announcements"],
                    ["Content", "Banners & content"],
                ],
            ].map(
                (group) =>
                    group.some(([key]) => key === page) && (
                        <div key={group[0][0]} className="fb-tabs">
                            {group.map(([key, title]) => (
                                <button
                                    key={key}
                                    aria-pressed={page === key}
                                    onClick={() => tab(key)}
                                >
                                    {title}
                                </button>
                            ))}
                        </div>
                    ),
            )}
            {page === "Overview" && !editorId && <WorkspaceSummary {...{ s, state }} />}
            {page === "Settings" && <PolicyEditor {...{ s, edit, patch }} />}
            {page === "History" && (
                <DraftList {...{ state, set, edit, run, tab }} />
            )}
            {[
                "Overview",
                "Polls",
                "Pages",
                "Forms",
                "Events",
                "Announcements",
                "Warnings",
                "Content",
                "Notifications",
            ].includes(page) && (
                <Programs
                    key={page}
                    {...{
                        s,
                        edit,
                        state,
                        page: ["Overview", "Polls"].includes(page)
                            ? "Forms"
                            : page,
                        scope: page,
                        run,
                        publishEntry,
                        saveDraft,
                        busy,
                        onFormDeleted: set,
                        editorId,
                        editorSection,
                        onSelectForm: (id, section) => navigate(managementUrl("Forms") + (id ? "?form=" + encodeURIComponent(id) + (section === "Responses" ? "&section=Responses" : "") : "")),
                    }}
                />
            )}
            {[
                "Menu",
                "Screens",
                "Actions",
                "Sections",
                "Fields",
                "Access",
            ].includes(page) && (
                <>
                    <div className="am-toolbar">
                        <span className="am-count">{enabled} enabled</span>
                        <span className="am-count off">
                            {scope.length - enabled} disabled
                        </span>
                        <label className="am-search">
                            <Search size={16} />
                            <input
                                aria-label="Search settings"
                                type="search"
                                placeholder="Search settings"
                                value={term}
                                onChange={(e) => search(e.target.value)}
                            />
                        </label>
                        <select
                            aria-label="Filter status"
                            value={filter}
                            onChange={(e) => status(e.target.value)}
                        >
                            {["All", "Enabled", "Disabled", "Hidden"].map(
                                (x) => (
                                    <option key={x} value={x}>
                                        {x === "All" ? "All statuses" : x}
                                    </option>
                                ),
                            )}
                        </select>
                        {page !== "Access" && (
                            <>
                                <button
                                    aria-label="Grid view"
                                    aria-pressed={layout === "grid"}
                                    onClick={() => display("grid")}
                                >
                                    <LayoutGrid size={17} />
                                </button>
                                <button
                                    aria-label="List view"
                                    aria-pressed={layout === "list"}
                                    onClick={() => display("list")}
                                >
                                    <List size={17} />
                                </button>
                            </>
                        )}
                    </div>
                    {!keys.length && (
                        <p role="status">
                            No matching settings. Try a different search or
                            status.
                        </p>
                    )}
                    {page !== "Access" && (
                        <>
                            <div className="am-line">
                                <small>{keys.length} results</small>
                                <button
                                    disabled={!keys.length}
                                    onClick={() => bulk(true)}
                                >
                                    Enable results
                                </button>
                                <button
                                    disabled={!keys.length}
                                    onClick={() => bulk(false)}
                                >
                                    Disable results
                                </button>
                            </div>
                            <div className={"am-grid " + layout}>
                                {keys.map((k) => {
                                    const v = item(k);
                                    return (
                                        <FeatureCard
                                            key={k}
                                            id={k}
                                            v={v}
                                            mode={page}
                                            choices={choices}
                                            parent={
                                                v.parent
                                                    ? item(v.parent).label
                                                    : {
                                                          field: "Profile",
                                                          pref: "Preferences",
                                                          signup: "Registration",
                                                      }[k.split(".")[0]]
                                            }
                                            dirty={
                                                changes(
                                                    state.settings.items[k],
                                                    s.items[k],
                                                ).length > 0
                                            }
                                            update={(patch) => update(k, patch)}
                                            access={() => {
                                                tab("Access");
                                                status("All");
                                                search(k);
                                            }}
                                            dragProps={{
                                                draggable: true,
                                                onDragStart: (e) => {
                                                    drag.current = k;
                                                    e.dataTransfer.effectAllowed =
                                                        "move";
                                                },
                                                onDragEnd: () =>
                                                    (drag.current = null),
                                                onDragOver: (e) =>
                                                    e.preventDefault(),
                                                onDrop: () => {
                                                    const src = drag.current;
                                                    if (
                                                        src === k ||
                                                        !keys.includes(src)
                                                    )
                                                        return;
                                                    const order = scope
                                                        .slice()
                                                        .sort(
                                                            (a, b) =>
                                                                item(a).order -
                                                                item(b).order,
                                                        );
                                                    const target =
                                                        order.indexOf(k);
                                                    order.splice(
                                                        order.indexOf(src),
                                                        1,
                                                    );
                                                    order.splice(
                                                        target,
                                                        0,
                                                        src,
                                                    );
                                                    const items = {
                                                        ...s.items,
                                                    };
                                                    order.forEach((key, i) => {
                                                        if (
                                                            item(key).order !==
                                                            i * 10
                                                        )
                                                            items[key] = {
                                                                ...items[key],
                                                                order: i * 10,
                                                            };
                                                    });
                                                    edit({ ...s, items });
                                                },
                                            }}
                                        >
                                            {page === "Screens" && (
                                                <>
                                                    {[
                                                        "Sections",
                                                        "Actions",
                                                        "Fields",
                                                    ].map((kind) => {
                                                        const children =
                                                            Object.keys(
                                                                state.catalog,
                                                            )
                                                                .filter(
                                                                    (id) => {
                                                                        const child =
                                                                            item(
                                                                                id,
                                                                            );
                                                                        const owner =
                                                                            child.parent ||
                                                                            {
                                                                                field: "edit-profile",
                                                                                pref: "preferences",
                                                                                signup: "register",
                                                                            }[
                                                                                id.split(
                                                                                    ".",
                                                                                )[0]
                                                                            ];
                                                                        return (
                                                                            child.kind ===
                                                                                kind &&
                                                                            owner ===
                                                                                k
                                                                        );
                                                                    },
                                                                )
                                                                .sort(
                                                                    (a, b) =>
                                                                        item(a)
                                                                            .order -
                                                                        item(b)
                                                                            .order,
                                                                );
                                                        return (
                                                            children.length >
                                                                0 && (
                                                                <details
                                                                    key={kind}
                                                                >
                                                                    <summary>
                                                                        {kind} (
                                                                        {
                                                                            children.length
                                                                        }
                                                                        )
                                                                    </summary>
                                                                    {children.map(
                                                                        (
                                                                            id,
                                                                        ) => (
                                                                            <FeatureCard
                                                                                key={
                                                                                    id
                                                                                }
                                                                                id={
                                                                                    id
                                                                                }
                                                                                v={item(
                                                                                    id,
                                                                                )}
                                                                                choices={
                                                                                    choices
                                                                                }
                                                                                update={(
                                                                                    values,
                                                                                ) =>
                                                                                    update(
                                                                                        id,
                                                                                        values,
                                                                                    )
                                                                                }
                                                                                access={() => {
                                                                                    tab(
                                                                                        "Access",
                                                                                    );
                                                                                    search(
                                                                                        id,
                                                                                    );
                                                                                }}
                                                                            />
                                                                        ),
                                                                    )}
                                                                </details>
                                                            )
                                                        );
                                                    })}
                                                    {[
                                                        "index",
                                                        "profile",
                                                        "notifications",
                                                    ].includes(k) && (
                                                        <details>
                                                            <summary>
                                                                Forms and
                                                                banners
                                                            </summary>
                                                            {s.entries
                                                                .filter((x) =>
                                                                    [
                                                                        "Forms",
                                                                        "Content",
                                                                        "Announcements",
                                                                    ].includes(
                                                                        x.kind,
                                                                    ),
                                                                )
                                                                .map((x) => (
                                                                    <label
                                                                        key={
                                                                            x.id
                                                                        }
                                                                    >
                                                                        {
                                                                            x.title
                                                                        }
                                                                        <select
                                                                            value={
                                                                                x.placement
                                                                            }
                                                                            onChange={(
                                                                                event,
                                                                            ) =>
                                                                                edit(
                                                                                    {
                                                                                        ...s,
                                                                                        entries:
                                                                                            s.entries.map(
                                                                                                (
                                                                                                    entry,
                                                                                                ) =>
                                                                                                    entry ===
                                                                                                    x
                                                                                                        ? {
                                                                                                              ...entry,
                                                                                                              placement:
                                                                                                                  event
                                                                                                                      .target
                                                                                                                      .value,
                                                                                                          }
                                                                                                        : entry,
                                                                                            ),
                                                                                    },
                                                                                )
                                                                            }
                                                                        >
                                                                            {[
                                                                                "home",
                                                                                "profile",
                                                                                "notifications",
                                                                                "popup",
                                                                                "fullscreen",
                                                                                "events",
                                                                                "announcements",
                                                                            ].map(
                                                                                (
                                                                                    location,
                                                                                ) => (
                                                                                    <option
                                                                                        key={
                                                                                            location
                                                                                        }
                                                                                    >
                                                                                        {
                                                                                            location
                                                                                        }
                                                                                    </option>
                                                                                ),
                                                                            )}
                                                                        </select>
                                                                    </label>
                                                                ))}
                                                            <button
                                                                onClick={() =>
                                                                    tab("Forms")
                                                                }
                                                            >
                                                                Manage forms
                                                            </button>
                                                            <button
                                                                onClick={() =>
                                                                    tab(
                                                                        "Content",
                                                                    )
                                                                }
                                                            >
                                                                Manage banners
                                                            </button>
                                                        </details>
                                                    )}
                                                </>
                                            )}
                                        </FeatureCard>
                                    );
                                })}
                            </div>
                        </>
                    )}
                </>
            )}
            {page === "Access" && <Cohorts {...{ s, edit, state }} />}
            {page === "Access" && (
                <>
                    <div className="am-line">
                        <select
                            value={role}
                            onChange={(e) => choose(e.target.value)}
                        >
                            <option value="">Choose role</option>
                            {roles
                                .filter(
                                    (r) =>
                                        r.candidate_portal ||
                                        r.name.toLowerCase() === "candidate",
                                )
                                .map((r) => (
                                    <option key={r.id} value={r.id}>
                                        {r.name}
                                    </option>
                                ))}
                        </select>
                        <input
                            placeholder="Candidate name, phone or ID"
                            value={q}
                            onChange={(e) => {
                                find(e.target.value);
                                select("");
                                view(null);
                            }}
                        />
                        <select
                            value={member}
                            onChange={(e) => {
                                select(e.target.value);
                                view(null);
                            }}
                        >
                            <option value="">Choose candidate</option>
                            {members.map((m) => (
                                <option key={m.id} value={m.id}>
                                    {m.name} #{m.id}
                                </option>
                            ))}
                        </select>
                        {who && (
                            <>
                                <button
                                    disabled={busy}
                                    onClick={() =>
                                        run(async () =>
                                            view(
                                                (
                                                    await request(
                                                        base +
                                                            "/preview/" +
                                                            member,
                                                        {
                                                            method: "POST",
                                                            body: {
                                                                settings: s,
                                                            },
                                                        },
                                                    )
                                                ).data,
                                            ),
                                        )
                                    }
                                >
                                    Preview access
                                </button>
                                <button
                                    disabled={busy}
                                    onClick={() =>
                                        run(async () => {
                                            const status =
                                                who.status === "active"
                                                    ? "inactive"
                                                    : "active";
                                            if (
                                                !confirm(
                                                    "Set " +
                                                        who.name +
                                                        " to " +
                                                        status +
                                                        " immediately?",
                                                )
                                            )
                                                return;
                                            await request(
                                                base + "/members/" + member,
                                                {
                                                    method: "PATCH",
                                                    body: { status },
                                                },
                                            );
                                            list(
                                                members.map((m) =>
                                                    m === who
                                                        ? { ...m, status }
                                                        : m,
                                                ),
                                            );
                                            view(null);
                                        })
                                    }
                                >
                                    {who.status === "active"
                                        ? "Suspend"
                                        : "Activate"}
                                </button>
                            </>
                        )}
                    </div>
                    {preview && (
                        <article>
                            <h3>Candidate preview</h3>
                            <p>
                                {preview.restriction ||
                                    (preview.theme.maintenance &&
                                        "Maintenance") ||
                                    "Available content"}
                            </p>
                            {preview.entries?.map((e) => (
                                <p key={e.id}>
                                    {e.title} · {e.placement}
                                </p>
                            ))}
                            <p>
                                Tabs ·{" "}
                                {preview.navigation.tabs
                                    .map((k) => preview.items[k].label)
                                    .join(" / ")}
                            </p>
                        </article>
                    )}
                    <p>
                        Preview uses the candidate's assigned role. Global
                        restrictions and portal security always apply.
                    </p>
                    <div className="am-table">
                        <table>
                            <thead>
                                <tr>
                                    <th>Access</th>
                                    <th>Role</th>
                                    <th>Candidate</th>
                                    <th>Effective</th>
                                </tr>
                            </thead>
                            <tbody>
                                {keys.map((k) => (
                                    <tr key={k}>
                                        <td>
                                            {item(k).label}
                                            <small>
                                                {item(k).parent
                                                    ? item(item(k).parent).label
                                                    : item(k).kind}
                                            </small>
                                        </td>
                                        <td>{matrix("roles", role, k)}</td>
                                        <td>{matrix("users", member, k)}</td>
                                        <td>
                                            {preview
                                                ? preview.items[k]
                                                    ? "Allowed"
                                                    : "Denied"
                                                : "-"}
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                </>
            )}
            {page === "Branding" && (
                <>
                    <article
                        style={{
                            background: s.theme.light.bg,
                            color: s.theme.light.ink,
                        }}
                    >
                        <h3 style={{ color: s.theme.light.brand }}>
                            {s.theme.name}
                        </h3>
                        {s.theme.welcome}
                        <p>{s.theme.announcement}</p>
                    </article>
                    <div className="am-grid">
                        {Object.entries(s.theme)
                            .filter(
                                ([key]) =>
                                    ![
                                        "maintenance",
                                        "message",
                                        "whatsapp",
                                        "email",
                                    ].includes(key),
                            )
                            .map(([k, v]) => (
                                <article key={k}>
                                    {!["dark", "maintenance"].includes(k) && (
                                        <Caption name={k} />
                                    )}
                                    {["light", "night"].includes(k) ? (
                                        <div className="am-line">
                                            {Object.entries(v).map(
                                                ([name, color]) => (
                                                    <label key={name}>
                                                        <Caption
                                                            name={name}
                                                            hint={
                                                                "Choose the " +
                                                                name +
                                                                " color for this theme."
                                                            }
                                                        />
                                                        <input
                                                            type="color"
                                                            value={color}
                                                            onChange={(e) =>
                                                                patch({
                                                                    [k]: {
                                                                        ...v,
                                                                        [name]: e
                                                                            .target
                                                                            .value,
                                                                    },
                                                                })
                                                            }
                                                        />
                                                    </label>
                                                ),
                                            )}
                                        </div>
                                    ) : ["dark", "maintenance"].includes(k) ? (
                                        <Switch
                                            name={k}
                                            value={v}
                                            onChange={(value) =>
                                                patch({ [k]: value })
                                            }
                                        />
                                    ) : (
                                        <input
                                            aria-label={k}
                                            value={v ?? ""}
                                            onChange={(e) =>
                                                patch({
                                                    [k]:
                                                        k === "radius"
                                                            ? +e.target.value
                                                            : e.target.value,
                                                })
                                            }
                                        />
                                    )}
                                </article>
                            ))}
                    </div>
                </>
            )}
            {page === "History" && (
                <>
                    {audit && (
                        <article>
                            <button
                                onClick={() => {
                                    edit(audit.settings);
                                    tab("Screens");
                                }}
                            >
                                Restore to draft
                            </button>
                            {changes(audit.previous, audit.settings).map(
                                ([path, a, b]) => (
                                    <p key={path}>
                                        {readableChange(
                                            path,
                                            a,
                                            b,
                                            state.catalog,
                                            audit.settings,
                                        )}
                                    </p>
                                ),
                            )}
                        </article>
                    )}
                    <details>
                        <summary>Recent administrative activity</summary>
                        {state.activity?.map((a, i) => (
                            <p key={i}>
                                {a.created_at} - {a.user_name_snapshot} -{" "}
                                {String(a.action)
                                    .replace(/^mobile\./, "")
                                    .replaceAll("_", " ")}
                                {(a.old_values || a.new_values) && (
                                    <details>
                                        <summary>View details</summary>
                                        {changes(
                                            auditValues(a.old_values),
                                            auditValues(a.new_values),
                                        ).map(([path, old, next]) => (
                                            <div key={path}>
                                                {readableChange(
                                                    path,
                                                    old,
                                                    next,
                                                    state.catalog,
                                                    s,
                                                )}
                                            </div>
                                        ))}
                                    </details>
                                )}
                            </p>
                        ))}
                    </details>
                    {state.history.map((h) => (
                        <div key={h.id} className="am-line">
                            <strong>v{h.id}</strong>
                            {h.actor} #{h.actor_id} - {h.created_at}
                            <button
                                onClick={() =>
                                    run(async () =>
                                        inspect(
                                            (
                                                await request(
                                                    base + "/history/" + h.id,
                                                )
                                            ).data,
                                        ),
                                    )
                                }
                            >
                                Review changes
                            </button>
                        </div>
                    ))}
                </>
            )}
        </ApplicationManagementLayout>
    );
}
