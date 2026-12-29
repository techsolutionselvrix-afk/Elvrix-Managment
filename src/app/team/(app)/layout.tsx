import { Portal } from "@/components/portal";
import { AccountGate } from "@/features/auth/account-gate";
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <AccountGate>
      <Portal>{children}</Portal>
    </AccountGate>
  );
}
