"use client";
import { useQuery } from "@tanstack/react-query";
import { z } from "zod";
import { api } from "@/lib/api";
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
        .parse(
          await api("/v1/ideas", { query: { only_founder: tab === "Founder" } }),
        )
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
  const body = values && {
    title: values.title,
    description: values.description,
    market_need: values.market,
    profit_plan: values.profit,
  };
  if (!body) await api("/v1/ideas/" + id, { method: "DELETE" });
  else if (id) await api("/v1/ideas/" + id, { method: "PATCH", body });
  else await api("/v1/ideas", { method: "POST", body });
}
