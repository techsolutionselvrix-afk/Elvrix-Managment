import { z } from "zod";
export type Kind = "income" | "expense" | "payout";
export type Entry = {
  id: string;
  kind: Kind;
  who: string;
  amount: number;
  note: string;
  day: string;
};
export const labels = {
  income: "Company income",
  expense: "Company expenses",
  payout: "Paid to people",
};
export const amountRule = z
  .string()
  .trim()
  .regex(/^\d{1,10}(\.\d{1,2})?$/)
  .transform((v) => Math.round(Number(v) * 100))
  .refine((n) => n > 0);
export type Recipient = {
  id: string;
  full_name: string;
  team_id: string;
  role: string;
  group_name: string | null;
  is_active: boolean;
};
const cash = z.coerce.number().finite();
export const stored = z.object({
  id: z.string(),
  amount: cash,
  note: z.string().nullable(),
});
export const payout = stored.extend({
  user_id: z.string(),
  paid_on: z.string(),
});
export const transaction = stored.extend({
  happened_on: z.string(),
  kind: z.enum(["income", "expense"]),
});
export function fromRow(
  row: z.infer<typeof payout> | z.infer<typeof transaction>,
): Entry {
  return {
    id: row.id,
    amount: Math.round(row.amount * 100),
    note: row.note ?? "",
    ...("user_id" in row
      ? { kind: "payout", day: row.paid_on, who: row.user_id }
      : { kind: row.kind, day: row.happened_on, who: "" }),
  };
}
