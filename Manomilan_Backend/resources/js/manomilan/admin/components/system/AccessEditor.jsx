import { useEffect, useState } from "react";
import { request } from "../../../api";
import { Empty, PlatformBadge, PlatformFilter, SearchBox, Skeleton, Status, actionName } from "./Shared";

export default function AccessEditor({ userId, busy, run, onBack, onHistory }) {
  const [snapshot, setSnapshot] = useState(null); const [overrides, setOverrides] = useState([]); const [preview, setPreview] = useState(null); const [error, setError] = useState("");
  const [query, setQuery] = useState(""); const [platform, setPlatform] = useState(""); const [source, setSource] = useState("");
  const dirty = !!snapshot && JSON.stringify(snapshot.overrides) !== JSON.stringify(overrides);
  const load = async () => { const result = await request(`/system/users/${userId}/access`, { cacheBypass: true }); setSnapshot(result.data); setOverrides(result.data.overrides); setPreview(null); };
  useEffect(() => { let alive = true; request(`/system/users/${userId}/access`, { cacheBypass: true }).then(result => { if (alive) { setSnapshot(result.data); setOverrides(result.data.overrides); } }).catch(error => { if (alive) setError(error.message); }); return () => { alive = false; }; }, [userId]);
  useEffect(() => { if (!dirty) return; const handler = event => { event.preventDefault(); event.returnValue = ""; }; window.addEventListener("beforeunload", handler); return () => window.removeEventListener("beforeunload", handler); }, [dirty]);
  if (error) return <div role="alert" className="sys-error">{error}<button onClick={onBack}>Back</button></div>;
  if (!snapshot) return <Skeleton />;
  const user = snapshot.user, modules = (preview || snapshot).modules;
  const readOnly = user.is_protected;
  const edit = (moduleId, action, target, value) => {
    // Expand BOTH into platform-specific entries before changing one platform.
    const expanded = overrides.flatMap(row => row.platform === "BOTH" ? [{ ...row, platform: "WEB" }, { ...row, platform: "APP" }] : [row]);
    const next = expanded.filter(row => !(row.module_id === moduleId && row.action === action && row.platform === target));
    if (value) next.push({ module_id: moduleId, action, platform: target, effect: value });
    setOverrides(next); setPreview(null);
  };
  const rows = modules.flatMap(module => Object.entries(module.access).flatMap(([target, actions]) => Object.entries(actions).map(([action, effective]) => ({ module, target, action, effective })))).filter(row => (!platform || row.target === platform || (platform === "BOTH" && row.module.platform === "BOTH")) && (!source || row.effective.source === source) && `${row.module.module_name} ${row.action}`.toLowerCase().includes(query.toLowerCase()));
  return <div className="sys-editor"><header className="sys-editor-head"><div><button onClick={() => onBack(dirty)}>← Users</button><h2>{user.name} <small>Individual access</small></h2><p>{user.email} · {user.username}</p></div><button onClick={() => onHistory(user.id)}>View access history</button></header><section className="sys-card sys-summary"><div><small>Assigned roles</small><strong>{user.roles.map(role => role.name).join(", ") || "None"}</strong></div><div><small>Web application</small><Status value={user.web_access} /></div><div><small>Mobile app</small><Status value={user.app_access} /></div><div><small>Account</small><Status value={user.status === "active" && !user.blocked_at}>{user.blocked_at ? "Blocked" : user.status}</Status></div></section>
    <div className="sys-toolbar"><SearchBox value={query} onChange={setQuery} placeholder="Search access" /><PlatformFilter value={platform} onChange={setPlatform} /><select aria-label="Permission source" value={source} onChange={event => setSource(event.target.value)}><option value="">All access sources</option>{Object.entries({ role: "Inherited from role", direct: "Directly granted", denied: "Explicitly denied", none: "Not granted", restricted: "Restricted" }).map(([key, label]) => <option key={key} value={key}>{label}</option>)}</select></div>
    <p className="sys-help">Account and platform restrictions apply first. Explicit denial wins over direct and role grants. Preview changes to see the final effective access before saving.</p>
    <section className="sys-card"><div className="sys-table-wrap"><table><thead><tr><th>Module / permission</th><th>Platform</th><th>Inherited</th><th>User override</th><th>{preview ? "Preview effective access" : "Current effective access"}</th></tr></thead><tbody>{rows.map(({ module, target, action, effective }) => {
      const matching = overrides.filter(row => row.module_id === module.id && row.action === action && [target, "BOTH"].includes(row.platform));
      const value = matching.some(row => row.effect === "deny") ? "deny" : matching.some(row => row.effect === "allow") ? "allow" : "";
      return <tr key={`${module.id}-${target}-${action}`}><td><strong>{module.module_name}</strong><small>{actionName(action)}</small><PlatformBadge value={module.platform} /></td><td><PlatformBadge value={target} /></td><td>{effective.inherited ? "Granted" : "Not granted"}</td><td><select aria-label={`${module.module_name} ${action} ${target} override`} value={value} disabled={readOnly || busy} onChange={event => edit(module.id, action, target, event.target.value)}><option value="">Inherit</option><option value="allow">Direct grant</option><option value="deny">Explicit deny</option></select></td><td><Status value={effective.allowed}>{effective.allowed ? "Allowed" : "Denied"}</Status><small>{effective.source} · {effective.reason}</small></td></tr>;
    })}</tbody></table></div>{!rows.length && <Empty />}</section>
    <footer className="sys-savebar"><span>{dirty ? "Unsaved access changes" : "Access is up to date"}</span><button disabled={busy || !dirty} onClick={() => { setOverrides(snapshot.overrides); setPreview(null); }}>Cancel changes</button><button disabled={busy || readOnly} onClick={() => run(async () => setPreview((await request(`/system/users/${userId}/access/preview`, { method: "POST", body: { overrides } })).data), "Effective access preview updated.")}>Preview effective access</button><button className="primary" disabled={busy || !dirty || !preview || readOnly} onClick={() => run(async () => { await request(`/system/users/${userId}/access`, { method: "PUT", body: { overrides } }); await load(); }, "User access saved.")}>Save access</button></footer>
  </div>;
}
