import { it, expect } from "vitest";
import { safeHost, publicAddress, audit } from "../scripts/audit.mjs";
it("excludes local and reserved networks and unsafe origins", () => {
  for (const a of [
    "0.0.0.0",
    "127.0.0.1",
    "192.168.0.1",
    "169.254.169.254",
    "::1",
    "10.1.2.3",
    "100.64.1.1",
  ])
    expect(publicAddress(a)).toBe(false);
  for (const a of [
    "http://example.com",
    "https://localhost",
    "https://user@example.com",
    "https://example.com:9000",
  ])
    expect(safeHost(a)).toBeNull();
  expect(safeHost("https://example.com")).toBe("example.com");
});
it("extracts homepage findings without retaining HTML", () => {
  const findings = audit(
    '<title>Site</title><h1>Page</h1><meta name=robots content=noindex><img src="test">',
  );
  expect(findings).toHaveLength(5);
  expect(findings.join(" ")).toContain("noindex");
  expect(findings.join(" ")).not.toContain("test");
});
