import { Decimal } from "decimal.js";

export function exactINR(value: number | null) {
  if (value === null || !Number.isFinite(value)) return "—";
  return value.toLocaleString("en-IN", {
    style: "currency",
    currency: "INR",
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  });
}

export function compactINR(value: number | null) {
  if (value === null || !Number.isFinite(value)) return "—";
  const magnitude = Math.abs(value);
  if (magnitude < 100000) return exactINR(value);
  const crore = magnitude >= 10000000;
  const scaled = new Decimal(magnitude)
    .div(crore ? 10000000 : 100000)
    .toFixed(2);
  return (
    (value < 0 ? "−" : "") +
    "₹" +
    Number(scaled).toLocaleString("en-IN", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }) +
    (crore ? " Cr" : " lakh")
  );
}

// Keep paise in detailed lakh tables, even when two decimals would lose them.
export function lakh(value: number | null) {
  if (value === null) return "—";
  const amount = new Decimal(value).div(100000);
  const [whole, part] = amount
    .abs()
    .toFixed(Math.max(2, amount.dp()))
    .split(".");
  return (
    (value < 0 ? "-" : "") + Number(whole).toLocaleString("en-IN") + "." + part
  );
}
