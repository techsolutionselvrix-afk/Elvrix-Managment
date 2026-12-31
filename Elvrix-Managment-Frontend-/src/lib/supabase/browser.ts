"use client";
import { createBrowserClient } from "@supabase/ssr";
import type { SupabaseClient } from "@supabase/supabase-js";
// Supabase is used only for sign-in sessions. All data goes through the API.
const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
export const connected = Boolean(url && key && process.env.NEXT_PUBLIC_API_URL);
let client: SupabaseClient | undefined;
export function browser() {
  if (!url || !key) throw new Error("SESSION_REQUIRED");
  client ??= createBrowserClient(url, key);
  return client;
}
