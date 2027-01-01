import { finding, type Event, type Finding, type Year } from "./types";

export function detect(events: Event[], years: Year[], issues: Finding[]) {
  const loans = new Map<string, Event[]>();
  for (const e of events) {
    const d = e.data;
    if (d.form !== "Loan registered" && d.form !== "Loan repaid") continue;
    const key = JSON.stringify([d.lender, d.amount_inr]);
    const group = loans.get(key) ?? [];
    group.push(e);
    loans.set(key, group);
  }
  for (const group of loans.values()) {
    const repayment = group.find((e) => e.data.form === "Loan repaid");
    if (!repayment) continue;
    issues.push(
      finding(
        "loan-unmatched",
        "warning",
        group,
        "Lender and amount cannot establish loan identity without a loan identifier.",
        "Keep filings separate. Settlement is unverified.",
      ),
    );
    const registration = group.find((e) => e.data.form === "Loan registered");
    if (registration && repayment.data.filed < registration.data.filed)
      issues.push(
        finding(
          "loan-chronology",
          "warning",
          [repayment, registration],
          "Repayment filing precedes the earliest candidate registration filing.",
          "Preserve both filing dates and verify the underlying loan documents.",
        ),
      );
  }
  years.forEach((y, i) => {
    if (!y.selected) return;
    if (y.revenueINR === 0)
      issues.push(
        finding(
          "zero-revenue",
          "warning",
          [y.selected],
          "Revenue is zero.",
          "Withhold margin and next year’s revenue growth.",
        ),
      );
    const prev = years[i - 1];
    if (!prev?.selected) return;
    const pair = [prev.selected, y.selected];
    if (y.profitTransition)
      issues.push(
        finding(
          "profit-transition",
          "info",
          pair,
          y.fy + " changed from " + y.profitTransition + ".",
          "Describe the transition without percentage profit growth.",
        ),
      );
    const changes: string[] = [];
    for (const field of ["revenueINR", "profitINR"] as const) {
      const before = prev[field];
      const after = y[field];
      if (!before || after === null) continue;
      const ratio = Math.abs(after / before);
      if (ratio <= 0.1 || ratio >= 10) {
        const metric = field === "revenueINR" ? "absolute revenue" : "absolute profit";
        changes.push(metric + (ratio <= 0.1 ? " fell at least 90%" : " rose at least tenfold"));
      }
    }
    if (changes.length)
      issues.push(
        finding(
          "extreme-movement",
          "warning",
          pair,
          "In FY " + y.fy + ", " + changes.join(" and ") + ".",
          "Check the units of revenue and profit. Preserve both reported figures.",
        ),
      );
  });
}
