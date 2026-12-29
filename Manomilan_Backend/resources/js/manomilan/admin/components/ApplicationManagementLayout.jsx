import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { router } from "@inertiajs/react";
import {
    ArrowLeft,
    PanelLeft,
    ChevronDown,
    EllipsisVertical,
    Check,
    Save,
    CalendarClock,
    RotateCcw,
    Undo2,
    CircleCheck,
    FileText,
    Calendar,
    Users,
    Pencil,
    Settings,
    LayoutGrid,
    List,
    Search,
    ChartColumn,
    Copy,
    Trash2,
    PencilLine,
    FolderOpen,
} from "lucide-react";
import { getSession, clearSession } from "../../auth";
import { managementPages, managementRoot } from "../applicationRoutes";
import { ManagementIcon } from "./ManagementVisuals";
import "./workspace.css";

const groups = [
    ["General", "Overview"],
    ["Application", "Screens", "Menu"],
    ["Forms & Events", "Forms", "Events"],
    ["Communication", "Announcements", "Notifications", "Warnings"],
    ["Settings", "Access", "Branding", "Settings", "History"],
];
function SidebarNavigationGroup({
    group: [title, ...keys],
    page,
    tab,
    compact,
}) {
    const [fold, set] = useState(false);
    const parent = ({Pages:"Screens",Fields:"Screens",Sections:"Screens",Actions:"Screens",Content:"Announcements",Polls:"Forms"})[page] || page;
    const active = keys.includes(parent);
    useEffect(() => {
        if (active) set(false);
    }, [page, active]);
    return (
        <div className="aw-group">
            {!compact && (
                <button
                    className="aw-group-label"
                    aria-expanded={!fold}
                    onClick={() => set(!fold)}
                >
                    {title}
                    <ChevronDown size={13} />
                </button>
            )}
            {(!fold || compact) &&
                keys.map((k) => (
                    <button
                        key={k}
                        data-page={k}
                        title={managementPages[k][1]}
                        aria-label={managementPages[k][1]}
                        aria-current={parent === k ? "page" : undefined}
                        onClick={() => tab(k)}
                    >
                        <ManagementIcon name={k} compact />
                        {!compact && managementPages[k][1]}
                    </button>
                ))}
        </div>
    );
}
function ApplicationSidebar({ page, tab, compact }) {
    return (
        <aside className="aw-side">
            <div className="aw-brand">
                <img src="/img/aaryan-manomilan-logo.png" alt="Manomilan" />
                {!compact && (
                    <>
                        <strong>Application Management</strong>
                        <small>Manage app content, forms &amp; settings</small>
                    </>
                )}
            </div>
            <nav aria-label="Application Management">
                {groups.map((group) => (
                    <SidebarNavigationGroup
                        key={group[0]}
                        {...{ group, page, tab, compact }}
                    />
                ))}
            </nav>
        </aside>
    );
}
function Menu({ label, children, trigger }) {
    const ref = useRef(null);
    return (
        <details
            ref={ref}
            className="aw-menu"
            onKeyDown={(e) => {
                if (e.key === "Escape") ref.current.open = false;
            }}
            onBlur={(e) => {
                if (!e.currentTarget.contains(e.relatedTarget))
                    ref.current.open = false;
            }}
        >
            <summary aria-label={label} title={label}>
                {trigger || <EllipsisVertical size={18} />}
            </summary>
            <div
                onClick={(e) => {
                    if (e.target.closest("button") && ref.current)
                        ref.current.open = false;
                }}
            >
                {children}
            </div>
        </details>
    );
}
function PublicationActions({
    busy,
    diff,
    edit,
    state,
    publish,
    saveDraft,
    schedule,
    scheduleAt,
}) {
    return (
        <>
            <button disabled={busy} onClick={() => saveDraft(null)}>
                <Save size={16} />
                Save Draft
            </button>
            <button
                className="publish"
                disabled={busy || !diff.length}
                onClick={publish}
            >
                <Check size={16} />
                {busy ? "Working..." : "Save & Publish"}
            </button>
            <Menu label="More actions">
                <details>
                    <summary>
                        <CalendarClock size={16} />
                        Schedule publication
                    </summary>
                    <div className="am-schedule">
                        <label>
                            India time
                            <input
                                type="datetime-local"
                                value={schedule}
                                onChange={(e) => scheduleAt(e.target.value)}
                            />
                        </label>
                        <button
                            disabled={!schedule || busy}
                            onClick={() => saveDraft(schedule)}
                        >
                            Schedule
                        </button>
                    </div>
                </details>
                <button
                    onClick={() => {
                        if (
                            confirm(
                                "Reset the workspace, including all content? Publish separately to apply.",
                            )
                        )
                            edit(state.defaults);
                    }}
                >
                    <RotateCcw size={16} />
                    Reset to defaults
                </button>
                <button onClick={() => edit(state.settings)}>
                    <Undo2 size={16} />
                    Discard changes
                </button>
            </Menu>
        </>
    );
}
function ApplicationHeader({ toggle, actions, dirty, editorId }) {
    const navigate = useNavigate(),
        user = getSession()?.user;
    const name = user?.name || user?.role?.name;
    return (
        <header className="aw-header">
            <button aria-label="Toggle sidebar" onClick={toggle}>
                <PanelLeft size={18} />
            </button>
            <button
                onClick={() => navigate("/admin")}
                aria-label="Back to Admin Dashboard"
            >
                <ArrowLeft size={17} />
                <span>Back to Admin Dashboard</span>
            </button>
            {actions && (
                <>
                    <span className="aw-version" aria-live="polite">
                        <CircleCheck size={15} />
                        Published v{actions.state.version}
                    </span>
                    {!!dirty && (
                        <span className="aw-unsaved">
                            {dirty} unsaved changes
                        </span>
                    )}
                    {editorId ? (
                        <Menu label="Application configuration actions">
                            <small>Application configuration (all changes)</small>
                            <PublicationActions {...actions} />
                        </Menu>
                    ) : <PublicationActions {...actions} />}
                </>
            )}
            <Menu
                label="Admin profile"
                trigger={
                    <>
                        <b>{name?.slice(0, 1)}</b>
                        <span>{name}</span>
                        <ChevronDown size={14} />
                    </>
                }
            >
                <button onClick={() => navigate("/admin/change-password")}>
                    Change password
                </button>
                <button
                    onClick={() => {
                        if (
                            !dirty ||
                            confirm("Discard unsaved changes and sign out?")
                        ) {
                            clearSession();
                            window.location.replace("/");
                        }
                    }}
                >
                    Sign out
                </button>
            </Menu>
        </header>
    );
}
function ApplicationBreadcrumb({ page, tab }) {
    return (
        <div className="aw-crumb">
            <button onClick={() => tab("Overview")}>
                Application Management
            </button>{" "}
            / {managementPages[page][1]}
        </div>
    );
}
function PageHeader({ page, tab }) {
    return page === "Overview" ? (
        <div className="aw-hero">
            <div>
                <h1>Application Management</h1>
                <p>
                    Configure and manage your application forms, screens,
                    content and settings.
                </p>
            </div>
            <div className="aw-art" aria-hidden="true">
                <div>
                    {[1, 2, 3].map((n) => (
                        <i key={n}>
                            <Check size={13} />
                        </i>
                    ))}
                </div>
                <Settings size={76} />
            </div>
        </div>
    ) : (
        <>
            <ApplicationBreadcrumb {...{ page, tab }} />
            <h1>{managementPages[page][1]}</h1>
        </>
    );
}
export function LoadingSkeleton() {
    return (
        <div className="am-grid" aria-busy="true">
            {Array.from({ length: 6 }, (_, i) => (
                <div key={i} className="am-loading" />
            ))}
        </div>
    );
}
export default function ApplicationManagementLayout({
    children,
    page,
    tab,
    actions,
    editorId,
}) {
    const [compact, collapse] = useState(
        () => localStorage.getItem("am-compact") === "1",
    );
    const [mobile, open] = useState(false);
    const content = useRef(null);
    const dirty = actions?.diff.length;
    useEffect(() => {
        content.current.scrollTop = 0;
        open(false);
    }, [page, editorId]);
    useEffect(() => {
        if (!dirty) return;
        const warn = (e) => {
            e.preventDefault();
            e.returnValue = "";
        };
        window.addEventListener("beforeunload", warn);
        const off = router.on("before", (e) => {
            const path = e.detail.visit.url.pathname;
            if (
                path !== managementRoot &&
                !path.startsWith(managementRoot + "/") &&
                !confirm(
                    "Leave Application Management and discard unsaved changes?",
                )
            )
                e.preventDefault();
        });
        return () => {
            off();
            window.removeEventListener("beforeunload", warn);
        };
    }, [!!dirty]);
    const toggle = () => {
        if (matchMedia("(max-width: 900px)").matches) open(!mobile);
        else {
            localStorage.setItem("am-compact", compact ? "0" : "1");
            collapse(!compact);
        }
    };
    return (
        <div
            className={
                "aw-shell" +
                (compact && !mobile ? " compact" : "") +
                (mobile ? " expanded" : "")
            }
        >
            <ApplicationSidebar
                compact={compact && !mobile}
                page={page}
                tab={(k) => {
                    open(false);
                    tab(k);
                }}
            />
            <div className="aw-body">
                <ApplicationHeader {...{ toggle, actions, dirty, editorId }} />
                <main
                    ref={content}
                    className="am-panel aw-content"
                    aria-busy={actions?.busy}
                >
                    {!editorId && <PageHeader {...{ page, tab }} />}
                    {children}
                </main>
            </div>
        </div>
    );
}
export function statusOf(x) {
    return x.status === "published" &&
        x.enabled !== false &&
        x.starts &&
        Date.parse(x.starts + "+05:30") > Date.now()
        ? "scheduled"
        : x.status;
}
export function WorkspaceSummary({ state, s }) {
    const forms = s.entries.filter((x) => x.kind === "Forms");
    const count = (k) => forms.filter((x) => statusOf(x) === k).length;
    return (
        <div className="aw-stats">
            {[
                ["Total Forms", forms.length, FileText],
                ["Published", count("published"), CircleCheck],
                ["Draft", count("draft"), Pencil],
                ["Scheduled", count("scheduled"), Calendar],
                ["Total Submissions", state.formSubmissions, Users],
            ].map(([title, total, Icon]) => (
                <div key={title}>
                    <i>
                        <Icon size={25} />
                    </i>
                    <div>
                        <strong>{total?.toLocaleString() ?? "-"}</strong>
                        {title}
                    </div>
                </div>
            ))}
        </div>
    );
}

export function ConfirmationModal({ dialogRef, ...props }) {
    return <dialog ref={dialogRef} {...props} />;
}
export function EmptyState() {
    return (
        <div className="aw-empty">
            <FolderOpen size={28} />
            No matching items
        </div>
    );
}
export function SearchFilterToolbar({
    q,
    search,
    filter,
    status,
    list,
    layout,
    category,
    setCategory,
    categories,
}) {
    return (
        <div className="aw-tools">
            <label>
                <Search size={18} />
                <input
                    aria-label="Search titles"
                    placeholder="Search by title..."
                    value={q}
                    onChange={(e) => search(e.target.value)}
                />
            </label>
            <select
                aria-label="Filter by status"
                value={filter}
                onChange={(e) => status(e.target.value)}
            >
                <option value="">All statuses</option>
                {["draft", "published", "scheduled", "archived"].map((t) => (
                    <option key={t} value={t}>
                        {t[0].toUpperCase() + t.slice(1)}
                    </option>
                ))}
            </select>
            <select
                aria-label="Filter by category"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
            >
                <option value="">All categories</option>
                {categories.map((t) => (
                    <option key={t}>{t}</option>
                ))}
            </select>
            <div>
                <button
                    aria-label="List view"
                    aria-pressed={list}
                    onClick={() => layout(true)}
                >
                    <List size={18} />
                </button>
                <button
                    aria-label="Grid view"
                    aria-pressed={!list}
                    onClick={() => layout(false)}
                >
                    <LayoutGrid size={18} />
                </button>
            </div>
        </div>
    );
}
export function StatusBadge({ item }) {
    const status = statusOf(item);
    return (
        <span className="aw-status" data-state={status}>
            {status === "published" && <CircleCheck size={13} />}
            {status}
        </span>
    );
}
export function FormCard({ item, configure, report, duplicate, remove, busy }) {
    return (
        <article className="aw-card">
            <div className="aw-card-top">
                {item.poll ? (
                    <ChartColumn />
                ) : (
                    <ManagementIcon name={item.kind} compact />
                )}
                <StatusBadge item={item} />
                {duplicate && (
                    <Menu label={"Actions for " + item.title}>
                        <button onClick={duplicate}>
                            <Copy size={15} />
                            Duplicate
                        </button>
                        {remove && (
                            <button
                                className="fb-remove"
                                disabled={busy}
                                onClick={remove}
                            >
                                <Trash2 size={15} />
                                Delete
                            </button>
                        )}
                    </Menu>
                )}
            </div>
            <div>
                <h3>{item.title}</h3>
                <p>
                    {item.poll
                        ? "Single choice"
                        : item.kind === "Forms"
                          ? item.fields.length + " fields"
                          : managementPages[item.kind][1]}{" "}
                    &middot; {item.placement}
                </p>
            </div>
            <div className="aw-buttons">
                <button onClick={configure}>
                    <PencilLine size={15} />
                    Configure
                </button>
                {report && (
                    <button onClick={report}>
                        <ChartColumn size={15} />
                        View report
                    </button>
                )}
            </div>
        </article>
    );
}
