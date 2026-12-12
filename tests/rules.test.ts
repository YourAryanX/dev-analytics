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
