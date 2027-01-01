import { test, expect } from "vitest";
import sample from "../filings.json";
import { prepare, parseUpload } from "../src/ui/model";

test("filing explorer keeps duplicate and superseded rows traceable", () => {
  const m = prepare(sample);
  expect(
    m.records.filter((r) => r.id === "S1081").map((r) => r.status),
  ).toEqual(["Original", "Duplicate · excluded"]);
  expect(m.records.find((r) => r.id === "S1166")?.status).toBe(
    "Original · superseded",
  );
  expect(m.records.find((r) => r.id === "S1171")?.status).toBe("Revised");
  expect(m.review).toHaveLength(5);
  expect(m.profitable).toHaveLength(6);
  expect(m.latest?.revenueINR).toBe(112460000);
});
test("uploaded malformed records remain inspectable", () => {
  const m = parseUpload(
    JSON.stringify({
      company: "Changed",
      filings: [null, {}, sample.filings[1]],
    }),
  );
  expect(m.company).toBe("Changed");
  expect(m.records).toHaveLength(3);
  expect(m.records[0]).toMatchObject({
    status: "Excluded",
    original: null,
    review: true,
  });
  expect(m.usableYears).toBe(1);
  expect(() => parseUpload('{"filings":false}')).toThrow("filings array");
});
