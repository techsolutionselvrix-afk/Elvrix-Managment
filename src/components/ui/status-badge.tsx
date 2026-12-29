import { CircleCheck, Clock3, CircleDashed, CircleX } from "lucide-react";
export const statuses = {
  Present: {
    icon: CircleCheck,
    color: "text-present",
    bg: "bg-present/10",
    fraction: 1,
  },
  Waiting: {
    icon: Clock3,
    color: "text-waiting",
    bg: "bg-waiting/10",
    fraction: 0.5,
  },
  "Not marked": {
    icon: CircleDashed,
    color: "text-quiet",
    bg: "bg-quiet/10",
    fraction: 0,
  },
  Absent: {
    icon: CircleX,
    color: "text-absent",
    bg: "bg-absent/10",
    fraction: 1,
  },
};
export type Status = keyof typeof statuses;
export function StatusBadge({ status }: { status: Status }) {
  const { icon: Icon, color, bg } = statuses[status];
  return (
    <span
      className={[
        "inline-flex items-center gap-2 rounded-full px-3 py-1.5 text-xs font-medium",
        color,
        bg,
      ].join(" ")}
    >
      <Icon size={15} />
      {status}
    </span>
  );
}
