"use client";
import { browser } from "@/lib/supabase/browser";
import { api, ApiFailure } from "@/lib/api";
import { teamEmail } from "@/lib/team-email";
import { z } from "zod";

const profile = z.object({
  id: z.string(),
  role: z.enum(["founder", "member"]),
  team_id: z.string(),
  must_change_password: z.boolean(),
  full_name: z.string(),
  designation: z.string().nullable(),
  contact_email: z.string().nullable(),
  phone: z.string().nullable(),
  avatar_path: z.string().nullable().optional(),
  group_id: z.string().nullable(),
  group_name: z.string().nullable().optional(),
  joined_on: z.string(),
  is_active: z.boolean(),
});
export type Account = z.infer<typeof profile> & {
  groups?: { name: string } | null;
};
export async function currentAccount(): Promise<Account | "closed" | null> {
  const {
    data: { session },
  } = await browser().auth.getSession();
  if (!session) return null;
  try {
    const account = profile.parse(await api("/v1/me"));
    return {
      ...account,
      groups: account.group_name ? { name: account.group_name } : null,
    };
  } catch (e) {
    if (!(e instanceof ApiFailure)) throw e;
    if (e.code === "SITE_CLOSED") {
      await signOut();
      return "closed";
    }
    if (["SESSION_REQUIRED", "PROFILE_MISSING", "INACTIVE"].includes(e.code)) {
      await signOut();
      return null;
    }
    throw e;
  }
}
export function checkIn() {
  return api("/v1/me/check-in", { method: "POST" });
}
export async function signOut() {
  const { error } = await browser().auth.signOut({ scope: "local" });
  if (error) throw error;
}
export async function login(
  team: boolean,
  identifier: string,
  password: string,
) {
  const client = browser();
  const email = team ? teamEmail(identifier) : identifier.trim();
  const { error } = await client.auth.signInWithPassword({ email, password });
  if (error) throw error;
  try {
    await checkIn();
  } catch (e) {
    if (e instanceof ApiFailure && e.code === "SITE_CLOSED") {
      const clock = await api<{ is_open: boolean }>("/v1/clock", { auth: false });
      await signOut();
      if (clock.is_open === false) return "/closed";
      throw new Error("Inactive account");
    }
    throw new Error("CHECK_IN_FAILED");
  }
  const account = await currentAccount();
  if (account === "closed") return "/closed";
  if (!account) throw new Error("Sign-in failed");
  return account.must_change_password
    ? "/team/new-password"
    : account.role === "founder"
      ? "/founder"
      : "/team";
}
/** Returns a message to show, or null when the password was changed. */
export async function savePassword(
  first: boolean,
  current: string,
  password: string,
) {
  try {
    await api("/v1/me/password", {
      method: "POST",
      body: { current_password: first ? null : current, new_password: password },
    });
    return null;
  } catch (e) {
    if (e instanceof ApiFailure) return e.friendly;
    return "Password could not be changed. Try again.";
  }
}
/** The API marks the password as changed in the same call. */
export async function finishPassword() {}
