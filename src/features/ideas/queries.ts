"use client";
import { useQuery } from "@tanstack/react-query";
import { z } from "zod";
import { browser, rpc } from "@/lib/supabase/browser";
import { refresh } from "@/lib/records";
import { indiaDay } from "@/lib/format";
const idea = z.object({
  id: z.string(),
  author_id: z.string(),
  author_name: z.string(),
  title: z.string(),
  description: z.string(),
  market_need: z.string(),
  profit_plan: z.string(),
  created_at: z.string(),
});
export function useIdeas(tab: string) {
  return useQuery({
    ...refresh,
    queryKey: ["ideas", tab],
    queryFn: async () =>
      idea
        .array()
        .parse(await rpc("list_ideas", { p_only_founder: tab === "Founder" }))
        .map((i) => ({
          id: i.id,
          title: i.title,
          description: i.description,
          market: i.market_need,
          profit: i.profit_plan,
          author: i.author_id,
          authorName: i.author_name,
          day: indiaDay(i.created_at),
        })),
  });
}
export async function writeIdea(
  id: string,
  values?: {
    title: string;
    description: string;
    market: string;
    profit: string;
  },
) {
  const table = browser().from("project_ideas");
  const body = values && {
    title: values.title,
    description: values.description,
    market_need: values.market,
    profit_plan: values.profit,
  };
  const q = !body
    ? table.delete().eq("id", id)
    : id
      ? table.update(body).eq("id", id)
      : table.insert(body);
  const result = await q.select("id").single();
  if (result.error) throw result.error;
}
