"use client";
import Link from "next/link";
import { animate, useReducedMotion } from "motion/react";
import { useEffect, useRef } from "react";
export function StatTile({
  label,
  value,
  href,
  format = String,
}: {
  label: string;
  value: number;
  href?: string;
  format?: (n: number) => string;
}) {
  const ref = useRef<HTMLSpanElement>(null);
  const reduce = useReducedMotion();
  const previous = useRef<number | null>(null);
  useEffect(() => {
    const node = ref.current;
    const first = previous.current === null;
    previous.current = value;
    if (!node || reduce || !first) {
      if (node) node.textContent = format(value);
      return;
    }
    const controls = animate(0, value, {
      duration: 0.7,
      onUpdate: (n) => (node.textContent = format(Math.round(n))),
    });
    return () => controls.stop();
  }, [value, reduce, format]);
  const content = (
    <div className="panel">
      <p className="text-quiet">{label}</p>
      <span className="font-display text-5xl font-semibold" ref={ref}>
        {format(value)}
      </span>
    </div>
  );
  return href ? <Link href={href}>{content}</Link> : content;
}
