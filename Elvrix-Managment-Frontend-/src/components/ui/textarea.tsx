"use client";
import { FormField, type FieldProps } from "./form-field";
import { cn } from "@/lib/utils";
export function Textarea({
  label,
  help,
  error,
  id,
  className,
  ...props
}: FieldProps & React.ComponentProps<"textarea">) {
  return (
    <FormField {...{ label, help, error, id }}>
      {(field) => (
        <textarea {...props} {...field} className={cn("field", className)} />
      )}
    </FormField>
  );
}
