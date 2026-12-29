"use client";
import { FormField, type FieldProps } from "./form-field";
import { cn } from "@/lib/utils";
export function Input({
  label,
  help,
  error,
  id,
  className,
  ...props
}: FieldProps & React.ComponentProps<"input">) {
  return (
    <FormField {...{ label, help, error, id }}>
      {(field) => (
        <input {...props} {...field} className={cn("field", className)} />
      )}
    </FormField>
  );
}
