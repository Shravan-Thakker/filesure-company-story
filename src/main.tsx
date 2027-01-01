import { useState, useRef, lazy, Suspense } from "react";
import { createRoot } from "react-dom/client";
import {
  Layers,
  Upload,
  RotateCcw,
  Box,
  CalendarDays,
  Files,
  LayoutDashboard,
  ChartColumn,
  Route,
  ShieldCheck,
  FolderOpen,
  Database,
} from "lucide-react";
import "@fontsource-variable/inter";
import "./style.css";
import input from "../filings.json";
import { Context, Drawer, Link } from "./ui/shared";
import { Overview } from "./ui/Overview";
import { Journey, Filings } from "./ui/Records";
import { Quality } from "./ui/Quality";
import { prepare, date, type Model, type Metric } from "./ui/model";
const Financials = lazy(() =>
  import("./ui/Financials").then((m) => ({ default: m.Financials })),
);
const sample = prepare(input);
const tabs = [
  ["Overview", LayoutDashboard],
  ["Financials", ChartColumn],
  ["Company Journey", Route],
  ["Data Quality", ShieldCheck],
  ["Filings", FolderOpen],
] as const;
function App() {
  const [model, set] = useState(sample);
  const [index, open] = useState<number | null>(null);
  const [tab, select] = useState("Overview");
  const [loading, busy] = useState(false),
    [error, fail] = useState("");
  const file = useRef<HTMLInputElement>(null),
    worker = useRef<Worker | null>(null);
  const active = tab.split(":")[0];
  function go(key: string) {
    select(key);
    const nav = document.getElementById("nav-anchor")!;
    if (window.scrollY > nav.offsetTop) window.scrollTo(0, nav.offsetTop);
  }
  function reset(next = sample) {
    worker.current?.terminate();
    busy(false);
    fail("");
    set(next);
    open(null);
    select("Overview");
  }
  function upload(blob: File) {
    if (blob.size > 20 * 1024 * 1024) {
      fail("File exceeds 20 MiB. Upload a smaller JSON file.");
      return;
    }
    busy(true);
    fail("");
    const w = new Worker(new URL("./ui/upload.worker.ts", import.meta.url), {
      type: "module",
    });
    worker.current = w;
    function stop(message: string) {
      w.terminate();
      busy(false);
      fail(message);
    }
    w.onerror = () =>
      stop("Cannot process this file. Check its format or reduce its size.");
    w.onmessage = ({ data }: { data: { model: Model; error?: string } }) =>
      data.error ? stop(data.error) : reset(data.model);
    w.postMessage(blob);
  }
  const inc = model.incorporation;
  const invalid = model.findings.filter(
    (f) => f.code === "invalid-record",
  ).length;
  return (
    <Context.Provider value={{ model, open, go }}>
      <header>
        <div className="wrap row">
          <div className="brand">
            <Layers />
            FileSure <span>Company Lens</span>
          </div>
          <div className="actions">
            {model === sample && !loading ? (
              <small>
                <Database size={14} />
                Sample data
              </small>
            ) : (
              <button onClick={() => reset()}>
                <RotateCcw size={15} />
                {loading ? "Cancel" : "Reset to sample"}
              </button>
            )}
            <input
              hidden
              ref={file}
              type="file"
              accept=".json,application/json"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) upload(f);
                e.target.value = "";
              }}
            />
            <button
              className="primary"
              disabled={loading}
              onClick={() => file.current?.click()}
            >
              <Upload size={16} />
              Upload JSON
            </button>
          </div>
        </div>
      </header>
      <main className="wrap">
        {loading && <p role="status">Reading and validating filings…</p>}
        {error && <p role="alert">{error} Current report unchanged.</p>}
        <div className="profile">
          <div className="logo">
            <Box size={32} />
          </div>
          <div>
            <h1>{model.company}</h1>
            <div className="meta">
              {inc && (
                <Link s={inc}>
                  <CalendarDays size={15} />
                  Incorporated {date(inc.data.filed)}
                </Link>
              )}
              <button onClick={() => go("Filings")}>
                <Files size={15} />
                {model.uniqueIds} unique filing IDs
              </button>
              {model === sample && (
                <small className="sample-note">
                  Fictional company and figures
                </small>
              )}
            </div>
          </div>
        </div>
        <div id="nav-anchor" />
        <nav id="nav" aria-label="Company sections">
          {tabs.map(([name, Icon]) => (
            <button
              key={name}
              aria-current={active === name ? "page" : undefined}
              onClick={() => go(name)}
            >
              <Icon size={17} />
              {name}
              {name === "Data Quality" && model.review.length > 0 && (
                <span title="Findings needing review">
                  {model.review.length}
                  <span className="sr-only"> findings needing review</span>
                </span>
              )}
            </button>
          ))}
        </nav>
        {invalid > 0 && (
          <p role="alert">
            {invalid} invalid records excluded.{" "}
            <button className="link" onClick={() => go("Data Quality")}>
              Inspect findings
            </button>
          </p>
        )}
        <div className="content" key={tab}>
          {!model.rawCount ? (
            <p className="panel">
              No filings found. Upload JSON with a non-empty filings array or
              reset to sample data.
            </p>
          ) : active === "Overview" ? (
            <Overview />
          ) : active === "Financials" ? (
            <Suspense fallback={<p role="status">Loading financials…</p>}>
              <Financials
                initial={(tab.split(":")[1] ?? "revenueINR") as Metric}
              />
            </Suspense>
          ) : active === "Data Quality" ? (
            <Quality />
          ) : active === "Company Journey" ? (
            <Journey />
          ) : (
            <Filings />
          )}
        </div>
        <footer>
          {model === sample
            ? input.note
            : "Uploaded data · Processed locally in this browser."}{" "}
          · INR amounts rounded for display
        </footer>
      </main>
      {index !== null && <Drawer index={index} close={() => open(null)} />}
    </Context.Provider>
  );
}
createRoot(document.getElementById("root")!).render(<App />);
