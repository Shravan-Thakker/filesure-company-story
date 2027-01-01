import { useState } from "react";
import { FileText } from "lucide-react";
import { Link, Page, useReport } from "./shared";
import { date, lakh } from "./model";
import type { Event } from "../index";
function Filter({
  label,
  values,
  value,
  set,
}: {
  label: string;
  values: string[];
  value: string;
  set: (s: string) => void;
}) {
  return (
    <label>
      {label}
      <select onChange={(e) => set(e.target.value)} value={value}>
        <option value="">All</option>
        {[...new Set(values)].sort().map((v) => (
          <option key={v}>{v}</option>
        ))}
      </select>
    </label>
  );
}
export function Filings() {
  const {
    model: { records },
  } = useReport();
  const [q, search] = useState(""),
    [form, setForm] = useState(""),
    [fy, setFY] = useState(""),
    [status, setStatus] = useState("");
  const filtered = records.filter(
    (r) =>
      (!form || r.form === form) &&
      (!fy || r.fy === fy) &&
      (!status ||
        (status === "Needs review" ? r.review : r.status === status)) &&
      [r.id, r.form, r.filed, r.fy, r.status]
        .join(" ")
        .toLowerCase()
        .includes(q.toLowerCase().trim()),
  );
  return (
    <section className="panel">
      <h2>Source filings</h2>
      <div className="filters">
        <label>
          Search
          <input
            type="search"
            placeholder="ID, date or form"
            value={q}
            onChange={(e) => search(e.target.value)}
          />
        </label>
        <Filter
          label="Filing type"
          values={records.map((r) => r.form)}
          value={form}
          set={setForm}
        />
        <Filter
          label="Financial year"
          values={records.map((r) => r.fy)}
          value={fy}
          set={setFY}
        />
        <Filter
          label="Status"
          values={["Needs review", ...records.map((r) => r.status)]}
          value={status}
          set={setStatus}
        />
      </div>
      <p aria-live="polite">
        {filtered.length} of {records.length} records · Source order
      </p>
      <Page
        key={JSON.stringify([q, form, fy, status])}
        items={filtered}
        render={(rows) => (
          <div
            className="scroll"
            role="region"
            tabIndex={0}
            aria-label="Filing results"
          >
            <table className="left">
              <thead>
                <tr>
                  {["Source", "Form", "Filed", "FY", "Treatment"].map((s) => (
                    <th key={s}>{s}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.index}>
                    <td>
                      <Link s={r} />
                    </td>
                    <td>{r.form}</td>
                    <td>{r.filed}</td>
                    <td>{r.fy}</td>
                    <td>
                      {r.status}{" "}
                      {r.review && <small className="warn">Needs review</small>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      />
    </section>
  );
}
function detail(e: Event) {
  const d = e.data;
  switch (d.form) {
    case "Accounts":
      return (
        "Revenue ₹" +
        lakh(d.revenueINR) +
        " lakh · Profit ₹" +
        lakh(d.profitINR) +
        " lakh"
      );
    case "Incorporation":
      return (
        d.directors.join(", ") +
        " · Capital ₹" +
        d.capital_inr.toLocaleString("en-IN")
      );
    case "Loan registered":
    case "Loan repaid":
      return (
        d.lender +
        " · ₹" +
        d.amount_inr.toLocaleString("en-IN") +
        " · Loan identity and settlement unverified."
      );
    case "Share allotment":
      return (
        d.shares + " shares · Raised ₹" + d.raised_inr.toLocaleString("en-IN")
      );
    case "Annual return":
      return d.shareholders + " shareholders";
    default:
      return d.name;
  }
}
export function Journey() {
  const { model: m } = useReport();
  const [year, set] = useState("");
  const events = m.events.filter((e) => e.data.filed.startsWith(year));
  return (
    <section className="panel">
      <div className="row">
        <h2>Company journey</h2>
        <Filter
          label="Filing year"
          values={m.events.map((e) => e.data.filed.slice(0, 4))}
          value={year}
          set={set}
        />
      </div>
      <p>Dates reflect filings. FY identifies the reporting period.</p>
      <Page
        key={year}
        items={events}
        render={(rows) => (
          <div className="timeline">
            {rows.map((e) => (
              <details key={e.index}>
                <summary>
                  <FileText size={17} />
                  <time>{date(e.data.filed)}</time>
                  <b>{e.data.form}</b>{" "}
                  {e.data.financial_year && "FY " + e.data.financial_year}{" "}
                  {m.statuses.get(e.index) !== "Original" &&
                    m.statuses.get(e.index)}
                </summary>
                <p>{detail(e)}</p>
                <Link s={e} />
              </details>
            ))}
          </div>
        )}
      />
    </section>
  );
}
