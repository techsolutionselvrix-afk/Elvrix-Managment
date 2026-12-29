"use client";
import { useId, useRef, useEffect } from "react";
import { X } from "lucide-react";
export type DialogProps = {
  title: string;
  open: boolean;
  onClose: () => void;
  children: React.ReactNode;
};
export function Dialog({
  title,
  open,
  onClose,
  children,
  drawer,
}: DialogProps & { drawer?: boolean }) {
  const ref = useRef<HTMLDialogElement>(null);
  const id = useId();
  useEffect(() => {
    const node = ref.current!;
    if (open) node.showModal();
    else node.close();
    return () => node.close();
  }, [open]);
  return (
    <dialog
      ref={ref}
      aria-labelledby={id}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      className={
        "panel backdrop:bg-ink/80 w-md " +
        (drawer ? "drawer ml-auto h-dvh max-h-dvh rounded-none" : "m-auto")
      }
    >
      <div className="flex justify-between items-center gap-2 mb-4">
        <h2 id={id}>{title}</h2>
        <button
          className="grid size-11 place-items-center"
          aria-label="Close"
          onClick={onClose}
        >
          <X size={20} />
        </button>
      </div>
      {children}
    </dialog>
  );
}
