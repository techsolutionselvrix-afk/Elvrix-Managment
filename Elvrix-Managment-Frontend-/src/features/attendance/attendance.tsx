"use client";
import { useState } from "react";
import { motion } from "motion/react";
import Link from "next/link";
import { useWorkspace, shift } from "@/lib/workspace";
import { values } from "@/components/shared";
import {
  Button,
  Input,
  DatePicker,
  Select,
  StatusBadge,
  statuses,
  SidePanel,
  EmptyState,
  PersonAvatar,
} from "@/components/ui";
import { ClockRing } from "@/components/motion/clock-ring";
import { formatDate, formatTime, addedTime } from "@/lib/format";
import {
  useFounder,
  useMember,
  usePeople,
  usePhoto,
  useSave,
  attendanceKeys,
  useHolidays,
  useSettings,
} from "@/lib/records";
import { Problem, QueryState } from "@/components/ui/query-state";
import { ApiFailure } from "@/lib/api";
import { checkIn } from "@/features/auth/queries";
import { statusOf, useDay, useMonth, useHistory, correct } from "./queries";
export function Today() {
  const { working } = useWorkspace(),
    q = useFounder();
  if (!q.data || q.error) return <QueryState queries={[q]} />;
  const counts = q.data.today ?? {};
  const count = (name: string) => counts[name] ?? 0;
  return (
    <motion.div
      layoutId="attendance"
      transition={{ duration: 0.35 }}
      className="panel"
    >
      <Link className="stack" href="/founder/attendance">
        <h2>Today’s attendance →</h2>
        {working ? (
          <>
            <div className="text-3xl sm:text-5xl font-display font-semibold">
              <span className="text-present">{count("present")}</span> of{" "}
              {q.data.total_people} present
            </div>
            <div className="flex h-2 rounded-full overflow-hidden">
              {["present", "pending", "not_marked", "absent"].map((k) => (
                <span
                  key={k}
                  className={
                    statuses[
                      statusOf(k) === "Day off"
                        ? "Not marked"
                        : (statusOf(k) as keyof typeof statuses)
                    ].color + " bg-current"
                  }
                  style={{
                    width:
                      (100 * count(k)) / Math.max(q.data.total_people, 1) + "%",
                  }}
                />
              ))}
            </div>
            <div className="flex flex-wrap gap-3">
              {["pending", "not_marked", "absent"].map((k) => {
                const s = statusOf(k);
                return s === "Day off" ? null : (
                  <span key={k} className="flex gap-2 items-center">
                    {count(k)}
                    <StatusBadge status={s} />
                  </span>
                );
              })}
            </div>
          </>
        ) : (
          <h2>Day off</h2>
        )}
      </Link>
    </motion.div>
  );
}
/** Step 1 for members: a one-way check-in. Submitting work is what marks them present. */
function CheckIn({ status, at }: { status: string; at: string | null }) {
  const { hours, time, today } = useWorkspace();
  const { save, busy, problem } = useSave();
  const clock = (t: string) => formatTime(today + "T" + t + ":00+05:30");
  if (!at && status !== "not_marked") return null;
  const open = !at && time >= hours.checkin_start && time < hours.checkin_end;
  return (
    <>
      <Button
        variant={open ? "primary" : "secondary"}
        disabled={!open}
        loading={busy}
        onClick={() =>
          save(
            async () => {
              const result = await checkIn();
              if (result.status === "not_marked")
                throw new ApiFailure(
                  "CHECK_IN_CLOSED",
                  "Check-in is closed right now.",
                  409,
                );
            },
            attendanceKeys,
            "Checked in. Submit your work to get your attendance.",
          )
        }
      >
        {at
          ? "Checked in at " + formatTime(at)
          : open
            ? "Check in"
            : time < hours.checkin_start
              ? "Check-in opens at " + clock(hours.checkin_start)
              : "Check-in closed at " + clock(hours.checkin_end)}
      </Button>
      <Problem message={problem} />
    </>
  );
}
export function MyAttendance() {
  const { me, today, working, hours, time, founder } = useWorkspace();
  const day = useDay(today, today, founder),
    member = useMember(!founder);
  if (founder ? !day.data || day.error : !member.data || member.error)
    return <QueryState queries={[founder ? day : member]} />;
  const raw = founder
    ? day.data?.find((x) => x.user_id === me.id)?.status
    : member.data?.today_status;
  const s = working ? statusOf(raw ?? "not_marked") : "Day off";
  const at = (t: string) => formatTime(today + "T" + t + ":00+05:30");
  const label =
    s === "Day off"
      ? "Day off"
      : s === "Present"
        ? "Present today"
        : s === "Absent"
          ? "Absent today. Contact the founder if this is wrong"
          : s === "Waiting"
            ? time < hours.finalize_at
              ? "Checked in. Submit your work before " +
                at(hours.finalize_at) +
                " to get your attendance"
              : "Work was not submitted in time"
            : time < hours.checkin_start
              ? "Attendance opens at " + at(hours.checkin_start)
              : time >= hours.checkin_end
                ? "Attendance window has closed for today"
                : founder
                  ? "Attendance window is open"
                  : "Check in before " +
                    at(hours.checkin_end) +
                    ", then submit your work";
  return (
    <section className="panel stack text-center">
      <h2>My attendance</h2>
      <ClockRing status={s === "Day off" ? "Not marked" : s}>
        {s === "Day off" ? <span>Day off</span> : undefined}
      </ClockRing>
      <p>{label}</p>
      {founder ? (
        <a href="#calendar" className="nav-item justify-center text-cyan">
          View my dates ↓
        </a>
      ) : (
        <>
          {s !== "Day off" && member.data && (
            <CheckIn
              status={member.data.today_status}
              at={member.data.checked_in_at}
            />
          )}
          <Link href="/team/updates" className="action">
            Submit work
          </Link>
        </>
      )}
    </section>
  );
}
export function Calendar() {
  const { me, today, founder, working } = useWorkspace();
  const [chosen, set] = useState("");
  const month = chosen || today.slice(0, 7);
  const q = useMonth(me.id, month),
    holidays = useHolidays(),
    settings = useSettings(founder);
  const start = month + "-01",
    offset = (new Date(start).getUTCDay() + 6) % 7;
  return (
    <section id="calendar" className="panel stack">
      <div className="flex flex-wrap gap-3 justify-between items-center">
        <h2>My attendance history</h2>
        <Input
          label="Month"
          type="month"
          max={today.slice(0, 7)}
          value={month}
          onChange={(e) => set(e.target.value)}
        />
      </div>
      {!q.data ||
      q.error ||
      holidays.error ||
      !holidays.data ||
      (founder && (!settings.data || settings.error)) ? (
        <QueryState queries={[q, holidays, settings]} />
      ) : (
        <div className="grid grid-cols-7 gap-1 text-center">
          {["Mo", "Tu", "We", "Th", "Fr", "Sa", "Su"].map((x) => (
            <span className="subtle" key={x}>
              {x}
            </span>
          ))}
          {Array.from({ length: 31 }, (_, i) => shift(start, i))
            .filter((d) => d.startsWith(month))
            .map((d, i) => {
              const row = q.data.find((r) => r.work_date === d);
              const off =
                (d === today && !working) ||
                holidays.data.some((h) => h.day === d) ||
                settings.data?.working_days.includes(
                  new Date(d).getUTCDay() || 7,
                ) === false;
              const s = row
                ? statusOf(row.status)
                : off
                  ? "Day off"
                  : (d === today || !!settings.data) &&
                      d <= today &&
                      d >= me.joined
                    ? "Not marked"
                    : null;
              return (
                <div
                  key={d}
                  style={i === 0 ? { gridColumnStart: offset + 1 } : {}}
                  className={
                    "rounded-control py-2 " +
                    (s && s !== "Day off"
                      ? statuses[s].bg + " " + statuses[s].color
                      : "text-quiet")
                  }
                >
                  {i + 1}
                  <small className="block text-[10px] leading-tight">{s}</small>
                </div>
              );
            })}
        </div>
      )}
    </section>
  );
}
function Photo({ name, path }: { name: string; path?: string | null }) {
  const photo = usePhoto(path);
  return <PersonAvatar name={name} src={photo.data} />;
}
export function Attendance() {
  const { today } = useWorkspace();
  const [chosen, set] = useState(""),
    day = chosen || today;
  const [filter, pick] = useState("All"),
    [who, select] = useState("");
  const q = useDay(day, today),
    history = useHistory(who),
    people = usePeople();
  const { busy, save, report, problem } = useSave();
  const close = () => {
    if (!busy) {
      select("");
      report("");
    }
  };
  if (!q.data || !people.data || q.error || people.error)
    return <QueryState queries={[q, people]} />;
  const list = (s: string) =>
    q.data.filter((p) => s === "All" || statusOf(p.status) === s);
  const person = q.data.find((p) => p.user_id === who);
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
          onChange={(e) => set(e.target.value <= today ? e.target.value : "")}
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
      {list(filter).map((p) => {
        const s = statusOf(p.status);
        return (
          <button
            key={p.user_id}
            className="panel flex flex-wrap items-center gap-3 hover:border-cyan text-left"
            onClick={() => select(p.user_id)}
          >
            <Photo
              name={p.full_name}
              path={people.data.find((x) => x.id === p.user_id)?.avatar_path}
            />
            <span>
              {p.full_name}
              <small className="block text-quiet">
                {p.group_name || p.role}
              </small>
            </span>
            <span className="subtle ml-auto">
              Checked in {p.checked_in_at ? formatTime(p.checked_in_at) : "—"}
            </span>
            {p.set_by_founder && <small>Changed by founder</small>}
            {s === "Day off" ? s : <StatusBadge status={s} />}
          </button>
        );
      })}
      {!list(filter).length && (
        <EmptyState title="No matching people">
          Try another status or date.
        </EmptyState>
      )}
      <SidePanel open={!!person} title="Change attendance" onClose={close}>
        {person && (
          <form
            className="stack"
            onSubmit={(e) => {
              const f = values(e);
              if (f.reason.length < 3)
                return report("Write a reason for this change.");
              void save(
                () => correct(who, day, f.status, f.reason),
                attendanceKeys,
                "Attendance updated.",
                () => select(""),
              );
            }}
          >
            <h3>
              {person.full_name} · {formatDate(day)}
            </h3>
            <Select
              defaultValue={person.status === "absent" ? "Absent" : "Present"}
              label="Status"
              name="status"
            >
              <option>Present</option>
              <option>Absent</option>
            </Select>
            <Input label="Reason" name="reason" error={problem} required />
            <Button loading={busy} type="submit">
              Save attendance
            </Button>
            <h2>Past changes</h2>
            {!history.data || history.error ? (
              <QueryState queries={[history]} />
            ) : history.data.length ? (
              history.data.map((x) => (
                <p key={x.id}>
                  {formatDate(x.work_date)} · {statusOf(x.new_status)} ·{" "}
                  {x.reason}
                  <small className="block text-quiet">
                    {addedTime(x.changed_at)}
                  </small>
                </p>
              ))
            ) : (
              <p>No previous changes.</p>
            )}
          </form>
        )}
      </SidePanel>
    </motion.section>
  );
}
