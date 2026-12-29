"use client";
import { useWorkspace, shift } from "@/lib/workspace";
import { MyAttendance, Calendar } from "@/features/attendance/attendance";
import { Received } from "@/features/payments/payments";
import { StatTile } from "@/components/ui";
import { Identity } from "@/components/shared";
import { formatDate } from "@/lib/format";
import Link from "next/link";
export default function Dashboard() {
  const { data, me, today } = useWorkspace();
  const ideas = data.ideas.filter((i) => i.author === me.id);
  const due = shift(ideas[0]?.day || me.joined || today, data.cycle);
  const days = new Set<string>();
  const changes = data.changes.filter((x) => {
    if (x.who !== me.id || days.has(x.day)) return false;
    days.add(x.day);
    return true;
  });
  return (
    <>
      <Identity p={me} />
      <div className="grid gap-5 md:grid-cols-2">
        <MyAttendance />
        <div className="stack">
          <div className="grid grid-cols-2 gap-3">
            <StatTile
              label="Present days"
              value={changes.filter((x) => x.status === "Present").length}
            />
            <StatTile
              label="Absent days"
              value={changes.filter((x) => x.status === "Absent").length}
            />
            <StatTile
              label="Work updates"
              href="/team/updates"
              value={data.work.filter((w) => w.author === me.id).length}
            />
            <StatTile
              label="Project ideas"
              href="/team/ideas"
              value={ideas.length}
            />
          </div>
          <Received />
          <Link href="/team/ideas" className="panel text-cyan">
            {due < today
              ? "Idea overdue by " +
                (Date.parse(today) - Date.parse(due)) / 86400000 +
                " days"
              : "Next idea due on " + formatDate(due)}{" "}
            →
          </Link>
        </div>
      </div>
      <Calendar />
    </>
  );
}
