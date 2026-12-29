import { useInfiniteQuery } from "@tanstack/react-query";
import { z } from "zod";
import { browser, rpc } from "@/lib/supabase/browser";
import { refresh } from "@/lib/records";
const row = z.object({
  id: z.string(),
  work_date: z.string(),
  title: z.string(),
  note: z.string().nullable(),
  follow_up_on: z.string().nullable(),
  follow_up_note: z.string().nullable(),
  work_files: z.array(z.object({ path: z.string(), file_name: z.string() })),
  profiles: z.object({
    full_name: z.string(),
    avatar_path: z.string().nullable(),
    group_id: z.string().nullable(),
  }),
});
export function useUpdates(
  filters: { group: string; who: string; date: string },
  enabled: boolean,
) {
  return useInfiniteQuery({
    ...refresh,
    enabled,
    queryKey: ["updates", filters],
    initialPageParam: 0,
    queryFn: async ({ pageParam }) => {
      let query = browser()
        .from("work_updates")
        .select(
          "id,work_date,title,note,follow_up_on,follow_up_note,work_files(path,file_name),profiles!inner(full_name,avatar_path,group_id)",
        );
      if (filters.who) query = query.eq("user_id", filters.who);
      if (filters.group) query = query.eq("profiles.group_id", filters.group);
      if (filters.date) query = query.eq("work_date", filters.date);
      const r = await query
        .order("created_at", { ascending: false })
        .order("id", { ascending: false })
        .range(pageParam, pageParam + 19);
      if (r.error) throw r.error;
      return row.array().parse(r.data);
    },
    getNextPageParam: (batch, pages) =>
      batch.length === 20 ? pages.length * 20 : undefined,
  });
}
export function submitWork(
  f: Record<string, string>,
  files: { path: string; file_name: string }[],
) {
  return rpc("submit_work_update", {
    p_title: f.title,
    p_note: f.note || null,
    p_follow_up_on: f.follow || null,
    p_follow_up_note: f.names || null,
    p_files: files,
  });
}
