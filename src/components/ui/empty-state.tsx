import { Inbox } from "lucide-react";
export function EmptyState({
  title,
  children,
}: {
  title: string;
  children?: React.ReactNode;
}) {
  return (
    <div className="grid justify-items-center gap-2 py-6 text-quiet">
      <Inbox />
      <h3 className="text-text">{title}</h3>
      {children}
    </div>
  );
}
