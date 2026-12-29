"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { motion } from "motion/react";
import {
  LayoutDashboard,
  CalendarCheck,
  Layers,
  Users,
  Wallet,
  NotebookPen,
  Lightbulb,
  Settings,
  User,
  Menu,
  ArrowLeftRight,
  LogOut,
  Clock3,
} from "lucide-react";
import { Mark, Identity } from "./shared";
import { SidePanel } from "./ui";
import { useWorkspace } from "@/lib/workspace";
import { useFinanceSession, useMoneyAccess } from "@/lib/finance-access";
import { connected } from "@/lib/supabase/browser";
import { signOut } from "@/features/auth/queries";
import { useToast } from "./ui";
import { formatDate, formatTime } from "@/lib/format";
const links = [
  ["", "Dashboard", LayoutDashboard],
  ["attendance", "Attendance", CalendarCheck],
  ["groups", "Groups", Layers],
  ["members", "Members", Users],
  ["payments", "Payments", Wallet],
  ["updates", "Work updates", NotebookPen],
  ["ideas", "Project ideas", Lightbulb],
  ["settings", "Settings", Settings],
  ["profile", "Profile", User],
  ["money", "Give money", Wallet],
] as const;
export function Portal({ children }: { children: React.ReactNode }) {
  const { founder, now, me, data, today, status } = useWorkspace();
  const [open, set] = useState(false);
  const [leaving, leave] = useState(false);
  const toast = useToast();
  useFinanceSession();
  const { allowed } = useMoneyAccess();
  const path = usePathname();
  const root = founder ? "/founder" : "/team";
  const items = links.filter(([k]) =>
    founder
      ? k !== "profile" && k !== "money"
      : k === "money"
        ? allowed
        : ["", "updates", "ideas", "profile"].includes(k),
  );
  const active = path.split("/")[2] || "";
  const nav = items.map(([k, label, Icon]) => (
    <Link
      key={k}
      href={root + (k ? "/" + k : "")}
      aria-current={active === k ? "page" : undefined}
      title={label}
      onClick={() => set(false)}
      className="nav-item"
    >
      <Icon size={19} />
      <span>{label}</span>
    </Link>
  ));
  const side = (
    <>
      <Link href={root} className="flex items-center gap-3 px-2 py-4 mb-7">
        <Mark />
        <span className="text-2xl font-display font-bold leading-tight">
          Elvrix
          <small className="block text-xs font-body text-quiet font-medium">
            {founder ? "Founder" : "Team"} portal
          </small>
        </span>
      </Link>
      <nav className="space-y-1">{nav}</nav>
      <div className="mt-auto pt-6">
        {connected ? (
          <button
            className="nav-item"
            disabled={leaving}
            title="Sign out"
            onClick={async () => {
              leave(true);
              try {
                await signOut();
                window.location.replace(root + "/login");
              } catch {
                leave(false);
                toast("Unable to sign out. Try again.");
              }
            }}
          >
            <LogOut size={18} />
            <span>{leaving ? "Signing out…" : "Sign out"}</span>
          </button>
        ) : (
          <Link
            className="nav-item"
            href={root + "/login"}
            title="Exit preview"
          >
            <LogOut size={18} />
            <span>Exit preview</span>
          </Link>
        )}
      </div>
    </>
  );
  const until = (at: string) =>
    (Date.parse(today + "T" + at + ":00+05:30") - now.getTime()) / 60000;
  const warning =
    until(data.hours.site_close) <= 10 && until(data.hours.site_close) > 0
      ? "The site closes at " + data.hours.site_close
      : status(me.id) === "Waiting" &&
          until(data.hours.finalize_at) <= 30 &&
          until(data.hours.finalize_at) > 0
        ? "Submit your work before " +
          data.hours.finalize_at +
          " to confirm attendance"
        : "";
  return (
    <div className={founder ? "founder-shell" : "team-shell"}>
      <aside
        className={
          "fixed inset-y-0 left-0 flex-col w-60 p-4 overflow-auto bg-surface/60 border-r border-raised hidden " +
          (founder ? "sm:flex sm:max-lg:w-20 sm:max-lg:px-2" : "lg:flex")
        }
      >
        {side}
      </aside>
      {!founder && (
        <nav
          className={
            "fixed inset-x-0 bottom-0 z-10 lg:hidden bg-surface border-t border-raised grid py-2 " +
            (allowed
              ? "grid-cols-5 text-center [&_span]:text-[10px] [&_span]:leading-tight"
              : "grid-cols-4")
          }
        >
          {nav}
        </nav>
      )}
      <SidePanel title="Navigation" open={open} onClose={() => set(false)}>
        {side}
      </SidePanel>
      <div
        className={
          "lg:ml-60 " + (founder ? "sm:max-lg:ml-20" : "pb-24 lg:pb-0")
        }
      >
        <header className="flex items-center gap-3 border-b border-raised px-4 sm:px-8 py-3">
          <button
            aria-label="Menu"
            onClick={() => set(true)}
            className={
              "size-11 grid place-items-center " +
              (founder ? "sm:hidden" : "lg:hidden")
            }
          >
            <Menu />
          </button>
          <span className="text-quiet hidden md:inline">{formatDate(now)}</span>
          <span className="flex items-center gap-2 text-cyan text-xs sm:text-sm">
            <Clock3 size={16} />
            {formatTime(now)} IST
          </span>
          {!connected && (
            <Link
              href={founder ? "/team" : "/founder"}
              className="ml-auto nav-item"
              title="Switch preview"
            >
              <ArrowLeftRight size={16} />
              {founder ? "Team" : "Founder"}
            </Link>
          )}
          <Link
            className="hidden sm:block"
            href={root + (founder ? "/settings" : "/profile")}
          >
            <Identity p={me} />
          </Link>
        </header>
        <main
          className={
            "mx-auto p-4 sm:p-8 space-y-6 " +
            (founder ? "max-w-[1280px]" : "max-w-[1100px]")
          }
        >
          <div className="flex flex-wrap justify-between items-center gap-2">
            <h1>{items.find(([k]) => k === active)?.[1]}</h1>
            <span className="text-xs text-quiet">
              {connected
                ? "Live accounts · Dashboard in preview"
                : "Local preview · Refresh clears data"}
            </span>
          </div>
          {!founder && warning && (
            <p className="panel text-waiting">{warning}</p>
          )}
          <motion.div key={path} className="space-y-5 page-enter">
            {children}
          </motion.div>
        </main>
      </div>
    </div>
  );
}
