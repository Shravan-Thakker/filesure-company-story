import { useState } from "react";
import { hypotheticalCrores, type Finding } from "../index";
import { Link, Page, useReport, originalText } from "./shared";
import { titles, disposition, lakh, pct } from "./model";

function Scenario() {
  const { model: m } = useReport();
  const candidates = m.years.filter(
    (y) => y.selected?.data.unit === "lakhs" && m.extreme.has(y.selected.index),
  );
  const [id, set] = useState("");
  if (!candidates.length) return null;
  const scenario = id ? hypotheticalCrores(m.years, id) : null;
  return (
    <section className="panel scenario">
      <h2>Hypothetical unit check</h2>
      <p>
        Test crores instead of lakhs for one filing in a flagged comparison.
        This does not change reported analytics.
      </p>
      <label>
        Filing to test
        <select value={id} onChange={(e) => set(e.target.value)}>
          <option value="">Reported only</option>
          {candidates.map((y) => (
            <option key={y.fy} value={y.selected!.data.id}>
              FY {y.fy} · {y.selected!.data.id}
            </option>
          ))}
        </select>
      </label>
      {id && !scenario && <p>These amounts exceed the supported range.</p>}
      {scenario &&
        scenario.years.map((y, i) =>
          y.status === "hypothetical" ? (
            <div key={i}>
              <h3>
                FY {y.fy} · <Link s={y.selected!} />
              </h3>
              <p>
                Reported · Revenue ₹{lakh(m.years[i]!.revenueINR)} lakh · Profit
                ₹{lakh(m.years[i]!.profitINR)} lakh
              </p>
              <p className="warn">
                Hypothetical · Revenue ₹{lakh(y.revenueINR)} lakh · Profit ₹
                {lakh(y.profitINR)} lakh · YoY {pct(y.revenueYoYPercent)}
              </p>
              {scenario.years[i + 1] && (
                <p>
                  Hypothetical next-year revenue growth{" "}
                  {pct(scenario.years[i + 1]!.revenueYoYPercent)}
                </p>
              )}
            </div>
          ) : null,
        )}
    </section>
  );
}
function Issue({ f }: { f: Finding }) {
  const { model: m } = useReport();
  const accounts =
    f.code === "revision"
      ? m.years.find((y) =>
          y.accounts.some((a) => a.index === f.sources[0]?.index),
        )?.accounts
      : null;
  return (
    <details>
      <summary>
        <span className={"badge " + f.severity}>{f.severity}</span>
        <b>{titles[f.code] ?? f.code}</b>
        <small>{disposition(f)}</small>
      </summary>
      <p>{f.explanation}</p>
      <p>
        <b>Handling</b> · {f.handling}
      </p>
      {accounts?.map((a) => (
        <p key={a.index}>
          <b>{m.statuses.get(a.index)}</b> · {a.data.id} · Revenue ₹
          {lakh(a.data.revenueINR)} lakh · Profit ₹{lakh(a.data.profitINR)} lakh
        </p>
      ))}
      <Page
        items={f.sources}
        size={5}
        render={(sources) => (
          <div className="sources">
            {sources.map((s) => (
              <div key={s.index}>
                <Link s={s} /> · Row {s.index + 1}
                <pre>
                  {originalText(s.original).length > 2000
                    ? "Large record. Select the source ID to view the full JSON."
                    : originalText(s.original)}
                </pre>
              </div>
            ))}
          </div>
        )}
      />
    </details>
  );
}
export function Quality() {
  const { model: m } = useReport();
  const [filter, set] = useState("All");
  const items = m.findings.filter(
    (f) => filter === "All" || disposition(f) === filter,
  );
  return (
    <>
      <section className="panel">
        <h2>Data quality inspector</h2>
        <p>
          {m.findings.length} findings · {m.review.length} need review. Expand a
          finding to inspect evidence and handling.
        </p>
        <details className="methods">
          <summary>How filings are processed</summary>
          <p>
            Dates in YYYY-MM-DD and DD/MM/YYYY are checked against the calendar
            and converted to YYYY-MM-DD before matching IDs. Identical filings
            count once. Conflicting valid versions are withheld.
          </p>
          <p>
            Rupees are kept in INR. Lakhs are multiplied by 1,00,000 and crores
            by 1,00,00,000. Unknown units are excluded. A unique explicit
            revision replaces the original in totals only.
          </p>
          <p>
            The journey follows filing dates. Financials follow financial years.
            Missing years stay blank and break growth comparisons. A zero base
            has no growth rate.
          </p>
          <p>
            Amber marks both endpoints when absolute revenue or profit falls at
            least 90% or rises tenfold. Reported figures remain unchanged.
            Matching lender and amount cannot establish settlement.
          </p>
          <p>
            The navigation badge counts findings needing review. Resolutions,
            observations and these routine processing steps are excluded.
          </p>
        </details>
        <div className="switch">
          {["All", "Needs review", "Resolved", "Observation"].map((s) => (
            <button key={s} aria-pressed={s === filter} onClick={() => set(s)}>
              {s}
            </button>
          ))}
        </div>
        <Page
          key={filter}
          items={items}
          render={(rows) =>
            rows.map((f) => (
              <Issue
                key={f.code + "-" + f.explanation + "-" + f.sources[0]?.index}
                f={f}
              />
            ))
          }
        />
      </section>
      <Scenario />
    </>
  );
}
