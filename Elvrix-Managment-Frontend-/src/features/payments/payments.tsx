"use client";
import { useState } from "react";
import { useWorkspace } from "@/lib/workspace";
import { usePeople, useGroups, useFounder, useMember } from "@/lib/records";
import { Button, Input, EmptyState, Dialog } from "@/components/ui";
import { QueryState } from "@/components/ui/query-state";
import { Tabs } from "@/components/shared";
import { formatDate, rupees } from "@/lib/format";
import { Balance } from "./balance";
import { MoneyForm } from "./money-form";
import { MoneyList } from "./money-list";
import { labels, type Kind, type Entry } from "./schema";
import { useRows } from "./queries";
export { Balance };
function History({ id }: { id: string }) {
  const q = useRows("payout", "", id);
  if (!q.rows || q.error) return <QueryState queries={[q]} />;
  return (
    <>
      {!q.rows.length && <EmptyState title="No payments yet" />}
      {q.rows.map((r) => (
        <div key={r.id} className="border-t border-raised py-3">
          {formatDate(r.day)} · {rupees(r.amount / 100)}
          <p className="subtle">{r.note}</p>
        </div>
      ))}
      {q.hasNextPage && (
        <Button
          loading={q.isFetchingNextPage}
          onClick={() => q.fetchNextPage()}
        >
          Load more
        </Button>
      )}
    </>
  );
}
export function Received() {
  const { me, founder } = useWorkspace();
  const [open, set] = useState(false);
  const a = useFounder(founder),
    b = useMember(!founder);
  const total = founder ? a.data?.my_received : b.data?.received;
  if (total === undefined || (founder ? a.error : b.error))
    return <QueryState queries={[founder ? a : b]} />;
  return (
    <>
      <button
        className="panel stack w-full text-left hover:border-cyan"
        onClick={() => set(true)}
      >
        <span className="subtle">
          {founder ? "My amount received" : "Amount received"} →
        </span>
        <span className="text-3xl font-display font-semibold">
          {rupees(total)}
        </span>
      </button>
      <Dialog title="Payment history" open={open} onClose={() => set(false)}>
        {open && <History id={me.id} />}
      </Dialog>
    </>
  );
}
export function Payments() {
  const { today } = useWorkspace();
  const people = usePeople(),
    groups = useGroups();
  const [kind, set] = useState<Kind>("income");
  const [month, filter] = useState(today.slice(0, 7));
  const [edit, select] = useState<Entry>();
  if (!people.data || !groups.data || people.error || groups.error)
    return <QueryState queries={[people, groups]} />;
  const recipients = people.data
    .map((p) => ({
      ...p,
      group_name: groups.data.find((g) => g.id === p.group_id)?.name ?? null,
    }))
    .sort((a, b) => Number(b.is_active) - Number(a.is_active));
  return (
    <>
      <Tabs
        options={Object.values(labels)}
        value={labels[kind]}
        change={(label) => {
          const k = (Object.keys(labels) as Kind[]).find(
            (x) => labels[x] === label,
          );
          if (k) set(k);
          select(undefined);
        }}
      />
      <div className="pair">
        <Balance ledger />
        <MoneyForm
          key={kind + (edit?.id ?? "")}
          people={recipients}
          kind={kind}
          edit={edit}
          finish={(m) => {
            if (m) filter(m);
            select(undefined);
          }}
        />
      </div>
      <div id="ledger" className="panel stack">
        <Input
          label="Month"
          type="month"
          value={month}
          onChange={(e) => filter(e.target.value)}
        />
        <MoneyList
          key={kind + month}
          month={month}
          kind={kind}
          people={recipients}
          edit={(x) => {
            select(x);
            window.scrollTo(0, 0);
          }}
          removed={(id) => {
            if (id === edit?.id) select(undefined);
          }}
        />
      </div>
    </>
  );
}
