"use client";
import { useId, useState } from "react";
import { Eye, EyeOff } from "lucide-react";
import { Input, Select, PersonAvatar } from "./ui";
import { useWorkspace, type Person } from "@/lib/workspace";
export function Mark({ className = "size-10" }: { className?: string }) {
  const gradient = useId();
  return (
    <svg
      aria-label="Elvrix TechSolutions"
      role="img"
      viewBox="414 151 229 265"
      className={className}
      fill={`url(#${gradient})`}
    >
      <defs>
        <linearGradient
          id={gradient}
          gradientUnits="userSpaceOnUse"
          x1="529"
          x2="529"
          y1="151"
          y2="415"
        >
          <stop stopColor="var(--color-cyan)" />
          <stop offset=".32" stopColor="var(--color-logo-aqua)" />
          <stop offset=".65" stopColor="var(--color-logo-sky)" />
          <stop offset="1" stopColor="var(--color-blue)" />
        </linearGradient>
      </defs>
      <path
        className="arrow text-cyan"
        pathLength="1"
        d="M414 338 455.5 293.5 419 243 564.5 169.5 550 151.5 629.5 154.5 587 222.5 581 201 472.5 255.5 486 274 582 225 582 265 544.5 283.5 A15 15 0 0 0 514.5 283.5Z"
      />
      <path
        className="arrow text-blue"
        pathLength="1"
        d="M544.5 283.5 582 263 582 287 491.5 337.5 521.5 370 579 335.5 563 317.5 643 317.5 604 388 596.5 366.5 514 415.5 443.5 339 521.5 296 A15 15 0 0 0 544.5 283.5Z"
      />
    </svg>
  );
}
export function Password(props: React.ComponentProps<typeof Input>) {
  const [visible, set] = useState(false);
  return (
    <div className="relative">
      <Input
        required
        {...props}
        className="pr-12"
        type={visible ? "text" : "password"}
      />
      <button
        type="button"
        className="absolute top-7 right-0 size-11 grid place-items-center text-quiet"
        aria-label={visible ? "Hide password" : "Show password"}
        onClick={() => set(!visible)}
      >
        {visible ? <EyeOff size={18} /> : <Eye size={18} />}
      </button>
    </div>
  );
}
export function Tabs({
  options,
  value,
  change,
}: {
  options: string[];
  value: string;
  change: (v: string) => void;
}) {
  return (
    <div className="segment flex-wrap w-fit max-w-full">
      {options.map((o) => (
        <button
          key={o}
          type="button"
          className="whitespace-nowrap"
          aria-pressed={value === o}
          onClick={() => change(o)}
        >
          {o}
        </button>
      ))}
    </div>
  );
}
export function Identity({ p }: { p: Person }) {
  const { group } = useWorkspace();
  return (
    <span className="flex gap-3 items-center text-left min-w-0">
      <PersonAvatar name={p.name || p.id} src={p.photo} />
      <span className="min-w-0 break-words font-semibold">
        {p.name || p.id}
        <small className="block text-quiet font-normal text-xs">
          {p.id === "Founder" ? "Founder" : group(p.group)}
        </small>
      </span>
    </span>
  );
}
export function GroupSelect({
  all,
  ...props
}: Omit<React.ComponentProps<typeof Select>, "label"> & { all?: boolean }) {
  const { data } = useWorkspace();
  return (
    <Select label="Group" name="group" required={!all} {...props}>
      <option value="">{all ? "All groups" : "Choose a group"}</option>
      {data.groups.map((g) => (
        <option key={g.id} value={g.id}>
          {g.name}
        </option>
      ))}
    </Select>
  );
}
export function values(e: React.FormEvent<HTMLFormElement>) {
  e.preventDefault();
  return Object.fromEntries(
    Array.from(new FormData(e.currentTarget), ([k, v]) => [
      k,
      String(v).trim(),
    ]),
  ) as Record<string, string>;
}
