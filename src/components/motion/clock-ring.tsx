"use client";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { statuses, type Status } from "../ui/status-badge";
export function ClockRing({
  status,
  progress,
  children,
}: {
  status: Status;
  progress?: number;
  children?: React.ReactNode;
}) {
  const { icon: Icon, color, fraction } = statuses[status];
  const reduced = useReducedMotion();
  return (
    <div className={"relative w-52 max-w-full aspect-square mx-auto " + color}>
      <svg viewBox="0 0 200 200" aria-hidden className="w-full">
        {Array.from({ length: 60 }, (_, i) => (
          <path
            key={i}
            d={i % 5 ? "M100 2v4" : "M100 1v8"}
            stroke="currentColor"
            opacity={i % 5 ? 0.32 : 0.8}
            strokeWidth="1.6"
            transform={"rotate(" + i * 6 + " 100 100)"}
          />
        ))}
        <circle
          cx="100"
          cy="100"
          r="80"
          fill="none"
          stroke="var(--color-raised)"
          strokeWidth="10"
        />
        <motion.circle
          cx="100"
          cy="100"
          r="80"
          transform="rotate(-90 100 100)"
          fill="none"
          strokeLinecap="round"
          strokeWidth="10"
          initial={false}
          animate={{
            pathLength: Math.max(0, Math.min(1, progress ?? fraction)),
            stroke: "var(--color-" + color.slice(5) + ")",
          }}
          transition={{ duration: reduced ? 0 : 0.7 }}
        />
      </svg>
      <div
        aria-live="polite"
        className="absolute inset-0 grid place-items-center"
      >
        {children ?? (
          <AnimatePresence initial={false}>
            <motion.div
              key={status}
              initial={{ opacity: 0, scale: reduced ? 1 : 1.15 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{
                duration: reduced ? 0.15 : 0.2,
                delay: !reduced && status === "Present" ? 0.7 : 0,
              }}
              className="grid justify-items-center gap-1 text-xl font-display font-semibold"
            >
              <Icon size={34} />
              {status}
            </motion.div>
          </AnimatePresence>
        )}
      </div>
    </div>
  );
}
