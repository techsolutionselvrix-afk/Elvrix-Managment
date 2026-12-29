"use client";
import { createContext, useContext } from "react";
import { usePathname } from "next/navigation";
import type { useClock } from "./clock";
export type Person = {
  teamId?: string;
  groupName?: string;
  id: string;
  name: string;
  group: string;
  designation: string;
  active: boolean;
  email: string;
  phone: string;
  photo: string;
  joined: string;
};

export const shift = (day: string, n: number) =>
  new Date(Date.parse(day) + n * 86400000).toISOString().slice(0, 10);
export const uid = () => crypto.randomUUID();
export const AccountContext = createContext<
  (Person & { avatarPath: string | null }) | null
>(null);
export const ClockContext = createContext<NonNullable<
  ReturnType<typeof useClock>["clock"]
> | null>(null);
export function useWorkspace() {
  const me = useContext(AccountContext);
  const clock = useContext(ClockContext);
  const founder = usePathname().startsWith("/founder");
  if (!me || !clock) throw new Error("Account and server time are required.");
  return { me, founder, ...clock };
}
