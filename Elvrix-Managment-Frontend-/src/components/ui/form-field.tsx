"use client";
import { useId } from "react";
export type FieldProps = {
  label: string;
  help?: string;
  error?: string;
  id?: string;
};
export function FormField({
  label,
  help,
  error,
  id,
  children,
}: FieldProps & {
  children: (props: {
    id: string;
    "aria-invalid": boolean;
    "aria-describedby"?: string;
  }) => React.ReactNode;
}) {
  const generated = useId();
  const key = id ?? generated;
  return (
    <div className="min-w-0 space-y-2">
      <label className="block font-medium" htmlFor={key}>
        {label}
      </label>
      {children({
        id: key,
        "aria-invalid": !!error,
        "aria-describedby": help || error ? key + "-hint" : undefined,
      })}
      <div id={key + "-hint"} className="text-xs text-quiet empty:hidden">
        {help}
        {error && (
          <p role="alert" className="mt-1 text-absent">
            {error}
          </p>
        )}
      </div>
    </div>
  );
}
