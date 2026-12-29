"use client";
import { useState } from "react";
import { Button, Input, DatePicker, useToast } from "@/components/ui";
import { values } from "@/components/shared";
import { useWorkspace, defaults } from "@/lib/workspace";
const labels = {
  site_open: "Site opens",
  site_close: "Site closes",
  checkin_start: "Attendance starts",
  checkin_end: "Attendance ends",
  finalize_at: "Work deadline",
};
export function Settings() {
  const { data, patch } = useWorkspace();
  const [hours, set] = useState(data.hours);
  const [days, choose] = useState(data.days);
  const toast = useToast();
  return (
    <div className="pair items-start">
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
            return toast(
              "Keep attendance and deadline in order within opening hours.",
            );
          if (!days.length) return toast("Choose at least one working day.");
          patch({ hours, days, cycle: Number(f.cycle) });
          toast("Preview settings saved.");
        }}
      >
        <h2>Site hours · IST</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          {(Object.keys(defaults) as (keyof typeof defaults)[]).map((k) => (
            <Input
              key={k}
              type="time"
              required
              label={labels[k]}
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
            defaultValue={data.cycle}
          />
        </div>
        <p className="text-waiting">
          Team access is scheduled to end at {hours.site_close} IST each day.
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
        <Button type="submit">Save schedule</Button>
      </form>
      <form
        className="panel stack"
        onSubmit={(e) => {
          const { day, name } = values(e);
          if (!name || data.holidays.some((x) => x.day === day))
            return toast("Enter a holiday name and an unused date.");
          patch({ holidays: [...data.holidays, { day, name }] });
          e.currentTarget.reset();
        }}
      >
        <h2>Holidays</h2>
        <DatePicker label="Holiday date" name="day" required />
        <Input label="Holiday name" name="name" required />
        <Button type="submit">Add holiday</Button>
        {data.holidays.map((h) => (
          <div
            className="flex flex-wrap items-center justify-between"
            key={h.day}
          >
            {h.day} · {h.name}
            <Button
              variant="secondary"
              onClick={() =>
                patch({ holidays: data.holidays.filter((x) => x !== h) })
              }
            >
              Remove
            </Button>
          </div>
        ))}
      </form>
    </div>
  );
}
