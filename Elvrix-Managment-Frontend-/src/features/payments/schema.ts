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
export const row = z.object({
  id: z.string(),
  kind: z.enum(["income", "expense", "payout"]),
  amount: z.coerce.number().finite(),
  day: z.string(),
  note: z.string().nullable(),
  user_id: z.string().nullable(),
});
export function fromRow(r: z.infer<typeof row>): Entry {
  return {
    id: r.id,
    kind: r.kind,
    amount: Math.round(r.amount * 100),
    note: r.note ?? "",
    day: r.day,
    who: r.user_id ?? "",
  };
}
