import { z } from "zod";
import { fiscalYear, normalizeDate } from "./date";
import { toINR } from "./money";
import { finding, type Event, type Finding } from "./types";

const label = z
  .string()
  .max(4096)
  .refine((s) => !!s.trim(), "Blank text");
const fy = z
  .string()
  .regex(/^[1-9]\d{3}-\d{2}$/)
  .refine((s) => fiscalYear(Number(s.slice(0, 4))) === s, "Invalid FY");
const base = {
  id: label,
  note: label.optional(),
  filed: z
    .string()
    .transform(normalizeDate)
    .pipe(z.string("Invalid filing date")),
  financial_year: z.null().optional(),
};
const count = z.int().nonnegative();
const amount = z
  .number()
  .nonnegative()
  .refine((n) => toINR(n, "rupees") !== null, "Invalid INR");
const loan = { lender: label, amount_inr: amount };
const schema = z
  .discriminatedUnion("form", [
    z.strictObject({
      ...base,
      form: z.literal("Accounts"),
      financial_year: fy,
      revenue: z.number(),
      profit: z.number(),
      unit: z.enum(["rupees", "lakhs", "crores"]),
    }),
    z.strictObject({
      ...base,
      form: z.literal("Annual return"),
      financial_year: fy,
      shareholders: count,
    }),
    z.strictObject({
      ...base,
      form: z.literal("Incorporation"),
      directors: z.array(label),
      capital_inr: amount,
    }),
    z.strictObject({
      ...base,
      form: z.literal("Share allotment"),
      shares: count,
      raised_inr: amount,
    }),
    z.strictObject({
      ...base,
      form: z.enum(["Loan registered", "Loan repaid"]),
      ...loan,
    }),
    z.strictObject({
      ...base,
      form: z.enum(["Director joined", "Director left"]),
      name: label,
    }),
  ])
  .transform((row, ctx) => {
    if (row.form !== "Accounts") return row;
    const revenueINR = toINR(row.revenue, row.unit);
    const profitINR = toINR(row.profit, row.unit);
    if (revenueINR === null || profitINR === null) {
      ctx.addIssue({
        code: "custom",
        message: "Unsafe INR amount or fractional paise",
      });
      return z.NEVER;
    }
    return { ...row, revenueINR, profitINR };
  });
export type Filing = z.infer<typeof schema>;

export function validate(
  original: unknown,
  index: number,
  issues: Finding[],
): Event | null {
  const result = schema.safeParse(original);
  if (result.success) return { original, index, data: result.data };
  const reason = result.error.issues
    .map((i) => i.path.join(".") + " " + i.message)
    .join(", ");
  issues.push(
    finding(
      "invalid-record",
      "error",
      [{ original, index }],
      reason,
      "Exclude this row and preserve its source.",
    ),
  );
  return null;
}
