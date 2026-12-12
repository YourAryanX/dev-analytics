import { cleanPath } from "../lib/rules";
import { onCLS, onINP, onLCP } from "web-vitals";
function start() {
  const script = document.currentScript as HTMLScriptElement | null;
  const project = script?.dataset.projectId;
  if (!project || !script || !isSecureContext) return;
  const key = "omni_" + project;
  if (Reflect.has(window, key)) return;
  const url = new URL("/api/v1/collect", script.src);
  let path = location.pathname,
    stopped = false,
    memory = "",
    visitor = "",
    visit = "",
    started = 0;
  const blocked = () =>
    stopped ||
    Reflect.get(navigator, "globalPrivacyControl") ||
    navigator.doNotTrack === "1" ||
    /login|auth|password|sign[-_]?in|payment|billing|checkout|account|private|reset/i.test(
      location.pathname,
    );
  if (blocked()) return;
  const recording = script.dataset.behavior === "consented";
  Reflect.set(window, key, {
    stop() {
      stopped = true;
      try {
        localStorage.removeItem(key);
      } catch {}
    },
  });
  function ids() {
    let state = memory;
    try {
      state = localStorage.getItem(key) || state;
    } catch {}
    const [v, s, t, b] = state.split("|"),
      now = Date.now();
    visitor = v || crypto.randomUUID();
    const active = s && now - Number(t) < 1800000;
    visit = active ? s : crypto.randomUUID();
    started = active ? Number(b) : now;
    memory = [visitor, visit, now, started].join("|");
    try {
      localStorage.setItem(key, memory);
    } catch {}
  }
  let source = "Direct / unknown";
  try {
    const ref = document.referrer && new URL(document.referrer).hostname;
    const utm = new URLSearchParams(location.search).get("utm_source");
    if (utm && /^[\w-]{1,40}$/.test(utm)) source = utm;
    else if (ref)
      source =
        ref === location.hostname
          ? "Internal"
          : /^[a-z0-9.-]+$/i.test(ref)
            ? ref.slice(0, 90)
            : "Direct / unknown";
  } catch {}
  function layout() {
    const boxes: number[][] = [];
    for (const el of document.querySelectorAll(
      "button,a,h1,h2,img,nav,article,section,header,footer,p",
    )) {
      if (el.closest("form,[contenteditable],[data-private]")) continue;
      const r = el.getBoundingClientRect();
      if (
        r.bottom <= 0 ||
        r.top >= innerHeight ||
        r.right <= 0 ||
        r.left >= innerWidth ||
        r.width < 4 ||
        r.height < 4
      )
        continue;
      boxes.push(
        [
          r.left / innerWidth,
          r.top / innerHeight,
          r.width / innerWidth,
          r.height / innerHeight,
        ].map((n) => Math.round(Math.max(-1, Math.min(2, n)) * 100)),
      );
      if (boxes.length === 30) break;
    }
    return boxes;
  }
  function send(kind: string, extra: Record<string, number> = {}) {
    if (blocked()) return;
    ids();
    const body = JSON.stringify({
      project,
      visitor,
      visit,
      id: crypto.randomUUID(),
      time: new Date().toISOString(),
      path: cleanPath(path),
      kind,
      source,
      ...extra,
      boxes:
        recording &&
        Date.now() - started < 600000 &&
        ["click", "scroll"].includes(kind)
          ? layout()
          : undefined,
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
      source = "Internal";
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
  let activity = Date.now();
  for (const event of ["pointerdown", "keydown", "scroll", "visibilitychange"])
    addEventListener(
      event,
      () => {
        activity = Date.now();
      },
      { passive: true },
    );
  setInterval(() => {
    if (!document.hidden && Date.now() - activity < 120000) send("pulse");
  }, 20000);
  function measure() {
    setTimeout(() => {
      const nav = performance.getEntriesByType("navigation")[0] as
        PerformanceNavigationTiming | undefined;
      if (nav?.loadEventEnd)
        send("load", { duration: Math.round(nav.loadEventEnd) });
    }, 0);
  }
  if (document.readyState === "complete") measure();
  else addEventListener("load", measure, { once: true });
  if (recording) {
    let last = 0;
    const allowed = () => !blocked() && Date.now() - started < 600000;
    addEventListener("click", (e) => {
      if (
        !allowed() ||
        !(e.target instanceof Element) ||
        e.target.closest(
          "input,form,textarea,select,[contenteditable],[data-private]",
        )
      )
        return;
      send("click", { x: e.clientX / innerWidth, y: e.clientY / innerHeight });
    });
    addEventListener(
      "scroll",
      () => {
        if (allowed() && Date.now() - last > 500) {
          last = Date.now();
          send("scroll", {
            value: Math.min(
              100,
              Math.round(
                (100 * (scrollY + innerHeight)) /
                  document.documentElement.scrollHeight,
              ),
            ),
          });
        }
      },
      { passive: true },
    );
  }
  onCLS((m) => send("CLS", { value: m.value }));
  onINP((m) => send("INP", { value: m.value }));
  onLCP((m) => send("LCP", { value: m.value }));
}
start();
