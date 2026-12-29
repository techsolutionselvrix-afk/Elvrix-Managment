"use client";
import { useState } from "react";
import Link from "next/link";
import { useWorkspace, uid } from "@/lib/workspace";
import {
  Button,
  Input,
  DatePicker,
  Select,
  DataTable,
  EmptyState,
  Dialog,
} from "@/components/ui";
import { Tabs, values } from "@/components/shared";
import { formatDate, rupees } from "@/lib/format";
const kinds = ["Company income", "Company expenses", "Paid to people"];
export function Balance() {
  const { data } = useWorkspace();
  const [income, expenses, paid] = kinds.map((kind) =>
    data.entries.reduce((sum, x) => sum + (x.kind === kind ? x.amount : 0), 0),
  );
  return (
    <div className="panel stack relative overflow-hidden">
      <div className="absolute inset-0 bg-linear-to-br from-blue/15 to-transparent pointer-events-none" />
      <h2>Company balance</h2>
      <Link
        href="/founder/payments"
        className="font-display text-4xl sm:text-5xl font-semibold text-cyan"
      >
        {rupees((income - expenses - paid) / 100)}
      </Link>
      <div className="grid gap-3">
        {[income, expenses, paid].map((amount, i) => (
          <div
            key={i}
            className="flex flex-wrap justify-between gap-2 border-t border-raised pt-3"
          >
            <span className="subtle">{kinds[i]}</span>
            {rupees(amount / 100)}
          </div>
        ))}
      </div>
    </div>
  );
}
export function Received() {
  const { data, me } = useWorkspace();
  const [open, set] = useState(false);
  const rows = data.entries
    .filter((x) => x.who === me.id)
    .sort((a, b) => b.day.localeCompare(a.day));
  return (
    <>
      <button
        className="panel stack w-full text-left hover:border-cyan"
        onClick={() => set(true)}
      >
        <span className="subtle">My amount received →</span>
        <span className="text-3xl font-display font-semibold">
          {rupees(rows.reduce((n, x) => n + x.amount, 0) / 100)}
        </span>
      </button>
      <Dialog title="Payment history" open={open} onClose={() => set(false)}>
        {!rows.length && <EmptyState title="No payments yet" />}
        {rows.map((r) => (
          <div key={r.id} className="border-t border-raised py-3">
            {formatDate(r.day)} · {rupees(r.amount / 100)}
            <p className="subtle">{r.note}</p>
          </div>
        ))}
      </Dialog>
    </>
  );
}
export function Payments() {
  const { data, patch, people, name, today } = useWorkspace();
  const [kind, set] = useState(kinds[0]);
  const [month, filter] = useState(today.slice(0, 7));
  const [edit, select] = useState("");
  const [error, report] = useState("");
  const current = data.entries.find((x) => x.id === edit);
  const rows = data.entries
    .filter((x) => x.kind === kind && x.day.startsWith(month))
    .sort((a, b) => b.day.localeCompare(a.day));
  const paid = kind === kinds[2];
  return (
    <>
      <div className="pair">
        <Balance />
        <form
          key={kind + edit}
          className="panel stack"
          onSubmit={(e) => {
            const f = values(e);
            if (
              !/^\d{1,10}(\.\d{1,2})?$/.test(f.amount) ||
              Number(f.amount) <= 0
            )
              return report("amount");
            if (!paid && !f.note) return report("note");
            const entry = {
              id: edit || uid(),
              kind,
              amount: Math.round(Number(f.amount) * 100),
              day: f.day,
              note: f.note,
              who: f.who || "",
            };
            patch({
              entries: edit
                ? data.entries.map((x) => (x.id === edit ? entry : x))
                : [entry, ...data.entries],
            });
            filter(f.day.slice(0, 7));
            report("");
            select("");
            e.currentTarget.reset();
          }}
        >
          <h2>
            {edit ? "Correct" : "Add"} · {kind}
          </h2>
          {kind === kinds[1] && (
            <p className="text-waiting">
              Do not add salaries here. Use Paid to people.
            </p>
          )}
          {paid && (
            <Select
              label="Person"
              name="who"
              required
              defaultValue={current?.who}
            >
              {people.map((p) => (
                <option value={p.id} key={p.id}>
                  {name(p.id)}
                </option>
              ))}
            </Select>
          )}
          <div className="grid gap-3 sm:grid-cols-2">
            <Input
              label="Amount (₹)"
              required
              inputMode="decimal"
              name="amount"
              defaultValue={current && current.amount / 100}
              error={
                error === "amount"
                  ? "Enter a positive amount with up to 2 decimals."
                  : ""
              }
            />
            <DatePicker
              label="Date"
              required
              max={today}
              defaultValue={current?.day || today}
              name="day"
            />
          </div>
          <Input
            label="Note"
            name="note"
            required={!paid}
            defaultValue={current?.note}
            error={error === "note" ? "Enter a note." : ""}
          />
          <Button type="submit">Save entry</Button>
          {edit && (
            <Button variant="secondary" onClick={() => select("")}>
              Cancel
            </Button>
          )}
        </form>
      </div>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <Tabs
          options={kinds}
          value={kind}
          change={(v) => {
            set(v);
            select("");
            report("");
          }}
        />
        <Input
          label="Month"
          type="month"
          value={month}
          onChange={(e) => filter(e.target.value)}
        />
      </div>
      <div className="panel">
        {rows.length ? (
          <DataTable
            rows={rows}
            rowKey={(x) => x.id}
            columns={[
              { label: "Date", render: (x) => formatDate(x.day) },
              {
                label: "Details",
                render: (x) => (
                  <span>
                    {x.who && name(x.who)} {x.note}
                  </span>
                ),
              },
              { label: "Amount", render: (x) => rupees(x.amount / 100) },
              {
                label: "Action",
                render: (x) => (
                  <Button
                    variant="secondary"
                    onClick={() => {
                      select(x.id);
                      window.scrollTo(0, 0);
                    }}
                  >
                    Correct
                  </Button>
                ),
              },
            ]}
          />
        ) : (
          <EmptyState title="No entries for this month" />
        )}
      </div>
    </>
  );
}
