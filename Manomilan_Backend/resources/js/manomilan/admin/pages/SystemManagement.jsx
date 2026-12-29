import { useEffect, useState } from "react";
import { request } from "../../api";
import AdminLayout from "../components/AdminLayout";
import RoleEditor from "../components/system/RoleEditor";
import UserEditor from "../components/system/UserEditor";
import AccessEditor from "../components/system/AccessEditor";
import {
    Dialog,
    Empty,
    Pager,
    PlatformBadge,
    PlatformFilter,
    SearchBox,
    Skeleton,
    Status,
    actionName,
    dateLabel,
} from "../components/system/Shared";
import "./system-management.css";
import {
    Users,
    ShieldCheck,
    Boxes,
    KeyRound,
    UserCog,
    History,
    Settings,
    UserPlus,
    Pencil,
    MoreHorizontal,
    RefreshCw,
} from "lucide-react";
const tabs = [
    "Overview",
    "Users",
    "Roles",
    "Modules",
    "Permissions",
    "User Access",
    "Audit Logs",
    "Security Settings",
];
const icons = [Users, ShieldCheck, Boxes, KeyRound, UserCog, History, Settings];
const metrics = [
    ["total_users", "Total Users"],
    ["roles", "Total Roles"],
    ["modules", "Total Modules"],
    ["permissions", "Total Permissions"],
];
const initial = { q: "", platform: "", page: 1 };
const qs = (values) =>
    new URLSearchParams(
        Object.entries(values).filter(([, v]) => v !== "" && v != null),
    ).toString();
export default function SystemManagement() {
    const [tab, setTab] = useState(tabs[1]),
        [snapshot, setSnapshot] = useState(null),
        [filters, setFilters] = useState(initial);
    const [records, setRecords] = useState(null),
        [loading, setLoading] = useState(false),
        [busy, setBusy] = useState(false);
    const [error, setError] = useState(""),
        [notice, setNotice] = useState(""),
        [revision, setRevision] = useState(0);
    const [editor, setEditor] = useState(null),
        [dialog, setDialog] = useState(null),
        [password, setPassword] = useState("");
    const [selected, setSelected] = useState([]),
        [security, setSecurity] = useState(null);
    useEffect(() => {
        let active = true;
        request("/system", { cacheBypass: true })
            .then((r) => {
                if (active) {
                    setSnapshot(r.data);
                    setError("");
                }
            })
            .catch((e) => {
                if (active) setError(e.message);
            });
        return () => {
            active = false;
        };
    }, [revision]);
    useEffect(() => {
        const endpoint = [tabs[1], tabs[5]].includes(tab)
            ? "/system/users"
            : tab === tabs[6]
              ? "/system/audit-logs"
              : tab === tabs[7]
                ? "/system/security"
                : null;
        if (!endpoint) return;
        let active = true;
        setLoading(true);
        const timer = setTimeout(
            () =>
                request(`${endpoint}?${qs(filters)}`, { cacheBypass: true })
                    .then((r) => {
                        if (active) {
                            if (tab === tabs[7]) setSecurity(r.data);
                            else setRecords(r.data);
                        }
                    })
                    .catch((e) => {
                        if (active) setError(e.message);
                    })
                    .finally(() => {
                        if (active) setLoading(false);
                    }),
            180,
        );
        return () => {
            active = false;
            clearTimeout(timer);
        };
    }, [tab, filters, revision]);
    const run = async (work, message) => {
        setBusy(true);
        setError("");
        setNotice("");
        try {
            await work();
            setRevision((v) => v + 1);
            setNotice(message);
            window.dispatchEvent(new Event("admin:permissions-updated"));
            return true;
        } catch (e) {
            setError(e.message);
            return false;
        } finally {
            setBusy(false);
        }
    };
    const changeTab = (value) => {
        setTab(value);
        setEditor(null);
        setFilters(initial);
        setRecords(null);
        setSelected([]);
        setError("");
        setNotice("");
    };
    const filter = (key, value) => {
        setFilters((v) => ({
            ...v,
            [key]: value,
            page: key === "page" ? value : 1,
        }));
        setSelected([]);
    };
    const back = (dirty) =>
        dirty
            ? setDialog({
                  title: "Discard unsaved changes?",
                  content: "Saved permissions will remain in effect.",
                  confirm: () => {
                      setEditor(null);
                      setDialog(null);
                  },
              })
            : setEditor(null);
    const history = (id) => {
        changeTab(tabs[6]);
        setFilters({ ...initial, user_id: id });
    };
    const confirm = (title, content, work, message) =>
        setDialog({
            title,
            content,
            confirm: async () => {
                if (await run(work, message)) setDialog(null);
            },
        });
    const revoke = (user) =>
        confirm(
            "Revoke active sessions?",
            `${user.name} will need to sign in again on all devices.`,
            () =>
                request(`/system/users/${user.id}/revoke-sessions`, {
                    method: "POST",
                }),
            "Sessions revoked.",
        );
    const reset = (user) => {
        setPassword("");
        setDialog({
            title: `Reset password for ${user.name}`,
            resetUser: user,
        });
    };
    const roles = snapshot?.roles || [],
        modules = snapshot?.modules || [];
    const matching = (rows) =>
        rows.filter(
            (r) =>
                `${r.name || r.module_name} ${r.description || ""}`
                    .toLowerCase()
                    .includes(filters.q.toLowerCase()) &&
                (!filters.platform ||
                    r.platform === filters.platform ||
                    r.platforms?.includes(filters.platform)),
        );
    const table = (headers, rows) => (
        <div className="sys-table-wrap">
            <table>
                <thead>
                    <tr>
                        {headers.map((h, i) => (
                            <th key={i}>{h}</th>
                        ))}
                    </tr>
                </thead>
                <tbody>{rows}</tbody>
            </table>
            {!rows.length && <Empty />}
        </div>
    );
    const auditRows = (rows) =>
        rows.map((log) => (
            <tr key={log.id}>
                <td>{dateLabel(log.created_at)}</td>
                <td>
                    <strong>{log.user_name_snapshot || "System"}</strong>
                    <small>Actor #{log.user_id || "-"}</small>
                </td>
                <td>
                    {log.action}
                    <small>
                        {log.entity_type} #{log.entity_id}
                    </small>
                </td>
                <td>{log.platform || "WEB"}</td>
                <td>
                    <Status value={log.result !== "denied"}>
                        {log.result || "success"}
                    </Status>
                </td>
                <td>
                    <button
                        onClick={() =>
                            setDialog({ title: "Audit record", detail: log })
                        }
                    >
                        Details
                    </button>
                </td>
            </tr>
        ));
    return (
        <AdminLayout currentPath="/admin/system-management">
            <main className="sys-page">
                <header className="sys-page-head">
                    <h1>System Management</h1>
                    <button
                        aria-label="Refresh data"
                        disabled={busy}
                        onClick={() => setRevision((v) => v + 1)}
                    >
                        <RefreshCw size={15} /> Refresh
                    </button>
                </header>
                <div className="sys-stats">
                    {metrics.map(([key, label], i) => {
                        const Icon = icons[i];
                        return (
                            <article key={key}>
                                <i>
                                    <Icon size={21} />
                                </i>
                                <div>
                                    <span>{label}</span>
                                    <strong>
                                        {snapshot?.statistics[
                                            key
                                        ]?.toLocaleString() ?? "..."}
                                    </strong>
                                </div>
                            </article>
                        );
                    })}
                </div>
                {error && (
                    <div className="sys-error" role="alert">
                        {error}
                    </div>
                )}
                {notice && (
                    <div className="sys-notice" role="status">
                        {notice}
                    </div>
                )}
                <div className="sys-workspace">
                    {!editor && (
                        <nav className="sys-nav" aria-label="System Management">
                            {tabs.slice(1).map((name, i) => {
                                const Icon = icons[i];
                                return (
                                    <button
                                        key={name}
                                        aria-current={
                                            tab === name ? "page" : undefined
                                        }
                                        className={tab === name ? "active" : ""}
                                        onClick={() => {
                                            if (tab !== name) changeTab(name);
                                        }}
                                    >
                                        <Icon size={16} />
                                        {name}
                                    </button>
                                );
                            })}
                        </nav>
                    )}
                    <div className="sys-main">
                        {!snapshot ? (
                            error ? (
                                <button
                                    onClick={() => setRevision((v) => v + 1)}
                                >
                                    Retry loading data
                                </button>
                            ) : (
                                <Skeleton />
                            )
                        ) : editor?.type === "role" ? (
                            <RoleEditor
                                key={`${editor.role?.id || "new"}-${!!editor.duplicate}`}
                                role={editor.role}
                                duplicate={editor.duplicate}
                                busy={busy}
                                run={run}
                                onBack={back}
                                onSaved={(role) =>
                                    setEditor({ type: "role", role })
                                }
                            />
                        ) : editor?.type === "user" ? (
                            <UserEditor
                                key={editor.user.id}
                                user={editor.user}
                                roles={roles}
                                busy={busy}
                                run={run}
                                onBack={() => back(false)}
                                onAccess={(userId) =>
                                    setEditor({ type: "access", userId })
                                }
                                onHistory={history}
                                onRevoke={revoke}
                                onReset={reset}
                            />
                        ) : editor?.type === "access" ? (
                            <AccessEditor
                                key={editor.userId}
                                userId={editor.userId}
                                busy={busy}
                                run={run}
                                onBack={back}
                                onHistory={history}
                            />
                        ) : (
                            <>
                                {[tabs[2], tabs[4]].includes(tab) && (
                                    <>
                                        <div className="sys-toolbar">
                                            <SearchBox
                                                value={filters.q}
                                                onChange={(v) => filter("q", v)}
                                                placeholder="Search roles"
                                            />
                                            {tab === tabs[2] && (
                                                <button
                                                    className="primary"
                                                    onClick={() =>
                                                        setEditor({
                                                            type: "role",
                                                        })
                                                    }
                                                >
                                                    Create role
                                                </button>
                                            )}
                                            <PlatformFilter
                                                value={filters.platform}
                                                onChange={(v) =>
                                                    filter("platform", v)
                                                }
                                            />
                                        </div>
                                        <section className="sys-card">
                                            {table(
                                                [
                                                    "Role",
                                                    "Users",
                                                    "Modules / permissions",
                                                    "Platforms",
                                                    "Status",
                                                    "Actions",
                                                ],
                                                matching(roles).map((role) => (
                                                    <tr key={role.id}>
                                                        <td>
                                                            <strong>
                                                                {role.name}
                                                            </strong>
                                                            <small>
                                                                {role.is_protected
                                                                    ? "Protected system role"
                                                                    : role.description ||
                                                                      (role.candidate_portal
                                                                          ? "Candidate portal"
                                                                          : "Administration portal")}
                                                            </small>
                                                        </td>
                                                        <td>
                                                            <button
                                                                onClick={() => {
                                                                    changeTab(
                                                                        tabs[1],
                                                                    );
                                                                    setFilters({
                                                                        ...initial,
                                                                        role_id:
                                                                            role.id,
                                                                    });
                                                                }}
                                                            >
                                                                {
                                                                    role.users_count
                                                                }
                                                            </button>
                                                        </td>
                                                        <td>
                                                            {
                                                                role.accessible_modules
                                                            }{" "}
                                                            /{" "}
                                                            {
                                                                role.module_permissions_count
                                                            }
                                                        </td>
                                                        <td>
                                                            {role.platforms.join(
                                                                ", ",
                                                            ) || "No grants"}
                                                        </td>
                                                        <td>
                                                            <Status
                                                                value={
                                                                    role.is_active
                                                                }
                                                            />
                                                        </td>
                                                        <td>
                                                            <div className="sys-actions">
                                                                <button
                                                                    onClick={() =>
                                                                        setEditor(
                                                                            {
                                                                                type: "role",
                                                                                role,
                                                                            },
                                                                        )
                                                                    }
                                                                >
                                                                    {tab ===
                                                                    tabs[4]
                                                                        ? "Permissions"
                                                                        : "View / edit"}
                                                                </button>
                                                                <button
                                                                    disabled={
                                                                        busy ||
                                                                        role.is_protected
                                                                    }
                                                                    onClick={() =>
                                                                        setEditor(
                                                                            {
                                                                                type: "role",
                                                                                role,
                                                                                duplicate: true,
                                                                            },
                                                                        )
                                                                    }
                                                                >
                                                                    Duplicate
                                                                </button>
                                                                <button
                                                                    disabled={
                                                                        busy ||
                                                                        role.is_protected ||
                                                                        role.users_count >
                                                                            0
                                                                    }
                                                                    onClick={() =>
                                                                        confirm(
                                                                            "Delete role?",
                                                                            `Delete ${role.name}? Audit history is retained.`,
                                                                            () =>
                                                                                request(
                                                                                    `/system/roles/${role.id}`,
                                                                                    {
                                                                                        method: "DELETE",
                                                                                    },
                                                                                ),
                                                                            "Role deleted.",
                                                                        )
                                                                    }
                                                                >
                                                                    Delete
                                                                </button>
                                                            </div>
                                                        </td>
                                                    </tr>
                                                )),
                                            )}
                                        </section>
                                    </>
                                )}
                                {tab === tabs[3] && (
                                    <>
                                        <section className="sys-card sys-registry">
                                            <div>
                                                <h3>
                                                    Code-managed module registry
                                                </h3>
                                                <p>
                                                    Last synchronized:{" "}
                                                    {dateLabel(
                                                        snapshot.registry
                                                            .last_synced_at,
                                                    )}
                                                </p>
                                                <small>
                                                    {
                                                        snapshot.registry
                                                            .pending.length
                                                    }{" "}
                                                    new definitions pending /{" "}
                                                    {
                                                        snapshot.registry
                                                            .deprecated
                                                    }{" "}
                                                    deprecated modules
                                                </small>
                                            </div>
                                            <button
                                                className="primary"
                                                disabled={
                                                    busy ||
                                                    !snapshot.application_admin
                                                }
                                                onClick={() =>
                                                    confirm(
                                                        "Synchronize registry?",
                                                        "Updates code-defined metadata and deprecates removed modules. Existing identifiers and grants are preserved.",
                                                        () =>
                                                            request(
                                                                "/system/modules/sync",
                                                                {
                                                                    method: "POST",
                                                                },
                                                            ),
                                                        "Registry synchronized.",
                                                    )
                                                }
                                            >
                                                Synchronize registry
                                            </button>
                                        </section>
                                        <div className="sys-toolbar">
                                            <SearchBox
                                                value={filters.q}
                                                onChange={(v) => filter("q", v)}
                                                placeholder="Search modules"
                                            />
                                            <PlatformFilter
                                                value={filters.platform}
                                                onChange={(v) =>
                                                    filter("platform", v)
                                                }
                                            />
                                        </div>
                                        <section className="sys-card">
                                            {table(
                                                [
                                                    "Module",
                                                    "Supported actions",
                                                    "Dependencies",
                                                    "Status",
                                                    "",
                                                ],
                                                matching(modules).map(
                                                    (module) => (
                                                        <tr key={module.id}>
                                                            <td>
                                                                <strong>
                                                                    {
                                                                        module.module_name
                                                                    }
                                                                </strong>
                                                                <br />
                                                                <PlatformBadge
                                                                    value={
                                                                        module.platform
                                                                    }
                                                                />
                                                                <small>
                                                                    {
                                                                        module.module_key
                                                                    }
                                                                </small>
                                                                <small>
                                                                    {
                                                                        module.description
                                                                    }
                                                                </small>
                                                            </td>
                                                            <td>
                                                                {(
                                                                    module.available_permissions ||
                                                                    []
                                                                )
                                                                    .map(
                                                                        actionName,
                                                                    )
                                                                    .join(
                                                                        ", ",
                                                                    ) || "None"}
                                                            </td>
                                                            <td>
                                                                {[
                                                                    module.parent_key,
                                                                    ...(module.dependencies ||
                                                                        []),
                                                                ]
                                                                    .filter(
                                                                        Boolean,
                                                                    )
                                                                    .join(
                                                                        ", ",
                                                                    ) || "None"}
                                                            </td>
                                                            <td>
                                                                <Status
                                                                    value={
                                                                        module.status &&
                                                                        !module.deprecated_at
                                                                    }
                                                                >
                                                                    {module.deprecated_at
                                                                        ? "Deprecated"
                                                                        : module.status
                                                                          ? "Enabled"
                                                                          : "Disabled"}
                                                                </Status>
                                                            </td>
                                                            <td>
                                                                <button
                                                                    disabled={
                                                                        busy ||
                                                                        !snapshot.application_admin ||
                                                                        !!module.deprecated_at ||
                                                                        [
                                                                            "system_configuration",
                                                                            "authentication_security",
                                                                        ].includes(
                                                                            module.module_key,
                                                                        )
                                                                    }
                                                                    onClick={() =>
                                                                        confirm(
                                                                            "Change module availability?",
                                                                            `${module.module_name}: API access changes immediately.`,
                                                                            () =>
                                                                                request(
                                                                                    `/system/modules/${module.id}`,
                                                                                    {
                                                                                        method: "PUT",
                                                                                        body: {
                                                                                            status: !module.status,
                                                                                        },
                                                                                    },
                                                                                ),
                                                                            "Module updated.",
                                                                        )
                                                                    }
                                                                >
                                                                    {module.status
                                                                        ? "Disable"
                                                                        : "Enable"}
                                                                </button>
                                                            </td>
                                                        </tr>
                                                    ),
                                                ),
                                            )}
                                        </section>
                                    </>
                                )}
                                {[tabs[1], tabs[5]].includes(tab) && (
                                    <>
                                        <div className="sys-toolbar">
                                            <SearchBox
                                                value={filters.q}
                                                onChange={(v) => filter("q", v)}
                                                placeholder="Search name, email or mobile"
                                            />
                                            <select
                                                aria-label="Role"
                                                value={filters.role_id || ""}
                                                onChange={(e) =>
                                                    filter(
                                                        "role_id",
                                                        e.target.value,
                                                    )
                                                }
                                            >
                                                <option value="">
                                                    All roles
                                                </option>
                                                {roles.map((r) => (
                                                    <option
                                                        key={r.id}
                                                        value={r.id}
                                                    >
                                                        {r.name}
                                                    </option>
                                                ))}
                                            </select>
                                            <select
                                                aria-label="Status"
                                                value={filters.status || ""}
                                                onChange={(e) =>
                                                    filter(
                                                        "status",
                                                        e.target.value,
                                                    )
                                                }
                                            >
                                                <option value="">
                                                    All statuses
                                                </option>
                                                {[
                                                    "active",
                                                    "inactive",
                                                    "blocked",
                                                ].map((v) => (
                                                    <option key={v}>{v}</option>
                                                ))}
                                            </select>
                                            <PlatformFilter
                                                value={filters.platform}
                                                onChange={(v) =>
                                                    filter("platform", v)
                                                }
                                            />
                                            <select
                                                aria-label="Sort users"
                                                value={filters.sort || "name"}
                                                onChange={(e) =>
                                                    filter(
                                                        "sort",
                                                        e.target.value,
                                                    )
                                                }
                                            >
                                                {[
                                                    "name",
                                                    "email",
                                                    "created_at",
                                                    "last_login_at",
                                                ].map((v) => (
                                                    <option key={v} value={v}>
                                                        {actionName(v)}
                                                    </option>
                                                ))}
                                            </select>
                                            {tab === tabs[1] && (
                                                <button
                                                    className="primary"
                                                    onClick={() => {
                                                        setError("");
                                                        setDialog({
                                                            title: "Add User",
                                                            create: true,
                                                        });
                                                    }}
                                                >
                                                    <UserPlus size={15} /> Add
                                                    User
                                                </button>
                                            )}
                                        </div>
                                        {!!selected.length && (
                                            <div className="sys-toolbar">
                                                <strong>
                                                    {selected.length} selected
                                                </strong>
                                                {[
                                                    "activate",
                                                    "deactivate",
                                                    "revoke_sessions",
                                                ].map((action) => (
                                                    <button
                                                        key={action}
                                                        disabled={busy}
                                                        onClick={() =>
                                                            confirm(
                                                                `${actionName(action)} selected users?`,
                                                                `This affects ${selected.length} accounts.`,
                                                                () =>
                                                                    request(
                                                                        "/system/users/bulk",
                                                                        {
                                                                            method: "POST",
                                                                            body: {
                                                                                user_ids:
                                                                                    selected,
                                                                                action,
                                                                            },
                                                                        },
                                                                    ),
                                                                "Selected users updated.",
                                                            )
                                                        }
                                                    >
                                                        {actionName(action)}
                                                    </button>
                                                ))}
                                            </div>
                                        )}
                                        {loading ? (
                                            <Skeleton />
                                        ) : (
                                            <section className="sys-card">
                                                {table(
                                                    [
                                                        <input
                                                            type="checkbox"
                                                            aria-label="Select all editable users on page"
                                                            checked={
                                                                !!selected.length &&
                                                                records?.data.every(
                                                                    (u) =>
                                                                        u.is_protected ||
                                                                        selected.includes(
                                                                            u.id,
                                                                        ),
                                                                )
                                                            }
                                                            onChange={(e) =>
                                                                setSelected(
                                                                    e.target
                                                                        .checked
                                                                        ? (
                                                                              records?.data ||
                                                                              []
                                                                          )
                                                                              .filter(
                                                                                  (
                                                                                      u,
                                                                                  ) =>
                                                                                      !u.is_protected,
                                                                              )
                                                                              .map(
                                                                                  (
                                                                                      u,
                                                                                  ) =>
                                                                                      u.id,
                                                                              )
                                                                        : [],
                                                                )
                                                            }
                                                        />,
                                                        "User",
                                                        "Roles",
                                                        "Access",
                                                        "Status",
                                                        "Last login",
                                                        "Actions",
                                                    ],
                                                    (records?.data || []).map(
                                                        (user) => (
                                                            <tr key={user.id}>
                                                                <td>
                                                                    <input
                                                                        type="checkbox"
                                                                        aria-label={`Select ${user.name}`}
                                                                        disabled={
                                                                            user.is_protected
                                                                        }
                                                                        checked={selected.includes(
                                                                            user.id,
                                                                        )}
                                                                        onChange={(
                                                                            e,
                                                                        ) =>
                                                                            setSelected(
                                                                                e
                                                                                    .target
                                                                                    .checked
                                                                                    ? [
                                                                                          ...selected,
                                                                                          user.id,
                                                                                      ]
                                                                                    : selected.filter(
                                                                                          (
                                                                                              id,
                                                                                          ) =>
                                                                                              id !==
                                                                                              user.id,
                                                                                      ),
                                                                            )
                                                                        }
                                                                    />
                                                                </td>
                                                                <td>
                                                                    <div className="sys-person">
                                                                        {user.photo_url ? (
                                                                            <img
                                                                                src={
                                                                                    user.photo_url
                                                                                }
                                                                                alt=""
                                                                            />
                                                                        ) : (
                                                                            <span>
                                                                                {user.name?.slice(
                                                                                    0,
                                                                                    1,
                                                                                )}
                                                                            </span>
                                                                        )}
                                                                        <div>
                                                                            <strong>
                                                                                {
                                                                                    user.name
                                                                                }
                                                                            </strong>
                                                                            <small>
                                                                                {
                                                                                    user.email
                                                                                }
                                                                            </small>
                                                                            <small>
                                                                                {
                                                                                    user.username
                                                                                }
                                                                            </small>
                                                                        </div>
                                                                    </div>
                                                                </td>
                                                                <td>
                                                                    {user.roles
                                                                        .map(
                                                                            (
                                                                                r,
                                                                            ) =>
                                                                                r.name,
                                                                        )
                                                                        .join(
                                                                            ", ",
                                                                        )}
                                                                </td>
                                                                <td>
                                                                    {user.web_access ||
                                                                    user.app_access ? (
                                                                        <PlatformBadge
                                                                            value={
                                                                                user.web_access &&
                                                                                user.app_access
                                                                                    ? "BOTH"
                                                                                    : user.web_access
                                                                                      ? "WEB"
                                                                                      : "APP"
                                                                            }
                                                                        />
                                                                    ) : (
                                                                        "Disabled"
                                                                    )}
                                                                </td>
                                                                <td>
                                                                    <Status
                                                                        value={
                                                                            user.status ===
                                                                                "active" &&
                                                                            !user.blocked_at
                                                                        }
                                                                    >
                                                                        {user.blocked_at
                                                                            ? "Blocked"
                                                                            : user.status}
                                                                    </Status>
                                                                </td>
                                                                <td>
                                                                    {dateLabel(
                                                                        user.last_login_at,
                                                                    )}
                                                                </td>
                                                                <td>
                                                                    <div className="sys-actions">
                                                                        <button
                                                                            onClick={() =>
                                                                                setEditor(
                                                                                    tab ===
                                                                                        tabs[5]
                                                                                        ? {
                                                                                              type: "access",
                                                                                              userId: user.id,
                                                                                          }
                                                                                        : {
                                                                                              type: "user",
                                                                                              user,
                                                                                          },
                                                                                )
                                                                            }
                                                                        >
                                                                            <Pencil
                                                                                size={
                                                                                    14
                                                                                }
                                                                            />
                                                                            {tab ===
                                                                            tabs[5]
                                                                                ? "Access"
                                                                                : "Edit"}
                                                                        </button>
                                                                        <button
                                                                            aria-label={
                                                                                "Actions for " +
                                                                                user.name
                                                                            }
                                                                            onClick={() =>
                                                                                setDialog(
                                                                                    {
                                                                                        title: user.name,
                                                                                        actions:
                                                                                            user,
                                                                                    },
                                                                                )
                                                                            }
                                                                        >
                                                                            <MoreHorizontal
                                                                                size={
                                                                                    16
                                                                                }
                                                                            />
                                                                        </button>
                                                                    </div>
                                                                </td>
                                                            </tr>
                                                        ),
                                                    ),
                                                )}
                                                <Pager
                                                    data={records}
                                                    onPage={(v) =>
                                                        filter("page", v)
                                                    }
                                                />
                                            </section>
                                        )}
                                    </>
                                )}
                                {tab === tabs[6] && (
                                    <>
                                        <div className="sys-toolbar">
                                            <SearchBox
                                                value={filters.q}
                                                onChange={(v) => filter("q", v)}
                                                placeholder="Search actor or action"
                                            />
                                            <PlatformFilter
                                                value={filters.platform}
                                                onChange={(v) =>
                                                    filter("platform", v)
                                                }
                                            />
                                            <select
                                                aria-label="Module"
                                                value={filters.module_id || ""}
                                                onChange={(e) =>
                                                    filter(
                                                        "module_id",
                                                        e.target.value,
                                                    )
                                                }
                                            >
                                                <option value="">
                                                    All modules
                                                </option>
                                                {modules.map((m) => (
                                                    <option
                                                        key={m.id}
                                                        value={m.id}
                                                    >
                                                        {m.module_name}
                                                    </option>
                                                ))}
                                            </select>
                                            {[
                                                ["actor_id", "Actor ID"],
                                                ["user_id", "Affected user ID"],
                                                ["role_id", "Affected role ID"],
                                            ].map(([key, label]) => (
                                                <input
                                                    key={key}
                                                    aria-label={label}
                                                    placeholder={label}
                                                    type="number"
                                                    min="1"
                                                    value={filters[key] || ""}
                                                    onChange={(e) =>
                                                        filter(
                                                            key,
                                                            e.target.value,
                                                        )
                                                    }
                                                />
                                            ))}
                                            <input
                                                aria-label="Action"
                                                placeholder="Action, e.g. user.access_updated"
                                                value={filters.action || ""}
                                                onChange={(e) =>
                                                    filter(
                                                        "action",
                                                        e.target.value,
                                                    )
                                                }
                                            />
                                            {["from", "to"].map((key) => (
                                                <label key={key}>
                                                    {actionName(key)}
                                                    <input
                                                        type="date"
                                                        value={
                                                            filters[key] || ""
                                                        }
                                                        onChange={(e) =>
                                                            filter(
                                                                key,
                                                                e.target.value,
                                                            )
                                                        }
                                                    />
                                                </label>
                                            ))}
                                            <button
                                                onClick={() =>
                                                    setFilters(initial)
                                                }
                                            >
                                                Clear filters
                                            </button>
                                        </div>
                                        {loading ? (
                                            <Skeleton />
                                        ) : (
                                            <section className="sys-card">
                                                {table(
                                                    [
                                                        "Time",
                                                        "Administrator",
                                                        "Action",
                                                        "Platform",
                                                        "Result",
                                                        "",
                                                    ],
                                                    auditRows(
                                                        records?.data || [],
                                                    ),
                                                )}
                                                <Pager
                                                    data={records}
                                                    onPage={(v) =>
                                                        filter("page", v)
                                                    }
                                                />
                                            </section>
                                        )}
                                        <p className="sys-help">
                                            Audit records are read-only. Actor
                                            ID identifies who performed the
                                            action.
                                        </p>
                                    </>
                                )}
                                {tab === tabs[7] &&
                                    (loading || !security ? (
                                        <Skeleton />
                                    ) : (
                                        <form
                                            className="sys-card sys-form"
                                            onSubmit={(e) => {
                                                e.preventDefault();
                                                run(
                                                    () =>
                                                        request(
                                                            "/system/security",
                                                            {
                                                                method: "PUT",
                                                                body: security,
                                                            },
                                                        ),
                                                    "Security settings saved.",
                                                );
                                            }}
                                        >
                                            <h3>Session and access policy</h3>
                                            {[
                                                [
                                                    "sync_seconds",
                                                    "Permission refresh interval (seconds)",
                                                    15,
                                                    60,
                                                ],
                                                [
                                                    "admin_session_minutes",
                                                    "New administrator session lifetime (minutes)",
                                                    5,
                                                    480,
                                                ],
                                                [
                                                    "password_min_length",
                                                    "Minimum administrator password length",
                                                    6,
                                                    64,
                                                ],
                                            ].map(([key, label, min, max]) => (
                                                <label key={key}>
                                                    {label}
                                                    <input
                                                        type="number"
                                                        required
                                                        min={min}
                                                        max={max}
                                                        disabled={
                                                            busy ||
                                                            !snapshot.application_admin
                                                        }
                                                        value={security[key]}
                                                        onChange={(e) =>
                                                            setSecurity({
                                                                ...security,
                                                                [key]: Number(
                                                                    e.target
                                                                        .value,
                                                                ),
                                                            })
                                                        }
                                                    />
                                                </label>
                                            ))}
                                            <p className="sys-help">
                                                API permissions apply
                                                immediately. Clients refresh
                                                without another login. Session
                                                lifetime changes apply to newly
                                                issued administrator sessions.
                                            </p>
                                            <button
                                                className="primary"
                                                disabled={
                                                    busy ||
                                                    !snapshot.application_admin
                                                }
                                            >
                                                Save security settings
                                            </button>
                                        </form>
                                    ))}
                            </>
                        )}
                    </div>
                </div>
                {dialog && (
                    <Dialog
                        title={dialog.title}
                        busy={busy}
                        onClose={() => {
                            setDialog(null);
                            setPassword("");
                        }}
                        onConfirm={
                            dialog.resetUser
                                ? async () => {
                                      await run(async () => {
                                          const r = await request(
                                              `/system/users/${dialog.resetUser.id}/reset-password`,
                                              {
                                                  method: "POST",
                                                  body: {
                                                      administrator_password:
                                                          password,
                                                  },
                                              },
                                          );
                                          setPassword("");
                                          setDialog({
                                              title: "Temporary password - shown once",
                                              secret: r.data.temporary_password,
                                              content: r.data.message,
                                          });
                                      }, "Password reset and sessions revoked.");
                                  }
                                : dialog.confirm
                        }
                        confirmLabel={
                            dialog.resetUser ? "Reset password" : "Confirm"
                        }
                    >
                        {error && <p role="alert">{error}</p>}
                        {dialog.actions && (
                            <div className="sys-actions">
                                {[
                                    [
                                        "Edit user",
                                        () =>
                                            setEditor({
                                                type: "user",
                                                user: dialog.actions,
                                            }),
                                    ],
                                    [
                                        "User access",
                                        () =>
                                            setEditor({
                                                type: "access",
                                                userId: dialog.actions.id,
                                            }),
                                    ],
                                    [
                                        "History",
                                        () => history(dialog.actions.id),
                                    ],
                                    [
                                        "Reset password",
                                        () => reset(dialog.actions),
                                    ],
                                    [
                                        "Revoke sessions",
                                        () => revoke(dialog.actions),
                                    ],
                                ].map(([label, act], i) => (
                                    <button
                                        key={label}
                                        disabled={
                                            i > 2 && dialog.actions.is_protected
                                        }
                                        onClick={() => {
                                            setDialog(null);
                                            act();
                                        }}
                                    >
                                        {label}
                                    </button>
                                ))}
                            </div>
                        )}
                        {dialog.create && (
                            <form
                                className="sys-form"
                                onSubmit={(e) => {
                                    e.preventDefault();
                                    const form = new FormData(e.currentTarget);
                                    run(async () => {
                                        const r = await request(
                                            "/system/users",
                                            {
                                                method: "POST",
                                                body: {
                                                    ...Object.fromEntries(form),
                                                    web_access:
                                                        form.has("web_access"),
                                                    app_access:
                                                        form.has("app_access"),
                                                },
                                            },
                                        );
                                        setFilters(initial);
                                        setDialog({
                                            title: "Temporary password",
                                            content:
                                                "Share securely. This password is shown once and must be changed at sign-in.",
                                            secret: r.data.temporary_password,
                                        });
                                    }, "User created.");
                                }}
                            >
                                {["name", "email", "username"].map((k) => (
                                    <label key={k}>
                                        {k === "username"
                                            ? "Mobile / username"
                                            : actionName(k)}
                                        <input
                                            required
                                            maxLength={255}
                                            name={k}
                                            type={
                                                k === "email" ? "email" : "text"
                                            }
                                        />
                                    </label>
                                ))}
                                <label>
                                    Role
                                    <select
                                        required
                                        defaultValue=""
                                        name="role_id"
                                    >
                                        <option value="">Select role</option>
                                        {roles
                                            .filter(
                                                (r) =>
                                                    r.is_active &&
                                                    !r.is_protected,
                                            )
                                            .map((r) => (
                                                <option key={r.id} value={r.id}>
                                                    {r.name}
                                                </option>
                                            ))}
                                    </select>
                                </label>
                                <div className="sys-actions">
                                    <label>
                                        <input
                                            type="checkbox"
                                            name="web_access"
                                            defaultChecked
                                        />{" "}
                                        Web
                                    </label>
                                    <label>
                                        <input
                                            type="checkbox"
                                            name="app_access"
                                        />{" "}
                                        App
                                    </label>
                                </div>
                                <button disabled={busy} className="primary">
                                    Create user
                                </button>
                            </form>
                        )}
                        {dialog.content && <p>{dialog.content}</p>}
                        {dialog.resetUser && (
                            <label>
                                Your administrator password
                                <input
                                    type="password"
                                    autoComplete="current-password"
                                    value={password}
                                    onChange={(e) =>
                                        setPassword(e.target.value)
                                    }
                                />
                            </label>
                        )}
                        {dialog.secret && (
                            <code className="sys-secret">{dialog.secret}</code>
                        )}
                        {dialog.detail && (
                            <>
                                <p>
                                    {dialog.detail.action} /{" "}
                                    {dateLabel(dialog.detail.created_at)}
                                </p>
                                <p>IP: {dialog.detail.ip_address || "-"}</p>
                                <h3>Previous values</h3>
                                <pre>
                                    {JSON.stringify(
                                        dialog.detail.old_values,
                                        null,
                                        2,
                                    )}
                                </pre>
                                <h3>New values</h3>
                                <pre>
                                    {JSON.stringify(
                                        dialog.detail.new_values,
                                        null,
                                        2,
                                    )}
                                </pre>
                            </>
                        )}
                    </Dialog>
                )}
            </main>
        </AdminLayout>
    );
}
