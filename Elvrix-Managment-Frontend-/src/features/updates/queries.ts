import { useInfiniteQuery } from "@tanstack/react-query";
import { z } from "zod";
import { api } from "@/lib/api";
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
const page = z.object({
  items: row.array(),
  next_offset: z.number().nullable(),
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
    queryFn: async ({ pageParam }) =>
      page.parse(
        await api("/v1/updates", {
          query: {
            who: filters.who,
            group: filters.group,
            date: filters.date,
            offset: pageParam,
          },
        }),
      ),
    getNextPageParam: (last) => last.next_offset ?? undefined,
    select: (data) => ({
      ...data,
      pages: data.pages.map((p) => p.items),
    }),
  });
}
export function submitWork(
  f: Record<string, string>,
  files: { path: string; file_name: string }[],
) {
  return api("/v1/updates", {
    method: "POST",
    body: {
      title: f.title,
      note: f.note || null,
      follow_up_on: f.follow || null,
      follow_up_note: f.names || null,
      files,
    },
  });
}
