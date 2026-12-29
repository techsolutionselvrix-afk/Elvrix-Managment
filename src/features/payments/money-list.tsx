"use client";
import { useState } from "react";
import { Button, EmptyState, ConfirmDialog, DataTable } from "@/components/ui";
import { QueryState, Problem } from "@/components/ui/query-state";
import { rupees, formatDate } from "@/lib/format";
import { useSave } from "@/lib/records";
import { useRows, write, keys } from "./queries";
import type { Kind, Entry, Recipient } from "./schema";
export function MoneyList({
  kind,
  month,
  people,
  edit,
  removed,
}: {
  kind: Kind;
  month: string;
  people: Recipient[];
  edit: (row: Entry) => void;
  removed: (id: string) => void;
}) {
  const q = useRows(kind, month);
  const [remove, ask] = useState<Entry>();
  const { save, busy, problem, report } = useSave();
  const name = (id: string) =>
    people.find((p) => p.id === id)?.full_name || "Unknown";
  if (q.error || !q.rows) return <QueryState queries={[q]} />;
  if (!q.rows.length)
    return (
      <EmptyState title="No entries for this month">
        Choose another month or add an entry.
      </EmptyState>
    );
  return (
    <>
      <DataTable
        rows={q.rows}
        rowKey={(x) => x.id}
        columns={[
          { label: "Date", render: (x) => formatDate(x.day) },
          {
            label: "Details",
            render: (x) => (
              <div className="min-w-0">
                {x.who && <strong>{name(x.who)}</strong>}
                <p>{x.note}</p>
              </div>
            ),
          },
          { label: "Amount", render: (x) => rupees(x.amount / 100) },
          {
            label: "Actions",
            render: (x) => (
              <div className="flex gap-2 flex-wrap">
                <Button variant="secondary" onClick={() => edit(x)}>
                  Correct
                </Button>
                <Button
                  variant="danger"
                  onClick={() => {
                    report("");
                    ask(x);
                  }}
                >
                  Delete
                </Button>
              </div>
            ),
          },
        ]}
      />
      {q.hasNextPage && (
        <Button
          loading={q.isFetchingNextPage}
          onClick={() => q.fetchNextPage()}
        >
          Load more
        </Button>
      )}
      <ConfirmDialog
        title="Delete entry?"
        action="Delete"
        busy={busy}
        open={!!remove}
        onClose={() => ask(undefined)}
        onConfirm={() => {
          if (remove)
            void save(
              () => write("delete", remove),
              keys,
              "Entry deleted.",
              () => {
                removed(remove.id);
                ask(undefined);
              },
            );
        }}
      >
        {remove && (
          <p>
            Delete {rupees(remove.amount / 100)} ·{" "}
            {remove.who ? name(remove.who) : remove.note}?
          </p>
        )}
        <Problem message={problem} />
      </ConfirmDialog>
    </>
  );
}
