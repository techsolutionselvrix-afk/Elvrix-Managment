import { z } from "zod";
import { useQuery } from "@tanstack/react-query";
import { browser, rpc } from "@/lib/supabase/browser";
import { refresh } from "@/lib/records";
import { shift } from "@/lib/workspace";
const statuses = {
  present: "Present",
  absent: "Absent",
  pending: "Waiting",
  day_off: "Day off",
  not_marked: "Not marked",
} as const;
export const statusOf = (s: string) =>
  statuses[
    z.enum(["present", "absent", "pending", "day_off", "not_marked"]).parse(s)
  ];
const dayRow = z.object({
  user_id: z.string(),
  full_name: z.string(),
  role: z.string(),
  group_name: z.string().nullable(),
  status: z.string(),
  checked_in_at: z.string().nullable(),
  set_by_founder: z.boolean(),
});
export function useDay(day: string, today: string, enabled = true) {
  return useQuery({
    ...refresh,
    enabled,
    queryKey: ["attendance", day],
    refetchInterval: day === today ? 30000 : false,
    queryFn: async () =>
      dayRow.array().parse(await rpc("attendance_on", { p_day: day })),
  });
}
export function useHistory(id: string) {
  return useQuery({
    ...refresh,
    enabled: !!id,
    queryKey: ["attendance-changes", id],
    refetchOnMount: "always",
    queryFn: async () => {
      const r = await browser()
        .from("attendance_changes")
        .select("id,work_date,new_status,reason,changed_at")
        .eq("user_id", id)
        .order("changed_at", { ascending: false });
      if (r.error) throw r.error;
      return z
        .array(
          z.object({
            id: z.number(),
            work_date: z.string(),
            new_status: z.string(),
            reason: z.string(),
            changed_at: z.string(),
          }),
        )
        .parse(r.data);
    },
  });
}
export function useMonth(id: string, month: string) {
  return useQuery({
    ...refresh,
    queryKey: ["my-attendance", month, id],
    refetchInterval: 60000,
    queryFn: async () => {
      const start = month + "-01",
        next = shift(start, 31).slice(0, 7) + "-01";
      const r = await browser()
        .from("attendance")
        .select("work_date,status")
        .eq("user_id", id)
        .gte("work_date", start)
        .lt("work_date", next);
      if (r.error) throw r.error;
      return z
        .array(z.object({ work_date: z.string(), status: z.string() }))
        .parse(r.data);
    },
  });
}
export function correct(
  who: string,
  day: string,
  status: string,
  reason: string,
) {
  return rpc("set_attendance", {
    p_user: who,
    p_day: day,
    p_status: status.toLowerCase(),
    p_reason: reason,
  });
}
