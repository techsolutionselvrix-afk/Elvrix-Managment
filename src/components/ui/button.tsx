import { LoaderCircle } from "lucide-react";
import { cn } from "@/lib/utils";
export function Button({
  variant = "primary",
  loading,
  disabled,
  children,
  className,
  type = "button",
  ...rest
}: React.ComponentProps<"button"> & {
  loading?: boolean;
  variant?: "primary" | "secondary" | "danger";
}) {
  return (
    <button
      {...rest}
      type={type}
      disabled={disabled || loading}
      aria-busy={loading}
      className={cn(
        "inline-flex items-center justify-center gap-2 rounded-control px-4 min-h-11 font-semibold transition-opacity hover:opacity-85",
        {
          primary: "bg-cyan text-ink",
          secondary: "bg-raised text-text",
          danger: "bg-absent text-ink",
        }[variant],
        className,
      )}
    >
      {loading && <LoaderCircle size={17} className="animate-spin" />}
      {children}
    </button>
  );
}
