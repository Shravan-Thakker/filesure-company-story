import { Decimal } from "decimal.js";

const factors = new Map([
  ["rupees", 1],
  ["lakhs", 100000],
  ["crores", 10000000],
]);

export function toINR(value: number, unit: string): number | null {
  const factor = factors.get(unit);
  if (!factor || !Number.isFinite(value)) return null;
  const amount = new Decimal(value).times(factor);
  const result = amount.toNumber();
  return amount.dp() <= 2 &&
    amount.times(100).abs().lte(Number.MAX_SAFE_INTEGER) &&
    amount.eq(result)
    ? result
    : null;
}
