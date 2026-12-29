"use client";
import { useWorkspace } from "@/lib/workspace";
import {
  Today,
  MyAttendance,
  Calendar,
} from "@/features/attendance/attendance";
import { Balance, Received } from "@/features/payments/payments";
import { StatTile } from "@/components/ui";
export default function Dashboard() {
  const { data, people } = useWorkspace();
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
          value={people.filter((p) => p.active).length}
        />
        <StatTile
          label="Groups"
          href="/founder/groups"
          value={data.groups.length}
        />
      </div>
      <Calendar />
    </>
  );
}
