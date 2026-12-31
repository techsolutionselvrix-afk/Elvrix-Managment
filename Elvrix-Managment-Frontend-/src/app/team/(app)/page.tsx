"use client";
import { useMember } from "@/lib/records";
import { QueryState } from "@/components/ui/query-state";
import { useWorkspace } from "@/lib/workspace";
import { MyAttendance, Calendar } from "@/features/attendance/attendance";
import { Received } from "@/features/payments/payments";
import { StatTile } from "@/components/ui";
import { Identity } from "@/components/shared";
import { formatDate } from "@/lib/format";
import Link from "next/link";
export default function Dashboard() {
  const { me, today } = useWorkspace();
  const q = useMember();
  if (!q.data || q.error) return <QueryState queries={[q]} />;
  const due = q.data.idea_due_on;
  return (
    <>
      <Identity p={me} />
      <div className="grid gap-5 md:grid-cols-2">
        <MyAttendance />
        <div className="stack">
          <div className="grid grid-cols-2 gap-3">
            <StatTile label="Present days" value={q.data.present_days} />
            <StatTile label="Absent days" value={q.data.absent_days} />
            <StatTile
              label="Work updates"
              href="/team/updates"
              value={q.data.work_updates}
            />
            <StatTile
              label="Project ideas"
              href="/team/ideas"
              value={q.data.ideas}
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
