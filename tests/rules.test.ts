import { expect, it } from "vitest";
import { cleanPath, insights } from "../lib/rules";
const sample = {
  id: "",
  name: "",
  origin: "",
  views: 21,
  samples: 20,
  errors: 0,
  last: new Date(),
  problem: null,
  p75: 3200,
};
it("masks identifiers and excludes queries", () =>
  expect(cleanPath("/order/123?a=secret")).toBe("/order/:id"));
it("requires enough load observations", () => {
  expect(insights({ ...sample, samples: 19 })).toEqual([]);
  expect(insights(sample)).toHaveLength(1);
});
it("avoids reporting a silent tracker as downtime", () =>
  expect(insights({ ...sample, last: null, p75: null })[0][0]).toBe(
    "No recent events",
  ));

import { assess } from "../lib/rules";
import type { Managed } from "../lib/db";
const monitored = {
  ...sample,
  views: 0,
  samples: 0,
  p75: null,
  monitoring: true,
  verified: new Date(),
  checked: new Date(),
  status: 503,
  availability: 50,
  issues: null,
} as Managed;
it("prioritizes failed checks and excludes stale probes", () => {
  const result = assess(monitored);
  expect(result.items[0][0]).toBe("Uptime check failed");
  expect(result.score).toBe(50);
  expect(assess({ ...monitored, checked: new Date(0) }).score).toBeNull();
});
it("scores only sufficiently sampled vitals", () => {
  const result = assess({
    ...monitored,
    monitoring: false,
    vitals: { CLS: [19, 1], INP: [20, 400] },
  });
  expect(result.score).toBe(50);
  expect(result.coverage).toBe(1);
  expect(result.items[0][0]).toContain("INP");
});
