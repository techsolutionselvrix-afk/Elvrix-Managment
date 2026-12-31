"use client";
import { useEffect, useRef } from "react";
import { Mark } from "../shared";
const SKIP = "skip-opening";
/** Signing in reloads the page; do not play the animation twice in a row. */
export const skipNextOpening = () => sessionStorage.setItem(SKIP, "yes");
/** Plays on every full page load: a visit, a refresh, and after signing out. */
export function Opening() {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = ref.current!;
    const reveal = () => {
      el.hidden = true;
      if (window.location.pathname === "/")
        window.history.replaceState(
          null,
          "",
          /(^|; )portal=team/.test(document.cookie)
            ? "/team/login"
            : "/founder/login",
        );
    };
    if (sessionStorage.getItem(SKIP)) {
      // Later, because React runs effects twice in development.
      setTimeout(() => sessionStorage.removeItem(SKIP));
      reveal();
      return;
    }
    let stopped = false,
      kill = () => {};
    const end = () => {
      if (stopped) return;
      stopped = true;
      kill();
      reveal();
    };
    window.addEventListener("keydown", end);
    window.addEventListener("click", end);
    import("gsap")
      .then(({ gsap }) => {
        if (stopped) return;
        // Only the login pages have a card for the logo to land on.
        const card = document.querySelectorAll(".login-card");
        const timeline = gsap.timeline({ onComplete: end });
        const lines = Array.from(el.querySelectorAll("line"));
        const minute = (new Date().getUTCMinutes() + 30) % 60;
        kill = () => {
          timeline.kill();
          if (card.length)
            gsap.set(card, { clearProps: "transform,opacity" });
        };
        if (matchMedia("(prefers-reduced-motion:reduce)").matches) {
          timeline.to(el, { opacity: 0, duration: 0.15 });
          return;
        }
        const target = document
          .querySelector(".login-card svg")
          ?.getBoundingClientRect();
        const logo = el.querySelector(".symbol")!.getBoundingClientRect();
        timeline
          .from(el.querySelector(".point"), {
            opacity: 0,
            scale: 0,
            duration: 0.3,
          })
          .fromTo(
            el.querySelectorAll(".arrow"),
            {
              stroke: "currentColor",
              strokeDasharray: 1,
              strokeDashoffset: 1,
              strokeWidth: 3,
              fillOpacity: 0,
              opacity: 0,
              x: (i) => (i ? 180 : -180),
              y: (i) => (i ? 180 : -180),
            },
            {
              x: 0,
              y: 0,
              opacity: 1,
              strokeDashoffset: 0,
              strokeWidth: 0,
              fillOpacity: 1,
              duration: 1,
              ease: "power3.out",
            },
          )
          .to(el.querySelector(".point"), { opacity: 0, duration: 0.2 }, 1.1)
          .from([...lines.slice(minute + 1), ...lines.slice(0, minute + 1)], {
            opacity: 0,
            duration: 0.1,
            stagger: 0.01,
          })
          .set(lines[minute], { strokeWidth: 4 })
          .from(
            el.querySelectorAll("b"),
            { opacity: 0, y: 5, stagger: 0.03, duration: 0.12 },
            2,
          )
          .to(
            el.querySelector(".symbol"),
            {
              x: target
                ? target.x + target.width / 2 - logo.x - logo.width / 2
                : 0,
              y: target
                ? target.y + target.height / 2 - logo.y - logo.height / 2
                : 0,
              scale: target ? target.height / logo.height : 0.4,
              duration: 0.5,
            },
            2.6,
          )
          .to(el, { opacity: 0, duration: 0.5 }, 2.6);
        if (card.length)
          timeline.from(card, { opacity: 0, y: 28, duration: 0.5 }, 2.6);
      })
      .catch(end);
    return () => {
      stopped = true;
      kill();
      window.removeEventListener("click", end);
      window.removeEventListener("keydown", end);
    };
  }, []);
  return (
    <div
      ref={ref}
      aria-hidden
      data-opening
      className="fixed inset-0 z-50 bg-ink"
    >
      <div className="grid place-items-center h-full">
        <div className="relative grid place-items-center">
          <svg className="size-72 text-cyan" viewBox="0 0 240 240">
            {Array.from({ length: 60 }, (_, i) => (
              <line
                key={i}
                x1="120"
                x2="120"
                y1="5"
                y2={i % 5 ? 10 : 16}
                stroke="currentColor"
                transform={"rotate(" + 6 * i + " 120 120)"}
              />
            ))}
            <circle
              className="point"
              cx="120"
              cy="120"
              r="3"
              fill="currentColor"
            />
          </svg>
          <Mark className="symbol absolute size-36 overflow-visible" />
          <div className="absolute top-full mt-6 font-display text-xl">
            {Array.from("Elvrix Management", (s, i) => (
              <b key={i}>{s}</b>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
