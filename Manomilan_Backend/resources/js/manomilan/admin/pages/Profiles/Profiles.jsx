import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import {
  Search, Download, UserX, Pencil, CreditCard, Receipt, BadgeCheck, FileCheck2,
  ArrowUp, ArrowDown, ArrowUpDown, Phone, CheckCircle2, Clock, X,
  AlertTriangle, Users, RotateCcw, Archive, UserCheck, ShieldAlert,
} from "lucide-react";
import AdminLayout from "../../components/AdminLayout";
import AdminStats from "../../components/AdminStats";
import AdminPagination from "../../components/AdminPagination";
import AgeRangeFilter from "../../components/AgeRangeFilter";
import RecordEditorName from "../../components/RecordEditorName";
import ProfileAction from "./ProfileAction";
import useDebouncedValue from "../../hooks/useDebouncedValue";
import { request, download, apiMediaUrl, getProfilePhoto } from "../../../api";
import { getSession, touchSession } from "../../../auth";
import { PermissionGate, useAdminPermission } from "../../../permission-context";
import "../../components/admin-ui.css";
import "./profiles.css";

const LINKS = {
  inactive: "/admin/inactive-profiles",
  view: (id, rowNumber) => `/admin/profiles/${id}/details?sr_no=${rowNumber}`,
  edit: (id) => `/admin/profiles/edit/${id}`,
  payment: (id) => `/admin/profiles/payment/${id}`,
  receipt: (id) => `/admin/profiles/receipt/${id}`,
};

const GENDERS = [
  { value: "all", label: "All Profiles" },
  { value: "bride", label: "Bride" },
  { value: "groom", label: "Groom" },
];

const PROFILE_VIEWS = {
  "/admin/profiles": { title: "Profile List", description: "Browse and manage registered profiles.", totalLabel: "Total Profiles" },
  "/admin/nri-profiles": { title: "NRI Profiles", description: "Profiles whose current residence country is outside India.", totalLabel: "Total NRI Profiles" },
  "/admin/verified-profiles": { title: "Verified Profiles", description: "Profiles with completed identity and birth-date verification.", totalLabel: "Total Verified" },
  "/admin/unverified-profiles": { title: "Unverified Profiles", description: "Profiles still waiting for verification.", totalLabel: "Total Unverified" },
  "/admin/inactive-profiles": { title: "Inactive Profiles", description: "Profiles deactivated by administrators.", totalLabel: "Total Inactive" },
};

const PROFILE_CACHE_TTL_MS = 2 * 60 * 1000;
const PROFILE_CACHE_MAX_ENTRIES = 30;
const profileResultsCache = new Map();

if (typeof window !== "undefined") {
  window.addEventListener("admin:api-cache-invalidated", () => profileResultsCache.clear());
}

function profileQuery(params) {
  const clean = Object.fromEntries(
    Object.entries(params).filter(([, v]) => v !== "" && v != null),
  );
  const entries = Object.entries(clean).sort(([left], [right]) => left.localeCompare(right));
  const query = new URLSearchParams(entries).toString();
  return { clean, query };
}

async function getProfiles(params, { cacheBypass = false } = {}) {
  const { query } = profileQuery(params);
  return request(`/profiles/allProfiles${query ? `?${query}` : ""}`, {
    cacheTtlMs: PROFILE_CACHE_TTL_MS,
    cacheBypass,
  });
}

function profileCacheKey(params) {
  const { query } = profileQuery(params);
  return `${getSession()?.token || ""}:/profiles/allProfiles?${query}`;
}

function cacheProfiles(key, data) {
  profileResultsCache.delete(key);
  profileResultsCache.set(key, { data, cachedAt: Date.now() });
  while (profileResultsCache.size > PROFILE_CACHE_MAX_ENTRIES) {
    profileResultsCache.delete(profileResultsCache.keys().next().value);
  }
}

function exportFallbackName() {
  const date = new Date();
  const pad = (value) => String(value).padStart(2, "0");
  const timestamp = [
    date.getFullYear(),
    pad(date.getMonth() + 1),
    pad(date.getDate()),
  ].join("-") + `_${pad(date.getHours())}-${pad(date.getMinutes())}-${pad(date.getSeconds())}`;

  return `profiles_export_${timestamp}.csv`;
}

async function exportProfiles(params) {
  const clean = Object.fromEntries(
    Object.entries(params).filter(([, v]) => v !== "" && v != null),
  );
  const qs = new URLSearchParams(clean).toString();
  await download(`/profiles/export${qs ? `?${qs}` : ""}`, exportFallbackName());
}

const initials = (name = "") =>
  name.split(" ").filter(Boolean).slice(0, 2).map((w) => w[0]).join("").toUpperCase();

function Avatar({ p, to }) {
  const [broken, setBroken] = useState(false);
  const photoSrc = apiMediaUrl(getProfilePhoto(p, ["photo_url", "photo", "profile_photo", "image"]));
  return (
    <Link className="ui-avatar" to={to} aria-label={`View profile of ${p.full_name || "candidate"}`}>
      {photoSrc && !broken
        ? <img src={photoSrc} alt="" loading="lazy" onError={() => setBroken(true)} />
        : initials(p.full_name)}
    </Link>
  );
}

function SortHead({ label, field, sort, onSort }) {
  const active = sort.by === field;
  const Icon = !active ? ArrowUpDown : sort.order === "asc" ? ArrowUp : ArrowDown;
  return (
    <th>
      <button type="button" className={`ui-sort ${active ? "active" : ""}`} onClick={() => onSort(field)}>
        {label} <Icon size={13} />
      </button>
    </th>
  );
}

export default function Profiles() {
  const { pathname } = useLocation();
  const currentPath = pathname.replace(/\/+$/, "") || "/";
  const view = PROFILE_VIEWS[currentPath] || PROFILE_VIEWS["/admin/profiles"];
  const canEditProfiles = useAdminPermission("edit", null, "admin_side_profile");
  const canDeactivateProfiles = useAdminPermission("approve", null, "verified_and_unverified");
  const canViewPayments = useAdminPermission("view", null, "payments_verification");
  const canExportReceipts = useAdminPermission("export", null, "payments_verification");
  const verificationStatus =
    currentPath === "/admin/verified-profiles"
      ? "verified"
      : currentPath === "/admin/unverified-profiles"
        ? "unverified"
        : undefined;
  const isNriView = currentPath === "/admin/nri-profiles";
  const isInactiveView = currentPath === "/admin/inactive-profiles";
  const isVerificationView = currentPath === "/admin/unverified-profiles"
    || currentPath === "/admin/verified-profiles";

  const [filters, setFilters] = useState({ gender: "all", marital_status: "", country: "" });
  const [search, setSearch] = useState("");
  const [ageInput, setAgeInput] = useState({ from: "", to: "" });
  const [registrationDateInput, setRegistrationDateInput] = useState({ from: "", to: "" });
  const [sort, setSort] = useState({ by: "registration_date", order: "desc" });
  const [page, setPage] = useState(1);

  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [confirm, setConfirm] = useState(null);
  const [busy, setBusy] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [toast, setToast] = useState(null);
  const toastTimer = useRef(null);

  const showToast = (type, text) => {
    setToast({ type, text });
    window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToast(null), 3500);
  };

  const openReceipt = (event, id) => {
    event.preventDefault();
    touchSession();
    const storedSession = sessionStorage.getItem("auth");

    if (!storedSession) {
      showToast("error", "Your session has expired. Please sign in again.");
      return;
    }

    let receiptTab;
    try {
      const session = JSON.parse(storedSession);
      if (!session?.token || !["admin", "super"].includes(session.role)) {
        showToast("error", "Administrator access is required to open receipts.");
        return;
      }

      receiptTab = window.open("about:blank", "_blank");
      if (!receiptTab) {
        showToast("error", "Allow pop-ups to open the receipt in a new tab.");
        return;
      }

      receiptTab.sessionStorage.setItem("auth", storedSession);
      receiptTab.opener = null;
      receiptTab.location.replace(new URL(LINKS.receipt(id), window.location.origin).href);
    } catch (error) {
      receiptTab?.close();
      showToast("error", "Could not open the receipt. Please try again.");
      console.error("Could not open receipt tab:", error);
    }
  };

  const debouncedSearch = useDebouncedValue(search, 350);
  const debouncedAge = useDebouncedValue(ageInput, 400);
  const activeQuery = debouncedSearch.trim();
  const ageFrom = debouncedAge.from;
  const ageTo = debouncedAge.to;
  const ageError = ageFrom !== "" && ageTo !== "" && Number(ageFrom) > Number(ageTo)
    ? "Minimum age cannot be greater than maximum age."
    : "";
  const registrationDateError = registrationDateInput.from !== "" &&
    registrationDateInput.to !== "" &&
    registrationDateInput.from > registrationDateInput.to
    ? "Start registration date cannot be after end date."
    : "";

  const reqId = useRef(0);
  const resultGroupKeyRef = useRef("");
  const load = useCallback(async () => {
    const id = ++reqId.current;
    if (ageError || registrationDateError) {
      setLoading(false);
      return;
    }
    const params = {
      ...filters,
      country: isNriView ? filters.country : undefined,
      q: activeQuery,
      age_from: ageFrom || undefined,
      age_to: ageTo || undefined,
      registered_from: registrationDateInput.from || undefined,
      registered_to: registrationDateInput.to || undefined,
      verification_status: verificationStatus,
      nri: isNriView ? "1" : undefined,
      inactive: isInactiveView ? "1" : undefined,
      sort_by: sort.by,
      sort_order: sort.order,
      page,
    };
    const cacheKey = profileCacheKey(params);
    const resultGroupKey = profileCacheKey({ ...params, page: undefined });
    const cached = profileResultsCache.get(cacheKey);
    const cacheIsFresh = cached && Date.now() - cached.cachedAt < PROFILE_CACHE_TTL_MS;
    if (cached) {
      resultGroupKeyRef.current = resultGroupKey;
      setResult(cached.data);
      setLoading(false);
    } else {
      if (resultGroupKeyRef.current !== resultGroupKey) {
        resultGroupKeyRef.current = "";
        setResult(null);
      }
      setLoading(true);
    }
    setError("");
    if (cacheIsFresh) return;
    try {
      const data = await getProfiles(params, { cacheBypass: Boolean(cached) });
      if (id === reqId.current) {
        cacheProfiles(cacheKey, data);
        resultGroupKeyRef.current = resultGroupKey;
        setResult(data);
      }
    } catch (e) {
      if (id === reqId.current) setError(e.message);
    } finally {
      if (id === reqId.current) setLoading(false);
    }
  }, [filters, activeQuery, ageFrom, ageTo, ageError, registrationDateInput, registrationDateError, sort, page, verificationStatus, isNriView, isInactiveView]);

  useEffect(() => {
    const timer = setTimeout(load, 0);
    return () => clearTimeout(timer);
  }, [load]);

  useEffect(() => {
    const onKey = (e) => { if (e.key === "Escape") setConfirm(null); };
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.clearTimeout(toastTimer.current);
    };
  }, []);

  const setFilter = (name) => (e) => { setFilters((f) => ({ ...f, [name]: e.target.value })); setPage(1); };
  const toggleSort = (field) => {
    setSort((s) => ({ by: field, order: s.by === field && s.order === "asc" ? "desc" : "asc" }));
    setPage(1);
  };
  const hasFilters = Boolean(
    activeQuery ||
    (filters.gender && filters.gender !== "all") ||
    filters.marital_status ||
    (isNriView && filters.country) ||
    ageFrom ||
    ageTo ||
    registrationDateInput.from ||
    registrationDateInput.to,
  );
  const clearFilters = () => {
    setSearch("");
    setAgeInput({ from: "", to: "" });
    setRegistrationDateInput({ from: "", to: "" });
    setFilters({ gender: "all", marital_status: "", country: "" });
    setPage(1);
  };

  const handleExport = async () => {
    if (ageError || registrationDateError) {
      showToast("error", ageError || registrationDateError);
      return;
    }
    setExporting(true);
    try {
      await exportProfiles({
        ...filters,
        country: isNriView ? filters.country : undefined,
        q: activeQuery,
        age_from: ageFrom || undefined,
        age_to: ageTo || undefined,
        registered_from: registrationDateInput.from || undefined,
        registered_to: registrationDateInput.to || undefined,
        verification_status: verificationStatus,
        nri: isNriView ? "1" : undefined,
        sort_by: sort.by,
        sort_order: sort.order,
      });
      showToast("success", "Profiles exported successfully.");
    } catch (e) {
      showToast("error", e.message);
    } finally {
      setExporting(false);
    }
  };

  const handleDeactivate = async () => {
    setBusy(true);
    try {
      await request(`/profiles/${isInactiveView ? "activate" : "deactivate"}/${confirm.id}`, { method: "PATCH" });
      showToast("success", `${confirm.full_name} has been ${isInactiveView ? "activated" : "deactivated"}.`);
      setConfirm(null);
      load();
    } catch (e) {
      showToast("error", e.message);
    } finally {
      setBusy(false);
    }
  };

  const rows = result?.data || [];
  const stats = result?.stats || {};
  const statsLoading = loading && !result;

  const statItems = useMemo(() => [
    { key: "total", label: view.totalLabel, value: stats.total, icon: Users, tone: "teal", hint: "Matching filters" },
    { key: "active", label: "Active", value: stats.active, icon: UserCheck, tone: "green", hint: "Currently active" },
    { key: "verified", label: "Verified", value: stats.verified, icon: BadgeCheck, tone: "blue", hint: "Verification completed" },
    { key: "inactive", label: "Inactive", value: stats.inactive, icon: ShieldAlert, tone: "amber", hint: "Moved to inactive list" },
  ], [stats.total, stats.active, stats.verified, stats.inactive, view.totalLabel]);

  return (
    <AdminLayout currentPath={currentPath}>
      <div className="adm-ui">
        <div className="ui-head">
          <div>
            <h1>{view.title}</h1>
            <p>
              <Users size={15} /> {result
                ? `${Number(stats.total ?? result.total ?? 0).toLocaleString("en-IN")} ${currentPath === "/admin/profiles" ? "profiles in total" : "profiles found"}`
                : view.description}
            </p>
          </div>
          <div className="ui-head-actions">
            <Link to={LINKS.inactive} className="ui-btn secondary"><Archive size={16} /> Inactive List</Link>
            <PermissionGate permission="export" moduleKey="admin_side_profile">
              <button type="button" className="ui-btn" onClick={handleExport} disabled={exporting}>
                <Download size={16} /> {exporting ? "Exporting…" : "Export"}
              </button>
            </PermissionGate>
          </div>
        </div>

        <AdminStats items={statItems} loading={statsLoading} label={`${view.title} statistics`} />

        <div className="ui-card ui-toolbar">
          <label className="ui-search">
            <Search size={17} />
            <input
              type="search"
              value={search}
              onChange={(e) => { setSearch(e.target.value); setPage(1); }}
              placeholder="Search by Registration No, Name, Mobile, Date or Status"
              autoComplete="off"
              aria-label="Search profiles"
              title="Search by registration number, name, mobile, registration date, or status"
            />
            {search && (
              <button type="button" onClick={() => { setSearch(""); setPage(1); }} aria-label="Clear search"><X size={16} /></button>
            )}
          </label>

          <select
            className="ui-select"
            value={filters.gender}
            onChange={setFilter("gender")}
            aria-label="Filter profiles by gender"
            title="Show all profiles, Brides, or Grooms"
          >
            {GENDERS.map((g) => <option key={g.value} value={g.value}>{g.label}</option>)}
          </select>

          <select
            className="ui-select"
            value={filters.marital_status}
            onChange={setFilter("marital_status")}
            aria-label="Filter profiles by marital status"
          >
            <option value="">All marital statuses</option>
            <option value="Unmarried">Unmarried</option>
            <option value="Divorced">Divorced</option>
            <option value="Widowed">Widowed</option>
            <option value="Separated">Separated</option>
          </select>

          {isNriView ? (
            <select
              className="ui-select"
              value={filters.country}
              onChange={setFilter("country")}
              aria-label="Filter NRI profiles by country"
              title="Show NRI profiles from a selected country"
            >
              <option value="">All Countries</option>
              {(result?.country_options || []).map((country) => (
                <option key={country} value={country}>{country}</option>
              ))}
            </select>
          ) : null}

          <div
            className={`ui-date-range ${registrationDateError ? "invalid" : ""}`.trim()}
            role="group"
            aria-label="Filter by registration date"
            title="Filter by the profile creation timestamp"
          >
            <label className="ui-date-label">
              Registered from
              <input
                type="date"
                value={registrationDateInput.from}
                max={registrationDateInput.to || undefined}
                onChange={(event) => {
                  setRegistrationDateInput((dates) => ({ ...dates, from: event.target.value }));
                  setPage(1);
                }}
                aria-label="Registered from date"
                title="Start date, based on when the profile was created"
              />
            </label>
            <label className="ui-date-label">
              Registered to
              <input
                type="date"
                value={registrationDateInput.to}
                min={registrationDateInput.from || undefined}
                onChange={(event) => {
                  setRegistrationDateInput((dates) => ({ ...dates, to: event.target.value }));
                  setPage(1);
                }}
                aria-label="Registered to date"
                title="End date, based on when the profile was created"
              />
            </label>
            {registrationDateError ? <span className="ui-field-error" role="alert">{registrationDateError}</span> : null}
          </div>

          <AgeRangeFilter
            from={ageInput.from}
            to={ageInput.to}
            onChange={(from, to) => { setAgeInput({ from, to }); setPage(1); }}
            onClear={() => { setAgeInput({ from: "", to: "" }); setPage(1); }}
            error={ageError}
            disabled={loading && !result}
          />

          {hasFilters && (
            <button type="button" className="ui-reset" onClick={clearFilters}>
              <RotateCcw size={15} /> Reset
            </button>
          )}
        </div>

        <div className="ui-card ui-table-card">
          {error && (
            <div className="ui-state error">
              <AlertTriangle size={32} />
              <strong>Could not load profiles</strong>
              <p>{error}</p>
              <button type="button" className="ui-btn small" onClick={load}>Try again</button>
            </div>
          )}

          {!error && (
            <div className={`ui-table-scroll ${loading ? "is-loading" : ""}`}>
              <table className="ui-table">
                <thead>
                  <tr>
                    <th>No.</th>
                    <SortHead label="Registration No." field="registration_number" sort={sort} onSort={toggleSort} />
                    <th>Photo</th>
                    <th>Full Name</th>
                    <th>Mobile</th>
                    {isNriView ? <th>Country</th> : null}
                    <SortHead label="Registered On" field="registration_date" sort={sort} onSort={toggleSort} />
                    <th>Status</th>
                    <th>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {loading && !result &&
                    Array.from({ length: 6 }, (_, i) => (
                      <tr key={i} className="ui-skeleton-row">
                        <td colSpan={isNriView ? 9 : 8}><span /></td>
                      </tr>
                    ))}

                  {rows.map((p, i) => {
                    const done = p.is_verified === true
                      || ["completed", "complete", "verified", "approved", "approve"].includes(String(p.status).toLowerCase());
                    const rowNumber = (result.from ?? 1) + i;
                    return (
                      <tr key={p.id}>
                        <td className="ui-muted">{rowNumber}</td>
                        <td><span className="ui-chip">{p.registration_number}</span></td>
                        <td><Avatar p={p} to={LINKS.view(p.id, rowNumber)} /></td>
                        <td>
                          <Link className="ui-link" to={LINKS.view(p.id, rowNumber)}>{p.full_name}</Link>
                          <RecordEditorName record={p} />
                        </td>
                        <td><span className="ui-muted" style={{ display: "inline-flex", alignItems: "center", gap: 6 }}><Phone size={13} /> {p.mobile}</span></td>
                        {isNriView ? <td className="ui-muted">{p.country || "N/A"}</td> : null}
                        <td className="ui-muted">{p.registration_date}</td>
                        <td>
                          <span className={`ui-badge ${done ? "ok" : "wait"}`}>
                            {done ? <CheckCircle2 size={13} /> : <Clock size={13} />} {p.status}
                          </span>
                        </td>
                        <td>
                          <div className="ui-actions">
                            {isVerificationView ? (
                              <ProfileAction as={Link}
                                to={`/admin/unverified-profiles/${p.id}/verify${currentPath === "/admin/verified-profiles" ? "?from=verified" : ""}`}
                                className="ui-icon-btn teal"
                                title={currentPath === "/admin/verified-profiles" ? "Review or change document verification" : "View and verify documents"}
                                aria-label={`${currentPath === "/admin/verified-profiles" ? "Review or change" : "View and verify"} documents for ${p.full_name}`}
                              >
                                <FileCheck2 size={15} />
                              </ProfileAction>
                            ) : null}
                            {canEditProfiles ? <ProfileAction as={Link} to={LINKS.edit(p.id)} className="ui-icon-btn amber" title="Edit candidate profile"><Pencil size={15} /></ProfileAction> : null}

                            {canViewPayments ? (
                              <ProfileAction as={Link} to={LINKS.payment(p.id)} className="ui-icon-btn teal" title="View payments and verify payment proof">
                                <CreditCard size={15} />
                              </ProfileAction>
                            ) : null}

                            {canExportReceipts ? (
                              p.payment_verified ? (
                                <ProfileAction as="a" href={LINKS.receipt(p.id)} onClick={(event) => openReceipt(event, p.id)} className="ui-icon-btn green" title="Open payment receipt">
                                  <Receipt size={15} />
                                </ProfileAction>
                              ) : (
                                <ProfileAction
                                  type="button"
                                  className="ui-icon-btn"
                                  onClick={() => showToast("error", "Please verify the payment first.")}
                                  title="Receipt unavailable — verify the payment first"
                                  aria-label="Receipt unavailable"
                                >
                                  <Receipt size={15} />
                                </ProfileAction>
                              )
                            ) : null}

                            {canDeactivateProfiles ? <ProfileAction type="button" className={`ui-icon-btn ${isInactiveView ? "green" : "red"}`} onClick={() => setConfirm(p)} title={isInactiveView ? "Activate profile — move to the active list" : "Deactivate profile — move to the inactive list"}>
                              {isInactiveView ? <UserCheck size={15} /> : <UserX size={15} />}
                            </ProfileAction> : null}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>

              {!loading && rows.length === 0 && (
                <div className="ui-state">
                  <Search size={32} />
                  <strong>No profiles found</strong>
                  <p>No profiles match your current search and filters.</p>
                  {hasFilters && <button type="button" className="ui-btn small" onClick={clearFilters}>Clear filters</button>}
                </div>
              )}
            </div>
          )}

          {result && (
            <AdminPagination
              page={result.current_page || page}
              lastPage={result.last_page || 1}
              from={result.from}
              to={result.to}
              total={stats.total ?? result.total}
              onPage={setPage}
              disabled={loading}
              label="Profile pagination"
            />
          )}
        </div>

        {confirm && canDeactivateProfiles && (
          <div className="pf-modal" onClick={() => !busy && setConfirm(null)}>
            <div className="pf-dialog" role="alertdialog" aria-modal="true" onClick={(e) => e.stopPropagation()}>
              <div className="pf-dialog-icon"><AlertTriangle size={26} /></div>
              <h3>{isInactiveView ? "Activate" : "Deactivate"} this profile?</h3>
              <p><strong>{confirm.full_name}</strong> ({confirm.registration_number}) will be {isInactiveView ? "moved to the active list." : "moved to the Inactive List."}</p>
              <div className="pf-dialog-btns">
                <button type="button" className="pf-btn pf-btn-ghost" disabled={busy} onClick={() => setConfirm(null)}>Cancel</button>
                <button type="button" className="pf-btn pf-btn-red" disabled={busy} onClick={handleDeactivate}>
                  {busy ? (isInactiveView ? "Activating…" : "Deactivating…") : `Yes, ${isInactiveView ? "activate" : "deactivate"}`}
                </button>
              </div>
            </div>
          </div>
        )}

        {toast && <div className={`pf-toast ${toast.type}`} role="status">{toast.text}</div>}
      </div>
    </AdminLayout>
  );
}
