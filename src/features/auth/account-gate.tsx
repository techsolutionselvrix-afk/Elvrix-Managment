"use client";
import { useQuery } from "@tanstack/react-query";
import { useQueryClient } from "@tanstack/react-query";
import { useSessionChanges } from "@/lib/session";
import { useClock } from "@/lib/clock";
import { usePhoto, attendanceKeys } from "@/lib/records";
import { ClockContext } from "@/lib/workspace";
import { checkIn, signOut } from "./queries";
import Link from "next/link";
import { useToast } from "@/components/ui";
import { useEffect, useRef } from "react";
import { usePathname, useRouter } from "next/navigation";
import { Skeleton, ErrorState } from "@/components/ui";
import { connected } from "@/lib/supabase/browser";
import { AccountContext } from "@/lib/workspace";
import { currentAccount } from "./queries";
export function AccountGate({ children }: { children: React.ReactNode }) {
  const path = usePathname();
  const router = useRouter();
  const q = useQuery({
    queryKey: ["me"],
    queryFn: currentAccount,
    enabled: connected,
    retry: 1,
    refetchOnWindowFocus: "always",
    refetchInterval: 30000,
    gcTime: 0,
  });
  useSessionChanges();
  const client = useQueryClient();
  const { clock, error, refetch } = useClock();
  const profile = q.data && q.data !== "closed" ? q.data : null;
  // Nothing but the password page opens before the first password change.
  const photo = usePhoto(
    profile?.must_change_password ? null : profile?.avatar_path,
  );
  const account =
    profile?.role === "member" && clock && !clock.open ? "closed" : q.data;
  const last = useRef("");
  const toast = useToast();
  const today = clock?.today,
    time = clock?.time,
    hours = clock?.hours;
  const founder = path.startsWith("/founder");
  const target =
    account === "closed"
      ? "/closed"
      : !account
        ? founder
          ? "/founder/login"
          : "/team/login"
        : account.must_change_password
          ? "/team/new-password"
          : account.role === "founder"
            ? "/founder"
            : "/team";
  const redirect =
    target !== path &&
    !(target === "/team" && !founder && path !== "/team/new-password") &&
    !(target === "/founder" && founder);
  useEffect(() => {
    if (!connected || !q.isSuccess || !redirect) return;
    if (target === "/closed" && profile)
      void signOut()
        .catch(() => client.invalidateQueries({ queryKey: ["me"] }))
        .finally(() => router.replace("/closed"));
    else router.replace(target);
  }, [q.isSuccess, redirect, target, router, profile, client]);
  useEffect(() => {
    if (!profile || redirect || !today || !time || !hours) return;
    const phase =
      time < hours.checkin_start
        ? "before"
        : time < hours.checkin_end
          ? "window"
          : time < hours.finalize_at
            ? "after"
            : "final";
    const key = [profile.id, today, phase, hours.checkin_start].join("/");
    if (last.current === key) return;
    // Only the founder is checked in automatically. Members press Check in.
    const check =
      profile.role === "founder" && (!last.current || phase === "window");
    last.current = key;
    const refresh = () => {
      for (const k of attendanceKeys)
        void client.invalidateQueries({ queryKey: [k] });
    };
    if (check)
      void checkIn()
        .then(refresh)
        .catch(() => {
          toast("Could not check in. Refresh to try again.");
          void client.invalidateQueries({ queryKey: ["me"] });
        });
    else refresh();
  }, [profile, redirect, today, time, hours, client, toast]);
  if (!connected)
    return (
      <main className="panel max-w-md mx-auto my-16 stack">
        <h1>Account service unavailable</h1>
        <p>Supabase is not configured. Contact the site administrator.</p>
        <Link
          className="action"
          href={founder ? "/founder/login" : "/team/login"}
        >
          Back to login
        </Link>
      </main>
    );
  if ((q.error && !q.data) || (error && !clock))
    return (
      <ErrorState
        message="Unable to check your account."
        retry={() => {
          void q.refetch();
          void refetch();
        }}
      />
    );
  if (!clock || !account || account === "closed" || redirect)
    return <Skeleton className="h-40 m-6" />;
  return (
    <ClockContext.Provider value={clock}>
      <AccountContext.Provider
        value={{
          id: account.id,
          teamId: account.team_id,
          name: account.full_name,
          active: account.is_active,
          designation: account.designation || "",
          email: account.contact_email || "",
          phone: account.phone || "",
          photo: photo.data || "",
          avatarPath: account.avatar_path ?? null,
          joined: account.joined_on,
          group: account.group_id || "",
          groupName: account.groups?.name,
        }}
      >
        {(q.error || error) && (
          <p role="alert" className="text-waiting text-center">
            Connection lost. Rechecking your session and site hours.
          </p>
        )}
        {children}
      </AccountContext.Provider>
    </ClockContext.Provider>
  );
}
