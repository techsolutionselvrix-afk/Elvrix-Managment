import { AccountGate } from "@/features/auth/account-gate";
import { PasswordForm } from "@/features/profile/profile";
export default function Page() {
  return (
    <AccountGate>
      <main className="min-h-dvh grid place-items-center p-4">
        <div className="stack w-full max-w-md">
          <PasswordForm first />
        </div>
      </main>
    </AccountGate>
  );
}
