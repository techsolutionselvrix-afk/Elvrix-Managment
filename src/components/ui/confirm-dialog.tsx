import { Dialog, type DialogProps } from "./dialog";
import { Button } from "./button";
export function ConfirmDialog({
  onConfirm,
  action,
  children,
  ...props
}: DialogProps & { action: string; onConfirm: () => void }) {
  return (
    <Dialog {...props}>
      {children}
      <div className="flex justify-end gap-3 mt-5">
        <Button variant="secondary" onClick={props.onClose}>
          Cancel
        </Button>
        <Button variant="danger" onClick={onConfirm}>
          {action}
        </Button>
      </div>
    </Dialog>
  );
}
