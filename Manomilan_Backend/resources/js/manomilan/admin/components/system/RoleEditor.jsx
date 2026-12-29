import { useEffect, useState } from "react";
import { request } from "../../../api";
import PermissionMatrix from "./PermissionMatrix";
import { Skeleton, Status } from "./Shared";

export default function RoleEditor({ role, busy, run, onBack, onSaved, duplicate = false }) {
  const creating = !role?.id || duplicate;
  const [form, setForm] = useState({ name: duplicate ? `${role.name} copy` : role?.name || "", description: role?.description || "", candidate_portal: !!role?.candidate_portal, is_active: role?.is_active ?? true });
  const [modules, setModules] = useState(null); const [original, setOriginal] = useState(null); const [error, setError] = useState("");
  const [assigned, setAssigned] = useState([]);
  const dirty = original !== null && JSON.stringify(modules) !== JSON.stringify(original);
  const readOnly = !!role?.is_protected;
  useEffect(() => {
    if (creating) return;
    let active = true;
    Promise.all([request(`/system/roles/${role.id}/permissions`), request(`/system/roles/${role.id}`)]).then(([permissions, details]) => {
      if (active) { setModules(permissions.data.modules); setOriginal(permissions.data.modules); setAssigned(details.data.users || []); }
    }).catch(error => { if (active) setError(error.message); });
    return () => { active = false; };
  }, [creating, role?.id]);
  useEffect(() => { if (!dirty) return; const handler = event => { event.preventDefault(); event.returnValue = ""; }; window.addEventListener("beforeunload", handler); return () => window.removeEventListener("beforeunload", handler); }, [dirty]);
  const saveDetails = event => {
    event.preventDefault();
    run(async () => {
      const path = duplicate ? `/system/roles/${role.id}/duplicate` : creating ? "/system/roles" : `/system/roles/${role.id}`;
      const response = await request(path, { method: creating ? "POST" : "PUT", body: form });
      onSaved(response.data);
    }, duplicate ? "Role duplicated." : "Role saved. New roles start without permissions.");
  };
  return <div className="sys-editor"><header className="sys-editor-head"><div><button onClick={() => onBack(dirty)}>← Roles</button><h2>{duplicate ? "Duplicate role" : creating ? "Create role" : role.name}</h2><p>Assign only the access this role needs.</p></div>{readOnly && <Status value>Protected system role</Status>}</header>{error && <p className="sys-error" role="alert">{error}</p>}
    <form className="sys-card sys-form" onSubmit={saveDetails}><label>Role name<input required maxLength={120} value={form.name} disabled={readOnly || busy} onChange={event => setForm({ ...form, name: event.target.value })} /></label><label>Description<textarea rows={3} maxLength={2000} value={form.description} disabled={readOnly || busy} onChange={event => setForm({ ...form, description: event.target.value })} /></label><div className="sys-toolbar"><label className="sys-check-label"><input type="checkbox" checked={form.is_active} disabled={readOnly || busy} onChange={event => setForm({ ...form, is_active: event.target.checked })} />Active role</label><label className="sys-check-label"><input type="checkbox" checked={form.candidate_portal} disabled={!creating || busy} onChange={event => setForm({ ...form, candidate_portal: event.target.checked })} />Candidate portal role</label><button className="primary" disabled={readOnly || busy}>{creating ? "Create role" : "Save role details"}</button></div></form>
    {!creating && <><h3>Module permissions</h3>{modules ? <PermissionMatrix modules={modules} onChange={setModules} readOnly={readOnly || busy} /> : <Skeleton />}<footer className="sys-savebar"><span>{dirty ? "Unsaved permission changes" : "Permissions are up to date"}</span><button disabled={!dirty || busy} onClick={() => setModules(original)}>Cancel changes</button><button className="primary" disabled={!dirty || busy || readOnly} onClick={() => run(async () => {
      await request(`/system/roles/${role.id}/permissions`, { method: "PUT", body: { permissions: modules.filter((module, index) => JSON.stringify(module.permissions) !== JSON.stringify(original[index].permissions)).map(module => ({ module_id: module.id, actions: module.permissions.filter(permission => permission.granted).map(permission => permission.key) })) } }); setOriginal(modules);
    }, "Permissions saved. Connected clients will refresh their access.")}>Save permissions</button></footer><section className="sys-card"><h3>Assigned users ({role.users_count || 0})</h3>{assigned.length ? <ul className="sys-user-list">{assigned.map(user => <li key={user.id}><strong>{user.name}</strong><span>{user.email}</span><Status value={user.status === "active"} /></li>)}</ul> : <p className="sys-muted">No assigned users.</p>}{(role.users_count || 0) > 100 && <p className="sys-help">Showing the first 100 users. Use User Management and filter by this role for all users.</p>}</section></>}
  </div>;
}
