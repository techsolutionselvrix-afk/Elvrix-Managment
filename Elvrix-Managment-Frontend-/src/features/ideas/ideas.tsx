"use client";
import { useState } from "react";
import { useIdeas, writeIdea } from "./queries";
import { Problem, QueryState } from "@/components/ui/query-state";
import { useSave, dashboards } from "@/lib/records";
import { useWorkspace } from "@/lib/workspace";
import {
  Button,
  Input,
  Textarea,
  SidePanel,
  ConfirmDialog,
  EmptyState,
} from "@/components/ui";
import { values, Tabs } from "@/components/shared";
import { formatDate } from "@/lib/format";
const fields = {
  description: "Description",
  market: "Market need",
  profit: "Profit plan",
};
export function Ideas() {
  const { founder, me } = useWorkspace();
  const [tab, change] = useState("All");
  const [edit, set] = useState("");
  const [remove, ask] = useState("");
  const [error, report] = useState("");
  const q = useIdeas(tab);
  const { save, busy, problem, report: notify } = useSave();
  const keys = ["ideas", ...dashboards];
  const list = q.data ?? [];
  const idea = list.find((i) => i.id === edit);
  function close() {
    if (busy) return;
    notify("");
    set("");
    report("");
  }
  return (
    <>
      <div className="flex gap-3 items-center flex-wrap">
        {founder && (
          <Tabs options={["All", "Founder"]} value={tab} change={change} />
        )}
        <Button onClick={() => set("new")}>Share an idea</Button>
      </div>
      {!q.data || q.error ? (
        <QueryState queries={[q]} />
      ) : (
        !list.length && <EmptyState title="No project ideas yet" />
      )}
      {list.map((i) => (
        <article key={i.id} className="panel stack">
          <details className="group">
            <summary className="min-h-11 font-display text-xl font-semibold">
              {i.title}
              <span className="block subtle py-2">
                {i.authorName} · {formatDate(i.day)}
              </span>
              <span className="line-clamp-2 group-open:hidden text-sm font-body font-normal">
                {i.description}
              </span>
            </summary>
            {Object.entries(fields).map(([key, label]) => (
              <div key={key} className="pt-4">
                <h3 className="text-cyan">{label}</h3>
                <p className="whitespace-pre-wrap">
                  {i[key as keyof typeof fields]}
                </p>
              </div>
            ))}
          </details>
          <div className="flex gap-2">
            {(founder || i.author === me.id) && (
              <Button variant="secondary" onClick={() => set(i.id)}>
                Edit
              </Button>
            )}
            {founder && (
              <Button variant="danger" onClick={() => ask(i.id)}>
                Delete
              </Button>
            )}
          </div>
        </article>
      ))}
      <SidePanel
        title={idea ? "Edit idea" : "Share an idea"}
        open={!!edit}
        onClose={close}
      >
        <form
          key={edit}
          className="stack"
          onSubmit={(e) => {
            const { title, description, market, profit } = values(e);
            const invalid = Object.entries({
              title,
              description,
              market,
              profit,
            }).find(([k, v]) => v.length < (k === "title" ? 3 : 20));
            if (invalid) return report(invalid[0]);
            void save(
              () =>
                writeIdea(idea?.id || "", {
                  title,
                  description,
                  market,
                  profit,
                }),
              keys,
              idea ? "Idea updated." : "Idea shared.",
              () => {
                set("");
                report("");
              },
            );
          }}
        >
          <Input
            label="Title"
            name="title"
            required
            maxLength={120}
            defaultValue={idea?.title}
            error={error === "title" ? "Enter at least 3 characters." : ""}
          />
          {Object.entries(fields).map(([k, label]) => (
            <Textarea
              required
              rows={4}
              key={k}
              label={label}
              name={k}
              defaultValue={idea?.[k as keyof typeof fields]}
              help="At least 20 characters"
              error={error === k ? "Enter at least 20 characters." : ""}
            />
          ))}
          <Problem message={problem} />
          <Button type="submit" loading={busy}>
            Save idea
          </Button>
        </form>
      </SidePanel>
      <ConfirmDialog
        title="Delete idea?"
        action="Delete"
        open={!!remove}
        busy={busy}
        onClose={() => {
          ask("");
          notify("");
        }}
        onConfirm={() => {
          void save(
            () => writeIdea(remove),
            keys,
            "Idea deleted.",
            () => ask(""),
          );
        }}
      >
        <Problem message={problem} />
        Delete “{list.find((i) => i.id === remove)?.title}”?
      </ConfirmDialog>
    </>
  );
}
