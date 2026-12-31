"use client";
import { useFounder } from "@/lib/records";
import { QueryState } from "@/components/ui/query-state";
import {
  Today,
  MyAttendance,
  Calendar,
} from "@/features/attendance/attendance";
import { Balance, Received } from "@/features/payments/payments";
import { StatTile } from "@/components/ui";
export default function Dashboard() {
  const q = useFounder();
  if (!q.data || q.error) return <QueryState queries={[q]} />;
  return (
    <>
      <div className="pair">
        <div className="stack">
          <Today />
          <Balance />
        </div>
        <div className="stack">
          <MyAttendance />
          <Received />
        </div>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <StatTile
          label="People including founder"
          href="/founder/members"
          value={q.data.total_people}
        />
        <StatTile
          label="Groups"
          href="/founder/groups"
          value={q.data.total_groups}
        />
      </div>
      <Calendar />
    </>
  );
}
