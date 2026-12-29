import { useState } from "react";
import {
    CalendarDays,
    Heart,
    Bell,
    Info,
    AlertCircle,
    TriangleAlert,
    Plus,
} from "lucide-react";
import { request } from "../../api";
import FormMediaInput from "./FormMediaInput";
import "./custom-screens.css";

const icons = {
    "information-circle": Info,
    heart: Heart,
    calendar: CalendarDays,
    notifications: Bell,
    warning: TriangleAlert,
    "alert-circle": AlertCircle,
};
const locations = { navbar: "Navigation Bar", popup: "Popup Screen" };
const active = (e) => e.enabled !== false && e.status === "published";
function Preview({ entry }) {
    const Icon = icons[entry.icon] || Info;
    return (
        <aside className="cs-phone" aria-label="Mobile preview">
            <header>Mobile preview</header>
            <section className={entry.placement}>
                {entry.placement === "popup" && (
                    <span aria-hidden="true" style={{ float: "right" }}>
                        ×
                    </span>
                )}
                <h3>{entry.title || "Screen Title"}</h3>
                <p>{entry.description}</p>
                {entry.image && (
                    <img alt="Uploaded preview" src={entry.image} />
                )}
                <div>{entry.body}</div>
            </section>
            {entry.placement === "navbar" && (
                <footer>
                    <Icon size={20} />
                    {entry.screenName || entry.title}
                </footer>
            )}
        </aside>
    );
}
export default function CustomScreens({
    s,
    edit,
    state,
    setState,
    run,
    busy,
    uid,
    Audience,
}) {
    const [form, setForm] = useState(null),
        [preview, show] = useState(null);
    const blocks = s.entries.filter((x) =>
        ["Forms", "Events", "Content", "Announcements"].includes(x.kind),
    );
    const pages = s.entries
        .filter((x) => x.kind === "Pages")
        .sort((a, b) => (a.order || 0) - (b.order || 0));
    const patch = (values) => setForm((current) => ({ ...current, ...values }));
    const save = (entry, remove = false) =>
        run(async () => {
            const merge = (entries) =>
                remove
                    ? entries.filter((x) => x.id !== entry.id)
                    : entries.some((x) => x.id === entry.id)
                      ? entries.map((x) => (x.id === entry.id ? entry : x))
                      : [...entries, entry];
            const result = await request("/system/application", {
                method: "PUT",
                body: {
                    version: state.version,
                    settings: {
                        ...state.settings,
                        entries: merge(state.settings.entries),
                    },
                },
            });
            setState(result.data);
            edit((current) => ({
                ...current,
                entries: merge(current.entries),
            }));
            setForm(null);
            show(null);
        });
    const start = (e) => {
        show(null);
        setForm({
            ...e,
            screenName: e.screenName || e.title,
            description: e.description || "",
            icon: e.icon || "information-circle",
            order: e.order ?? 40,
            enabled: active(e),
        });
    };
    if (form)
        return (
            <div className="cs-work">
                <div>
                    <form
                        className="cs-fields"
                        onSubmit={(event) => {
                            event.preventDefault();
                            if (
                                window.confirm(
                                    form.enabled
                                        ? "Publish this screen to eligible members?"
                                        : "Save as inactive and remove it from the app?",
                                )
                            )
                                save({
                                    ...form,
                                    screenName: form.screenName.trim(),
                                    title: form.title.trim(),
                                    status: "published",
                                    dismissible: true,
                                });
                        }}
                    >
                        <h2>Custom Screen</h2>
                        {[
                            ["screenName", "Screen Name", 24],
                            ["title", "Screen Title", 120],
                        ].map(([key, label, max]) => (
                            <label key={key}>
                                {label}
                                <input
                                    required
                                    placeholder={key === "screenName" ? "My Test" : "Welcome to Manomilan"}
                                    aria-describedby={key + "-hint"}
                                    maxLength={max}
                                    value={form[key] ?? ""}
                                    onInvalid={(e) => {
                                        if (!e.target.value.trim())
                                            e.target.setCustomValidity("Enter a " + label.toLowerCase() + ". Spaces alone are not enough.");
                                    }}
                                    onChange={(e) => {
                                        const value = e.target.value;
                                        e.target.setCustomValidity(value.trim() ? "" : "Enter a " + label.toLowerCase() + ". Spaces alone are not enough.");
                                        patch({ [key]: value });
                                    }}
                                />
                                <small id={key + "-hint"}>
                                    Required. Spaces between words are allowed. {(form[key] ?? "").length}/{max} characters
                                </small>
                            </label>
                        ))}
                        <label className="wide">
                            Description
                            <textarea
                                rows={2}
                                maxLength={500}
                                value={form.description}
                                onChange={(e) =>
                                    patch({ description: e.target.value })
                                }
                            />
                        </label>
                        <label className="wide">
                            Screen Content
                            <textarea
                                rows={5}
                                maxLength={5000}
                                value={form.body || ""}
                                onChange={(e) =>
                                    patch({ body: e.target.value })
                                }
                            />
                        </label>
                        <div className="wide">
                            <FormMediaInput
                                label="Upload Image"
                                kind="image"
                                uploadOnly
                                value={form.image}
                                onChange={(image) =>
                                    patch({ image: image || null })
                                }
                                {...{ run, busy }}
                            />
                        </div>
                        <label>
                            Navigation Icon
                            <select
                                value={form.icon}
                                onChange={(e) =>
                                    patch({ icon: e.target.value })
                                }
                            >
                                {Object.keys(icons).map((k) => (
                                    <option key={k} value={k}>
                                        {k.replaceAll("-", " ")}
                                    </option>
                                ))}
                            </select>
                        </label>
                        <label>
                            Display Location
                            <select
                                value={form.placement}
                                onChange={(e) =>
                                    patch({ placement: e.target.value })
                                }
                            >
                                {Object.entries(locations).map(([k, v]) => (
                                    <option key={k} value={k}>
                                        {v}
                                    </option>
                                ))}
                            </select>
                        </label>
                        <label>
                            Display Order
                            <input
                                required
                                type="number"
                                min={0}
                                max={9999}
                                value={form.order}
                                onChange={(e) =>
                                    patch({
                                        order:
                                            e.target.value === ""
                                                ? ""
                                                : Number(e.target.value),
                                    })
                                }
                            />
                        </label>
                        <label>
                            Status
                            <select
                                value={String(form.enabled)}
                                onChange={(e) =>
                                    patch({
                                        enabled: e.target.value === "true",
                                    })
                                }
                            >
                                <option value="true">Active</option>
                                <option value="false">Inactive</option>
                            </select>
                        </label>
                        {blocks.length > 0 && (
                            <details className="wide">
                                <summary>Screen blocks (optional)</summary>
                                {blocks.map((x) => (
                                    <label
                                        key={x.id}
                                        style={{
                                            display: "flex",
                                            alignItems: "center",
                                        }}
                                    >
                                        <input
                                            type="checkbox"
                                            style={{ width: "auto" }}
                                            checked={
                                                form.blocks?.includes(x.id) ||
                                                false
                                            }
                                            onChange={(event) =>
                                                patch({
                                                    blocks: event.target.checked
                                                        ? [
                                                              ...(form.blocks ||
                                                                  []),
                                                              x.id,
                                                          ]
                                                        : form.blocks.filter(
                                                              (id) =>
                                                                  id !== x.id,
                                                          ),
                                                })
                                            }
                                        />
                                        {x.title}
                                    </label>
                                ))}
                            </details>
                        )}
                        <div className="wide">
                            <button
                                type="button"
                                disabled={busy}
                                onClick={() => setForm(null)}
                            >
                                Cancel
                            </button>{" "}
                            <button className="publish" disabled={busy}>
                                {form.enabled
                                    ? "Save & publish"
                                    : "Save inactive"}
                            </button>
                        </div>
                    </form>
                    <Audience e={form} state={state} update={patch} />
                </div>
                <Preview entry={form} />
            </div>
        );
    return (
        <div className="cs-list">
            <button
                className="publish"
                disabled={busy}
                onClick={() =>
                    start({
                        id: uid(),
                        kind: "Pages",
                        title: "",
                        placement: "navbar",
                        status: "published",
                        enabled: true,
                        group: "all",
                        fields: [],
                        users: [],
                        roles: [],
                    })
                }
            >
                <Plus size={15} /> Create Custom Screen
            </button>
            <div style={{ overflowX: "auto" }}>
                <table>
                    <thead>
                        <tr>
                            {[
                                "Image",
                                "Screen name",
                                "Display location",
                                "Order",
                                "Status",
                                "Actions",
                            ].map((x) => (
                                <th key={x}>{x}</th>
                            ))}
                        </tr>
                    </thead>
                    <tbody>
                        {pages.map((e) => {
                            const Icon = icons[e.icon] || Info;
                            return (
                                <tr key={e.id}>
                                    <td>
                                        {e.image ? (
                                            <img src={e.image} alt="" />
                                        ) : (
                                            <Icon size={20} />
                                        )}
                                    </td>
                                    <td>{e.screenName || e.title}</td>
                                    <td>{locations[e.placement]}</td>
                                    <td>{e.order ?? 40}</td>
                                    <td>
                                        {e.status === "draft"
                                            ? "Draft"
                                            : active(e)
                                              ? "Active"
                                              : "Inactive"}
                                    </td>
                                    <td>
                                        <button
                                            disabled={busy}
                                            onClick={() => start(e)}
                                        >
                                            Edit
                                        </button>{" "}
                                        <button onClick={() => show(e)}>
                                            Preview
                                        </button>{" "}
                                        <button
                                            disabled={busy}
                                            onClick={() => {
                                                if (
                                                    window.confirm(
                                                        "Delete " +
                                                            e.title +
                                                            " from the app? Previous revisions will remain in History.",
                                                    )
                                                )
                                                    save(e, true);
                                            }}
                                        >
                                            Delete
                                        </button>
                                    </td>
                                </tr>
                            );
                        })}
                    </tbody>
                </table>
            </div>
            {!pages.length && <p>No custom screens yet.</p>}
            {preview && (
                <dialog
                    ref={(node) => {
                        if (node && !node.open) node.showModal();
                    }}
                    onCancel={() => show(null)}
                >
                    <button onClick={() => show(null)}>Close preview</button>
                    <Preview entry={preview} />
                </dialog>
            )}
        </div>
    );
}
