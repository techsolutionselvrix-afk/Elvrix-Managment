"use client";
import { useState } from "react";
import { motion } from "motion/react";
import Link from "next/link";
import { useWorkspace, uid, shift } from "@/lib/workspace";
import { Identity, values } from "@/components/shared";
import {
  Button,
  Input,
  DatePicker,
  Select,
  StatusBadge,
  statuses,
  SidePanel,
  EmptyState,
  type Status,
} from "@/components/ui";
import { ClockRing } from "@/components/motion/clock-ring";
import { formatDate, formatTime } from "@/lib/format";
export function Today() {
  const { people, status, today, working } = useWorkspace();
  const active = people.filter((p) => p.active);
  const count = (s: Status) => active.filter((p) => status(p.id) === s).length;
  return (
    <motion.div
      layoutId="attendance"
      transition={{ duration: 0.35 }}
      className="panel"
    >
      <Link className="stack" href="/founder/attendance">
        <h2>Today’s attendance →</h2>
        {working(today) ? (
          <>
            <div className="text-3xl sm:text-5xl font-display font-semibold">
              <span className="text-present">{count("Present")}</span> of{" "}
              {active.length} present
            </div>
            <div className="flex h-2 rounded-full overflow-hidden">
              {Object.values(statuses).map((s, i) => (
                <span
                  key={i}
                  className={s.color + " bg-current"}
                  style={{
                    width:
                      (100 * count((Object.keys(statuses) as Status[])[i])) /
                        active.length +
                      "%",
                  }}
                />
              ))}
            </div>
            <div className="flex flex-wrap gap-3">
              {(["Waiting", "Not marked", "Absent"] as Status[]).map((s) => (
                <span key={s} className="flex gap-2 items-center">
                  {count(s)}
                  <StatusBadge status={s} />
                </span>
              ))}
            </div>
          </>
        ) : (
          <h2>Day off</h2>
        )}
      </Link>
    </motion.div>
  );
}
export function MyAttendance() {
  const {
    me,
    status,
    today,
    working,
    data: { hours },
    time,
    founder,
  } = useWorkspace();
  const dayOff = !working(today);
  const s = dayOff ? "Not marked" : status(me.id);
  const at = (t: string) => formatTime(today + "T" + t + ":00+05:30");
  const label = dayOff
    ? "Day off"
    : s === "Present"
      ? "Present today"
      : s === "Absent"
        ? "Absent today. Contact the founder if this is wrong"
        : s === "Waiting"
          ? time < hours.finalize_at
            ? "Login marked. Submit your work before " + at(hours.finalize_at)
            : "Work was not submitted in time"
          : time < hours.checkin_start
            ? "Attendance opens at " + at(hours.checkin_start)
            : time > hours.checkin_end
              ? "Attendance window has closed for today"
              : "Attendance window is open";
  return (
    <section className="panel stack text-center">
      <h2>My attendance</h2>
      <ClockRing status={s} />
      <p>{label}</p>
      {founder ? (
        <a href="#calendar" className="nav-item justify-center text-cyan">
          View my dates ↓
        </a>
      ) : (
        <Link href="/team/updates" className="action">
          Submit work
        </Link>
      )}
    </section>
  );
}
export function Calendar() {
  const { me, today, status, working } = useWorkspace();
  const [month, set] = useState(today.slice(0, 7));
  const start = month + "-01";
  const offset = (new Date(start).getUTCDay() + 6) % 7;
  return (
    <section id="calendar" className="panel stack">
      <div className="flex flex-wrap gap-3 justify-between items-center">
        <h2>My attendance history</h2>
        <Input
          label="Month"
          type="month"
          max={today.slice(0, 7)}
          value={month}
          onChange={(e) => set(e.target.value || today.slice(0, 7))}
        />
      </div>
      <div className="grid grid-cols-7 gap-1 text-center">
        {["Mo", "Tu", "We", "Th", "Fr", "Sa", "Su"].map((x) => (
          <span className="subtle" key={x}>
            {x}
          </span>
        ))}
        {Array.from({ length: 31 }, (_, i) => shift(start, i))
          .filter((d) => d.startsWith(month))
          .map((d, i) => {
            const s = status(me.id, d);
            const visible = d <= today && working(d);
            return (
              <div
                key={d}
                style={i === 0 ? { gridColumnStart: offset + 1 } : {}}
                className={
                  "rounded-control py-2 " +
                  (visible
                    ? statuses[s].bg + " " + statuses[s].color
                    : "text-quiet")
                }
              >
                {i + 1}
                <small className="block text-[10px] leading-tight">
                  {visible ? s : !working(d) ? "Off" : ""}
                </small>
              </div>
            );
          })}
      </div>
    </section>
  );
}
export function Attendance() {
  const { data, patch, people, status, today, now } = useWorkspace();
  const [day, set] = useState(today);
  const [filter, pick] = useState("All");
  const [who, select] = useState("");
  const [error, report] = useState("");
  const active = people.filter(
    (p) => p.active && (!p.joined || p.joined <= day),
  );
  const list = (s: string) =>
    active.filter((p) => s === "All" || status(p.id, day) === s);
  const person = active.find((p) => p.id === who);
  const close = () => {
    select("");
    report("");
  };
  return (
    <motion.section
      layoutId="attendance"
      transition={{ duration: 0.35 }}
      className="stack"
    >
      <div className="w-fit">
        <DatePicker
          label="Attendance date"
          max={today}
          value={day}
          onChange={(e) =>
            set(
              e.target.value && e.target.value <= today
                ? e.target.value
                : today,
            )
          }
        />
      </div>
      <div className="flex flex-wrap gap-2">
        {["All", ...Object.keys(statuses)].map((s) => (
          <Button
            key={s}
            variant={filter === s ? "primary" : "secondary"}
            onClick={() => pick(s)}
          >
            {s} · {list(s).length}
          </Button>
        ))}
      </div>
      {list(filter).map((p) => (
        <button
          key={p.id}
          className="panel flex flex-wrap items-center justify-between gap-3 hover:border-cyan"
          onClick={() => select(p.id)}
        >
          <Identity p={p} />
          <span className="subtle">Login time —</span>
          {data.changes.some((x) => x.who === p.id && x.day === day) && (
            <small>Changed by founder</small>
          )}
          <StatusBadge status={status(p.id, day)} />
        </button>
      ))}
      {!list(filter).length && <EmptyState title="No matching people" />}
      <SidePanel open={!!person} title="Change attendance" onClose={close}>
        {person && (
          <form
            className="stack"
            onSubmit={(e) => {
              const f = values(e);
              if (f.reason.length < 3)
                return report("Write a reason for this change.");
              patch({
                changes: [
                  {
                    id: uid(),
                    who,
                    day,
                    status: f.status as Status,
                    reason: f.reason,
                    time: now.toISOString(),
                  },
                  ...data.changes,
                ],
              });
              close();
            }}
          >
            <Identity p={person} />
            <p>{formatDate(day)}</p>
            <Select label="Status" name="status">
              <option>Present</option>
              <option>Absent</option>
            </Select>
            <Input label="Reason" name="reason" error={error} required />
            <Button type="submit">Save attendance</Button>
            <h2>Past changes</h2>
            {data.changes
              .filter((x) => x.who === who)
              .map((x) => (
                <p key={x.id}>
                  {formatDate(x.day)} · {x.status} · {x.reason}
                </p>
              ))}
          </form>
        )}
      </SidePanel>
    </motion.section>
  );
}
