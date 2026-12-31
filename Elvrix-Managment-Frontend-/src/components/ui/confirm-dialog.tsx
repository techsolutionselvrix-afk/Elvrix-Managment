import { Dialog, type DialogProps } from "./dialog";
import { Button } from "./button";
export function ConfirmDialog({
  onConfirm,
  busy = false,
  action,
  children,
  ...props
}: DialogProps & { busy?: boolean; action: string; onConfirm: () => void }) {
  return (
    <Dialog
      {...props}
      onClose={() => {
        if (!busy) props.onClose();
      }}
    >
      {children}
      <div className="flex justify-end gap-3 mt-5">
        <Button disabled={busy} variant="secondary" onClick={props.onClose}>
          Cancel
        </Button>
        <Button loading={busy} variant="danger" onClick={onConfirm}>
          {action}
        </Button>
      </div>
    </Dialog>
  );
}
