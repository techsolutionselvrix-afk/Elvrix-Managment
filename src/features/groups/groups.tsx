"use client";
import { useState } from "react";
import Link from "next/link";
import { useWorkspace, uid } from "@/lib/workspace";
import {
  Button,
  Input,
  Textarea,
  Dialog,
  ConfirmDialog,
  EmptyState,
} from "@/components/ui";
import { values } from "@/components/shared";
export function Groups() {
  const { data, patch } = useWorkspace();
  const [edit, set] = useState("");
  const [remove, ask] = useState("");
  const [error, report] = useState("");
  const current = data.groups.find((g) => g.id === edit);
  const close = () => {
    set("");
    report("");
  };
  return (
    <>
      <Button onClick={() => set("new")}>Create group</Button>
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {data.groups.map((g) => {
          const count = data.people.filter((p) => p.group === g.id).length;
          return (
            <section key={g.id} className="panel stack">
              <Link
                className="stack hover:text-cyan"
                href={"/founder/groups/" + g.id}
              >
                <h2>{g.name} →</h2>
                <p className="subtle">{g.description}</p>
                <p>
                  {count} {count === 1 ? "person" : "people"}
                </p>
              </Link>
              <div className="flex gap-2">
                <Button variant="secondary" onClick={() => set(g.id)}>
                  Edit
                </Button>
                <Button
                  disabled={!!count}
                  variant="danger"
                  onClick={() => ask(g.id)}
                >
                  Delete
                </Button>
              </div>
              {!!count && (
                <small className="text-quiet">
                  Move all members, including inactive ones, before deleting.
                </small>
              )}
            </section>
          );
        })}
      </div>
      {!data.groups.length && (
        <EmptyState title="No groups yet">
          Create a group to add team members.
        </EmptyState>
      )}
      <Dialog
        title={current ? "Edit group" : "Create group"}
        open={!!edit}
        onClose={close}
      >
        <form
          key={edit}
          className="stack"
          onSubmit={(e) => {
            const { name, description } = values(e);
            if (!name) return report("Enter a group name.");
            if (data.groups.some((g) => g.id !== edit && g.name === name))
              return report("A group with this name already exists.");
            const group = { name, description, id: current?.id || uid() };
            patch({
              groups: current
                ? data.groups.map((g) => (g.id === edit ? group : g))
                : [...data.groups, group],
            });
            close();
          }}
        >
          <Input
            name="name"
            label="Group name"
            required
            error={error}
            defaultValue={current?.name}
          />
          <Textarea
            name="description"
            label="Description"
            defaultValue={current?.description}
          />
          <Button type="submit">Save group</Button>
        </form>
      </Dialog>
      <ConfirmDialog
        title="Delete group?"
        action="Delete"
        open={!!remove}
        onClose={() => ask("")}
        onConfirm={() => {
          patch({ groups: data.groups.filter((g) => g.id !== remove) });
          ask("");
        }}
      >
        Delete {data.groups.find((g) => g.id === remove)?.name}?
      </ConfirmDialog>
    </>
  );
}
