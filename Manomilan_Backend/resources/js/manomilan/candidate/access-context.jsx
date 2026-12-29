/* eslint-disable react-refresh/only-export-components */
import { createContext, useContext, useEffect, useState, useRef } from "react";
import { request } from "../api";

const Context = createContext({ ready: false, can: () => false, pathAllowed: () => false });
const routes = { "/candidate": "index", "/candidate/profile": "profile", "/candidate/matches": "matches", "/candidate/interests-received": "interests", "/candidate/interests-sent": "interests", "/candidate/melava-receipts": "event-payments", "/candidate/notifications": "notifications", "/candidate/change-password": "password" };
export function CandidateAccessProvider({ children }) {
  const [likes, setLikes] = useState(null);
  const version = useRef(0);
  const updateLike = (id, liked) => {
    version.current++;
    setLikes(previous => {
      const next = new Set(previous);
      if (liked) next.add(id);
      else next.delete(id);
      return next;
    });
  };
  const [config, setConfig] = useState(null), [error, setError] = useState("");
  useEffect(() => {
    let active = true, pending = false;
    const refresh = async () => {
      if (pending) return; pending = true;
      try { const response = await request("/candidate/access-config", { cacheBypass: true }); if (active) { setConfig(response.data); setError(""); } }
      catch (error) { if (active) { setConfig(null); setError(error.message); } }
      finally { pending = false; }
    };
    refresh(); const timer = setInterval(refresh, 15000); window.addEventListener("focus", refresh);
    return () => { active = false; clearInterval(timer); window.removeEventListener("focus", refresh); };
  }, []);
  const can = key => !!config && !config.blocked && !config.restriction && !config.ackRequired && !config.theme?.maintenance && !!config.items?.[key];
  const showLikes = can("matches") && can("detail.like");
  useEffect(() => {
    if (!showLikes) return;
    let active = true;
    const refresh = async () => {
      const current = ++version.current;
      try {
        const result = await request("/candidate/matches/likes", { bypass: true });
        if (active && current === version.current) setLikes(new Set(result.data.map(Number)));
      } catch {
        // Keep the status supplied by the match response when offline.
      }
    };
    refresh();
    window.addEventListener("focus", refresh);
    return () => { active = false; window.removeEventListener("focus", refresh); };
  }, [showLikes]);
  const pathAllowed = path => path === "/candidate/change-password" || can(routes[path] || (path.startsWith("/candidate/matches/") ? "detail" : ""));
  return <Context.Provider value={{ ready: !!config, error, can, pathAllowed, likes, updateLike }}>{children}</Context.Provider>;
}
export const useCandidateAccess = () => useContext(Context);
