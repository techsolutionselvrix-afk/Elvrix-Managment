"use client";
import { useState } from "react";
import { Input, DatePicker, Button } from "@/components/ui";
import { values } from "@/components/shared";
import { uid, useWorkspace } from "@/lib/workspace";
import { useSave } from "@/lib/records";
import { Problem } from "@/components/ui/query-state";
import { PersonPicker } from "./person-picker";
import {
  amountRule,
  labels,
  type Kind,
  type Entry,
  type Recipient,
} from "./schema";
import { write, keys } from "./queries";
export function MoneyForm({
  kind,
  people,
  edit,
  finish,
}: {
  kind: Kind;
  people: Recipient[];
  edit?: Entry;
  finish: (month?: string) => void;
}) {
  const { today } = useWorkspace();
  const { save, busy, problem, report } = useSave();
  const [id, setId] = useState(() => edit?.id || uid());
  const paid = kind === "payout";
  return (
    <form
      key={id}
      className="panel stack"
      onSubmit={(e) => {
        const f = values(e);
        const amount = amountRule.safeParse(f.amount);
        if (!amount.success)
          return report("Enter a positive amount with up to 2 decimals.");
        if (!f.day || f.day > today)
          return report("The date cannot be in the future.");
        if (!paid && !f.note) return report("Enter a note.");
        const row = {
          id,
          kind,
          amount: amount.data,
          day: f.day,
          note: f.note,
          who: f.who || "",
        };
        void save(
          () => write(edit ? "edit" : "add", row),
          keys,
          edit ? "Entry corrected." : "Entry saved.",
          () => {
            setId(uid());
            finish(row.day.slice(0, 7));
          },
        );
      }}
    >
      <h2>
        {edit ? "Correct" : "Add"} · {labels[kind]}
      </h2>
      {kind === "expense" && (
        <p className="text-waiting">
          Do not add salaries here. Use Paid to people.
        </p>
      )}
      <fieldset disabled={busy} className="stack">
        {paid && <PersonPicker people={people} initial={edit?.who} />}
        <Input
          label="Amount (₹)"
          name="amount"
          inputMode="decimal"
          required
          defaultValue={edit && edit.amount / 100}
        />
        <DatePicker
          label="Date"
          name="day"
          required
          max={today}
          defaultValue={edit?.day || today}
        />
        <Input
          label="Note"
          name="note"
          defaultValue={edit?.note}
          required={!paid}
          help={paid ? "Optional" : undefined}
        />
        <Problem message={problem} />
        <Button type="submit" loading={busy}>
          Save entry
        </Button>
        {edit && (
          <Button variant="secondary" onClick={() => finish()}>
            Cancel
          </Button>
        )}
      </fieldset>
    </form>
  );
}
