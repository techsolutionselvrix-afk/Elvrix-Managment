"use client";
import { useState } from "react";
import { Button, Dialog, ConfirmDialog } from "@/components/ui";
export type Credentials = {
  name: string;
  group: string;
  teamId: string;
  password: string;
  reset: boolean;
};
export function MemberCredentialsDialog({
  details,
  close,
}: {
  details: Credentials;
  close: () => void;
}) {
  const [visible, reveal] = useState(false);
  const [closing, ask] = useState(false);
  const [message, report] = useState("");
  const [busy, set] = useState(false);
  const { teamId, password, name, group, reset } = details;
  const text = [
    "Welcome to Elvrix Management",
    "Login: " + location.origin + "/team/login",
    "Team ID: " + teamId,
    "Password: " + password,
    "You will set your own password at first login.",
  ].join("\n");
  async function copy(value: string) {
    set(true);
    try {
      await navigator.clipboard.writeText(value);
      report("Copied.");
    } catch {
      report("Clipboard unavailable. Select and copy the details manually.");
    } finally {
      set(false);
    }
  }
  async function share() {
    if (!navigator.share) {
      report("Use Copy all, then paste the message in WhatsApp.");
      window.open("https://web.whatsapp.com/", "_blank", "noopener,noreferrer");
      return;
    }
    set(true);
    try {
      await navigator.share({ text });
    } catch {
      report("Sharing cancelled or unavailable.");
    } finally {
      set(false);
    }
  }
  return (
    <>
      <Dialog
        open
        title={reset ? "New password" : "Member created"}
        onClose={() => ask(true)}
      >
        <div className="stack">
          <p>
            <strong>{name}</strong> · {group}
          </p>
          <div>
            <h3>Team ID</h3>
            <div className="flex items-center justify-between gap-2">
              <code>{teamId}</code>
              <Button
                disabled={busy}
                variant="secondary"
                aria-label="Copy Team ID"
                onClick={() => copy(teamId)}
              >
                Copy
              </Button>
            </div>
          </div>
          <div>
            <h3>Password</h3>
            <div className="flex flex-wrap gap-2 items-center">
              <code className="mr-auto select-all">
                {visible ? password : "•".repeat(14)}
              </code>
              <Button variant="secondary" onClick={() => reveal(!visible)}>
                {visible ? "Hide" : "Show"}
              </Button>
              <Button
                disabled={busy}
                variant="secondary"
                aria-label="Copy password"
                onClick={() => copy(password)}
              >
                Copy
              </Button>
            </div>
          </div>
          <p className="text-waiting">
            Save this password now. It cannot be seen again, only reset.
          </p>
          <Button disabled={busy} onClick={() => copy(text)}>
            Copy all
          </Button>
          <Button disabled={busy} variant="secondary" onClick={share}>
            Send on WhatsApp
          </Button>
          <p className="subtle">
            Choose WhatsApp in the share menu. On desktop, copy the message and
            paste it into WhatsApp.
          </p>
          <p role="status">{message}</p>
        </div>
      </Dialog>
      <ConfirmDialog
        open={closing}
        title="Have you saved the password?"
        action="Close"
        onClose={() => ask(false)}
        onConfirm={close}
      >
        You will need to reset it if you lose it.
      </ConfirmDialog>
    </>
  );
}
