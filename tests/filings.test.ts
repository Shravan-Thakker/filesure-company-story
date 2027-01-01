import { expect, test } from "vitest";
import input from "../filings.json";
import { analyze, hypotheticalCrores } from "../src";
import { normalizeDate } from "../src/date";
import { toINR } from "../src/money";

const report = analyze(input);
const { years, events, findings } = report;
const byCode = (code: string) => findings.filter((f) => f.code === code);
const account = {
  id: "a",
  form: "Accounts",
  filed: "2024-01-01",
  financial_year: "2022-23",
  unit: "lakhs",
  revenue: 1,
  profit: -1,
};
const run = (...filings: unknown[]) => analyze({ filings });

test("reconciles source totals and all reported amounts in lakhs", () => {
  expect(report).toMatchObject({ rawCount: 19, uniqueIds: 18, usableYears: 8 });
  expect(events).toHaveLength(18);
  expect(
    years.map((y) => [
      y.fy,
      ...[y.revenueINR, y.profitINR].map((n) =>
        n === null ? null : n / 100000,
      ),
    ]),
  ).toEqual([
    ["2016-17", 18.4, -3.1],
    ["2017-18", 96.4, 4.1],
    ["2018-19", 214.7, 18.2],
    ["2019-20", 198.3, -22.6],
    ["2020-21", null, null],
    ["2021-22", 412.9, 29.8],
    ["2022-23", 638, 54],
    ["2023-24", 8.91, 0.77],
    ["2024-25", 1124.6, 102.3],
  ]);
});
test("normalizes dates before deduplication without modifying the source", () => {
  const copy = structuredClone(input);
  analyze(input);
  expect(input).toEqual(copy);
  expect(byCode("duplicate")[0]).toMatchObject({
    sourceIds: ["S1081"],
    sources: [
      { original: { filed: "29/10/2019" } },
      { original: { filed: "2019-10-29" } },
    ],
  });
  expect(events.filter((e) => e.data.id === "S1081")).toHaveLength(1);
});
test("conflicts are quarantined, including differences outside financial amounts", () => {
  for (const patch of [
    { profit: 0 },
    { filed: "2024-01-02" },
    { note: "Revised" },
  ]) {
    const r = run(account, { ...account, ...patch });
    expect(r.events).toHaveLength(0);
    expect(r.findings[0]).toMatchObject({
      code: "duplicate-conflict",
      severity: "error",
    });
    expect(r.findings[0]?.sources).toHaveLength(2);
  }
});
test("invalid duplicate cannot suppress a valid row", () => {
  const r = run({ ...account, unit: "?" }, account);
  expect(r.usableYears).toBe(1);
  expect(r.findings.map((f) => f.code)).toContain("duplicate-conflict");
});
test("loan evidence and event order are independent of FY", () => {
  expect(events.map((e) => e.data.filed)).toEqual(
    events.map((e) => e.data.filed).sort(),
  );
  expect(
    events.filter((e) => e.data.filed === "2020-12-02").map((e) => e.data.id),
  ).toEqual(["S1130", "S1131"]);
  for (const code of ["loan-chronology", "loan-unmatched"])
    expect(byCode(code)[0]?.sourceIds).toEqual(["S1190", "S1102"]);
  expect(byCode("loan-unmatched")[0]?.handling).toContain("unverified");
});
test("explicit revision wins regardless of input order", () => {
  const y = analyze({ filings: [...input.filings].reverse() }).years[5];
  expect(y?.selected?.data.id).toBe("S1171");
  expect(y?.accounts.map((a) => a.data.revenue)).toEqual([402.9, 412.9]);
  expect(byCode("revision")[0]?.sourceIds).toEqual(["S1166", "S1171"]);
});
test.each(["original", "Revised"])("ambiguous accounts %s", (note) => {
  const r = run({ ...account, note }, { ...account, id: "b", note });
  expect(r.years[0]).toMatchObject({ status: "ambiguous", revenueINR: null });
  expect(r.findings[0]?.code).toBe("ambiguous-year");
});
test("gap breaks growth and profit comparisons", () => {
  expect(years[4]?.status).toBe("missing");
  for (const i of [0, 4, 5])
    expect(years[i]).toMatchObject({
      revenueYoYPercent: null,
      profitTransition: null,
    });
  expect(years[6]?.revenueYoYPercent).toBeCloseTo((638 / 412.9 - 1) * 100);
  expect(report.story[4]).toContain("missing");
  expect(report.story[5]).toContain("S1171");
});
test("flags both movements, preserves original evidence and recalculates adjacent growth", () => {
  expect(byCode("extreme-movement").map((f) => f.sourceIds)).toEqual([
    ["S1204", "S1239"],
    ["S1239", "S1266"],
  ]);
  const scenario = hypotheticalCrores(years, "S1239")!;
  expect(scenario.years[7]).toMatchObject({
    status: "hypothetical",
    revenueINR: 89100000,
    profitINR: 7700000,
  });
  expect(scenario.years[8]?.revenueYoYPercent).toBeCloseTo(
    (1124.6 / 891 - 1) * 100,
  );
  expect(years[7]).toMatchObject({
    status: "reported",
    revenueINR: 891000,
    profitINR: 77000,
  });
  expect(hypotheticalCrores(years, "S1204")).toBeNull();
});
test("every dataset finding is traceable", () => {
  for (const f of findings) {
    expect(f.sourceIds.length).toBeGreaterThan(0);
    expect(f.severity && f.explanation && f.handling).toBeTruthy();
    for (const s of f.sources)
      expect(s.original).toEqual(input.filings[s.index]);
  }
});
test("zero denominators and transitions", () => {
  const r = run(
    account,
    { ...account, id: "b", financial_year: "2023-24", revenue: 0, profit: 1 },
    { ...account, id: "c", financial_year: "2024-25", profit: 0 },
  );
  expect(r.years[1]).toMatchObject({
    marginPercent: null,
    revenueYoYPercent: -100,
    profitTransition: "loss to profit",
  });
  expect(r.years[2]).toMatchObject({
    revenueYoYPercent: null,
    profitTransition: "profit to break-even",
  });
  expect(years[3]?.profitTransition).toBe("profit to loss");
});
test.each([
  "29/02/2023",
  "1900-02-29",
  "2024-04-31",
  "31/13/2020",
  "2024-1-01",
  "01-01-2024",
  "2024-01-01Z",
  "0000-01-01",
])("rejects %s", (s) => expect(normalizeDate(s)).toBeNull());
test("accepts leap day and interprets day first", () => {
  expect(normalizeDate("29/02/2000")).toBe("2000-02-29");
  expect(normalizeDate("02/03/2020")).toBe("2020-03-02");
});
test("exact monetary scaling and no unsafe fallback", () => {
  expect(toINR(0.29, "lakhs")).toBe(29000);
  expect(toINR(-0.01, "rupees")).toBe(-0.01);
  expect(toINR(1, "constructor")).toBeNull();
  for (const n of [Infinity, NaN, 1e99, 0.001])
    expect(toINR(n, "rupees")).toBeNull();
});
test("empty and malformed containers", () => {
  expect(run()).toMatchObject({
    events: [],
    findings: [],
    years: [],
    story: [],
  });
  for (const value of [undefined, null, [], { filings: 1 }])
    expect(analyze(value).findings[0]?.code).toBe("invalid-input");
});
test("isolates malformed rows", () => {
  const bad = [
    null,
    {},
    ...[
      { form: "Other" },
      { id: undefined },
      { id: " " },
      { filed: "31/04/2020" },
      { financial_year: "2020-22" },
      { unit: "USD" },
      { profit: NaN },
      { revenue: Infinity },
      { profit: undefined },
      { note: "x".repeat(100000) },
    ].map((p) => ({ ...account, id: "bad", ...p })),
  ];
  const r = run(...bad, account);
  expect(r.findings.filter((f) => f.code === "invalid-record")).toHaveLength(
    bad.length,
  );
  expect(r.events.map((e) => e.data.id)).toEqual(["a"]);
});
test("large duplicate groups retain evidence", () => {
  const r = analyze({ filings: Array(15000).fill(account) });
  expect(r.events).toHaveLength(1);
  expect(r.findings[0]?.sources).toHaveLength(15000);
});

test("profit-only extremes are flagged independently", () => {
  const r = run(account, {
    ...account,
    id: "b",
    financial_year: "2023-24",
    profit: -10,
  });
  expect(r.findings[0]?.explanation).toContain("absolute profit rose");
});
