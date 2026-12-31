"use client";
import { useRef, useState } from "react";
import { useWorkspace } from "@/lib/workspace";
import {
  useSave,
  useGroups,
  usePeople,
  usePhoto,
  attendanceKeys,
  type Profile,
} from "@/lib/records";
import { fileError } from "@/lib/file-validation";
import { openFile, uploadWorkFile } from "@/lib/storage";
import {
  Button,
  Input,
  Textarea,
  Switch,
  Select,
  DatePicker,
  FileDrop,
  FileChip,
  EmptyState,
  useToast,
  PersonAvatar,
} from "@/components/ui";
import { values, Tabs, GroupSelect } from "@/components/shared";
import { Contact } from "@/components/contact";
import { Problem, QueryState } from "@/components/ui/query-state";
import { formatDate } from "@/lib/format";
import { useUpdates, submitWork } from "./queries";
function download(file: File) {
  const url = URL.createObjectURL(file);
  const a = document.createElement("a");
  a.href = url;
  a.download = file.name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 60000);
}
function UpdateForm() {
  const { today } = useWorkspace();
  const [files, set] = useState<File[]>([]);
  const [follow, toggle] = useState(false);
  const [progress, track] = useState<{ file: File; value: number }>();
  const uploaded = useRef(
    new WeakMap<File, { path: string; file_name: string }>(),
  );
  const { save, problem, report, busy } = useSave();
  return (
    <form
      className="panel stack"
      onSubmit={(e) => {
        const form = e.currentTarget,
          f = values(e);
        if (f.title.length < 3)
          return report("Add a title of at least 3 characters.");
        if (!f.note && !files.length)
          return report("Write a note or attach a PDF or Excel file.");
        if (f.follow && f.follow < today)
          return report("Choose today or a later date.");
        const issue = fileError(files);
        if (issue) return report(issue);
        void save(
          async () => {
            const attachments = [];
            try {
              for (const file of files) {
                let stored = uploaded.current.get(file);
                if (!stored) {
                  track({ file, value: 0 });
                  stored = await uploadWorkFile(file, (value) =>
                    track({ file, value }),
                  );
                  uploaded.current.set(file, stored);
                }
                attachments.push(stored);
              }
              await submitWork(f, attachments);
            } finally {
              track(undefined);
            }
          },
          ["updates", ...attendanceKeys],
          "Work update submitted.",
          () => {
            set([]);
            toggle(false);
            form.reset();
          },
        );
      }}
    >
      <h2>Share a work update</h2>
      <fieldset className="stack" disabled={busy}>
        <Input label="Title" name="title" required maxLength={120} />
        <Textarea label="Note" name="note" rows={4} />
        <FileDrop files={files} disabled={busy} onChange={set} />
        {files.map((file, i) => (
          <FileChip
            name={file.name}
            key={i}
            progress={progress?.file === file ? progress.value : undefined}
            disabled={busy}
            onRemove={() => set(files.filter((_, j) => i !== j))}
            onOpen={() => download(file)}
          />
        ))}
        <Switch
          label="Talk to someone again?"
          checked={follow}
          onCheckedChange={toggle}
        />
        {follow && (
          <div className="pair">
            <DatePicker
              label="Follow-up date"
              name="follow"
              min={today}
              required
            />
            <Input label="Names" name="names" />
          </div>
        )}
        <Problem message={problem} />
        <Button type="submit" loading={busy} className="justify-self-start">
          {problem && files.length ? "Retry submission" : "Submit update"}
        </Button>
      </fieldset>
    </form>
  );
}
function Attachment({ path, name }: { path: string; name: string }) {
  const [busy, set] = useState(false);
  const toast = useToast();
  return (
    <FileChip
      name={busy ? "Opening…" : name}
      disabled={busy}
      onOpen={async () => {
        set(true);
        try {
          await openFile(path);
        } catch {
          toast("Unable to open the file. Try again.");
        } finally {
          set(false);
        }
      }}
    />
  );
}
function Card({
  p,
  selected,
  pick,
}: {
  p: Profile;
  selected: boolean;
  pick: () => void;
}) {
  const photo = usePhoto(p.avatar_path);
  return (
    <div
      className={
        "panel flex flex-col gap-1 min-w-0" + (selected ? " border-cyan" : "")
      }
    >
      <button
        className="flex gap-3 items-center text-left"
        aria-label={p.full_name}
        aria-pressed={selected}
        onClick={pick}
      >
        <PersonAvatar name={p.full_name} src={photo.data} />
        <span className="min-w-0">
          <strong>{p.full_name}</strong>
          <span className="subtle block">
            {[p.team_id, p.designation].filter(Boolean).join(" · ")}
          </span>
        </span>
      </button>
      <Contact email={p.contact_email} phone={p.phone} />
    </div>
  );
}
export function Updates({ groupId }: { groupId?: string }) {
  const { me, founder } = useWorkspace();
  const [tab, change] = useState("My updates");
  const [chosen, pick] = useState(""),
    [who, select] = useState(""),
    [date, set] = useState("");
  const mine = !founder && tab === "My updates";
  const group = groupId || (founder ? chosen : mine ? "" : me.group);
  const people = usePeople(),
    groups = useGroups();
  const enabled = founder || mine || !!group;
  const q = useUpdates({ who: mine ? me.id : who, group, date }, enabled);
  const members =
    people.data?.filter((p) => !group || p.group_id === group) ?? [];
  const list = q.data?.pages.flat() ?? [];
  return (
    <>
      {!founder && (
        <Tabs
          options={["My updates", "My group"]}
          value={tab}
          change={(v) => {
            change(v);
            select("");
          }}
        />
      )}
      <div hidden={!!groupId || (!founder && !mine)}>
        {!groupId && <UpdateForm />}
      </div>
      {!mine &&
      enabled &&
      (!people.data || !groups.data || people.error || groups.error) ? (
        <QueryState queries={[people, groups]} />
      ) : (groupId || (!founder && !mine)) && enabled ? (
        <div className="grid gap-3 sm:grid-cols-2">
          {members.map((p) => (
            <Card
              key={p.id}
              p={p}
              selected={who === p.id}
              pick={() => select(who === p.id ? "" : p.id)}
            />
          ))}
        </div>
      ) : (
        founder &&
        !groupId && (
          <div className="flex flex-wrap gap-3">
            <GroupSelect
              groups={groups.data ?? []}
              all
              value={group}
              onChange={(e) => {
                pick(e.target.value);
                select("");
              }}
            />
            <Select
              label="Person"
              value={who}
              onChange={(e) => select(e.target.value)}
            >
              <option value="">Everyone</option>
              {members.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.full_name}
                </option>
              ))}
            </Select>
            <DatePicker
              label="Date"
              value={date}
              onChange={(e) => set(e.target.value)}
            />
          </div>
        )
      )}
      {!enabled ? (
        <EmptyState title="No group assigned">
          Ask the founder to assign your group.
        </EmptyState>
      ) : q.error || !q.data ? (
        <QueryState queries={[q]} />
      ) : !list.length ? (
        <EmptyState title="No work updates">
          {mine
            ? "Share your first update above."
            : "Check another person or date."}
        </EmptyState>
      ) : (
        list.map((w, i) => (
          <div key={w.id} className="stack">
            {list[i - 1]?.work_date !== w.work_date && (
              <h2>{formatDate(w.work_date)}</h2>
            )}
            <article className="panel stack">
              <div className="subtle">{w.profiles.full_name}</div>
              <h2>{w.title}</h2>
              <p className="whitespace-pre-wrap">{w.note}</p>
              {w.work_files.map((file) => (
                <Attachment
                  key={file.path}
                  name={file.file_name}
                  path={file.path}
                />
              ))}
              {w.follow_up_on && (
                <p className="text-waiting">
                  Follow up {formatDate(w.follow_up_on)} · {w.follow_up_note}
                </p>
              )}
            </article>
          </div>
        ))
      )}
      {q.hasNextPage && (
        <Button
          loading={q.isFetchingNextPage}
          onClick={() => q.fetchNextPage()}
        >
          Load more
        </Button>
      )}
    </>
  );
}
