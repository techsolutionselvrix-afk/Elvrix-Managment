"use client";
import { useQuery } from "@tanstack/react-query";
import { useEffect } from "react";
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
  const account = q.data;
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
    if (connected && q.isSuccess && redirect) router.replace(target);
  }, [q.isSuccess, redirect, target, router]);
  if (!connected) return children;
  if (q.error)
    return (
      <ErrorState message="Unable to check your account." retry={q.refetch} />
    );
  if (!account || account === "closed" || redirect)
    return <Skeleton className="h-40 m-6" />;
  return (
    <AccountContext.Provider
      value={{
        id: account.id,
        teamId: account.team_id,
        name: account.full_name,
        active: account.is_active,
        designation: account.designation || "",
        email: account.contact_email || "",
        phone: account.phone || "",
        photo: "",
        joined: account.joined_on,
        group: account.group_id || "",
        groupName: account.groups?.name,
      }}
    >
      {children}
    </AccountContext.Provider>
  );
}
