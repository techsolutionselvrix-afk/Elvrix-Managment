import { browser } from "@/lib/supabase/browser";
export const fields = {
  site_open: "Site opens",
  site_close: "Site closes",
  checkin_start: "Attendance starts",
  checkin_end: "Attendance ends",
  finalize_at: "Work deadline",
};
export type Hours = Record<keyof typeof fields, string>;
export async function schedule(hours: Hours, days: number[], cycle: number) {
  const r = await browser()
    .from("settings")
    .update({ ...hours, working_days: days, idea_cycle_days: cycle })
    .eq("id", true)
    .select("id")
    .single();
  if (r.error) throw r.error;
}
export async function holiday(day: string, name?: string) {
  const table = browser().from("holidays");
  const r = await (
    name ? table.insert({ day, name }) : table.delete().eq("day", day)
  )
    .select("day")
    .single();
  if (r.error?.code === "23505") throw new Error("DUPLICATE_HOLIDAY");
  if (r.error) throw r.error;
}
