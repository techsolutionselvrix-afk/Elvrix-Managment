import { Dialog, type DialogProps } from "./dialog";
export function SidePanel(props: DialogProps) {
  return <Dialog {...props} drawer />;
}
