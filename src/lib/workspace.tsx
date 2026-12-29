"use client";
import { createContext, useContext, useState, useEffect } from "react";
import { usePathname } from "next/navigation";
import type { Status } from "@/components/ui";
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
export const person = (id: string, joined = ""): Person => ({
  id,
  name: "",
  group: "",
  designation: "",
  active: true,
  email: "",
  phone: "",
  photo: "",
  joined,
});
export type Idea = {
  id: string;
  author: string;
  day: string;
  title: string;
  description: string;
  market: string;
  profit: string;
};
export type Work = {
  id: string;
  author: string;
  day: string;
  title: string;
  note: string;
  files: File[];
  follow: string;
  names: string;
};
export type Entry = {
  id: string;
  kind: "income" | "expense" | "payout";
  addedAt: string;
  addedBy: string;
  who: string;
  day: string;
  amount: number;
  note: string;
};
export type Change = {
  id: string;
  who: string;
  day: string;
  status: Status;
  reason: string;
  time: string;
};
export const defaults = {
  site_open: "10:30",
  site_close: "20:00",
  checkin_start: "11:00",
  checkin_end: "11:30",
  finalize_at: "19:30",
};
export type State = {
  people: Person[];
  team: string;
  groups: {
    id: string;
    name: string;
    description: string;
    can_manage_money?: boolean;
  }[];
  ideas: Idea[];
  work: Work[];
  entries: Entry[];
  changes: Change[];
  hours: typeof defaults;
  days: number[];
  holidays: { day: string; name: string }[];
  cycle: number;
};
const initial: State = {
  people: [person("Founder"), person("Team")],
  team: "Team",
  groups: [],
  ideas: [],
  work: [],
  entries: [],
  changes: [],
  hours: defaults,
  days: [1, 2, 3, 4, 5, 6],
  holidays: [],
  cycle: 14,
};
type WorkspacePatch = Omit<Partial<State>, "entries"> & {
  entries?: Array<
    Omit<Entry, "kind" | "addedAt" | "addedBy"> & {
      kind: string;
      addedAt?: string;
      addedBy?: string;
    }
  >;
};
const Context = createContext<{
  data: State;
  patch: (s: WorkspacePatch) => void;
  now: Date;
} | null>(null);
export function Workspace({ children }: { children: React.ReactNode }) {
  const [data, set] = useState(initial);
  const [now, tick] = useState<Date | null>(null);
  useEffect(() => {
    const update = () => tick(new Date());
    update();
    const timer = setInterval(update, 1000);
    window.addEventListener("focus", update);
    return () => {
      clearInterval(timer);
      window.removeEventListener("focus", update);
    };
  }, []);
  if (!now)
    return (
      <div
        className="grid min-h-dvh place-items-center text-cyan"
        role="status"
      >
        Elvrix Management
      </div>
    );
  return (
    <Context.Provider
      value={{
        data,
        patch: ({ entries, ...s }) =>
          set((d) => ({
            ...d,
            ...s,
            entries:
              entries?.map((x) => ({
                ...x,
                kind: x.kind as Entry["kind"],
                addedAt: x.addedAt ?? "",
                addedBy: x.addedBy ?? "",
              })) ?? d.entries,
          })),
        now,
      }}
    >
      {children}
    </Context.Provider>
  );
}
const dateFormat = new Intl.DateTimeFormat("en-CA", {
  timeZone: "Asia/Kolkata",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});
const timeFormat = new Intl.DateTimeFormat("en-GB", {
  timeZone: "Asia/Kolkata",
  hour: "2-digit",
  minute: "2-digit",
});
export const shift = (day: string, n: number) =>
  new Date(Date.parse(day) + n * 86400000).toISOString().slice(0, 10);
export const uid = () => crypto.randomUUID();
export const AccountContext = createContext<Person | null>(null);
export function useWorkspace() {
  const ctx = useContext(Context)!;
  const { data, now } = ctx;
  const founder = usePathname().startsWith("/founder");
  const me =
    useContext(AccountContext) ??
    data.people.find((p) => p.id === (founder ? "Founder" : data.team))!;
  const today = dateFormat.format(now),
    time = timeFormat.format(now);
  const group = (id: string) =>
    (me.group === id && me.groupName) ||
    data.groups.find((g) => g.id === id)?.name ||
    "Ungrouped";
  const name = (id: string) => data.people.find((p) => p.id === id)?.name || id;
  const people = data.people.filter(
    (p) =>
      p.id !== "Team" || p.name || data.work.some((w) => w.author === p.id),
  );
  const working = (day: string) =>
    data.days.includes(new Date(day).getUTCDay() || 7) &&
    !data.holidays.some((h) => h.day === day);
  const status = (id: string, day = today): Status =>
    data.changes.find((c) => c.day === day && c.who === id)?.status ??
    "Not marked";
  return {
    ...ctx,
    founder,
    me,
    today,
    time,
    group,
    name,
    people,
    working,
    status,
  };
}
