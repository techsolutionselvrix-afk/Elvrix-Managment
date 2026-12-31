"use client";
import Link from "next/link";
import { useFounder } from "@/lib/records";
import { rupees } from "@/lib/format";
import { QueryState } from "@/components/ui/query-state";
export function Balance({ ledger = false }: { ledger?: boolean }) {
  const q = useFounder();
  if (!q.data || q.error) return <QueryState queries={[q]} />;
  const { data: d } = q;
  return (
    <div className="panel stack bg-linear-to-br from-blue/15 to-transparent">
      <h2>Company balance</h2>
      <Link
        className="text-cyan text-4xl font-display font-semibold"
        href={ledger ? "#ledger" : "/founder/payments"}
      >
        {rupees(d.company_balance)}
      </Link>
      {(
        [
          ["Company income", d.company_income],
          ["Company expenses", d.company_expense],
          ["Paid to people", d.paid_to_people],
        ] as const
      ).map(([label, value]) => (
        <div
          key={label}
          className="flex flex-wrap justify-between gap-2 border-t border-raised pt-3"
        >
          <span className="subtle">{label}</span>
          <span>{rupees(value)}</span>
        </div>
      ))}
    </div>
  );
}
