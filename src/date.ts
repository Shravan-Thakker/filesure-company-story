export function normalizeDate(value: string): string | null {
  if (value.length !== 10) return null;
  const iso = value.replace(/^(\d{2})\/(\d{2})\/(\d{4})$/, "$3-$2-$1");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso) || iso.startsWith("0000")) return null;
  const date = new Date(iso + "T00:00:00Z");
  return Number.isFinite(date.valueOf()) && date.toISOString().startsWith(iso)
    ? iso
    : null;
}

export function fiscalYear(start: number) {
  return String(start) + "-" + String((start + 1) % 100).padStart(2, "0");
}
