import { FileText, X } from "lucide-react";
export function FileChip({
  name,
  onOpen,
  onRemove,
  progress,
  disabled,
}: {
  name: string;
  onOpen: () => void;
  onRemove?: () => void;
  progress?: number;
  disabled?: boolean;
}) {
  return (
    <div className="flex gap-2 items-center rounded-control bg-raised pl-3 mt-2">
      <FileText size={16} />
      <button
        type="button"
        disabled={disabled || progress !== undefined}
        onClick={onOpen}
        className="min-h-11 truncate flex-1 text-left"
      >
        {name}
      </button>
      {progress !== undefined && (
        <progress
          aria-label={name}
          className="w-1/4 accent-cyan"
          value={progress}
          max={100}
        />
      )}
      {onRemove && (
        <button
          type="button"
          disabled={disabled}
          className="size-11 grid place-items-center"
          aria-label={"Remove " + name}
          onClick={onRemove}
        >
          <X size={16} />
        </button>
      )}
    </div>
  );
}
