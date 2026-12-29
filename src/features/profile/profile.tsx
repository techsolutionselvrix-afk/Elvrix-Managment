"use client";
import { useState, useEffect } from "react";
import { Button, Input, PersonAvatar, useToast } from "@/components/ui";
import { values, Password } from "@/components/shared";
import { useSave } from "@/lib/records";
import { Problem } from "@/components/ui/query-state";
import { saveProfile } from "./queries";
import { useWorkspace } from "@/lib/workspace";
import { useRouter } from "next/navigation";
import { connected } from "@/lib/supabase/browser";
import { savePassword, finishPassword } from "@/features/auth/queries";
import { passwordSchema } from "@/features/auth/schema";
import { useQueryClient } from "@tanstack/react-query";
export function PasswordForm({ first = false }: { first?: boolean }) {
  const [error, set] = useState("");
  const [busy, wait] = useState(false);
  const [saved, mark] = useState(false);
  const router = useRouter();
  const queries = useQueryClient();
  const toast = useToast();
  return (
    <form
      className="stack panel"
      onSubmit={async (e) => {
        e.preventDefault();
        if (busy) return;
        if (!connected) return set("Connect Supabase to change your password.");
        const form = e.currentTarget;
        let changed = saved;
        wait(true);
        set("");
        try {
          if (!saved) {
            const fields = new FormData(form);
            const parsed = passwordSchema.safeParse(Object.fromEntries(fields));
            if (!parsed.success) return set(parsed.error.issues[0].message);
            const issue = await savePassword(
              first,
              String(fields.get("current") ?? ""),
              parsed.data.password,
            );
            if (issue) return set(issue);
            form.reset();
            changed = true;
          }
          if (first) {
            mark(true);
            await finishPassword();
            await queries.invalidateQueries({ queryKey: ["me"] });
            router.replace("/team");
          }
          toast("Password changed");
        } catch {
          set(
            changed
              ? "Password updated. Retry to finish signing in."
              : "Unable to change your password. Try again.",
          );
        } finally {
          wait(false);
        }
      }}
    >
      <h2>{first ? "Set your password" : "Change password"}</h2>
      {!saved && (
        <fieldset className="stack" disabled={busy}>
          {!first && (
            <Password
              label="Current password"
              name="current"
              autoComplete="off"
            />
          )}
          <Password
            label="New password"
            name="password"
            autoComplete="new-password"
            help="At least 10 characters"
          />
          <Password
            label="Repeat new password"
            name="again"
            autoComplete="new-password"
          />
        </fieldset>
      )}
      {error && (
        <p role="alert" className="text-absent">
          {error}
        </p>
      )}
      <Button type="submit" loading={busy}>
        {saved ? "Finish sign-in" : "Change password"}
      </Button>
    </form>
  );
}
export function Profile() {
  const { me, founder } = useWorkspace();
  const [file, choose] = useState<File>();
  const [preview, set] = useState("");
  const { save, busy, problem, report } = useSave();
  useEffect(
    () => () => {
      if (preview) URL.revokeObjectURL(preview);
    },
    [preview],
  );
  return (
    <div className="pair items-start">
      <form
        className="stack panel"
        onSubmit={(e) => {
          const f = values(e);
          if (!f.name) return report("Enter your name.");
          const form = e.currentTarget;
          void save(
            () => saveProfile(me.id, f, file, me.avatarPath),
            ["me", "people", "updates", "attendance"],
            "Profile saved.",
            () => {
              choose(undefined);
              set("");
              const input =
                form.querySelector<HTMLInputElement>("input[type=file]");
              if (input) input.value = "";
            },
          );
        }}
      >
        <h2>Personal details</h2>
        <fieldset className="stack" disabled={busy}>
          <PersonAvatar src={preview || me.photo} name={me.name || me.id} />
          <Input
            label="Photo"
            type="file"
            accept="image/png,image/jpeg,image/webp"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (!file) return;
              if (
                file.size > 2097152 ||
                !["image/jpeg", "image/png", "image/webp"].includes(file.type)
              ) {
                choose(undefined);
                set("");
                e.target.value = "";
                return report("Choose a JPEG, PNG or WebP up to 2 MB.");
              }
              report("");
              choose(file);
              set(URL.createObjectURL(file));
            }}
          />
          <Input
            label="Full name"
            name="name"
            required
            minLength={2}
            maxLength={80}
            defaultValue={me.name}
          />
          <Input
            label="Email"
            name="email"
            type="email"
            defaultValue={me.email}
          />
          <Input
            label="Phone"
            name="phone"
            type="tel"
            defaultValue={me.phone}
          />
          {!founder && (
            <>
              <Input label="Team ID" disabled value={me.teamId ?? me.id} />
              <Input label="Group" disabled value={me.groupName ?? ""} />
              <Input label="Designation" disabled value={me.designation} />
            </>
          )}
          <Problem message={problem} />
          <Button loading={busy} type="submit">
            Save profile
          </Button>
        </fieldset>
      </form>
      <PasswordForm />
    </div>
  );
}
