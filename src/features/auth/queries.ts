"use client";
import { browser } from "@/lib/supabase/browser";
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
  group_id: z.string().nullable(),
  groups: z.object({ name: z.string() }).nullish(),
  joined_on: z.string(),
  is_active: z.boolean(),
});
export async function currentAccount() {
  const client = browser();
  const {
    data: { user },
    error,
  } = await client.auth.getUser();
  if (error || !user) return null;
  const result = await client
    .from("profiles")
    .select(
      "id,role,team_id,must_change_password,full_name,designation,contact_email,phone,group_id,groups(name),joined_on,is_active",
    )
    .eq("id", user.id)
    .maybeSingle();
  if (result.error) throw result.error;
  if (!result.data) {
    const clock = await client.rpc("get_clock");
    if (clock.data?.is_open === false) return "closed";
    await signOut();
    return null;
  }
  const account = profile.parse(result.data);
  return account.is_active ? account : null;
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
  const result = await client.rpc("check_in");
  if (result.error?.message === "SITE_CLOSED") return "/closed";
  if (result.error) throw result.error;
  const account = await currentAccount();
  if (account === "closed") return "/closed";
  if (!account) throw new Error("Sign-in failed");
  return account.must_change_password
    ? "/team/new-password"
    : account.role === "founder"
      ? "/founder"
      : "/team";
}
export async function savePassword(
  first: boolean,
  current: string,
  password: string,
) {
  const client = browser();
  const {
    data: { user },
    error,
  } = await client.auth.getUser();
  if (error || !user?.email) return "Please sign in again.";
  if (!first) {
    const verified = await client.auth.signInWithPassword({
      email: user.email,
      password: current,
    });
    if (verified.error || verified.data.user?.id !== user.id)
      return "The current password is incorrect.";
  }
  const updated = await client.auth.updateUser({ password });
  if (updated.error)
    return updated.error.code === "same_password"
      ? "Choose a different password."
      : "Password could not be changed. Try again.";
  return null;
}
export async function finishPassword() {
  const result = await browser().rpc("password_changed");
  if (result.error) throw result.error;
}
