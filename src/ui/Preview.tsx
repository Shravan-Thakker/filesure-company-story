import { ArrowRight, Route } from "lucide-react";
import { milestones } from "../story";
import { date } from "./model";
import { compactINR } from "./currency";
import { Link, useReport } from "./shared";
export function Preview() {
  const { model, go } = useReport();
  const items = milestones(model.events, model.years);
  if (!items.length) return null;
  return (
    <section className="panel preview">
      <div className="row">
        <h2>
          <Route />
          Company journey
        </h2>
        <button className="link" onClick={() => go("Company Journey")}>
          Full journey <ArrowRight size={15} />
        </button>
      </div>
      <ol>
        {items.map(({ event, label }) => {
          const d = event.data;
          return (
            <li key={event.index}>
              <time dateTime={d.filed}>Filed {date(d.filed)}</time>
              <b>{label}</b>
              <small>
                {d.form === "Accounts"
                  ? "FY " +
                    d.financial_year +
                    " · " +
                    (label === "First reported profit"
                      ? compactINR(d.profitINR)
                      : compactINR(d.revenueINR) + " revenue")
                  : d.form === "Share allotment"
                    ? compactINR(d.raised_inr) + " raised"
                    : d.form === "Incorporation"
                      ? compactINR(d.capital_inr) + " capital"
                      : d.form === "Loan registered"
                        ? d.lender
                        : d.form === "Director joined"
                          ? d.name
                          : ""}
              </small>
              <Link s={event} />
            </li>
          );
        })}
      </ol>
    </section>
  );
}
