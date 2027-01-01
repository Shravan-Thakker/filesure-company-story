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

// Select milestones by financial year, then present them by filing date.
export function milestones(events: import("./types").Event[], years: Year[]) {
  const chosen = new Map<number, string>();
  const add = (
    event: import("./types").Event | undefined | null,
    label: string,
  ) => {
    if (event && !chosen.has(event.index)) chosen.set(event.index, label);
  };
  add(
    events.find((e) => e.data.form === "Incorporation"),
    "Incorporated",
  );
  add(
    years.find((y) => y.profitINR !== null && y.profitINR > 0)?.selected,
    "First reported profit",
  );
  add(
    events.find((e) => e.data.form === "Share allotment"),
    "Shares allotted",
  );
  add(
    years.find((y) => y.selected && y.accounts.length > 1)?.selected,
    "Accounts revised",
  );
  add(years.filter((y) => y.selected).at(-1)?.selected, "Latest accounts");
  if (chosen.size < 4)
    add(years.find((y) => y.selected)?.selected, "First accounts");
  if (chosen.size < 4)
    add(
      events.find((e) => e.data.form === "Loan registered"),
      "Loan registered",
    );
  if (chosen.size < 4)
    add(
      events.find((e) => e.data.form === "Director joined"),
      "Director joined",
    );
  return events
    .filter((e) => chosen.has(e.index))
    .map((event) => ({ event, label: chosen.get(event.index)! }));
}
