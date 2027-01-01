import type { Source } from "../types";
import { compactINR } from "./currency";
import { titles, type Model } from "./model";

export function summarize(m: Model) {
  const { first, latest, years, review } = m;
  const start = first?.revenueINR,
    end = latest?.revenueINR;
  // A rejected earlier account cannot silently become a different starting year.
  const incomplete =
    first !== years[0] ||
    m.records.some(
      (r) =>
        r.form === "Accounts" &&
        r.status === "Excluded" &&
        (!first || r.fy <= first.fy || r.fy === "—"),
    );
  const ratio =
    !incomplete &&
    first !== latest &&
    start != null &&
    start > 0 &&
    end != null &&
    end > 0
      ? end / start
      : null;
  const multiple =
    ratio === null
      ? null
      : ratio < 0.01
        ? "<0.01×"
        : ratio.toLocaleString("en-IN", { maximumFractionDigits: 2 }) + "×";
  const headline = latest
    ? "FY " +
      latest.fy +
      " revenue: " +
      compactINR(latest.revenueINR).replace(" ", "\u00a0")
    : "No usable annual accounts";
  const profit = latest?.profitINR;
  const result =
    profit == null
      ? ""
      : profit === 0
        ? "The company broke even."
        : "The company reported a " +
          (profit < 0 ? "loss" : "profit") +
          " of " +
          compactINR(Math.abs(profit)) +
          ".";
  const positives: { text: string; sources: Source[] }[] = [];
  const turnaround = years.findIndex(
    (y, i) =>
      y.profitTransition === "loss to profit" &&
      !m.extreme.has(y.selected!.index) &&
      !m.extreme.has(years[i - 1]!.selected!.index),
  );
  if (turnaround > 0) {
    const a = years[turnaround - 1]!,
      b = years[turnaround]!;
    positives.push({
      text:
        "A " +
        compactINR(Math.abs(a.profitINR!)) +
        " loss in FY " +
        a.fy +
        " became a " +
        compactINR(b.profitINR) +
        " profit in FY " +
        b.fy +
        ".",
      sources: [a.selected!, b.selected!],
    });
  }
  const allotment = m.events.find(
    (e) => e.data.form === "Share allotment" && e.data.raised_inr > 0,
  );
  if (allotment?.data.form === "Share allotment")
    positives.push({
      text:
        "Raised " +
        compactINR(allotment.data.raised_inr) +
        " through a share allotment in " +
        allotment.data.filed.slice(0, 4) +
        ".",
      sources: [allotment],
    });
  const solid = m.profitable
    .filter((y) => !m.extreme.has(y.selected!.index))
    .at(-1);
  if (solid && solid !== years[turnaround])
    positives.push({
      text:
        "Reported a profit of " +
        compactINR(solid.profitINR) +
        " in FY " +
        solid.fy +
        ".",
      sources: [solid.selected!],
    });
  const concerns = [] as typeof positives;
  const seen = new Set<string>();
  for (const issue of review) {
    if (seen.has(issue.code)) continue;
    seen.add(issue.code);
    const text =
      issue.code === "loan-chronology"
        ? "Repayment was filed before registration. The loan match is uncertain."
        : issue.code === "missing-year"
          ? "No accounts for FY " +
            years.find((y) => y.status === "missing")?.fy +
            "."
          : issue.code === "extreme-movement"
            ? issue.explanation
            : issue.code === "loan-unmatched"
              ? "The repayment cannot be matched to a specific loan."
              : (titles[issue.code] ?? issue.explanation);
    if (
      issue.code === "loan-unmatched" &&
      review.some((f) => f.code === "loan-chronology")
    )
      continue;
    concerns.push({ text, sources: issue.sources.slice(0, 2) });
  }
  return { headline, result, multiple, positives, concerns };
}
