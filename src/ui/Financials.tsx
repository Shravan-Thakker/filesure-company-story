import { useState } from "react";
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ReferenceLine,
  ResponsiveContainer,
} from "recharts";
import { Link, Page, useReport } from "./shared";
import { display, metrics, names, pct, type Metric } from "./model";
import type { Year } from "../index";
export function Financials({ initial }: { initial: Metric }) {
  const { model: m } = useReport();
  const [metric, set] = useState(initial);
  if (!m.years.length)
    return <p className="panel">No usable financial years.</p>;
  const unit = metric === "marginPercent" ? "%" : "₹ lakh";
  const flag = (y: Year) =>
    !y.selected
      ? y.status
      : m.statuses.get(y.selected.index) === "Revised"
        ? "Revised"
        : m.extreme.has(y.selected.index)
          ? "Review"
          : "";
  const affected = new Set(
    m.findings
      .filter((f) => f.code === "extreme-movement")
      .map((f) => f.sources.at(-1)?.index),
  );
  const chart = m.years.map((y) => ({
    ...y,
    value:
      y[metric] === null
        ? null
        : y[metric]! / (metric === "marginPercent" ? 1 : 100000),
  }));
  return (
    <>
      <section className="panel">
        <div className="row">
          <h2>Financial performance</h2>
          <div className="switch">
            {metrics.map((k) => (
              <button
                key={k}
                aria-pressed={metric === k}
                onClick={() => set(k)}
              >
                {names[k]}
              </button>
            ))}
          </div>
        </div>
        <p>
          {names[metric]} ({unit}) · Financial year
        </p>
        <ResponsiveContainer width="100%" height={310}>
          <LineChart data={chart} margin={{ top: 15, right: 25, bottom: 5 }}>
            <CartesianGrid vertical={false} stroke="#e2ebe6" />
            <XAxis
              dataKey="fy"
              tickFormatter={(v: string) => v.slice(2)}
              tickLine={false}
              axisLine={false}
              minTickGap={12}
            />
            <YAxis
              domain={[
                (min: number) => Math.min(0, min),
                (max: number) => Math.max(0, max) || 1,
              ]}
              tickLine={false}
              axisLine={false}
              tickFormatter={(v: number) =>
                v.toLocaleString("en", { notation: "compact" })
              }
            />
            <ReferenceLine y={0} stroke="#526b65" />
            <Tooltip
              filterNull={false}
              content={({ active, label }) => {
                const y = chart.find((y) => y.fy === label);
                return active && y ? (
                  <div className="tip">
                    FY {y.fy} · {flag(y)}
                    <br />
                    {names[metric]} ({unit}) <b>{display(y, metric)}</b>
                    <br />
                    {y.selected?.data.id}
                  </div>
                ) : null;
              }}
            />
            <Line
              type="linear"
              dataKey="value"
              stroke="#198675"
              strokeWidth={3}
              connectNulls={false}
              isAnimationActive={false}
              dot={({
                cx,
                cy,
                payload,
              }: {
                cx?: number;
                cy?: number;
                payload: Year;
              }) =>
                !payload.selected || payload[metric] === null ? (
                  <g key={payload.fy} />
                ) : (
                  <circle
                    data-fy={payload.fy}
                    key={payload.fy}
                    cx={cx}
                    cy={cy}
                    r={5}
                    stroke="white"
                    strokeWidth="2"
                    fill={
                      flag(payload) === "Review"
                        ? "#bd7207"
                        : flag(payload) === "Revised"
                          ? "#5466ad"
                          : "#198675"
                    }
                  />
                )
              }
            />
          </LineChart>
        </ResponsiveContainer>
        <small>
          <b className="warn">● Flagged comparison</b> ·{" "}
          <b style={{ color: "#5466ad" }}>● Revised</b> · Gaps indicate
          unavailable values
        </small>
      </section>
      <section className="panel">
        <h2>Financial history</h2>
        <p>Reported values · ₹ lakh · Select a filing to inspect it.</p>
        <Page
          items={m.years}
          render={(rows) => (
            <div
              className="scroll"
              tabIndex={0}
              role="region"
              aria-label="Financial history"
            >
              <table>
                <thead>
                  <tr>
                    {[
                      "FY",
                      "Revenue",
                      "Profit",
                      "Margin",
                      "Revenue YoY",
                      "Source",
                    ].map((s) => (
                      <th key={s}>{s}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {rows.map((y) => (
                    <tr key={y.fy}>
                      <th>
                        {y.fy} <small className="warn">{flag(y)}</small>
                      </th>
                      {metrics.map((k) => (
                        <td key={k} className={(y[k] ?? 0) < 0 ? "loss" : ""}>
                          {display(y, k)}
                        </td>
                      ))}
                      <td>
                        {pct(y.revenueYoYPercent)}
                        {y.selected &&
                          y.revenueYoYPercent !== null &&
                          affected.has(y.selected.index) && (
                            <small className="warn"> · Verify</small>
                          )}
                      </td>
                      <td>{y.selected ? <Link s={y.selected} /> : "—"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        />
      </section>
    </>
  );
}
