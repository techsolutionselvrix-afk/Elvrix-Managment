"use client";
import { useQuery } from "@tanstack/react-query";
import { useState, useEffect } from "react";
import { indiaDay } from "./format";
import { connected } from "./supabase/browser";
import { api } from "./api";
import { z } from "zod";
const hour = z
  .string()
  .regex(/^\d\d:\d\d/)
  .transform((s) => s.slice(0, 5));
const schema = z.object({
  now: z.string(),
  is_open: z.boolean(),
  site_open: hour,
  site_close: hour,
  checkin_start: hour,
  checkin_end: hour,
  finalize_at: hour,
  is_working_day: z.boolean(),
});
const display = new Intl.DateTimeFormat("en-GB", {
  timeZone: "Asia/Kolkata",
  hour: "2-digit",
  minute: "2-digit",
});
async function sync() {
  const data = schema.parse(await api("/v1/clock", { auth: false }));
  const epoch = Date.parse(data.now);
  if (!Number.isFinite(epoch)) throw new Error("CLOCK_UNAVAILABLE");
  return { ...data, epoch, start: performance.now() };
}
export function useClock() {
  const query = useQuery({
    queryKey: ["clock"],
    enabled: connected,
    queryFn: sync,
    refetchOnWindowFocus: "always",
    refetchInterval: 300000,
    retry: 1,
    staleTime: 300000,
  });
  const [tick, set] = useState(0);
  useEffect(() => {
    const update = () => set(performance.now());
    update();
    const id = setInterval(update, 1000);
    window.addEventListener("focus", update);
    return () => {
      clearInterval(id);
      window.removeEventListener("focus", update);
    };
  }, []);
  const c = query.data;
  const currentDay = c ? indiaDay(c.epoch + Math.max(0, tick - c.start)) : null;
  const { refetch } = query;
  useEffect(() => {
    if (c && currentDay !== indiaDay(c.epoch)) void refetch();
  }, [c, currentDay, refetch]);
  if (!c) return { ...query, clock: null };
  const now = new Date(c.epoch + Math.max(0, tick - c.start));
  const today = indiaDay(now.getTime()),
    time = display.format(now);
  return {
    ...query,
    clock: {
      now,
      today,
      time,
      hours: c,
      open: time >= c.site_open && time < c.site_close,
      working: c.is_working_day,
    },
  };
}
