import { lazy, Suspense, useEffect, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import Header from "./components/Header.jsx";
import Footer from "./components/Footer.jsx";
import MobileBottomNavigation from "./components/MobileBottomNavigation.jsx";
import ComingSoon from "./pages/ComingSoon.jsx";
import { getSession, isAdminRole, homeForRole, watchActivity } from "./auth";

import { request } from "./api.js";
import { AdminPermissionContext, hasModulePermission } from "./permission-context.jsx";
import { invalidateCandidateProfileCache } from "./candidate/api.js";
import { ProfileCompletionContext } from "./candidate/profile-completion-context.jsx";
import { getPublicWebsiteSettings } from "./website/api.js";
import WebsiteUpcomingEvents from "./website/WebsiteUpcomingEvents.jsx";
import Home from "./pages/Home.jsx";

const pageImports = new WeakMap();
function lazyPage(load) {
  let pending;
  const preload = () => pending ??= load();
  const page = lazy(preload);
  pageImports.set(page, preload);
  return page;
}

function RouteLoadingFallback() {
  return (
    <div className="app-loading" role="status" aria-label="Loading page">
      <span className="app-loading-mark" aria-hidden="true" />
      <span className="app-loading-panel" aria-hidden="true" />
    </div>
  );
}

const About = lazyPage(() => import("./pages/About.jsx"));
const HowItWorks = lazyPage(() => import("./pages/HowItWorks.jsx"));
const SuccessStories = lazyPage(() => import("./pages/SuccessStories.jsx"));
const OurServices = lazyPage(() => import("./pages/OurServices.jsx"));
const ContactUs = lazyPage(() => import("./pages/ContactUs.jsx"));
const FAQ = lazyPage(() => import("./pages/FAQ.jsx"));
const Login = lazyPage(() => import("./pages/Login.jsx"));
const ChangePassword = lazyPage(() => import("./pages/ChangePassword.jsx"));
const CandidateShell = lazyPage(() => import("./candidate/components/CandidateLayout.jsx"));
const AdminShell = lazyPage(() => import("./admin/components/AdminLayout.jsx"));
const MelavaRegistration = lazyPage(() => import("./pages/MelavaRegistration.jsx"));
const WorkshopRegistration = lazyPage(() => import("./pages/WorkshopRegistration.jsx"));
const Dashboard = lazyPage(() => import("./admin/pages/Dashboard"));
const CandidateDashboard = lazyPage(() => import("./candidate/pages/Dashboard"));
const CandidateMatches = lazyPage(() => import("./candidate/pages/Matches"));
const CandidateProfile = lazyPage(() => import("./candidate/pages/Profile"));
const CandidateActivity = lazyPage(() => import("./candidate/pages/Activity"));
const CandidateNotifications = lazyPage(() => import("./candidate/pages/Notifications"));
const CandidateMelavaReceipts = lazyPage(() => import("./candidate/pages/MelavaReceipts"));
const CandidateProfileView = lazyPage(() => import("./candidate/pages/CandidateProfileView"));
const Profiles = lazyPage(() => import("./admin/pages/Profiles/Profiles.jsx"));
const ProfileVerify = lazyPage(() => import("./admin/pages/Profiles/ProfileVerify.jsx"));
const Receipt = lazyPage(() => import("./admin/pages/Profiles/Receipt.jsx"));
const PaymentScreenshot = lazyPage(() => import("./admin/pages/Profiles/PaymentScreenshot.jsx"));
const MelavaPayments = lazyPage(() => import("./admin/pages/MelavaPayments.jsx"));
const WorkshopRegistrations = lazyPage(() => import("./admin/pages/WorkshopRegistrations.jsx"));
const MelavaBioDataPage = lazyPage(() => import("./admin/pages/MelavaBioDataPage.jsx"));
const MelavaCampaigns = lazyPage(() => import("./admin/pages/MelavaCampaigns.jsx"));
const IdCards = lazyPage(() => import("./admin/pages/IdCards/IdCards.jsx"));
const IdGeneration = (props) => (
  <IdCards {...props} currentPath="/admin/id-generation" mode="generation" />
);
const IdPrinter = (props) => (
  <IdCards {...props} currentPath="/admin/id-printer" mode="printer" />
);
const WorkshopEvents = lazyPage(() => import("./admin/pages/workshopEvents/WorkshopEvents.jsx"));
const Reports = lazyPage(() => import("./admin/pages/Reports.jsx"));
const ResetPasswords = lazyPage(() => import("./admin/pages/ResetPasswords.jsx"));
import {managementPages,managementUrl,managementRoot} from "./admin/applicationRoutes";
const ApplicationManagement = lazyPage(() => import("./admin/pages/ApplicationManagement.jsx"));
const SystemManagement = lazyPage(() => import("./admin/pages/SystemManagement.jsx"));
const DatabaseMaster = lazyPage(() => import("./admin/pages/DatabaseMaster/DatabaseMaster.jsx"));
const Tickets = lazyPage(() => import("./admin/pages/Tickets/Tickets.jsx"));
const CreateTicket = lazyPage(() => import("./admin/pages/Tickets/CreateTicket.jsx"));
const TicketDetail = lazyPage(() => import("./admin/pages/Tickets/TicketDetail.jsx"));
const EditTicket = lazyPage(() => import("./admin/pages/Tickets/EditTicket.jsx"));
const ProfileDetail = lazyPage(() => import("./pages/ProfileDetail.jsx"));
const WebsiteOverview = lazyPage(() => import("./admin/pages/website/WebsiteOverview.jsx"));
const UpcomingEventsSettings = lazyPage(() => import("./admin/pages/website/UpcomingEventsSettings.jsx"));
const DowntimeManagement = lazyPage(() => import("./admin/pages/website/DowntimeManagement.jsx"));
const FullMaintenanceMode = lazyPage(() => import("./admin/pages/website/FullMaintenanceMode.jsx"));
const Maintenance = lazyPage(() => import("./website/Maintenance.jsx"));
const SuccessStoriesAdmin = lazy(
  () => import("./admin/pages/SuccessStoriesAdmin.jsx")
);


const PROFILE_LIST_ROUTES = new Set([
  "/admin/profiles",
  "/admin/inactive-profiles",
  "/admin/nri-profiles",
  "/admin/verified-profiles",
  "/admin/unverified-profiles",
]);

// Add a page here: "/url-name": Component
const ROUTES = {
  "/": Home,
  "/aboutus": About,
  "/how-it-works": HowItWorks,
  "/success-stories": SuccessStories,
  "/our-services": OurServices,
  "/contactus": ContactUs,
  "/faq": FAQ,

  "/login": Login,
  "/register": Login,
  "/melava-registration": MelavaRegistration,
  "/workshop-registration": WorkshopRegistration,
  "/candidate": CandidateDashboard,
  "/candidate/profile": CandidateProfile,
  "/candidate/matches": CandidateMatches,
  "/candidate/interests-received": () => (
    <CandidateActivity currentPath="/candidate/interests-received" mode="received" />
  ),
  "/candidate/interests-sent": () => (
    <CandidateActivity currentPath="/candidate/interests-sent" />
  ),
  "/candidate/melava-receipts": CandidateMelavaReceipts,
  "/candidate/notifications": CandidateNotifications,
  "/candidate/change-password": ChangePassword,
  "/admin": Dashboard,
  "/admin/change-password": ChangePassword,
  "/admin/profiles": Profiles,
  "/admin/inactive-profiles": Profiles,
  "/admin/nri-profiles": Profiles,
  "/admin/verified-profiles": Profiles,
  "/admin/unverified-profiles": Profiles,
  "/admin/melava": MelavaPayments,
  "/admin/workshop": WorkshopRegistrations,
  "/admin/melava-campaigns": MelavaCampaigns,
  "/admin/id-generation": IdGeneration,
  "/admin/id-printer": IdPrinter,
  "/admin/id-cards": IdPrinter,
  "/admin/workshop-events": WorkshopEvents,
  "/admin/reset-passwords": ResetPasswords,
  "/admin/report": Reports,
  "/admin/success-stories": SuccessStoriesAdmin,
  "/admin/success-stories/create": SuccessStoriesAdmin,
  "/admin/system-management": SystemManagement,
  ...Object.fromEntries(Object.keys(managementPages).map(key=>[managementUrl(key),ApplicationManagement])),
  "/admin/database-master": DatabaseMaster,
  "/admin/software-tickets": Tickets,
  "/admin/software-tickets/create": CreateTicket,
  "/admin/software-tickets/inactive": () => <Tickets inactive />,
  "/admin/website": WebsiteOverview,
  "/admin/website/upcoming-events": UpcomingEventsSettings,
  "/admin/website/downtime": DowntimeManagement,
  "/admin/website/maintenance": FullMaintenanceMode,
  "/maintenance": Maintenance,
};

// Pages whose URL contains an id (only digits are accepted)
const DYNAMIC_ROUTES = [
  { pattern: /^\/admin\/software-tickets\/(\d+)\/edit$/, Page: EditTicket },
  { pattern: /^\/admin\/software-tickets\/(\d+)$/, Page: TicketDetail },
  { pattern: /^\/admin\/melava-biodata\/(\d+)$/, Page: MelavaBioDataPage },
  { pattern: /^\/admin\/unverified-profiles\/(\d+)\/verify$/, Page: ProfileVerify },
  { pattern: /^\/admin\/profiles\/(\d+)(?:\/details)?$/, Page: ProfileDetail },
  { pattern: /^\/admin\/profiles\/edit\/(\d+)$/, Page: ProfileDetail, pageProps: { startInEdit: true } },
  { pattern: /^\/admin\/profiles\/payment\/(\d+)$/, Page: PaymentScreenshot },
  { pattern: /^\/admin\/profiles\/receipt\/(\d+)$/, Page: Receipt },
  { pattern: /^\/candidate\/matches\/(\d+)$/, Page: CandidateProfileView },
];

const matchRoute = (path) => {
  if (ROUTES[path]) return { Page: ROUTES[path], params: {} };
  for (const { pattern, Page, pageProps } of DYNAMIC_ROUTES) {
    const m = path.match(pattern);
    if (m) return { Page, params: { id: m[1] }, pageProps };
  }
  return { Page: null, params: {} };
};

// Prefetch a lazy route chunk on link hover so navigation feels instant.
// eslint-disable-next-line react-refresh/only-export-components
export function preloadPage(href) {
  const url = new URL(href, window.location.origin);
  if (url.origin !== window.location.origin) return;
  const path = url.pathname.replace(/\/+$/, "") || "/";
  const { Page } = matchRoute(path);
  const preload = Page && pageImports.get(Page);
  preload?.().catch(() => {});
}

const isSuperAdminSession = (user) => {
  const role = user?.role;
  const normalizedName = String(role?.name || "").toLowerCase().replace(/[^a-z]/g, "");
  return normalizedName === "superadmin"
    && String(role?.user_type) === "00"
    && role?.is_active !== false;
};



const ADMIN_ROUTE_PERMISSIONS = [
  { pattern: /^\/admin\/profiles\/edit\//, moduleKey: "admin_side_profile", permission: "edit" },
  { pattern: /^\/admin\/melava-biodata\//, moduleKey: "admin_side_profile", permission: "export" },
  { pattern: /^\/admin\/id-generation$/, moduleKey: "id_card_generation", permission: "view" },
  { pattern: /^\/admin\/profiles\/payment\//, moduleKey: "payments_verification", permission: "view" },
  { pattern: /^\/admin\/profiles\/receipt\//, moduleKey: "payments_verification", permission: "export" },
  { pattern: /^\/admin\/software-tickets\/\d+\/edit$/, moduleKey: "software_ticket_module", permission: "edit" },
];

const routePermission = (path) => ADMIN_ROUTE_PERMISSIONS.find(({ pattern }) => pattern.test(path));

const MOBILE_NAV_PATHS = new Set([
  "/",
  "/aboutus",
  "/how-it-works",
  "/success-stories",
  "/our-services",
  "/contactus",
  "/melava-registration",
]);

export default function App() {
  const location = useLocation();
  const navigate = useNavigate();
  const path = location.pathname.replace(/\/+$/, "").replace(/^\/[\w/-]+\/public\/((?:workshop|melava)-registration)$/, "/$1") || "/";
  const [adminPermissionState, setAdminPermissionState] = useState({
    token: null,
    data: null,
    status: "idle",
    error: "",
    retry: -1,
  });
  const [adminPermissionRetry, setAdminPermissionRetry] = useState(0);
  const [candidateProfileState, setCandidateProfileState] = useState({
    token: null,
    status: "idle",
    error: "",
  });
  const [websiteSettings, setWebsiteSettings] = useState(null);

  useEffect(() => {
    let active = true;
    getPublicWebsiteSettings().then((data) => {
      if (active) setWebsiteSettings(data);
    });
    return () => {
      active = false;
    };
  }, [path]);

  const session = getSession();
  const loggedIn = !!session;
  const sessionToken = session?.token;
  const sessionRole = session?.role;
  const candidateProfileCheckEnabled =
    sessionRole === "candidate" &&
    path.startsWith("/candidate") &&
    path !== "/candidate/change-password" &&
    session?.user?.is_password_changed !== false;
  const isSuperAdmin = isSuperAdminSession(session?.user);

  useEffect(() => {
    if (!sessionToken || !candidateProfileCheckEnabled) {
      return undefined;
    }

    let active = true;
    let lastVerifiedAt = 0;
    const verifyProfile = () => {
      lastVerifiedAt = Date.now();
      request("/candidate/profile/status")
        .then((response) => {
          const result = response?.data;
          if (active) {
            setCandidateProfileState({
              token: sessionToken,
              status: result?.complete ? "complete" : "required",
              completion: Number(result?.profile_completion) || 0,
              hasProfile: Boolean(result?.has_profile),
              gender: result?.gender || "",
              error: "",
            });
          }
        })
        .catch((error) => {
          if (active) {
            setCandidateProfileState({
              token: sessionToken,
              status: "error",
              completion: 0,
              hasProfile: false,
              gender: "",
              error: error.message || "Could not verify your candidate profile.",
            });
          }
        });
    };
    const handleProfileUpdated = (event) => {
      if (event.detail?.profile) {
        invalidateCandidateProfileCache();
        setCandidateProfileState({
          token: sessionToken,
          status: Number(event.detail.profile.profile_completion || 0) >= 100
            ? "complete"
            : "required",
          completion: Number(event.detail.profile.profile_completion) || 0,
          hasProfile: true,
          gender: String(event.detail.profile.gender || "").toLowerCase(),
          error: "",
        });
      } else {
        verifyProfile();
      }
    };

    const refreshWhenVisible = () => {
      if (document.visibilityState !== "visible") return;
      if (Date.now() - lastVerifiedAt < 30000) return;
      verifyProfile();
    };

    verifyProfile();
    const interval = window.setInterval(refreshWhenVisible, 60000);
    window.addEventListener("candidate:profile-updated", handleProfileUpdated);
    document.addEventListener("visibilitychange", refreshWhenVisible);
    window.addEventListener("focus", refreshWhenVisible);
    return () => {
      active = false;
      window.clearInterval(interval);
      window.removeEventListener("candidate:profile-updated", handleProfileUpdated);
      document.removeEventListener("visibilitychange", refreshWhenVisible);
      window.removeEventListener("focus", refreshWhenVisible);
    };
  }, [sessionToken, candidateProfileCheckEnabled]);

  useEffect(() => {
    if (!sessionToken || sessionRole !== "admin") return undefined;

    let active = true, interval = 30000, timer;
    let inFlight = false, invalidated = false, lastVerifiedAt = 0;
    const refreshPermissions = () => {
      clearTimeout(timer);
      if (!active || inFlight || getSession()?.token !== sessionToken) return;
      inFlight = true;
      invalidated = false;
      request("/system/my-permissions", { cacheBypass: true })
        .then((response) => {
          if (!active || invalidated || getSession()?.token !== sessionToken) return;
          if (Array.isArray(response.data?.modules)) {
            interval = Math.max(1, Number(response.data.sync_seconds) || 30) * 1000;
            lastVerifiedAt = Date.now();
            setAdminPermissionState({
              token: sessionToken,
              data: response.data,
              status: "loaded",
              error: "",
              retry: adminPermissionRetry,
            });
          } else if (active) {
            setAdminPermissionState({
              token: sessionToken,
              data: null,
              status: "error",
              error: "The server returned an invalid permissions response.",
              retry: adminPermissionRetry,
            });
          }
        })
        .catch((error) => {
          if (active && !invalidated && getSession()?.token === sessionToken) {
            console.error("Unable to load admin module permissions.", error);
            setAdminPermissionState({
              token: sessionToken,
              data: null,
              status: "error",
              error: error.message || "Unable to load your role permissions.",
              retry: adminPermissionRetry,
            });
          }
        }).finally(() => {
          inFlight = false;
          if (!active) return;
          if (invalidated) {
            refreshPermissions();
          } else {
            timer = setTimeout(refreshWhenVisible, interval);
          }
        });
    };
    const refreshWhenVisible = () => {
      if (document.visibilityState === "hidden") return;
      if (Date.now() - lastVerifiedAt >= interval) refreshPermissions();
    };
    const invalidatePermissions = () => {
      invalidated = true;
      lastVerifiedAt = 0;
      setAdminPermissionState({
        token: sessionToken, data: null, status: "loading", error: "", retry: adminPermissionRetry,
      });
      refreshPermissions();
    };
    const clearPermissions = () => {
      if (getSession()?.token === sessionToken) return;
      active = false;
      clearTimeout(timer);
      setAdminPermissionState({ token: null, data: null, status: "idle", error: "", retry: -1 });
    };
    refreshPermissions();
    window.addEventListener("admin:permissions-updated", invalidatePermissions);
    window.addEventListener("auth:session-changed", clearPermissions);
    window.addEventListener("focus", refreshWhenVisible);
    document.addEventListener("visibilitychange", refreshWhenVisible);

    return () => {
      active = false;
      clearTimeout(timer);
      window.removeEventListener("admin:permissions-updated", invalidatePermissions);
      window.removeEventListener("auth:session-changed", clearPermissions);
      window.removeEventListener("focus", refreshWhenVisible);
      document.removeEventListener("visibilitychange", refreshWhenVisible);
    };
  }, [sessionToken, sessionRole, isSuperAdmin, adminPermissionRetry]);

  const adminPermissions = adminPermissionState.token === sessionToken
      ? adminPermissionState.data
      : null;
  const permissionContext = {
    ...(adminPermissions || {}),
    path,
  };

  // While logged in, sign the person out automatically when the session expires
  useEffect(() => {
    if (!loggedIn) return;
    return watchActivity(() => {
      window.location.assign("/login?expired=1");
    });
  }, [loggedIn]);

  const isAdminPath = path.startsWith("/admin");
  const isCandidatePath = path.startsWith("/candidate");
  const isLogin = path === "/login" || path === "/register";
  const isMelavaRegistration = path === "/melava-registration";
  const isWorkshopRegistration = path === "/workshop-registration";
  const isMaintenancePath = path === "/maintenance";
  const isPublicPath = !isAdminPath && !isCandidatePath && path !== "/login" && !isMaintenancePath;
  const showPublicUpcomingEvents = !isAdminPath
    && !isCandidatePath
    && !path.startsWith("/melava-registration")
    && !path.startsWith("/workshop-registration")
    && !isMaintenancePath;
  const maintenanceActive = Boolean(websiteSettings?.maintenance?.active);

  // Only admin and candidate pages require an authenticated session.
  const needsLogin = (isAdminPath || isCandidatePath) && !session;

  // A candidate who types /admin is sent to their own page
  const wrongRole =
    (isAdminPath && session && !isAdminRole(session.role))
    || (isCandidatePath && session && isAdminRole(session.role));
  const isChangePasswordPath = path === "/admin/change-password";
  const requiredRoutePermission = routePermission(path);
  const permittedAdminRoute = Boolean(
    hasModulePermission(
      adminPermissions,
      requiredRoutePermission?.permission || "view",
      path,
      requiredRoutePermission?.moduleKey,
    ),
  );
  const canOpenAdminDashboard = Boolean(
    hasModulePermission(adminPermissions, "view", "/admin"),
  );
  const firstPermittedAdminRoute = adminPermissions?.modules
    ?.filter((module) =>
      (module.permissions.includes("view") || module.permissions.includes("manage")) &&
      !module.requires_super_admin &&
      (module.routes || [module.route]).some((route) => route?.startsWith("/admin") && route !== "/admin"),
    )
    .sort((left, right) => left.sort_order - right.sort_order)
    .map((module) => (module.routes || [module.route]).find((route) => route?.startsWith("/admin") && route !== "/admin"))[0];
  const adminRouteDenied =
    isAdminPath &&
    loggedIn &&
    !isChangePasswordPath &&
    session.role === "admin" &&
    adminPermissions !== null &&
    !permittedAdminRoute;
  const adminPermissionsPending = isAdminPath
    && loggedIn
    && session.role === "admin"
    && !isChangePasswordPath
    && (adminPermissionState.token !== sessionToken
      || adminPermissionState.retry !== adminPermissionRetry
      || !["loaded", "error"].includes(adminPermissionState.status));
  const adminPermissionsFailed = isAdminPath
    && loggedIn
    && session.role === "admin"
    && adminPermissionState.token === sessionToken
    && adminPermissionState.retry === adminPermissionRetry
    && adminPermissionState.status === "error";
  const mustChangePassword =
    loggedIn &&
    session.user?.is_password_changed === false &&
    path !== "/candidate/change-password" &&
    path !== "/admin/change-password";
  const candidateProfileStatus = candidateProfileState.token === sessionToken
    ? candidateProfileState.status
    : "checking";

  useEffect(() => {
    if (wrongRole) navigate(homeForRole(session.role), { replace: true });
  }, [wrongRole, session?.role, navigate]);
  useEffect(() => {
    if (
      path === "/admin" &&
      sessionRole === "admin" &&
      adminPermissions &&
      !canOpenAdminDashboard &&
      firstPermittedAdminRoute
    ) {
      navigate(firstPermittedAdminRoute, { replace: true });
    }
  }, [path, sessionRole, adminPermissions, canOpenAdminDashboard, firstPermittedAdminRoute, navigate]);
  useEffect(() => {
    if (mustChangePassword) {
      const passwordChangePath = isAdminRole(session.role)
        ? "/admin/change-password"
        : "/candidate/change-password";
      navigate(passwordChangePath, { replace: true });
    }
  }, [mustChangePassword, session?.role, navigate]);
  if (wrongRole) return null;
  if (mustChangePassword) return null;
  if (adminPermissionsPending) {
    return <main className="app-admin-loading" aria-busy="true"><RouteLoadingFallback /></main>;
  }
  if (adminPermissionsFailed && !isChangePasswordPath) {
    return (
      <main className="app-access-error" role="alert">
        <h1>Unable to verify access</h1>
        <p>{adminPermissionState.error}</p>
        <button type="button" onClick={() => setAdminPermissionRetry((attempt) => attempt + 1)}>
          Retry
        </button>
      </main>
    );
  }
  if (isAdminPath && loggedIn && session.role === "admin" && !isChangePasswordPath) {
    if (adminRouteDenied || (path.startsWith(managementRoot) && !isSuperAdmin)) {
      return (
        <main className="app-access-error" role="alert">
          <h1>Access denied</h1>
          <p>Your role does not have permission to open this module.</p>
          <Link to={homeForRole(session.role)}>Return to your dashboard</Link>
        </main>
      );
    }
  }
  // CHANGED: find the page (and the id from the URL, if any)
  const { Page: Matched, params, pageProps } = matchRoute(path);
  const Page = needsLogin ? Login : Matched;
  const pageKey = Page === ApplicationManagement ? managementRoot : PROFILE_LIST_ROUTES.has(path) ? "/admin/profiles" : `${path}-${params.id || ""}`;
  const showAdminShell = Page !== ApplicationManagement && isAdminPath && !needsLogin && Page !== Receipt && Page !== MelavaBioDataPage;
  const adminContentClass = Page === DatabaseMaster ? "dbm-content"
    : Page === SystemManagement ? "sm-content"
      : Page === ProfileDetail ? "adm-content-profile-detail" : "";
  const pageContent = Page && (
    <div key={pageKey} className="app-page-content">
      <Page params={params} {...pageProps} />
    </div>
  );
  const showChrome = !isLogin && !(
    isAdminPath || isCandidatePath || isMelavaRegistration || isWorkshopRegistration || isMaintenancePath
  );
  const showMobileBottomNavigation = MOBILE_NAV_PATHS.has(path);

  if (maintenanceActive && isPublicPath) {
    return (
      <Suspense fallback={<RouteLoadingFallback />}>
        <Maintenance settings={websiteSettings?.maintenance} />
      </Suspense>
    );
  }

  return (
    <>
      {showChrome && <Header />}
      {Page ? (
        <AdminPermissionContext.Provider value={permissionContext}>
          <ProfileCompletionContext.Provider value={{
            status: candidateProfileCheckEnabled ? candidateProfileStatus : "idle",
            completion: candidateProfileState.token === sessionToken ? candidateProfileState.completion || 0 : 0,
            hasProfile: candidateProfileState.token === sessionToken ? candidateProfileState.hasProfile : undefined,
            gender: candidateProfileState.token === sessionToken ? candidateProfileState.gender || "" : "",
          }}>
            <Suspense fallback={isAdminPath
              ? <main className="app-admin-loading" aria-busy="true"><RouteLoadingFallback /></main>
              : <RouteLoadingFallback />}>
              {showAdminShell ? (
                <AdminShell currentPath={path} contentClassName={adminContentClass}>
                  <Suspense fallback={<RouteLoadingFallback />}>{pageContent}</Suspense>
                </AdminShell>
              ) : isCandidatePath && !needsLogin ? (
                <CandidateShell currentPath={path}>
                  <Suspense fallback={<RouteLoadingFallback />}>{pageContent}</Suspense>
                </CandidateShell>
              ) : (
                pageContent
              )}
            </Suspense>
          </ProfileCompletionContext.Provider>
        </AdminPermissionContext.Provider>
      ) : <ComingSoon path={path} />}
      {showChrome && <Footer />}
      {showPublicUpcomingEvents && <WebsiteUpcomingEvents />}
      {showMobileBottomNavigation && <MobileBottomNavigation />}
    </>
  );
}
