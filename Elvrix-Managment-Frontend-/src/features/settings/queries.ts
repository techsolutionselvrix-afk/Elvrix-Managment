import { api } from "@/lib/api";
export const fields = {
  site_open: "Site opens",
  site_close: "Site closes",
  checkin_start: "Attendance starts",
  checkin_end: "Attendance ends",
  finalize_at: "Work deadline",
};
export type Hours = Record<keyof typeof fields, string>;
export async function schedule(hours: Hours, days: number[], cycle: number) {
  await api("/v1/settings", {
    method: "PUT",
    body: { ...hours, working_days: days, idea_cycle_days: cycle },
  });
}
export async function holiday(day: string, name?: string) {
  await (name
    ? api("/v1/holidays", { method: "POST", body: { day, name } })
    : api("/v1/holidays/" + day, { method: "DELETE" }));
}
