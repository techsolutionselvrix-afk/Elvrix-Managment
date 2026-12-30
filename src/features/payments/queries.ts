"use client";
import { useInfiniteQuery } from "@tanstack/react-query";
import { z } from "zod";
import { api, ApiFailure } from "@/lib/api";
import { refresh } from "@/lib/records";
import { fromRow, row, type Entry, type Kind } from "./schema";
export const keys = [
  "payouts",
  "transactions",
  "founder-dashboard",
  "my-dashboard",
];
const page = z.object({
  items: row.array(),
  next_offset: z.number().nullable(),
});
async function readRows(kind: Kind, month: string, offset: number, who?: string) {
  // A member reads their own payouts; the founder reads the ledger.
  const data = page.parse(
    who
      ? await api("/v1/me/payouts", { query: { offset } }).then((d) => ({
          ...(d as { next_offset: number | null }),
          items: (d as { items: Record<string, unknown>[] }).items.map((i) => ({
            ...i,
            kind: "payout",
            day: i.paid_on,
            user_id: who,
          })),
        }))
      : await api("/v1/payments", { query: { kind, month, offset } }),
  );
  return { rows: data.items.map(fromRow), next: data.next_offset ?? undefined };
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

export async function write(action: "add" | "edit" | "delete", entry: Entry) {
  if (action === "delete")
    return api("/v1/payments/" + entry.kind + "/" + entry.id, { method: "DELETE" });
  const body = {
    id: action === "add" ? entry.id : undefined,
    kind: entry.kind,
    amount: (entry.amount / 100).toFixed(2),
    day: entry.day,
    note: entry.note || null,
    user_id: entry.kind === "payout" ? entry.who : null,
  };
  try {
    await (action === "add"
      ? api("/v1/payments", { method: "POST", body })
      : api("/v1/payments/" + entry.kind + "/" + entry.id, { method: "PATCH", body }));
  } catch (e) {
    if (e instanceof ApiFailure && e.code === "DUPLICATE_ENTRY")
      throw new Error("DUPLICATE_ENTRY");
    throw e;
  }
}
