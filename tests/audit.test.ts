import { expect, test } from "vitest";
import { analyze, analyzeJson, hypotheticalCrores } from "../src";

const base = {
  id: "oak",
  form: "Accounts",
  filed: "29/02/2000",
  financial_year: "1998-99",
  unit: "lakhs",
  revenue: 2,
  profit: -1,
};
const next = {
  ...base,
  id: "pine",
  financial_year: "2000-01",
  filed: "2001-10-10",
  profit: 1,
};

test("scenario refuses nonadjacent comparisons even after filtering gaps", () => {
  const { years } = analyze({ filings: [next, base] });
  expect(years[1]?.fy).toBe("1999-00");
  const scenario = hypotheticalCrores(years.filter((y) => y.selected), "pine");
  expect(scenario?.years[1]).toMatchObject({
    revenueINR: 20000000,
    revenueYoYPercent: null,
    profitTransition: null,
  });
});

test("alternate company, dates, IDs and revision survive reversed input", () => {
  const revised = { ...next, id: "elm", note: " REVISED ", revenue: 3 };
  const filings = [revised, next, base, { ...base, filed: "2000-02-29" }];
  const r = analyzeJson(JSON.stringify({ company: "Other Ltd", filings }));
  expect(r.events).toHaveLength(3);
  expect(r.years.map((y) => y.revenueINR)).toEqual([200000, null, 300000]);
  expect(r.years[2]?.selected?.data.id).toBe("elm");
});

test.each(["", "{", '{"filings":[1,]}'])("invalid JSON %j", (text) => {
  const report = analyzeJson(text);
  expect(report.events).toEqual([]);
  expect(report.findings).toMatchObject([
    { code: "invalid-json", sources: [{ original: text }] },
  ]);
});

test("empty array and invalid envelope are distinguishable", () => {
  expect(analyzeJson('{"filings":[]}').findings).toEqual([]);
  expect(analyzeJson("null").findings[0]?.code).toBe("invalid-input");
});

test("large mixed dataset isolates conflicting IDs without dropping unrelated rows", () => {
  const filings = Array.from({ length: 50000 }, (_, i) => ({
    id: String(i), form: "Director joined", name: "A", filed: "2001-01-01",
  }));
  const r = analyze({ filings: [...filings, base, { ...base, profit: 2 }, next] });
  expect(r.events).toHaveLength(50001);
  expect(r.usableYears).toBe(1);
  expect(r.findings[0]).toMatchObject({ code: "duplicate-conflict", sourceIds: ["oak"] });
});
