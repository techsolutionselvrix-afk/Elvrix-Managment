"use client";
import { UploadCloud } from "lucide-react";
import { useRef, useState } from "react";
import { fileError, types } from "@/lib/file-validation";
export function FileDrop({
  files,
  onChange,
  disabled,
  error,
}: {
  files: File[];
  onChange: (files: File[]) => void;
  disabled?: boolean;
  error?: string;
}) {
  const ref = useRef<HTMLInputElement>(null);
  const [issue, set] = useState<string>();
  function add(list: FileList | null) {
    if (disabled || !list?.length) return;
    const next = [...files, ...list];
    const problem = fileError(next);
    set(problem);
    if (!problem) onChange(next);
  }
  return (
    <div>
      <input
        type="file"
        multiple
        hidden
        ref={ref}
        accept={Object.keys(types)
          .map((t) => "." + t)
          .join(",")}
        disabled={disabled}
        onChange={(e) => {
          add(e.target.files);
          e.target.value = "";
        }}
      />
      <button
        type="button"
        disabled={disabled}
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => {
          e.preventDefault();
          add(e.dataTransfer.files);
        }}
        onClick={() => ref.current?.click()}
        className="grid justify-items-center gap-2 w-full border border-dashed border-quiet/50 rounded-control p-6 hover:border-cyan"
      >
        <UploadCloud className="text-cyan" />
        <span>
          Drop files or <span className="text-cyan">browse</span>
        </span>
        <span className="text-quiet text-xs">
          Up to 5 PDF, XLS, XLSX or CSV files · 10 MB each
        </span>
      </button>
      {(error || issue) && (
        <p role="alert" className="mt-2 text-absent">
          {error || issue}
        </p>
      )}
    </div>
  );
}
