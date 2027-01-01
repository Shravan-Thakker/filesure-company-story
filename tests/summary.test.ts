import { expect, test } from "vitest";
import { prepare } from "../src/ui/model";
import { compactINR, exactINR, lakh } from "../src/ui/currency";
import { summarize } from "../src/ui/summary";
import { milestones } from "../src/story";
import sample from "../filings.json";

test.each([
  [112460000, "₹11.25 Cr"],
  [10230000, "₹1.02 Cr"],
  [-10230000, "−₹1.02 Cr"],
  [0, "₹0"],
  [null, "—"],
  [100000, "₹1.00 lakh"],
  [0.01, "₹0.01"],
] as const)("compact INR %s", (value, label) => {
  expect(compactINR(value)).toBe(label);
});
test("exact lakh and rupee values retain paise", () => {
  expect(lakh(112460000.09)).toBe("1,124.6000009");
  expect(lakh(-10230000)).toBe("-102.30");
  expect(exactINR(10230000)).toBe("₹1,02,30,000");
});
const base = {
  id: "one",
  form: "Accounts",
  financial_year: "2001-02",
  filed: "2002-10-01",
  profit: -50,
  unit: "rupees",
};
const last = {
  ...base,
  id: "two",
  financial_year: "2002-03",
  filed: "2003-10-01",
  revenue: 200,
};
test.each([undefined, 0, -1])("no multiple from %s", (revenue) => {
  const m = prepare({
    filings: [
      { ...base, revenue },
      last,
      { ...last, id: "three", financial_year: "2003-04", revenue: 300 },
    ],
  });
  expect(summarize(m).multiple).toBeNull();
  expect(summarize(m).result).toContain("loss of ₹50");
  expect(summarize(m).positives).toEqual([]);
});
test("alternative company with reversed rows and no growth", () => {
  const m = prepare({
    company: "Long".repeat(100),
    filings: [last, { ...base, revenue: 200 }],
  });
  expect(summarize(m).multiple).toBe("1×");
  expect(milestones(m.events, m.years).map((x) => x.event.data.id)).toEqual([
    "one",
    "two",
  ]);
});
test("sample comparisons are disclosed and excluded from positive signals", () => {
  const m = prepare(sample);
  const summary = summarize(m);
  expect(summary.multiple).toBe("61.12×");
  expect(
    summary.positives.every((i) =>
      i.sources.every((s) => !m.extreme.has(s.index)),
    ),
  ).toBe(true);
  expect(m.review.length).toBe(5);
});
