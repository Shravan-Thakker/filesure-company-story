import { z } from "zod";
import { detect } from "./anomalies";
import { deduplicate } from "./deduplication";
import { annual } from "./financial";
import { story } from "./story";
import { finding, type Finding } from "./types";
export { hypotheticalCrores } from "./financial";
export type * from "./types";

export function analyze(input: unknown) {
  const findings: Finding[] = [];
  const parsed = z.object({ filings: z.array(z.unknown()) }).safeParse(input);
  if (!parsed.success)
    findings.push(
      finding(
        "invalid-input",
        "error",
        [{ index: -1, original: input }],
        "Expected an object with a filings array.",
        "Return no records.",
      ),
    );
  const rows = parsed.data?.filings ?? [];
  const { events, uniqueIds } = deduplicate(rows, findings);
  const years = annual(events, findings);
  detect(events, years, findings);
  return {
    rawCount: rows.length,
    uniqueIds,
    events,
    years,
    findings,
    story: story(years),
    usableYears: years.filter((y) => y.selected).length,
  };
}

export function analyzeJson(text: string) {
  let input: unknown;
  try {
    input = JSON.parse(text);
  } catch {
    const report = analyze({ filings: [] });
    report.findings.push(
      finding(
        "invalid-json",
        "error",
        [{ index: -1, original: text }],
        "Input is not valid JSON.",
        "Return no records until the JSON syntax is corrected.",
      ),
    );
    return report;
  }
  return analyze(input);
}
