import { cn } from "@/lib/utils";
export function Skeleton({ className }: { className?: string }) {
  return (
    <div
      role="status"
      className={cn("h-5 rounded-control bg-raised animate-pulse", className)}
    >
      <span className="sr-only">Loading</span>
    </div>
  );
}
