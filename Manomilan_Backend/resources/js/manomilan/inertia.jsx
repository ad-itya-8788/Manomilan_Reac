/* eslint-disable react-refresh/only-export-components -- Inertia entry point, not a hot-reloaded component module. */
import "vite/modulepreload-polyfill";
import { createRoot } from "react-dom/client";
import { useDeferredValue, useMemo } from "react";
import { createInertiaApp, router, usePage } from "@inertiajs/react";
import { createPath, Router } from "react-router-dom";
import "bootstrap/dist/css/bootstrap.min.css";
import "bootstrap-icons/font/bootstrap-icons.css";
import "./App.css";
import "./styles/manomilan-premium.css";
import "./styles/site-premium.css";
import "./styles/dashboard-typography.css";
import App, { preloadPage } from "./App.jsx";
import { getSession } from "./auth.js";

const navigationStateKey = "manomilan:navigation";

function visit(to, state, replace, options) {
  const href = typeof to === "string" ? to : createPath(to);
  preloadPage(href);
  router.visit(href, {
    replace,
    preserveState: true,
    preserveScroll: options?.preventScrollReset || href.startsWith("/candidate"),
    onBeforeUpdate: (page) => {
      page.rememberedState = {
        ...page.rememberedState,
        [navigationStateKey]: { url: page.url, state: state ?? null },
      };
    },
  });
}

const navigator = {
  createHref: (to) => typeof to === "string" ? to : createPath(to),
  go: (delta) => window.history.go(delta),
  push: (to, state, options) => visit(to, state, false, options),
  replace: (to, state, options) => visit(to, state, true, options),
};

function Manomilan() {
  const page = usePage();
  const location = useMemo(() => {
    const { pathname, search, hash } = new URL(page.url, window.location.origin);
    const remembered = page.rememberedState?.[navigationStateKey];
    return { pathname, search, hash, state: remembered?.url === page.url ? remembered.state : null };
  }, [page]);
  const token = getSession()?.token;
  const current = useMemo(() => ({ location, token }), [location, token]);
  const deferred = useDeferredValue(current);
  const visibleLocation = deferred.token === token ? deferred.location : location;

  return (
    <Router location={visibleLocation} navigator={navigator}>
      <App />
    </Router>
  );
}

createInertiaApp({
  resolve: () => Manomilan,
  progress: false,
  setup({ el, App: InertiaApp, props }) {
    const legacy = window.location.hash.match(/^#(\/(?!\/)[^#]*)$/);
    const legacyUrl = legacy && new URL(legacy[1], window.location.origin);
    if (legacyUrl?.origin === window.location.origin) {
      window.location.replace(legacyUrl.href);
      return;
    }
    const preloadLink = (event) => {
      const link = event.target instanceof Element && event.target.closest("a[href]");
      if (link && !link.download && (!link.target || link.target === "_self")) preloadPage(link.href);
    };
    el.addEventListener("pointerover", preloadLink);
    el.addEventListener("focusin", preloadLink);
    preloadPage(window.location.href);
    createRoot(el).render(<InertiaApp {...props} />);
  },
});
