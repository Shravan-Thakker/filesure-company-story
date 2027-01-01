import type { Year } from "./types";
export function story(years: Year[]) {
  return years.map((y) => {
    const prefix = "FY " + y.fy + " — ";
    if (!y.selected) return prefix + "Accounts " + y.status + ".";
    const growth = y.revenueYoYPercent;
    return (
      prefix +
      "Revenue INR " +
      y.revenueINR +
      ", profit INR " +
      y.profitINR +
      (growth === null
        ? ". YoY revenue growth unavailable."
        : ". YoY revenue growth " + growth.toFixed(2) + "%.") +
      (y.profitTransition ? " " + y.profitTransition + "." : "") +
      " [" +
      y.selected.data.id +
      "]"
    );
  });
}
