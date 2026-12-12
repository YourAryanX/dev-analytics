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
        " uncaught error event(s). Latest on " +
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
