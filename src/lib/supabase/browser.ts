"use client";
import { createBrowserClient } from "@supabase/ssr";
const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
export const connected = Boolean(url && key);
export function browser() {
  if (!url || !key) throw new Error("SESSION_REQUIRED");
  return createBrowserClient(url, key);
}
export async function rpc(name: string, args?: Record<string, unknown>) {
  const { data, error } = await browser().rpc(name, args);
  if (error) throw error;
  return data as unknown;
}
