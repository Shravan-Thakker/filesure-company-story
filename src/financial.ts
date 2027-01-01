import { fiscalYear } from "./date";
import { toINR } from "./money";
import {
  finding,
  type Account,
  type Event,
  type Finding,
  type Year,
} from "./types";

function metrics(rows: Year[]) {
  const sign = (n: number) =>
    n < 0 ? "loss" : n > 0 ? "profit" : "break-even";
  return rows.map((row, i) => {
    const candidate = rows[i - 1];
    const prior =
      candidate && fiscalYear(Number(candidate.fy.slice(0, 4)) + 1) === row.fy
        ? candidate
        : undefined;
    const revenue = row.revenueINR;
    const profit = row.profitINR;
    const previous = prior?.profitINR;
    return {
      ...row,
      revenueYoYPercent:
        revenue !== null && prior?.revenueINR
          ? (revenue / prior.revenueINR - 1) * 100
          : null,
      marginPercent:
        revenue && profit !== null ? (profit / revenue) * 100 : null,
      profitTransition:
        profit !== null && previous != null && sign(previous) !== sign(profit)
          ? sign(previous) + " to " + sign(profit)
          : null,
    };
  });
}

export function annual(events: Event[], issues: Finding[]) {
  const groups = new Map<string, Account[]>();
  for (const e of events) {
    if (e.data.form !== "Accounts") continue;
    const fy = e.data.financial_year;
    const accounts = groups.get(fy) ?? [];
    accounts.push({ ...e, data: e.data });
    groups.set(fy, accounts);
  }
  const keys = [...groups.keys()].sort();
  const rows: Year[] = [];
  let last: Account[] = [];
  for (const fy of keys) {
    const accounts = groups.get(fy)!;
    const prior = rows.at(-1);
    const blank = {
      revenueINR: null,
      profitINR: null,
      marginPercent: null,
      revenueYoYPercent: null,
      profitTransition: null,
    };
    if (prior) {
      for (
        let y = Number(prior.fy.slice(0, 4)) + 1;
        y < Number(fy.slice(0, 4));
        y++
      ) {
        const gap = fiscalYear(y);
        rows.push({
          ...blank,
          fy: gap,
          status: "missing",
          accounts: [],
          selected: null,
        });
        issues.push(
          finding(
            "missing-year",
            "warning",
            [last[0]!, accounts[0]!],
            "No usable accounts for FY " + gap + " between these filings.",
            "Leave values and growth across the gap null.",
          ),
        );
      }
    }
    const revised = accounts.filter(
      (a) => a.data.note?.trim().toLowerCase() === "revised",
    );
    const selected =
      accounts.length === 1
        ? accounts[0]!
        : revised.length === 1
          ? revised[0]!
          : null;
    if (!selected)
      issues.push(
        finding(
          "ambiguous-year",
          "error",
          accounts,
          "Multiple accounts without a unique revision.",
          "Withhold annual figures pending review.",
        ),
      );
    else if (accounts.length > 1)
      issues.push(
        finding(
          "revision",
          "info",
          accounts,
          selected.data.id + " is explicitly revised.",
          "Use only this revision and retain all versions.",
        ),
      );
    rows.push({
      ...blank,
      fy,
      accounts,
      selected,
      status: selected ? "reported" : "ambiguous",
      revenueINR: selected?.data.revenueINR ?? null,
      profitINR: selected?.data.profitINR ?? null,
    });
    last = accounts;
  }
  return metrics(rows);
}

export function hypotheticalCrores(years: Year[], id: string) {
  const target = years.find((y) => y.selected?.data.id === id);
  const source = target?.selected;
  if (!source || source.data.unit !== "lakhs") return null;
  const revenueINR = toINR(source.data.revenue, "crores");
  const profitINR = toINR(source.data.profit, "crores");
  if (revenueINR === null || profitINR === null) return null;
  return {
    assumption: finding(
      "hypothetical",
      "info",
      [source],
      "Assume crores for both reported lakh figures.",
      "Recalculate this scenario separately. Reported amounts remain unchanged.",
    ),
    years: metrics(
      years.map((y) =>
        y === target
          ? { ...y, status: "hypothetical", revenueINR, profitINR }
          : y,
      ),
    ),
  };
}
