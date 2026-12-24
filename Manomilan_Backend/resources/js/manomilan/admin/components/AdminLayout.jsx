import { createContext, useContext, useEffect, useRef, useState } from "react";
import { Menu, ChevronDown, KeyRound, LogOut } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { clearSession, getSession } from "../../auth";
import Sidebar from "./Sidebar";
import "../admin.css";

const SIDEBAR_WIDTH_KEY = "adm_sidebar_collapsed";
const AdminShellContext = createContext(false);

export default function AdminLayout(props) {
  const hasShell = useContext(AdminShellContext);
  return hasShell ? props.children : <AdminShell {...props} />;
}

function AdminShell({ currentPath, contentClassName = "", children }) {
  const navigate = useNavigate();
  const session = getSession();
  const [collapsed, setCollapsed] = useState(() => {
    try {
      return localStorage.getItem(SIDEBAR_WIDTH_KEY) === "1";
    } catch {
      return false;
    }
  });
  const [mobileOpen, setMobileOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef(null);

  useEffect(() => {
    const handleClick = (e) => {
      if (menuRef.current && !menuRef.current.contains(e.target)) {
        setMenuOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClick);
    return () => document.removeEventListener("mousedown", handleClick);
  }, []);

  useEffect(() => {
    if (!mobileOpen) return undefined;
    const handleKeyDown = (event) => {
      if (event.key === "Escape") setMobileOpen(false);
    };
    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [mobileOpen]);

  useEffect(() => {
    try {
      localStorage.setItem(SIDEBAR_WIDTH_KEY, collapsed ? "1" : "0");
    } catch {
      /* ignore storage access errors */
    }
  }, [collapsed]);

  const handleLogout = () => {
    setMenuOpen(false);
    clearSession();
    window.location.replace("/");
  };

  const handleChangePassword = () => {
    setMenuOpen(false);
    navigate("/admin/change-password");
  };

  const toggleNavigation = () => {
    if (typeof window !== "undefined" && window.matchMedia("(max-width: 1024px)").matches) {
      setMobileOpen((open) => !open);
      return;
    }
    setCollapsed((value) => !value);
  };

  return (
    <div className={`adm-wrapper ${collapsed ? "collapsed" : ""} ${mobileOpen ? "mobile-open" : ""}`}>
      {mobileOpen ? (
        <button
          type="button"
          className="adm-sidebar-overlay"
          aria-label="Close navigation menu"
          onClick={() => setMobileOpen(false)}
        />
      ) : null}
      <Sidebar
        currentPath={currentPath}
        onNavigate={() => setMobileOpen(false)}
      />

      <div className="adm-main">
        <header className="adm-topbar">
          <button
            className="adm-toggle"
            type="button"
            onClick={toggleNavigation}
            aria-label="Toggle navigation menu"
            aria-expanded={
              typeof window !== "undefined" && window.matchMedia("(max-width: 1024px)").matches
                ? mobileOpen
                : !collapsed
            }
          >
            <Menu size={22} />
          </button>

          <div className="adm-profile" ref={menuRef}>
            <button
              className={`adm-user ${menuOpen ? "open" : ""}`}
              onClick={() => setMenuOpen(!menuOpen)}
            >
              <div className="adm-avatar">{(session?.user?.name || "U").slice(0, 1).toUpperCase()}</div>
              <div className="adm-user-text">
                <strong>{session?.user?.name || "User"}</strong>
                <small>{session?.user?.role?.name || "Staff"}</small>
              </div>
              <ChevronDown size={18} className="adm-chevron" />
            </button>

            {menuOpen && (
              <div className="adm-dropdown">
                <button onClick={handleChangePassword}>
                  <KeyRound size={17} /> Change Password
                </button>
                <button className="danger" onClick={handleLogout}>
                  <LogOut size={17} /> Log Out
                </button>
              </div>
            )}
          </div>
        </header>

        <main className={`adm-content ${contentClassName}`.trim()}>
          <AdminShellContext.Provider value={true}>{children}</AdminShellContext.Provider>
        </main>
      </div>
    </div>
  );
}
