"use client";
import { useQuery } from "@tanstack/react-query";
import { z } from "zod";
import { api, ApiFailure } from "@/lib/api";
const group = z.object({ id: z.string(), name: z.string() });
const member = z.object({
  id: z.string(),
  team_id: z.string(),
  full_name: z.string(),
  designation: z.string().nullable(),
  group_id: z.string().nullable(),
  is_active: z.boolean(),
  role: z.string(),
  avatar_path: z.string().nullable(),
  contact_email: z.string().nullable(),
  phone: z.string().nullable(),
});
export type Member = z.infer<typeof member> & { group_id: string };
export function useDirectory() {
  return useQuery({
    queryKey: ["people", { role: "member" }],
    refetchOnWindowFocus: "always",
    retry: 1,
    queryFn: async () => {
      const [groups, people] = await Promise.all([
        api("/v1/groups"),
        api("/v1/people"),
      ]);
      return {
        groups: group.array().parse(groups),
        members: member
          .array()
          .parse(people)
          .filter((p): p is Member => p.role === "member")
          .sort((a, b) => a.team_id.localeCompare(b.team_id)),
      };
    },
  });
}
export async function updateMember(
  id: string,
  changes:
    | {
        full_name: string;
        designation: string;
        group_id: string;
        contact_email: string;
        phone: string;
      }
    | { is_active: boolean },
) {
  await api("/v1/members/" + id, { method: "PATCH", body: changes });
}
type Result =
  | { ok: true; teamId: string; password: string }
  | { ok: false; missingId?: string; issue?: string };
async function credential(task: Promise<{ team_id: string; password: string }>) {
  try {
    const r = await task;
    return { ok: true, teamId: r.team_id, password: r.password } as Result;
  } catch (e) {
    if (!(e instanceof ApiFailure)) return { ok: false } as Result;
    // The screens add their own sentence for a plain failure.
    if (e.code === "AUTH_MISSING")
      return { ok: false, missingId: e.friendly.match(/ELX-\d+/i)?.[0] } as Result;
    if (["CREATE_FAILED", "RESET_FAILED", "UPSTREAM_ERROR"].includes(e.code))
      return { ok: false } as Result;
    return { ok: false, issue: e.friendly } as Result;
  }
}
export function createMember(input: {
  name: string;
  designation: string;
  group: string;
}) {
  return credential(
    api("/v1/members", {
      method: "POST",
      body: {
        full_name: input.name,
        designation: input.designation || null,
        group_id: input.group,
      },
    }),
  );
}
export function resetMemberPassword(id: string) {
  return credential(
    api("/v1/members/" + id + "/reset-password", { method: "POST" }),
  );
}
