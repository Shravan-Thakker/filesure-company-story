import { summarize } from "./summary";
import { compactINR, exactINR } from "./currency";
import { Preview } from "./Preview";
import {
  Timer,
  TrendingUp,
  TriangleAlert,
  CheckCircle2,
  ArrowRight,
  Fingerprint,
  ChartNoAxesCombined,
  Wallet,
  Percent,
} from "lucide-react";
import { Link, useReport } from "./shared";
import { metrics, names, pct, type Metric } from "./model";
import { Skyline } from "./Skyline";

function Spark({ metric }: { metric: Metric }) {
  const { model: m } = useReport();
  const points = m.years.map((y) => y[metric]);
  const hi = Math.max(0, ...points.map((v) => v ?? 0)),
    lo = Math.min(0, ...points.map((v) => v ?? 0));
  const x = (i: number) => 4 + (i * 114) / Math.max(1, points.length - 1);
  const y = (v: number) => 42 - ((v - lo) * 36) / (hi - lo || 1);
  const path = points
    .map((v, i) =>
      v === null ? "" : (points[i - 1] == null ? "M" : "L") + x(i) + " " + y(v),
    )
    .join(" ");
  return (
    <svg aria-hidden="true" className="spark" viewBox="0 0 122 48">
      <path d={"M4 " + y(0) + "h114"} stroke="#ceded9" strokeDasharray="3 3" />
      <path
        stroke="#198675"
        fill="none"
        strokeWidth="2.4"
        strokeLinejoin="round"
        strokeLinecap="round"
        d={path}
      />
      {points.map((v, i) => {
        const a = m.years[i]?.selected;
        if (v === null || !a) return null;
        const flagged = m.extreme.has(a.index);
        return (
          <circle
            key={i}
            cx={x(i)}
            cy={y(v)}
            r={flagged ? 3.7 : 2.7}
            stroke="white"
            strokeWidth="1"
            fill={flagged ? "#c77608" : "#198675"}
          />
        );
      })}
    </svg>
  );
}
export function Overview() {
  const { model: m, go } = useReport();
  const { latest: l, first: f, profitable, usableYears: n, years, review } = m;
  const { headline, result, multiple, positives, concerns } = summarize(m);
  const prior = l ? years[years.indexOf(l) - 1] : undefined;
  const affected =
    l?.selected &&
    (m.extreme.has(l.selected.index) ||
      (prior?.selected && m.extreme.has(prior.selected.index)));
  const facts = [
    [
      "Accounts coverage",
      n,
      years.length,
      "Financial years with usable accounts",
    ],
    [
      "Profitable years",
      profitable.length,
      n,
      "Reported years with positive profit",
    ],
    [
      "Unique filing IDs",
      m.uniqueIds,
      m.rawCount,
      "Distinct IDs across all source rows",
    ],
  ] as const;
  return (
    <>
      <section className="hero">
        <Skyline />
        <div className="copy">
          <div className="eyebrow">
            <Timer size={17} />
            60-second summary
          </div>
          <h2 title={l ? exactINR(l.revenueINR) : undefined}>{headline}</h2>
          {l && f ? (
            <>
              <p title={exactINR(l.profitINR)}>
                {result}{" "}
                {f !== l && (
                  <>
                    Revenue was{" "}
                    <Link s={f.selected!}>
                      <span title={exactINR(f.revenueINR)}>
                        {compactINR(f.revenueINR)}
                      </span>
                    </Link>{" "}
                    in FY {f.fy}.
                  </>
                )}
              </p>
              <div className="highlights">
                {multiple && (
                  <div>
                    <b>{multiple}</b>latest / first revenue
                  </div>
                )}
                <div>
                  <b>
                    {profitable.length} of {n}
                  </b>
                  profitable years
                </div>
                <div>
                  <b>
                    {n} of {years.length}
                  </b>
                  years covered
                </div>
              </div>
            </>
          ) : (
            <p>Explore available filings or upload annual accounts.</p>
          )}
          {m.extreme.size > 0 && (
            <button className="link caution" onClick={() => go("Data Quality")}>
              <TriangleAlert size={16} /> Verify units before interpreting the
              reported swings.
            </button>
          )}
          <button onClick={() => go(l ? "Financials" : "Filings")}>
            {l ? "Explore financials" : "View filings"} <ArrowRight size={16} />
          </button>
        </div>
      </section>
      {l && (
        <>
          <div className="row heading">
            <h2>Financial snapshot</h2>
            <Link s={l.selected!}>
              FY {l.fy} · {l.selected!.data.id}
            </Link>
          </div>
          <div className="trio">
            {metrics.map((metric, i) => {
              const Icon = [ChartNoAxesCombined, Wallet, Percent][i]!;
              return (
                <button
                  className="panel kpi"
                  title={
                    metric === "marginPercent"
                      ? pct(l[metric])
                      : exactINR(l[metric])
                  }
                  key={metric}
                  onClick={() => go("Financials:" + metric)}
                >
                  <span>
                    <Icon size={17} />
                    {names[metric]}
                  </span>
                  <strong
                    className={
                      l[metric] !== null && l[metric]! < 0 ? "loss" : ""
                    }
                  >
                    {metric === "marginPercent"
                      ? pct(l[metric])
                      : compactINR(l[metric])}
                  </strong>
                  <small className={affected ? "warn" : ""}>
                    {!affected &&
                    metric === "revenueINR" &&
                    l.revenueYoYPercent !== null ? (
                      pct(l.revenueYoYPercent) + " YoY"
                    ) : prior?.selected ? (
                      <>
                        Prior FY ·{" "}
                        {metric === "marginPercent"
                          ? pct(prior[metric])
                          : compactINR(prior[metric])}
                        {affected ? " · Verify" : ""}
                      </>
                    ) : (
                      "FY " + l.fy
                    )}
                  </small>
                  <Spark metric={metric} />
                </button>
              );
            })}
          </div>
          <div className="history-note">
            FY {f?.fy} – {l.fy} · Gaps indicate unavailable values{" "}
            {m.extreme.size > 0 && (
              <span className="warn">
                ● Amber points belong to flagged comparisons
              </span>
            )}
          </div>
        </>
      )}
      <div className="duo">
        <section className="panel">
          <h2>
            <TrendingUp />
            Positive signals
          </h2>
          {positives.map((item) => (
            <p key={item.text}>
              <CheckCircle2 />
              <span>
                {item.text}{" "}
                {item.sources.map((s) => (
                  <Link key={s.index} s={s} />
                ))}
              </span>
            </p>
          ))}
          {!positives.length && "No unflagged positive milestones available."}
        </section>
        <section className="panel attention">
          <h2>
            <TriangleAlert />
            Needs attention{" "}
            <button className="link" onClick={() => go("Data Quality")}>
              View all ({review.length}) <ArrowRight size={14} />
            </button>
          </h2>
          {concerns.slice(0, 3).map((i) => (
            <p key={i.text}>
              <TriangleAlert />
              <span>
                {i.text}{" "}
                {i.sources.map((s) => (
                  <Link key={s.index} s={s} />
                ))}
              </span>
            </p>
          ))}
          {!review.length && "No outstanding findings."}
        </section>
      </div>
      <Preview />
      <section className="panel fingerprint">
        <h2>
          <Fingerprint />
          Company fingerprint
        </h2>
        <div className="trio">
          {facts.map(([label, v, total, detail], i) => (
            <button
              key={label}
              onClick={() => go(i === 2 ? "Filings" : "Financials")}
            >
              <span>{label}</span>
              <strong>
                {v} / {total}
              </strong>
              <progress value={v} max={total || 1} />
              <small>{detail}</small>
            </button>
          ))}
        </div>
      </section>
    </>
  );
}
