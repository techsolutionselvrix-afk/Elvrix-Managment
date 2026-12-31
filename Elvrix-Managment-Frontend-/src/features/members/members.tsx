"use client";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import {
  Button,
  Dialog,
  Input,
  Select,
  Skeleton,
  EmptyState,
  ErrorState,
  PersonAvatar,
  useToast,
} from "@/components/ui";
import { values } from "@/components/shared";
import { Contact } from "@/components/contact";
import { usePhoto } from "@/lib/records";
import { uploadPhoto } from "@/lib/storage";
import { ApiFailure } from "@/lib/api";
import { friendly } from "@/lib/errors";
import { connected } from "@/lib/supabase/browser";
import {
  MemberCredentialsDialog,
  type Credentials,
} from "./member-credentials-dialog";
import {
  useDirectory,
  updateMember,
  createMember,
  resetMemberPassword,
  type Member,
} from "./queries";

export function Members() {
  if (!connected)
    return (
      <EmptyState title="Member accounts are unavailable">
        Connect Supabase to create a member or reset a password.
      </EmptyState>
    );
  return <Directory />;
}
function Photo({ of: p }: { of: Member }) {
  const photo = usePhoto(p.avatar_path);
  return <PersonAvatar name={p.full_name} src={photo.data} />;
}
function Directory() {
  const q = useDirectory();
  const client = useQueryClient();
  const [edit, set] = useState("");
  const [filter, select] = useState("");
  const [reset, ask] = useState<Member>();
  const [access, show] = useState<Credentials>();
  const [error, report] = useState("");
  const [sharing, setSharing] = useState(false);
  const [busy, wait] = useState(false);
  const lock = useRef(false);
  const toast = useToast();
  useEffect(() => {
    const clear = () => show(undefined);
    window.addEventListener("pagehide", clear);
    return () => {
      window.removeEventListener("pagehide", clear);
      clear();
    };
  }, []);
  function close() {
    if (!lock.current) {
      ask(undefined);
      set("");
      report("");
    }
  }
  async function run(task: () => Promise<void>, message: string) {
    if (lock.current) return;
    lock.current = true;
    wait(true);
    report("");
    try {
      await task();
    } catch (e) {
      // Say what to correct when the details themselves were refused.
      const fixable =
        (e instanceof ApiFailure && e.status === 422) ||
        (e as Error)?.message === "INVALID_PHOTO";
      report(fixable ? friendly(e) : message);
    } finally {
      lock.current = false;
      wait(false);
    }
  }
  function refresh() {
    for (const key of ["people", "groups", "attendance", "updates"])
      void client.invalidateQueries({ queryKey: [key] });
    void client.invalidateQueries({ queryKey: ["founder-dashboard"] });
  }
  if (!q.data)
    return q.error ? (
      <ErrorState message="Unable to load members." retry={q.refetch} />
    ) : (
      <Skeleton className="h-60" />
    );
  const { members, groups } = q.data;
  const groupName = (id: string) =>
    groups.find((g) => g.id === id)?.name || "Ungrouped";
  const current = members.find((m) => m.id === edit);
  async function share() {
    if (sharing) return;
    setSharing(true);
    const url = location.origin + "/team/login";
    try {
      if (navigator.share) await navigator.share({ text: url });
      else {
        await navigator.clipboard.writeText(url);
        toast("Link copied.");
      }
    } catch {
      toast("Sharing cancelled or unavailable.");
    } finally {
      setSharing(false);
    }
  }
  const failed = "The member was not created. Try again.";
  const problem = error && (
    <p className="text-absent" role="alert">
      {error}
    </p>
  );
  return (
    <>
      {q.error && (
        <ErrorState message="Unable to refresh members." retry={q.refetch} />
      )}
      {!groups.length && (
        <EmptyState title="Create a group first">
          <Link className="action" href="/founder/groups">
            Create a group
          </Link>
        </EmptyState>
      )}
      <div className="flex flex-wrap gap-3 items-end">
        <Select
          label="Group"
          value={filter}
          onChange={(e) => select(e.target.value)}
        >
          <option value="">All groups</option>
          {groups.map((g) => (
            <option key={g.id} value={g.id}>
              {g.name}
            </option>
          ))}
        </Select>
        <Button
          disabled={busy || !groups.length}
          onClick={() => {
            report("");
            set("new");
          }}
        >
          Create team member
        </Button>
        {!!members.length && (
          <Button loading={sharing} variant="secondary" onClick={share}>
            Share team link
          </Button>
        )}
      </div>
      {!edit && !reset && problem}
      {!members.length && <EmptyState title="No members yet" />}
      {members
        .filter((p) => !filter || p.group_id === filter)
        .map((p) => (
          <section
            key={p.id}
            className="panel flex flex-wrap items-center gap-3"
          >
            <Photo of={p} />
            <div className="min-w-0">
              <strong>{p.full_name}</strong>
              <p className="subtle">
                {p.team_id} · {groupName(p.group_id)} · {p.designation} ·{" "}
                {p.is_active ? "Active" : "Inactive"}
              </p>
              <Contact email={p.contact_email} phone={p.phone} />
            </div>
            <div className="flex flex-wrap ml-auto gap-2">
              <Button
                disabled={busy}
                variant="secondary"
                onClick={() => {
                  report("");
                  set(p.id);
                }}
              >
                Edit or move
              </Button>
              <Button
                disabled={busy}
                variant="secondary"
                onClick={() => {
                  report("");
                  ask(p);
                }}
              >
                Reset password
              </Button>
              <Button
                disabled={busy}
                variant="secondary"
                onClick={() =>
                  run(async () => {
                    await updateMember(p.id, { is_active: !p.is_active });
                    toast(
                      p.is_active
                        ? "Member deactivated."
                        : "Member reactivated.",
                    );
                    refresh();
                  }, "Unable to update this member.")
                }
              >
                {p.is_active ? "Deactivate" : "Reactivate"}
              </Button>
            </div>
          </section>
        ))}
      <Dialog
        title={edit === "new" ? "Create team member" : "Edit member"}
        open={!!edit}
        onClose={close}
      >
        <form
          key={edit}
          className="stack"
          onSubmit={(e) => {
            const { name, designation, group, email, phone } = values(e);
            const photo = e.currentTarget.querySelector<HTMLInputElement>(
              "input[type=file]",
            )?.files?.[0];
            if (name.length < 2) return report("Use 2 to 80 characters.");
            void run(
              async () => {
                if (edit === "new") {
                  const result = await createMember({
                    name,
                    designation,
                    group,
                  });
                  if (!result.ok)
                    return report(
                      [failed, result.issue].filter(Boolean).join(" "),
                    );
                  show({
                    ...result,
                    name,
                    group: groupName(group),
                    reset: false,
                  });
                } else {
                  await updateMember(edit, {
                    full_name: name,
                    designation,
                    group_id: group,
                    contact_email: email,
                    phone,
                  });
                  if (photo) await uploadPhoto(photo, edit);
                }
                if (edit !== "new") toast("Member updated.");
                set("");
                refresh();
              },
              edit === "new" ? failed : "Unable to update this member.",
            );
          }}
        >
          <fieldset className="stack" disabled={busy}>
            <Input
              label="Full name"
              name="name"
              required
              maxLength={80}
              defaultValue={current?.full_name}
            />
            <Input
              label="Designation"
              name="designation"
              defaultValue={current?.designation || ""}
            />
            <Select
              label="Group"
              name="group"
              required
              defaultValue={current?.group_id || ""}
            >
              <option value="">Choose a group</option>
              {groups.map((g) => (
                <option key={g.id} value={g.id}>
                  {g.name}
                </option>
              ))}
            </Select>
            {current && (
              <>
                <Input
                  label="Email"
                  name="email"
                  type="email"
                  defaultValue={current.contact_email || ""}
                />
                <Input
                  label="Phone"
                  name="phone"
                  type="tel"
                  maxLength={20}
                  defaultValue={current.phone || ""}
                />
                <Input
                  label="Photo"
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  help="JPEG, PNG or WebP up to 2 MB"
                />
              </>
            )}
            {edit && problem}
            <Button type="submit" loading={busy}>
              Save member
            </Button>
          </fieldset>
        </form>
      </Dialog>
      <Dialog title="Reset password?" open={!!reset} onClose={close}>
        {reset && (
          <div className="stack">
            <p>
              Replace the password for {reset.full_name} ({reset.team_id})?
              Their current password will stop working.
            </p>
            {problem}
            <Button disabled={busy} variant="secondary" onClick={close}>
              Cancel
            </Button>
            <Button
              loading={busy}
              onClick={() =>
                run(async () => {
                  const result = await resetMemberPassword(reset.id);
                  if (!result.ok)
                    return report(
                      result.missingId
                        ? "No Supabase Auth login found for " +
                            result.missingId +
                            ". No account was recreated."
                        : "Unable to reset the password. Try again.",
                    );
                  show({
                    ...result,
                    name: reset.full_name,
                    group: groupName(reset.group_id),
                    reset: true,
                  });
                  ask(undefined);
                }, "Unable to reset the password. Try again.")
              }
            >
              Confirm reset
            </Button>
          </div>
        )}
      </Dialog>
      {access && (
        <MemberCredentialsDialog
          details={access}
          close={() => show(undefined)}
        />
      )}
    </>
  );
}
