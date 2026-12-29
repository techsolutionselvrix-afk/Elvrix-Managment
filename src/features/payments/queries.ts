"use client";
import { useInfiniteQuery } from "@tanstack/react-query";
import { browser } from "@/lib/supabase/browser";
import { refresh } from "@/lib/records";
import { fromRow, payout, transaction, type Entry, type Kind } from "./schema";
export const keys = [
  "payouts",
  "transactions",
  "founder-dashboard",
  "my-dashboard",
];
const size = 20;
async function readRows(
  kind: Kind,
  month: string,
  offset: number,
  who?: string,
) {
  const payment = kind === "payout";
  const column = payment ? "paid_on" : "happened_on";
  let query = browser()
    .from(payment ? "payouts" : "company_transactions")
    .select("*", { count: "exact" });
  if (who) query = query.eq("user_id", who);
  if (!payment) query = query.eq("kind", kind);
  if (month) {
    const [year, m] = month.split("-").map(Number);
    const next = new Date(Date.UTC(year, m, 1)).toISOString().slice(0, 10);
    query = query.gte(column, month + "-01").lt(column, next);
  }
  const { data, error, count } = await query
    .order(column, { ascending: false })
    .order("created_at", { ascending: false })
    .order("id", { ascending: false })
    .range(offset, offset + size - 1);
  if (error) throw error;
  const rows = (
    payment ? payout.array().parse(data) : transaction.array().parse(data)
  ).map(fromRow);
  return {
    rows,
    next: offset + size < (count ?? 0) ? offset + size : undefined,
  };
}
export function useRows(kind: Kind, month: string, who?: string) {
  const queryKey = who
    ? ["payouts", who]
    : kind === "payout"
      ? ["payouts", "all", month]
      : ["transactions", kind, month];
  const q = useInfiniteQuery({
    ...refresh,
    refetchInterval: who ? 60000 : 30000,
    queryKey,
    initialPageParam: 0,
    queryFn: ({ pageParam }) => readRows(kind, month, pageParam, who),
    getNextPageParam: (last) => last.next,
  });
  const rows = q.data?.pages.flatMap((p) => p.rows);
  return { ...q, rows };
}

export async function write(action: "add" | "edit" | "delete", row: Entry) {
  const table = browser().from(
    row.kind === "payout" ? "payouts" : "company_transactions",
  );
  const common = { amount: row.amount / 100, note: row.note || null };
  const values =
    row.kind === "payout"
      ? { ...common, user_id: row.who, paid_on: row.day }
      : { ...common, kind: row.kind, happened_on: row.day };
  const query =
    action === "delete"
      ? table.delete().eq("id", row.id)
      : action === "edit"
        ? table.update(values).eq("id", row.id)
        : table.insert({ id: row.id, ...values });
  const { error } = await query.select("id").single();
  if (error) {
    if (action === "add" && error.code === "23505") {
      const previous = await browser()
        .from(row.kind === "payout" ? "payouts" : "company_transactions")
        .select("*")
        .eq("id", row.id)
        .single();
      if (!previous.error) {
        const saved = fromRow(
          row.kind === "payout"
            ? payout.parse(previous.data)
            : transaction.parse(previous.data),
        );
        if (
          saved.amount === row.amount &&
          saved.day === row.day &&
          saved.note === row.note &&
          saved.kind === row.kind &&
          saved.who === row.who
        )
          return;
      }
      throw new Error("DUPLICATE_ENTRY");
    }
    throw error;
  }
}
