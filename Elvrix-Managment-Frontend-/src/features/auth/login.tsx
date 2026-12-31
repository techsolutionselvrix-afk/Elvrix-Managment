"use client";
import { useState, useEffect } from "react";

import { useRouter } from "next/navigation";
import { ArrowRight, Clock3 } from "lucide-react";
import { Input, Button } from "@/components/ui";
import { Mark, Password, Tabs } from "@/components/shared";
import { useClock } from "@/lib/clock";
import { skipNextOpening } from "@/components/motion/opening";
import { currentAccount } from "./queries";
import { useQuery } from "@tanstack/react-query";
import { formatTime, formatDate } from "@/lib/format";
import { connected } from "@/lib/supabase/browser";
import { login } from "./queries";
export function Login({ team = false }: { team?: boolean }) {
  const { clock, error: clockError, refetch } = useClock();
  const now = clock?.now;
  const router = useRouter();

  const [message, show] = useState("");
  const [busy, wait] = useState(false);
  const account = useQuery({
    queryKey: ["me"],
    queryFn: currentAccount,
    enabled: connected,
    refetchOnMount: "always",
    retry: 1,
  });
  const open = clock?.open;
  useEffect(() => {
    if (!connected) return;
    if (team)
      document.cookie = "portal=team; Max-Age=31536000; Path=/; SameSite=Lax";
    const user = account.data;
    if (user && user !== "closed")
      router.replace(
        user.must_change_password
          ? "/team/new-password"
          : user.role === "founder"
            ? "/founder"
            : "/team",
      );
    else if (account.isSuccess && team && open === false)
      router.replace("/closed");
  }, [team, account.data, account.isSuccess, open, router]);
  return (
    <main className="min-h-dvh flex flex-col max-w-[1500px] mx-auto px-5 sm:px-12 lg:px-20 py-6 sm:py-10">
      <header className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-3 font-display text-xl font-bold">
          <Mark />
          Elvrix{" "}
          <span className="hidden sm:block text-quiet font-normal">
            Management
          </span>
        </div>
        <div className="flex items-center gap-2 text-quiet">
          <Clock3 size={16} className="text-cyan" />
          {now ? formatTime(now) + " IST" : "Server time unavailable"}
        </div>
      </header>
      <div className="flex-1 grid lg:grid-cols-[1.15fr_1fr] items-center gap-8 py-8">
        <div className="hidden lg:grid relative place-items-center dial aspect-square">
          <div className="absolute inset-0 mesh" />
          <svg
            viewBox="0 0 500 500"
            className="relative w-full text-blue"
            fill="none"
            stroke="currentColor"
          >
            {[228, 196, 161, 130].map((r, i) => (
              <circle
                key={r}
                cx="250"
                cy="250"
                r={r}
                opacity={i === 1 ? 0.6 : 0.28}
                strokeDasharray={i === 0 ? "2 7" : "none"}
              />
            ))}
            {Array.from({ length: 60 }, (_, i) => (
              <path
                key={i}
                d={i % 5 ? "M250 63v7" : "M250 61v18"}
                strokeWidth={i % 5 ? 1 : 3}
                className={i % 5 ? "text-blue" : "text-cyan"}
                transform={"rotate(" + i * 6 + " 250 250)"}
              />
            ))}
            <circle
              cx="250"
              cy="250"
              r="196"
              strokeWidth="3"
              className="text-cyan motion-reduce:transform-none"
              strokeDasharray="265 967"
              transform={
                "rotate(" + ((now?.getUTCSeconds() ?? 0) * 6 - 90) + " 250 250)"
              }
            />
            <circle
              cx="250"
              cy="250"
              r="130"
              strokeWidth="6"
              strokeDasharray="175 642"
              transform="rotate(96 250 250)"
            />
            <path d="M25 250H103M397 250H475M250 25V45M250 455V475" />
          </svg>
          <Mark className="absolute w-[29%] drop-shadow-[0_0_28px_var(--color-blue)]" />
          <div className="absolute bottom-[19%] text-xs tracking-widest text-quiet uppercase">
            {now && formatDate(now)}
          </div>
        </div>
        <section className="login-card panel stack mx-auto w-full max-w-md sm:p-9 gap-6 shadow-2xl">
          <Mark />
          <div>
            <h1>Welcome back</h1>
            <p className="subtle mt-1">Sign in to Elvrix Management</p>
          </div>
          <Tabs
            options={["Founder", "Team"]}
            value={team ? "Team" : "Founder"}
            change={(v) => router.push("/" + v.toLowerCase() + "/login")}
          />
          <form
            className="stack"
            onSubmit={async (e) => {
              e.preventDefault();
              if (!connected)
                return show("The account service is not configured.");
              if (busy || !clock || (team && !open)) return;
              const form = e.currentTarget;
              const fields = new FormData(form);
              wait(true);
              show("");
              try {
                const destination = await login(
                  team,
                  String(fields.get("identifier")),
                  String(fields.get("password")),
                );
                form.reset();
                skipNextOpening();
                window.location.replace(destination);
              } catch (e) {
                show(
                  (e as Error).message === "ACCOUNT_CHECK_FAILED"
                    ? "Unable to check your account. Try again."
                    : team
                      ? "Incorrect Team ID or password."
                      : "Incorrect email or password.",
                );
                wait(false);
              }
            }}
          >
            <Input
              label={team ? "Team ID" : "Email address"}
              name="identifier"
              type={team ? "text" : "email"}
              autoComplete="off"
              placeholder={team ? "ELX-001" : "you@company.com"}
              required
            />
            <Password label="Password" name="password" autoComplete="off" />
            <Button
              type="submit"
              disabled={
                !connected ||
                !!clockError ||
                !clock ||
                account.isPending ||
                (team && !open)
              }
              loading={busy || (connected && !clock && !clockError)}
              variant={connected ? "primary" : "secondary"}
            >
              Sign in <ArrowRight size={17} />
            </Button>
            {message && (
              <p role="status" className="text-waiting">
                {message}
              </p>
            )}
          </form>
          {!connected && (
            <p role="alert" className="text-waiting">
              Sign-in is unavailable. Ask the administrator to configure
              Supabase.
            </p>
          )}
          {connected && (clockError || account.error) && (
            <Button
              loading={account.isFetching}
              onClick={() => {
                void refetch();
                void account.refetch();
              }}
            >
              Retry connection
            </Button>
          )}
        </section>
      </div>
    </main>
  );
}
