import { cleanPath } from "../lib/rules";
function start() {
  const script = document.currentScript as HTMLScriptElement | null;
  const project = script?.dataset.projectId;
  if (
    !project ||
    !script ||
    !window.isSecureContext ||
    Reflect.get(navigator, "globalPrivacyControl") ||
    navigator.doNotTrack === "1"
  )
    return;
  const key = "omni_" + project;
  if (Reflect.get(window, key)) return;
  Reflect.set(window, key, true);
  const url = new URL("/api/v1/collect", script.src);
  let path = location.pathname;
  function send(kind: string, duration?: number) {
    const body = JSON.stringify({
      project,
      id: crypto.randomUUID(),
      path: cleanPath(path).slice(0, 512),
      time: new Date().toISOString(),
      kind,
      duration,
    });
    fetch(url, {
      method: "POST",
      body,
      credentials: "omit",
      referrerPolicy: "origin",
      keepalive: true,
    }).catch(() => {});
  }
  send("view");
  function navigate() {
    if (path !== location.pathname) {
      path = location.pathname;
      send("view");
    }
  }
  for (const method of ["pushState", "replaceState"] as const) {
    const original = history[method];
    history[method] = function (...args) {
      original.apply(this, args);
      navigate();
    };
  }
  addEventListener("popstate", navigate);
  addEventListener("error", () => send("error"));
  addEventListener("unhandledrejection", () => send("error"));
  function measure() {
    setTimeout(() => {
      const nav = performance.getEntriesByType("navigation")[0] as
        PerformanceNavigationTiming | undefined;
      if (nav?.loadEventEnd) send("load", Math.round(nav.loadEventEnd));
    }, 0);
  }
  if (document.readyState === "complete") measure();
  else addEventListener("load", measure, { once: true });
}
start();
