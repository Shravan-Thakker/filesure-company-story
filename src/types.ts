import type { Filing } from "./validation";

export interface Source {
  index: number;
  original: unknown;
}
export type Event = Source & { data: Filing };
export type Account = Event & { data: Extract<Filing, { form: "Accounts" }> };
export interface Finding {
  code: string;
  severity: "info" | "warning" | "error";
  sourceIds: string[];
  sources: Source[];
  explanation: string;
  handling: string;
}

export function sourceId(raw: unknown) {
  return raw &&
    typeof raw === "object" &&
    "id" in raw &&
    typeof raw.id === "string" &&
    raw.id.trim()
    ? raw.id
    : undefined;
}

export function finding(
  code: string,
  severity: Finding["severity"],
  evidence: Source[],
  explanation: string,
  handling: string,
): Finding {
  const sources = evidence.map(({ index, original }) => ({ index, original }));
  const sourceIds = [
    ...new Set(sources.flatMap((s) => sourceId(s.original) ?? [])),
  ];
  return { code, severity, sources, sourceIds, explanation, handling };
}

export interface Year {
  fy: string;
  status: "reported" | "missing" | "ambiguous" | "hypothetical";
  accounts: Account[];
  selected: Account | null;
  revenueINR: number | null;
  profitINR: number | null;
  revenueYoYPercent: number | null;
  marginPercent: number | null;
  profitTransition: string | null;
}
