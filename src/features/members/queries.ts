"use client";
import { useQuery } from "@tanstack/react-query";
import { z } from "zod";
import { browser } from "@/lib/supabase/browser";
const group = z.object({ id: z.string(), name: z.string() });
const member = z.object({
  id: z.string(),
  team_id: z.string(),
  full_name: z.string(),
  designation: z.string().nullable(),
  group_id: z.string(),
  is_active: z.boolean(),
});
export type Member = z.infer<typeof member>;
export function useDirectory() {
  return useQuery({
    queryKey: ["people", { role: "member" }],
    refetchOnWindowFocus: "always",
    retry: 1,
    queryFn: async () => {
      const [groups, members] = await Promise.all([
        browser().from("groups").select("id,name").order("name"),
        browser()
          .from("profiles")
          .select("id,team_id,full_name,designation,group_id,is_active")
          .eq("role", "member")
          .order("team_id"),
      ]);
      if (groups.error || members.error) throw groups.error || members.error;
      return {
        groups: group.array().parse(groups.data),
        members: member.array().parse(members.data),
      };
    },
  });
}
export async function updateMember(
  id: string,
  changes:
    | { full_name: string; designation: string; group_id: string }
    | { is_active: boolean },
) {
  const { error } = await browser()
    .from("profiles")
    .update(changes)
    .eq("id", id)
    .eq("role", "member")
    .select("id")
    .single();
  if (error) throw error;
}
