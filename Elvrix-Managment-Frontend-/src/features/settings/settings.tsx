"use client";
import { useState } from "react";
import { Button, Input, DatePicker, ConfirmDialog } from "@/components/ui";
import { values } from "@/components/shared";
import { Problem, QueryState } from "@/components/ui/query-state";
import {
  useSettings,
  useHolidays,
  useSave,
  attendanceKeys,
} from "@/lib/records";
import { formatDate } from "@/lib/format";
import { fields, schedule, holiday, type Hours } from "./queries";
const refresh = ["settings", "holidays", "clock", ...attendanceKeys];
export function Settings() {
  const q = useSettings();
  return (
    <div className="pair items-start">
      {!q.data || q.error ? (
        <QueryState queries={[q]} />
      ) : (
        <Schedule initial={q.data} />
      )}
      <Holidays />
    </div>
  );
}
function Schedule({
  initial,
}: {
  initial: Hours & { working_days: number[]; idea_cycle_days: number };
}) {
  const keys = Object.keys(fields) as (keyof Hours)[];
  const [hours, set] = useState(
    () =>
      Object.fromEntries(keys.map((k) => [k, initial[k].slice(0, 5)])) as Hours,
  );
  const [days, choose] = useState(initial.working_days);
  const { busy, save, problem, report } = useSave();
  return (
    <form
      className="stack panel"
      onSubmit={(e) => {
        const f = values(e);
        if (!(
          hours.site_open <= hours.checkin_start &&
          hours.checkin_start < hours.checkin_end &&
          hours.checkin_end < hours.finalize_at &&
          hours.finalize_at <= hours.site_close
        ))
          return report(
            "Keep attendance and deadline in order within opening hours.",
          );
        if (!days.length) return report("Choose at least one working day.");
        void save(
          () => schedule(hours, days, Number(f.cycle)),
          refresh,
          "Schedule saved.",
        );
      }}
    >
      <h2>Site hours · IST</h2>
      <fieldset disabled={busy} className="stack">
        <div className="grid gap-4 sm:grid-cols-2">
          {keys.map((k) => (
            <Input
              key={k}
              type="time"
              required
              label={fields[k]}
              value={hours[k]}
              onChange={(e) => set({ ...hours, [k]: e.target.value })}
            />
          ))}
          <Input
            label="Idea cycle in days"
            name="cycle"
            type="number"
            min="1"
            max="365"
            required
            defaultValue={initial.idea_cycle_days}
          />
        </div>
        <p className="text-waiting">
          Members will be logged out at {hours.site_close} IST from today.
        </p>
        <h3>Working days</h3>
        <div className="flex gap-2 flex-wrap">
          {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((label, i) => (
            <Button
              key={label}
              aria-pressed={days.includes(i + 1)}
              variant={days.includes(i + 1) ? "primary" : "secondary"}
              onClick={() =>
                choose(
                  days.includes(i + 1)
                    ? days.filter((d) => d !== i + 1)
                    : [...days, i + 1],
                )
              }
            >
              {label}
            </Button>
          ))}
        </div>
        <Problem message={problem} />
        <Button type="submit" loading={busy}>
          Save schedule
        </Button>
      </fieldset>
    </form>
  );
}
function Holidays() {
  const q = useHolidays();
  const { busy, save, problem, report } = useSave();
  const [remove, ask] = useState("");
  if (!q.data || q.error) return <QueryState queries={[q]} />;
  return (
    <section className="panel stack">
      <form
        className="stack"
        onSubmit={(e) => {
          const { day, name } = values(e);
          const form = e.currentTarget;
          if (!name) return report("Enter a holiday name.");
          void save(
            () => holiday(day, name),
            refresh,
            "Holiday added.",
            () => form.reset(),
          );
        }}
      >
        <h2>Holidays</h2>
        <DatePicker label="Holiday date" name="day" required />
        <Input label="Holiday name" name="name" required />
        {!remove && <Problem message={problem} />}
        <Button type="submit" loading={busy && !remove}>
          Add holiday
        </Button>
      </form>
      {q.data.map((h) => (
        <div
          className="flex flex-wrap items-center justify-between"
          key={h.day}
        >
          {formatDate(h.day)} · {h.name}
          <Button
            disabled={busy}
            variant="secondary"
            onClick={() => {
              report("");
              ask(h.day);
            }}
          >
            Remove
          </Button>
        </div>
      ))}
      <ConfirmDialog
        open={!!remove}
        title="Remove holiday?"
        action="Remove"
        busy={busy}
        onClose={() => {
          ask("");
          report("");
        }}
        onConfirm={() =>
          save(
            () => holiday(remove),
            refresh,
            "Holiday removed.",
            () => ask(""),
          )
        }
      >
        {remove && formatDate(remove)} ·{" "}
        {q.data.find((h) => h.day === remove)?.name}
        <Problem message={problem} />
      </ConfirmDialog>
    </section>
  );
}
