import { resolve4, resolveTxt } from "node:dns/promises";
import { request } from "node:https";
import ipaddr from "ipaddr.js";
import { parse } from "parse5";
export function audit(html) {
  const issues = [],
    nodes = [parse(html)];
  let title = false,
    description = false,
    heading = 0,
    missing = 0,
    canonical = false,
    social = false,
    hidden = false;
  while (nodes.length) {
    const node = nodes.pop();
    for (const child of node.childNodes || []) nodes.push(child);
    const attrs = Object.fromEntries(
      (node.attrs || []).map((a) => [a.name, a.value]),
    );
    if (
      node.tagName === "title" &&
      node.childNodes.some((c) => c.value?.trim())
    )
      title = true;
    if (node.tagName === "meta") {
      if (attrs.name === "description" && attrs.content?.trim())
        description = true;
      if (attrs.property === "og:title" && attrs.content?.trim()) social = true;
      if (attrs.name === "robots" && /noindex/i.test(attrs.content))
        hidden = true;
    }
    if (node.tagName === "h1") heading++;
    if (node.tagName === "link" && attrs.rel === "canonical" && attrs.href)
      canonical = true;
    if (node.tagName === "img" && attrs.alt === undefined) missing++;
  }
  if (!title) issues.push("Add a descriptive page title.");
  if (!description) issues.push("Write a concise meta description.");
  if (!canonical) issues.push("Check the canonical URL.");
  if (heading !== 1) issues.push("Review the main H1 heading.");
  if (!social) issues.push("Add a social sharing title.");
  if (hidden) issues.push("Confirm that noindex is intentional.");
  if (missing)
    issues.push("Review alternative text for " + missing + " images.");
  return issues;
}
export function safeHost(origin) {
  const u = new URL(origin);
  return u.protocol === "https:" &&
    !u.port &&
    !u.username &&
    !u.password &&
    u.origin === origin &&
    /^[a-z0-9.-]+\.[a-z]{2,}$/.test(u.hostname)
    ? u.hostname
    : null;
}
export function publicAddress(address) {
  return (
    ipaddr.IPv4.isValid(address) && ipaddr.parse(address).range() === "unicast"
  );
}
export async function verify(project) {
  const host = safeHost(project.origin);
  if (!host) return false;
  const records = await resolveTxt("_omnitrack." + host);
  return records.some((r) => r.join("") === "omnitrack=" + project.challenge);
}
export async function probe(origin) {
  const host = safeHost(origin);
  if (!host) throw Error("Unsupported origin");
  const addresses = await resolve4(host);
  if (!addresses.length || !addresses.every(publicAddress))
    throw Error("Blocked destination");
  return new Promise((resolve, reject) => {
    const start = Date.now();
    const req = request(
      {
        hostname: addresses[0],
        servername: host,
        headers: { Host: host, "User-Agent": "OmniTrack/1" },
        agent: false,
        signal: AbortSignal.timeout(8000),
      },
      (res) => {
        const ms = Date.now() - start;
        const status = res.statusCode;
        const html =
          status === 200 && res.headers["content-type"]?.includes("text/html");
        let body = "",
          size = 0;
        res.setEncoding("utf8");
        res.on("data", (chunk) => {
          size += Buffer.byteLength(chunk);
          if (size <= 512000) body += chunk;
          else {
            resolve({ ms, status, issues: null });
            res.destroy();
          }
        });
        res.on("error", reject);
        res.on("end", () => {
          try {
            resolve({ ms, status, issues: html ? audit(body) : null });
          } catch (err) {
            reject(err);
          }
        });
      },
    );
    req.on("error", reject);
    req.end();
  });
}
