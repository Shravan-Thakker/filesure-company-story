import { lakh } from "./currency";
export { lakh } from "./currency";
import { analyze, type Finding, type Year } from "../index";
import { sourceId } from "../types";

export const fmt = (n: number, d = 2) =>
  n.toLocaleString("en-IN", {
    maximumFractionDigits: d,
    minimumFractionDigits: d,
  });
export const pct = (n: number | null) => (n === null ? "—" : fmt(n) + "%");
const calendar = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  month: "short",
  year: "numeric",
  timeZone: "UTC",
});
export const date = (iso: string) =>
  calendar.format(new Date(iso + "T00:00:00Z"));
export const metrics = ["revenueINR", "profitINR", "marginPercent"] as const;
export type Metric = (typeof metrics)[number];
export const names = {
  revenueINR: "Revenue",
  profitINR: "Profit",
  marginPercent: "Profit margin",
};
export const display = (y: Year, m: Metric) =>
  m === "marginPercent" ? pct(y[m]) : lakh(y[m]);
export const disposition = (f: Finding) =>
  ["duplicate", "revision"].includes(f.code)
    ? "Resolved"
    : f.severity === "info"
      ? "Observation"
      : "Needs review";
export const titles: Record<string, string> = {
  duplicate: "Duplicate filing",
  revision: "Revised accounts",
  "missing-year": "Missing accounts",
  "loan-unmatched": "Loan identity uncertain",
  "loan-chronology": "Repayment filed before registration",
  "profit-transition": "Profit sign change",
  "extreme-movement": "Unusual financial movement",
  "invalid-record": "Invalid record",
  "duplicate-conflict": "Conflicting filing ID",
  "ambiguous-year": "Ambiguous accounts",
};
export function prepare(input: unknown) {
  const result = analyze(input);
  const error = result.findings.find((f) => f.code === "invalid-input");
  if (error) throw new Error(error.explanation);
  const { company, filings } = input as {
    company?: unknown;
    filings: unknown[];
  };
  const { years, events, findings } = result;
  const usable = years.filter((y) => y.selected);
  const first = usable[0],
    latest = usable.at(-1);
  const profitable = usable.filter((y) => y.profitINR! > 0);
  const incorporation = events.find((e) => e.data.form === "Incorporation");
  const review = findings.filter((f) => disposition(f) === "Needs review");
  const flagged = new Set<number>(),
    extreme = new Set<number>();
  for (const f of review)
    for (const s of f.sources) {
      if (f.code !== "missing-year") flagged.add(s.index);
      if (f.code === "extreme-movement") extreme.add(s.index);
    }
  const accepted = new Map(events.map((e) => [e.index, e]));
  const duplicates = new Set(
    findings
      .filter((f) => f.code === "duplicate")
      .flatMap((f) => f.sources.slice(1).map((s) => s.index)),
  );
  const statuses = new Map<number, string>();
  for (const y of years)
    for (const a of y.accounts)
      statuses.set(
        a.index,
        !y.selected
          ? "Excluded from totals"
          : a.index !== y.selected.index
            ? "Original · superseded"
            : a.data.note?.trim().toLowerCase() === "revised"
              ? "Revised"
              : "Original",
      );
  const records = filings.map((original, index) => {
    const e = accepted.get(index);
    const raw = (original ?? {}) as Record<string, unknown>;
    const label = (v: unknown) => (typeof v === "string" && v.trim() ? v : "—");
    const status = e
      ? (statuses.get(index) ?? "Original")
      : duplicates.has(index)
        ? "Duplicate · excluded"
        : "Excluded";
    return {
      index,
      original,
      id: sourceId(original) ?? "Row " + (index + 1),
      form: label(raw.form),
      fy: label(raw.financial_year),
      filed: e ? date(e.data.filed) : label(raw.filed),
      status,
      review: flagged.has(index),
    };
  });
  return {
    ...result,
    records,
    company:
      typeof company === "string" && company.trim()
        ? company
        : "Unnamed company",
    first,
    latest,
    profitable,
    incorporation,
    review,
    extreme,
    statuses,
  };
}
export type Model = ReturnType<typeof prepare>;
export function parseUpload(text: string) {
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    throw new Error(
      "Invalid JSON. Check for missing brackets, quotes or trailing commas.",
    );
  }
  return prepare(data);
}
