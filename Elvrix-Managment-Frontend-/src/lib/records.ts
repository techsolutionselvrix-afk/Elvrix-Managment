"use client";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState, useRef } from "react";
import { api } from "./api";
import { z } from "zod";
import { friendly } from "./errors";
import { useToast } from "@/components/ui/toast-provider";
export const refresh = {
  refetchOnWindowFocus: "always",
  retry: 1,
  staleTime: 10000,
  refetchOnMount: "always",
} as const;
const group = z.object({
  id: z.string(),
  name: z.string(),
  description: z.string().nullable(),
});
const profile = z.object({
  id: z.string(),
  full_name: z.string(),
  team_id: z.string(),
  designation: z.string().nullable(),
  is_active: z.boolean(),
  role: z.enum(["founder", "member"]),
  group_id: z.string().nullable(),
  avatar_path: z.string().nullable(),
  contact_email: z.string().nullable(),
  phone: z.string().nullable(),
});
export type Profile = z.infer<typeof profile>;
export function useGroups() {
  return useQuery({
    ...refresh,
    queryKey: ["groups"],
    queryFn: async () => group.array().parse(await api("/v1/groups")),
  });
}
export function usePeople() {
  return useQuery({
    ...refresh,
    queryKey: ["people", {}],
    queryFn: async () => profile.array().parse(await api("/v1/people")),
  });
}
export const cash = z.coerce.number().finite();
const founderData = z.object({
  total_groups: z.number(),
  total_people: z.number(),
  today: z.record(z.string(), z.number()).nullable(),
  my_received: cash,
  company_income: cash,
  company_expense: cash,
  paid_to_people: cash,
  company_balance: cash,
});
const memberData = z.object({
  today_status: z.string(),
  checked_in_at: z.string().nullable(),
  received: cash,
  present_days: z.number(),
  absent_days: z.number(),
  work_updates: z.number(),
  ideas: z.number(),
  idea_due_on: z.string(),
});
export function useFounder(enabled = true) {
  return useQuery({
    ...refresh,
    enabled,
    queryKey: ["founder-dashboard"],
    refetchInterval: 30000,
    queryFn: async () => founderData.parse(await api("/v1/founder/dashboard")),
  });
}
export function useMember(enabled = true) {
  return useQuery({
    ...refresh,
    enabled,
    queryKey: ["my-dashboard"],
    refetchInterval: 60000,
    queryFn: async () => memberData.parse(await api("/v1/me/dashboard")),
  });
}
export const dashboards = ["my-dashboard", "founder-dashboard"];
export const attendanceKeys = [
  ...dashboards,
  "attendance",
  "my-attendance",
  "attendance-changes",
];
export function useSave() {
  const client = useQueryClient();
  const toast = useToast();
  const lock = useRef(false);
  const [busy, set] = useState(false),
    [problem, report] = useState("");
  async function save(
    task: () => Promise<unknown>,
    keys: string[],
    message: string,
    done?: () => void,
  ) {
    if (lock.current) return;
    lock.current = true;
    set(true);
    report("");
    try {
      if (!navigator.onLine) throw new Error("Offline");
      await task();
      await Promise.all(
        keys.map((key) => client.invalidateQueries({ queryKey: [key] })),
      );
      done?.();
      toast(message);
    } catch (e) {
      report(friendly(e));
      if ((e as Error)?.message === "SITE_CLOSED")
        void client.invalidateQueries({ queryKey: ["clock"] });
    } finally {
      set(false);
      lock.current = false;
    }
  }
  return { save, busy, problem, report };
}
export function usePhoto(path?: string | null) {
  return useQuery({
    queryKey: ["avatar", path],
    enabled: !!path,
    staleTime: 240000,
    refetchInterval: 240000,
    retry: 1,
    queryFn: async () => {
      if (!path) return "";
      const r = await api<{ url: string }>("/v1/files/url", {
        query: { bucket: "avatars", path },
      });
      return r.url;
    },
  });
}
export function useSettings(enabled = true) {
  return useQuery({
    ...refresh,
    enabled,
    queryKey: ["settings"],
    queryFn: async () => {
      const data = await api("/v1/settings");
      return z
        .object({
          site_open: z.string(),
          site_close: z.string(),
          checkin_start: z.string(),
          checkin_end: z.string(),
          finalize_at: z.string(),
          working_days: z.array(z.number()),
          idea_cycle_days: z.number(),
        })
        .parse(data);
    },
  });
}
export function useHolidays() {
  return useQuery({
    ...refresh,
    queryKey: ["holidays"],
    queryFn: async () =>
      z
        .array(z.object({ day: z.string(), name: z.string() }))
        .parse(await api("/v1/holidays")),
  });
}
