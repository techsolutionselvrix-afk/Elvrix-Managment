import { z } from "zod";
import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { refresh } from "@/lib/records";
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
      dayRow.array().parse(await api("/v1/attendance/day/" + day)),
  });
}
export function useHistory(id: string) {
  return useQuery({
    ...refresh,
    enabled: !!id,
    queryKey: ["attendance-changes", id],
    refetchOnMount: "always",
    queryFn: async () => {
      const data = await api("/v1/attendance/changes/" + id);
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
        .parse(data);
    },
  });
}
export function useMonth(id: string, month: string) {
  return useQuery({
    ...refresh,
    queryKey: ["my-attendance", month, id],
    refetchInterval: 60000,
    queryFn: async () =>
      z
        .array(z.object({ work_date: z.string(), status: z.string() }))
        .parse(await api("/v1/me/attendance", { query: { month } })),
  });
}
export function correct(
  who: string,
  day: string,
  status: string,
  reason: string,
) {
  return api("/v1/attendance", {
    method: "PUT",
    body: { user_id: who, day, status: status.toLowerCase(), reason },
  });
}
/** Downloads the month's attendance for everyone as a CSV file. */
export async function downloadReport(month: string) {
  const file = await api<Blob>("/v1/attendance/report", {
    query: { month, format: "csv" },
  });
  const link = document.createElement("a");
  link.href = URL.createObjectURL(file);
  link.download = "elvrix-attendance-" + month + ".csv";
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 60000);
}
