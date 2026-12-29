"use client";
import { ClockRing } from "@/components/motion/clock-ring";
import { useWorkspace, shift } from "@/lib/workspace";
import { useEffect } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
export default function Closed() {
  const {
    data: { hours },
    now,
    today,
    time,
  } = useWorkspace();
  const router = useRouter();
  const next = time >= hours.site_open ? shift(today, 1) : today;
  const left = Math.ceil(
    (Date.parse(next + "T" + hours.site_open + ":00+05:30") - now.getTime()) /
      1000,
  );
  const span =
    (Date.parse(next + "T" + hours.site_open + ":00+05:30") -
      Date.parse(shift(next, -1) + "T" + hours.site_close + ":00+05:30")) /
    1000;
  useEffect(() => {
    if (time >= hours.site_open && time < hours.site_close)
      router.replace("/team/login");
  }, [time, hours, router]);
  return (
    <main className="min-h-dvh grid place-items-center p-4">
      <section className="panel text-center stack">
        <ClockRing status="Waiting" progress={left / span}>
          <h2>{new Date(left * 1000).toISOString().slice(11, 19)}</h2>
        </ClockRing>
        <h1>The site is closed</h1>
        <p>Opens at {hours.site_open} IST</p>
        <Link className="nav-item justify-center" href="/founder/login">
          Founder login
        </Link>
      </section>
    </main>
  );
}
