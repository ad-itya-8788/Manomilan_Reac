import { useState, useRef, useEffect } from "react";
import { getSession } from "../auth";
import "./WebsiteForms.css";

async function request(path, body, signal) {
    const session = getSession();
    const headers = { Accept: "application/json", "X-Form-Client": "website" };
    if (session?.role === "candidate")
        headers.Authorization = "Bearer " + session.token;
    const response = await fetch("/api/v1/mobile/programs/" + path, {
        headers,
        method: body ? "POST" : "GET",
        body,
        signal,
        cache: "no-store",
    });
    const result = await response.json();
    if (!response.ok)
        throw new Error(
            Object.values(result.errors || {})
                .flat()
                .join(" ") ||
                result.message ||
                "Unable to load form.",
        );
    return result.data;
}

function Question({ field: f, value, set }) {
    const { type, id, label, required, placeholder } = f;
    const options = (f.options || "").split(",").map((s) => s.trim());
    const heading = (
        <>
            {label}
            {required && <b> *</b>}
        </>
    );
    const common = {
        required,
        placeholder,
        value: value ?? "",
        onChange: (e) => set(e.target.value),
    };
    const length = { minLength: f.min, maxLength: f.max };
    if (type === "heading") return <h3>{label}</h3>;
    if (type === "information") return <p>{label}</p>;
    if (type === "payment") return null;
    if (["checkbox", "consent"].includes(type))
        return (
            <label>
                <input
                    type="checkbox"
                    required={required}
                    checked={!!value}
                    onChange={(e) => set(e.target.checked)}
                />{" "}
                {heading}
            </label>
        );
    if (["multi", "radio", "rating"].includes(type)) {
        const multi = type === "multi";
        return (
            <fieldset>
                <legend>{heading}</legend>
                {(type === "rating" ? ["1", "2", "3", "4", "5"] : options).map(
                    (opt) => (
                        <label key={opt}>
                            <input
                                type={multi ? "checkbox" : "radio"}
                                name={id}
                                required={!multi && required}
                                checked={
                                    multi ? value.includes(opt) : value === opt
                                }
                                onChange={(e) =>
                                    set(
                                        multi
                                            ? e.target.checked
                                                ? [...value, opt]
                                                : value.filter((x) => x !== opt)
                                            : opt,
                                    )
                                }
                            />{" "}
                            {opt}
                        </label>
                    ),
                )}
            </fieldset>
        );
    }
    return (
        <label>
            {heading}
            {type === "dropdown" ? (
                <select {...common}>
                    <option value="">{placeholder || "Select"}</option>
                    {options.map((opt) => (
                        <option key={opt}>{opt}</option>
                    ))}
                </select>
            ) : ["textarea", "address"].includes(type) ? (
                <textarea {...common} {...length} rows={3} />
            ) : ["document", "photo"].includes(type) ? (
                <input
                    type="file"
                    required={required}
                    accept={
                        type === "photo"
                            ? "image/jpeg,image/png,image/webp"
                            : "application/pdf"
                    }
                    onChange={(e) => set(e.target.files[0])}
                />
            ) : (
                <input
                    {...common}
                    {...length}
                    type={type === "mobile" ? "tel" : type}
                    min={type === "date" ? f.minDate : f.min}
                    max={type === "date" ? f.maxDate : f.max}
                    step={type === "number" ? "any" : undefined}
                />
            )}
        </label>
    );
}

function FormDialog({ form, close, complete }) {
    const ref = useRef(null),
        lock = useRef(false);
    const [error, fail] = useState(""),
        [busy, wait] = useState(false);
    const [values, set] = useState(() =>
        Object.fromEntries(
            form.fields.map((f) => [
                f.id,
                f.type === "multi"
                    ? f.default?.split(",") || []
                    : ["checkbox", "consent", "document", "photo"].includes(
                            f.type,
                        )
                      ? undefined
                      : f.default,
            ]),
        ),
    );
    useEffect(() => {
        const dialog = ref.current;
        dialog.showModal();
        return () => dialog.close();
    }, []);
    const visible = [];
    for (const f of form.fields)
        if (
            f.visible !== false &&
            (!f.when ||
                (visible.some((x) => x.id === f.when) &&
                    [values[f.when]].flat().map(String).includes(f.equals)))
        )
            visible.push(f);
    const gateway = Number(form.amount) > 0 && form.gateway === "razorpay";
    async function submit(event) {
        event.preventDefault();
        if (lock.current) return;
        lock.current = true;
        wait(true);
        fail("");
        try {
            const data = new FormData(event.currentTarget),
                answers = {};
            data.set("fingerprint", form.fingerprint);
            for (const f of visible) {
                const v = values[f.id];
                if (["document", "photo"].includes(f.type)) {
                    if (v?.size > (f.maxMB ?? 5) * 1024 * 1024)
                        throw new Error(
                            f.label +
                                " allows up to " +
                                (f.maxMB ?? 5) +
                                " MB.",
                        );
                    if (v) data.set(f.id, v);
                } else if (
                    !["payment", "information", "heading"].includes(f.type) &&
                    v !== "" &&
                    v != null
                )
                    answers[f.id] = v;
            }
            data.set("answers", JSON.stringify(answers));
            const result = form.response
                ? null
                : await request(form.id + "/submit", data);
            if (gateway) {
                const checkout = new FormData();
                checkout.set("fingerprint", form.fingerprint);
                const payment = await request(form.id + "/checkout", checkout);
                if (payment.url) {
                    window.location.assign(payment.url);
                    return;
                }
                if (!payment.paid)
                    throw new Error("Payment pending. Please retry checkout.");
            }
            complete(result?.message || form.success || form.title);
        } catch (e) {
            fail(e.message);
        } finally {
            lock.current = false;
            wait(false);
        }
    }
    return (
        <dialog
            className="mm-response"
            ref={ref}
            aria-labelledby="mm-response-title"
            onCancel={(e) => {
                e.preventDefault();
                if (!busy) close();
            }}
        >
            <form onSubmit={submit}>
                <header>
                    <h2 id="mm-response-title">{form.title}</h2>
                    <button
                        type="button"
                        disabled={busy}
                        aria-label="Close"
                        onClick={close}
                    >
                        &times;
                    </button>
                </header>
                {[
                    ...new Set(
                        [form.image, ...(form.images || [])].filter(Boolean),
                    ),
                ].map((src) => (
                    <img key={src} src={src} alt="" />
                ))}
                <p>{form.body}</p>
                {!form.response &&
                    visible.map((f) => (
                        <Question
                            key={f.id}
                            field={f}
                            value={values[f.id]}
                            set={(v) => set((old) => ({ ...old, [f.id]: v }))}
                        />
                    ))}
                {!form.response && form.terms && (
                    <label>
                        <input
                            type="checkbox"
                            name="terms"
                            value="1"
                            required
                        />{" "}
                        {form.terms}
                    </label>
                )}
                {Number(form.amount) > 0 && (
                    <strong>&#8377;{form.amount}</strong>
                )}
                {Number(form.amount) > 0 && !gateway && (
                    <>
                        <a
                            href={form.paymentLink}
                            target="_blank"
                            rel="noreferrer"
                        >
                            Make payment
                        </a>
                        <label>
                            Bank transaction reference
                            <input name="reference" required />
                        </label>
                    </>
                )}
                {error && <p role="alert">{error}</p>}
                <button disabled={busy || !form.open}>
                    {busy
                        ? "Please wait..."
                        : form.response
                          ? "Continue payment"
                          : form.submitLabel || "Submit"}
                </button>
            </form>
        </dialog>
    );
}

export default function WebsiteForms({ path = "/" }) {
    const [forms, set] = useState([]),
        [active, open] = useState(null),
        [notice, notify] = useState("");
    const seen = useRef(new Set());
    const [refresh, reload] = useState(0);
    useEffect(() => {
        const controller = new AbortController();
        let timer;
        async function sync() {
            try {
                const entries = await request("forms", null, controller.signal);
                if (controller.signal.aborted) return;
                const list = entries.filter((e) =>
                    path === "/"
                        ? !["profile", "notifications"].includes(e.placement)
                        : path === "/candidate"
                          ? [
                                "home",
                                "events",
                                "announcements",
                                "popup",
                                "fullscreen",
                            ].includes(e.placement)
                          : path === "/candidate/" + e.placement,
                );
                set(list);
                open((old) => {
                    if (old)
                        return list.find((e) => e.fingerprint === old && e.open)
                            ? old
                            : null;
                    return (
                        list.find(
                            (e) =>
                                e.open &&
                                ["popup", "fullscreen"].includes(e.placement) &&
                                !seen.current.has(e.fingerprint),
                        )?.fingerprint || null
                    );
                });
            } catch {
                if (!controller.signal.aborted) {
                    set([]);
                    open(null);
                }
            }
            if (!controller.signal.aborted) timer = setTimeout(sync, 15000);
        }
        sync();
        return () => {
            controller.abort();
            clearTimeout(timer);
        };
    }, [path, refresh]);
    const selected = forms.find((e) => e.fingerprint === active);
    function close() {
        seen.current.add(active);
        open(null);
    }
    if (!forms.length && !notice) return null;
    return (
        <section className="mm-form-links">
            {notice && (
                <p role="status">
                    {notice}{" "}
                    <button aria-label="Dismiss" onClick={() => notify("")}>
                        &times;
                    </button>
                </p>
            )}
            {forms.map((e) =>
                e.submittedForm ? (
                    <p key={e.id}>
                        <strong>{e.title}</strong> {e.body}
                    </p>
                ) : (
                    <button
                        key={e.id}
                        disabled={!e.open}
                        onClick={() => open(e.fingerprint)}
                    >
                        {e.title} {e.open ? "\u2192" : " - Closed"}
                    </button>
                ),
            )}
            {selected && (
                <FormDialog
                    key={active}
                    form={selected}
                    close={close}
                    complete={(message) => {
                        notify(message);
                        close();
                        set((old) => old.filter((f) => f.id !== selected.id));
                        reload((i) => i + 1);
                    }}
                />
            )}
        </section>
    );
}
