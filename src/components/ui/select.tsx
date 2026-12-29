"use client";
import { FormField, type FieldProps } from "./form-field";
import { cn } from "@/lib/utils";
export function Select({
  label,
  help,
  error,
  id,
  className,
  ...props
}: FieldProps & React.ComponentProps<"select">) {
  return (
    <FormField {...{ label, help, error, id }}>
      {(field) => (
        <select {...props} {...field} className={cn("field", className)} />
      )}
    </FormField>
  );
}
