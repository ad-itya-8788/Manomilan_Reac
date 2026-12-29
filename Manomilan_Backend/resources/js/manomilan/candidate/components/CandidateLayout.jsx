import { useCallback, useEffect, useRef, useState } from "react";
import {
  Bell, Heart, Home, LogOut, Menu, ReceiptText, Compass,
} from "lucide-react";
import { Link, useNavigate } from "react-router-dom";
import CandidateSidebar from "./CandidateSidebar";
import { useProfileCompletion } from "../profile-completion-context";
import { clearSession, getCachedHomeData } from "../../auth";
import { apiMediaUrl, getProfilePhoto } from "../../api";
import {
  getCandidateProfile, getUnreadInterestCount, getUnreadNotificationCount, peekCandidateProfile,
} from "../api";
import "../candidate.css";
import { CandidateAccessProvider, useCandidateAccess } from "../access-context";

const TABS = [
  ["/candidate", "Home", Home],
  ["/candidate/matches", "Discover", Compass],
  ["/candidate/interests-received", "Interests", Heart],
  ["/candidate/melava-receipts", "Receipts", ReceiptText],
];

import WebsiteForms from "../../components/WebsiteForms";

export default function CandidateLayout(props) {
  return <CandidateAccessProvider><CandidateLayoutContent {...props} /></CandidateAccessProvider>;
}
function CandidateLayoutContent({ currentPath, candidateInfo, children }) {
  const access = useCandidateAccess();
  const navigate = useNavigate();
  const [collapsed, setCollapsed] = useState(false);
  const [unreadNotificationCount, setUnreadNotificationCount] = useState(0);
  const [unreadInterestCount, setUnreadInterestCount] = useState(0);
  const cachedHome = getCachedHomeData();
  const photoUrl = (profile) => apiMediaUrl(getProfilePhoto(profile, [
    "photo",
    "photo_url",
    "profilePhoto",
    "profile_photo",
    "profile_photo_url",
    "photos",
  ]));
  const [candidatePhoto, setCandidatePhoto] = useState(() => (
    photoUrl(candidateInfo)
    || photoUrl(cachedHome?.profile)
    || photoUrl(peekCandidateProfile()?.profile)
  ));
  const [failedCandidatePhoto, setFailedCandidatePhoto] = useState("");
  const profileCompletion = useProfileCompletion();
  const previousPath = useRef(currentPath);

  useEffect(() => {
    if (previousPath.current === currentPath) return;
    previousPath.current = currentPath;
    window.scrollTo({ top: 0, left: 0, behavior: "auto" });
  }, [currentPath]);

  useEffect(() => {
    let active = true;
    getCandidateProfile()
      .then((result) => {
        if (active) {
          setCandidatePhoto(photoUrl(result?.profile));
          setFailedCandidatePhoto("");
        }
      })
      .catch((error) => {
        console.error("Could not load the candidate header profile photo.", error);
      });

    const handleProfileUpdated = (event) => {
      if (!Object.prototype.hasOwnProperty.call(event.detail?.profile || {}, "photo_url")) return;
      setCandidatePhoto(photoUrl(event.detail.profile));
      setFailedCandidatePhoto("");
    };
    window.addEventListener("candidate:profile-updated", handleProfileUpdated);

    return () => {
      active = false;
      window.removeEventListener("candidate:profile-updated", handleProfileUpdated);
    };
  }, []);

  useEffect(() => {
    document.body.classList.add("candidate-mode");
    return () => document.body.classList.remove("candidate-mode");
  }, []);

  const countsInFlight = useRef(false);
  const lastCountsSync = useRef(0);
  const loadCounts = useCallback(async (force = false) => {
    if (document.visibilityState !== "visible") return;
    if (force && Date.now() - lastCountsSync.current < 1500) return;
    if (countsInFlight.current) return;
    countsInFlight.current = true;
    if (force) lastCountsSync.current = Date.now();
    try {
      const [notificationResult, interestResult] = await Promise.all([
        getUnreadNotificationCount({ force }),
        getUnreadInterestCount({ force }),
      ]);
      setUnreadNotificationCount(Number(notificationResult?.unread_count) || 0);
      setUnreadInterestCount(Number(interestResult?.unread_count) || 0);
    } catch {
      /* Badges are non-critical; ignore transient failures. */
    } finally {
      countsInFlight.current = false;
    }
  }, []);

  useEffect(() => {
    const initial = window.setTimeout(() => loadCounts(false), 0);
    const refresh = () => loadCounts(true);
    const interval = window.setInterval(() => {
      if (document.visibilityState === "visible") loadCounts(true);
    }, 45000);
    const handleVisible = () => {
      if (document.visibilityState === "visible") loadCounts(true);
    };
    window.addEventListener("candidate:notifications-updated", refresh);
    window.addEventListener("candidate:interests-updated", refresh);
    window.addEventListener("focus", handleVisible);
    document.addEventListener("visibilitychange", handleVisible);

    return () => {
      window.clearTimeout(initial);
      window.clearInterval(interval);
      window.removeEventListener("candidate:notifications-updated", refresh);
      window.removeEventListener("candidate:interests-updated", refresh);
      window.removeEventListener("focus", handleVisible);
      document.removeEventListener("visibilitychange", handleVisible);
    };
  }, [loadCounts]);

  const handleLogout = () => {
    clearSession();
    window.location.assign("/login");
  };

  return (
    <div className={`cnd-shell ${collapsed ? "is-collapsed" : ""}`}>
      <CandidateSidebar
        currentPath={currentPath}
        unreadNotificationCount={unreadNotificationCount}
        unreadInterestCount={unreadInterestCount}
        onLogout={handleLogout}
      />

      <div className="cnd-main">
        <header className="mm-header">
          <div className="mm-header-content">
            <button
              type="button"
              className="mm-icon-btn cnd-collapse-btn"
              onClick={() => setCollapsed((value) => !value)}
              aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            >
              <Menu size={24} />
            </button>
            <Link to="/candidate" aria-label="Candidate dashboard" className="mm-logo-link">
              <img src="/website/Mano_Milan_Final_Website.png" alt="Aaryans Manomilan" className="mm-logo" decoding="async" draggable="false" />
            </Link>
            <div className="mm-header-actions">
              <button
                type="button"
                className="mm-icon-btn cnd-notification-button"
                aria-label={`Notifications${unreadNotificationCount ? `, ${unreadNotificationCount} unread` : ""}`}
                onClick={() => navigate("/candidate/notifications")}
              >
                <Bell size={24} />
                {unreadNotificationCount > 0 ? (
                  <span className="mm-notification-badge">{unreadNotificationCount > 99 ? "99+" : unreadNotificationCount}</span>
                ) : null}
              </button>
              {candidatePhoto && failedCandidatePhoto !== candidatePhoto ? (
                <Link
                  to="/candidate/profile"
                  className="mm-avatar-small"
                  aria-label="View profile"
                  title="View profile"
                >
                  <img
                    src={candidatePhoto}
                    alt=""
                    onError={() => setFailedCandidatePhoto(candidatePhoto)}
                  />
                </Link>
              ) : null}
            </div>
          </div>
        </header>

          {profileCompletion.status === "required" && currentPath !== "/candidate/profile" ? (
              <section className="cnd-profile-completion-banner" role="status">
                <div>
                  <strong>Complete your profile to unlock all features</strong>
                  <span>Your profile is {profileCompletion.completion}% complete.</span>
                </div>
                <Link to="/candidate/profile">
                  {profileCompletion.hasProfile ? "Complete profile" : "Create profile"}
                </Link>
              </section>
            ) : null}

          <main className="mm-main cnd-content">{access.pathAllowed(currentPath) ? <><WebsiteForms key={currentPath} path={currentPath} />{children}</> : <section role="status" className="cnd-card"><h2>{access.ready ? "Access updated" : access.error ? "Access unavailable" : "Loading your access"}</h2><p>{access.error || (access.ready ? "Your administrator has restricted this page. Choose an available option from the menu." : "Checking your permissions...")}</p></section>}</main>
          <footer className="cnd-footer">
            <span>&copy; {new Date().getFullYear()} Aaryans Manomilan. All rights reserved.</span>
            <span>Candidate Portal</span>
          </footer>
      </div>

      <nav className="mm-bottom-nav" aria-label="Candidate mobile navigation">
        <div className="mm-bottom-nav-content">
          {TABS.filter(([path]) => access.pathAllowed(path)).map(([path, label, Icon]) => {
            const active = currentPath === path
              || (path === "/candidate/interests-received"
                && (currentPath === "/candidate/interests-sent" || currentPath?.includes("interests")));
            return (
              <Link
                key={path}
                to={path}
                className={`mm-nav-item ${active ? "active" : ""}`}
                aria-current={active ? "page" : undefined}
              >
                <Icon size={22} strokeWidth={active ? 2.5 : 1.8} />
                <span>{label}</span>
                {label === "Interests" && unreadInterestCount > 0 ? (
                  <span className="mm-nav-badge">{unreadInterestCount > 9 ? "9+" : unreadInterestCount}</span>
                ) : null}
              </Link>
            );
          })}
          <button type="button" className="mm-nav-item mm-nav-logout" onClick={handleLogout}>
            <LogOut size={20} strokeWidth={1.8} />
            <span>Log out</span>
          </button>
        </div>
      </nav>
    </div>
  );
}
