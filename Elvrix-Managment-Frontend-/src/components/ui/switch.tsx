"use client";
import { FormField, type FieldProps } from "./form-field";
import { cn } from "@/lib/utils";
export function Switch({
  label,
  help,
  error,
  id,
  className,
  checked,
  onCheckedChange,
  ...props
}: FieldProps &
  React.ComponentProps<"button"> & {
    checked: boolean;
    onCheckedChange: (checked: boolean) => void;
  }) {
  return (
    <FormField {...{ label, help, error, id }}>
      {(field) => (
        <button
          {...props}
          {...field}
          type="button"
          role="switch"
          aria-checked={checked}
          onClick={() => onCheckedChange(!checked)}
          className={cn("group min-h-11 min-w-12", className)}
        >
          <span className="block rounded-full p-1 bg-raised group-aria-checked:bg-cyan">
            <span className="block size-4 rounded-full bg-text group-aria-checked:bg-ink group-aria-checked:translate-x-6 transition-transform" />
          </span>
        </button>
      )}
    </FormField>
  );
}
