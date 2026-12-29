import { useEffect, useId, useRef } from "react";
import { Search, X } from "lucide-react";

export const platformNames = { WEB: "Web application", APP: "Mobile application", BOTH: "Shared modules" };
export const actionName = value => value.replaceAll("_", " ").replace(/\b\w/g, letter => letter.toUpperCase());
export const dateLabel = value => value ? new Date(value).toLocaleString() : "—";
export function PlatformBadge({ value = "BOTH" }) { return <span className={`sys-platform ${value.toLowerCase()}`}>{value}</span>; }
export function Status({ value, children }) { return <span className={`sys-status ${value ? "on" : "off"}`}>{children || (value ? "Active" : "Inactive")}</span>; }
export function Empty({ children }) { return <div className="sys-empty">{children || "No matching records."}</div>; }
export function Skeleton() { return <div className="sys-skeleton" role="status" aria-label="Loading"><i /><i /><i /><i /></div>; }
export function Pager({ data, onPage }) { return data && <div className="sys-pager"><span>{data.total || 0} records · Page {data.current_page || 1} of {data.last_page || 1}</span><button disabled={data.current_page <= 1} onClick={() => onPage(data.current_page - 1)}>Previous</button><button disabled={data.current_page >= data.last_page} onClick={() => onPage(data.current_page + 1)}>Next</button></div>; }
export function PlatformFilter({ value, onChange }) { return <select aria-label="Filter by platform" value={value} onChange={event => onChange(event.target.value)}><option value="">All Platforms</option>{Object.entries(platformNames).map(([key, name]) => <option key={key} value={key}>{name}</option>)}</select>; }
export function SearchBox({ value, onChange, placeholder = "Search" }) { return <label className="sys-search"><Search size={17} /><input aria-label={placeholder} placeholder={placeholder} value={value} onChange={event => onChange(event.target.value)} /></label>; }
export function Check({ checked, mixed, onChange, label, disabled }) {
  const ref = useRef(null);
  useEffect(() => { if (ref.current) ref.current.indeterminate = !!mixed; }, [mixed]);
  return <input ref={ref} type="checkbox" checked={!!checked} aria-checked={mixed ? "mixed" : !!checked} aria-label={label} disabled={disabled} onChange={event => onChange(event.target.checked)} />;
}
export function Dialog({ title, children, onClose, onConfirm, confirmLabel = "Confirm", busy = false }) {
  const ref = useRef(null); const id = useId();
  useEffect(() => {
    const previous = document.activeElement;
    ref.current?.focus();
    const key = event => {
      if (event.key === "Escape" && !busy) onClose();
      if (event.key !== "Tab") return;
      const elements = [...ref.current.querySelectorAll('button:not([disabled]),input:not([disabled]),select,textarea,[tabindex="0"]')];
      if (!elements.length) return;
      const first = elements[0], last = elements[elements.length - 1];
      if (event.shiftKey && (document.activeElement === first || document.activeElement === ref.current)) { event.preventDefault(); last.focus(); }
      else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
    };
    document.addEventListener("keydown", key);
    return () => { document.removeEventListener("keydown", key); previous?.focus?.(); };
  }, [busy, onClose]);
  return <div className="sys-backdrop"><section className="sys-dialog" ref={ref} tabIndex={-1} role="dialog" aria-modal="true" aria-labelledby={id}><header><h2 id={id}>{title}</h2><button aria-label="Close" disabled={busy} onClick={onClose}><X size={19} /></button></header><div className="sys-dialog-content">{children}</div><footer><button disabled={busy} onClick={onClose}>Cancel</button>{onConfirm && <button className="primary" disabled={busy} onClick={onConfirm}>{busy ? "Working…" : confirmLabel}</button>}</footer></section></div>;
}
