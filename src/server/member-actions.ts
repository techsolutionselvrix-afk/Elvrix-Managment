"use server";
import { randomInt } from "node:crypto";
import { z } from "zod";
import { adminClient } from "@/lib/supabase/admin";
import { founderClient } from "@/lib/supabase/server";
import { teamEmail } from "@/lib/team-email";

const createInput = z.object({
  name: z.string().trim().min(2).max(80),
  designation: z.string().trim(),
  group: z.uuid(),
});
type Result =
  | { ok: true; teamId: string; password: string }
  | { ok: false; missingId?: string; issue?: string };

function temporaryPassword() {
  const sets = [
    "ABCDEFGHJKLMNPQRSTUVWXYZ",
    "abcdefghijkmnopqrstuvwxyz",
    "23456789",
    "!@#$%*-_",
  ];
  const chars = sets.join("");
  const pick = (alphabet: string) => alphabet[randomInt(alphabet.length)];
  const result = sets.map(pick);
  while (result.length < 14) result.push(pick(chars));
  for (let i = result.length - 1; i > 0; i--) {
    const j = randomInt(i + 1);
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result.join("");
}
export async function createMember(
  input: z.input<typeof createInput>,
): Promise<Result> {
  const parsed = createInput.safeParse(input);
  if (!parsed.success) return { ok: false };
  const { name, group, designation } = parsed.data;
  try {
    const founder = await founderClient();
    const existing = await founder
      .from("groups")
      .select("id")
      .eq("id", group)
      .single();
    if (existing.error || !existing.data) return { ok: false };
    const admin = adminClient();
    const next = await admin.rpc("next_team_id");
    if (next.error || typeof next.data !== "string") return { ok: false };
    const teamId = next.data;
    const password = temporaryPassword();
    const {
      data: { user },
      error,
    } = await admin.auth.admin.createUser({
      email: teamEmail(teamId),
      password,
      email_confirm: true,
    });
    if (error || !user) return { ok: false };
    const profile = await admin.from("profiles").insert({
      id: user.id,
      team_id: teamId,
      role: "member",
      full_name: name,
      designation: designation || null,
      group_id: group,
      must_change_password: true,
    });
    if (profile.error)
      return {
        ok: false,
        issue: "Auth registration needs review for " + teamId + ".",
      };
    return { ok: true, teamId, password };
  } catch {
    return { ok: false };
  }
}
export async function resetMemberPassword(userId: string): Promise<Result> {
  if (!z.uuid().safeParse(userId).success) return { ok: false };
  try {
    await founderClient();
    const admin = adminClient();
    const { data: member, error } = await admin
      .from("profiles")
      .select("team_id,must_change_password")
      .eq("id", userId)
      .eq("role", "member")
      .single();
    if (error || !member) return { ok: false };
    const teamId = String(member.team_id);
    const lookup = await admin.auth.admin.getUserById(userId);
    if (
      lookup.error?.code === "user_not_found" ||
      lookup.error?.status === 404 ||
      (!lookup.error && !lookup.data.user)
    )
      return { ok: false, missingId: teamId };
    if (
      lookup.error ||
      lookup.data.user?.email?.toLowerCase() !== teamEmail(teamId)
    )
      return { ok: false };
    const password = temporaryPassword();
    // Require a change before issuing a temporary credential.
    const flag = await admin
      .from("profiles")
      .update({ must_change_password: true })
      .eq("id", userId)
      .eq("role", "member")
      .select("id")
      .single();
    if (flag.error || !flag.data) return { ok: false };
    const update = await admin.auth.admin.updateUserById(userId, { password });
    if (update.error) {
      if (
        !member.must_change_password &&
        update.error.status &&
        update.error.status >= 400 &&
        update.error.status < 500
      )
        await admin
          .from("profiles")
          .update({ must_change_password: false })
          .eq("id", userId)
          .eq("role", "member");
      return { ok: false };
    }
    return { ok: true, teamId, password };
  } catch {
    return { ok: false };
  }
}
