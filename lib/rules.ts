import type { Project } from "./db";
export function insights(p: Project) {
  const items = [];
  if (!p.last)
    items.push([
      "No recent events",
      "No signals in 24 hours. Check the installation and consent flow, then visit the site and look for a successful collect request. Low traffic is also possible.",
    ]);
  if (p.errors)
    items.push([
      "JavaScript errors detected",
      p.errors +
        (p.errors === 1
          ? " uncaught error. Latest on "
          : " uncaught errors. Latest on ") +
        p.problem +
        ". Reproduce the page with the browser console open. Compare recent releases, then verify that new errors stop.",
    ]);
  if (p.samples >= 20 && p.p75 !== null && p.p75 > 3000)
    items.push([
      "Slow page loads",
      "75th percentile load time was " +
        p.p75 +
        " ms across " +
        p.samples +
        " measurements. Check server response time and large assets in the network waterfall. Recheck after the next release.",
    ]);
  return items;
}
export function cleanPath(path: string) {
  return (
    path
      .split(/[?#]/)[0]
      .split("/")
      .slice(0, 6)
      .map((s) => (/^[a-z-]{0,32}$/i.test(s) ? s : ":id"))
      .join("/") || "/"
  );
}
import type { Managed } from "./db";
export const targets = { LCP: 2500, INP: 200, CLS: 0.1 };
export function fresh(p: Managed) {
  return !!(
    p.monitoring &&
    p.verified &&
    p.checked &&
    Date.now() - p.checked.getTime() < 720000
  );
}
export function assess(p: Managed) {
  const items = insights(p),
    scores: number[] = [];
  if (p.views >= 20) scores.push(Math.max(0, 100 - (100 * p.errors) / p.views));
  if (p.samples >= 20 && p.p75 !== null)
    scores.push(Math.min(100, 300000 / p.p75));
  if (fresh(p)) {
    scores.push(p.availability ?? 0);
    if (!p.status || p.status < 200 || p.status >= 300)
      items.unshift([
        "Uptime check failed",
        p.status
          ? "HTTP " + p.status + ". Review routing and response logs."
          : "No usable response. Check DNS, TLS and service logs.",
      ]);
    if (p.issues) {
      scores.push(Math.max(0, 100 - p.issues.length * 15));
      if (p.issues.length) items.push(["Homepage SEO", p.issues.join(" ")]);
    }
  } else if (p.monitoring)
    items.push([
      "Check monitoring setup",
      "No fresh verified measurement. Check the TXT record and worker before drawing conclusions about availability.",
    ]);
  for (const [name, limit] of Object.entries(targets)) {
    const [n, v] = p.vitals?.[name] || [];
    if (n >= 20) {
      scores.push(Math.min(100, (100 * limit) / v));
      if (v > limit)
        items.push([
          name + " above target",
          "p75 " +
            Number(v.toFixed(3)) +
            " across " +
            n +
            " samples. " +
            (name === "CLS"
              ? "Reserve image space and check layout shifts."
              : name === "INP"
                ? "Profile long event handlers and defer nonessential scripts."
                : "Check hero media size and server response time."),
        ]);
    }
  }
  return {
    items,
    score: scores.length
      ? Math.round(scores.reduce((a, b) => a + b, 0) / scores.length)
      : null,
    coverage: scores.length,
  };
}
