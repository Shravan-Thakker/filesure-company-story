import {
  finding,
  sourceId,
  type Event,
  type Finding,
  type Source,
} from "./types";
import { validate, type Filing } from "./validation";

// Parsed records contain only scalar fields and ordered string arrays.
function signature(data: Filing) {
  return JSON.stringify(data, Object.keys(data).sort());
}

export function deduplicate(rows: unknown[], issues: Finding[]) {
  const groups = new Map<string, { sources: Source[]; valid: Event[] }>();
  rows.forEach((original, index) => {
    const event = validate(original, index, issues);
    const id = sourceId(original);
    if (!id) return;
    const group = groups.get(id) ?? { sources: [], valid: [] };
    group.sources.push({ original, index });
    if (event) group.valid.push(event);
    groups.set(id, group);
  });
  const events: Event[] = [];
  for (const { sources, valid } of groups.values()) {
    const first = valid[0];
    const conflict = new Set(valid.map((e) => signature(e.data))).size > 1;
    if (sources.length > 1) {
      if (conflict || valid.length !== sources.length) {
        issues.push(
          finding(
            "duplicate-conflict",
            "error",
            sources,
            "The ID has inconsistent or invalid records.",
            conflict
              ? "Quarantine all conflicting versions."
              : "Retain at most one valid version.",
          ),
        );
      } else
        issues.push(
          finding(
            "duplicate",
            "info",
            sources,
            "Records match after normalization.",
            "Count once.",
          ),
        );
    }
    if (first && !conflict) events.push(first);
  }
  events.sort(
    (a, b) => a.data.filed.localeCompare(b.data.filed) || a.index - b.index,
  );
  return { events, uniqueIds: groups.size };
}
