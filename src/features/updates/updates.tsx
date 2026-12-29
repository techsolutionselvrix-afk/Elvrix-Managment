"use client";
import { useState } from "react";
import { useWorkspace, uid } from "@/lib/workspace";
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
} from "@/components/ui";
import { values, Tabs, Identity, GroupSelect } from "@/components/shared";
import { formatDate } from "@/lib/format";
function download(file: File) {
  const url = URL.createObjectURL(file);
  const a = document.createElement("a");
  a.href = url;
  a.download = file.name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 60000);
}
function UpdateForm() {
  const { me, data, patch, today } = useWorkspace();
  const [files, set] = useState<File[]>([]);
  const [follow, toggle] = useState(false);
  const [error, report] = useState("");
  const toast = useToast();
  return (
    <form
      className="panel stack"
      onSubmit={(e) => {
        const f = values(e);
        if (f.title.length < 3)
          return report("Add a title of at least 3 characters.");
        if (!f.note && !files.length)
          return report("Write a note or attach a PDF or Excel file.");
        patch({
          work: [
            {
              id: uid(),
              title: f.title,
              note: f.note,
              files,
              author: me.id,
              day: today,
              follow: f.follow || "",
              names: f.names || "",
            },
            ...data.work,
          ],
        });
        set([]);
        report("");
        toggle(false);
        e.currentTarget.reset();
        toast("Update added to this preview.");
      }}
    >
      <h2>Share a work update</h2>
      <Input
        label="Title"
        name="title"
        required
        maxLength={120}
        error={error.startsWith("Add") ? error : ""}
      />
      <Textarea
        label="Note"
        name="note"
        rows={4}
        error={error.startsWith("Write") ? error : ""}
      />
      <FileDrop files={files} onChange={set} />
      {files.map((file, i) => (
        <FileChip
          name={file.name}
          key={i}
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
      <Button type="submit" className="justify-self-start">
        Submit update
      </Button>
    </form>
  );
}
export function Updates({ groupId }: { groupId?: string }) {
  const { me, data, founder, name, people } = useWorkspace();
  const [tab, change] = useState("My updates");
  const [group, pick] = useState(groupId || "");
  const [who, select] = useState("");
  const [date, set] = useState("");
  const [limit, more] = useState(20);
  const mine = !founder && tab === "My updates";
  const members = people.filter((p) =>
    founder ? !group || p.group === group : !!me.group && p.group === me.group,
  );
  const list = data.work.filter(
    (w) =>
      (!date || w.day === date) &&
      (mine
        ? w.author === me.id
        : (!who || w.author === who) && members.some((p) => p.id === w.author)),
  );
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
      {!groupId && (founder || mine) && <UpdateForm />}
      {(groupId || (!founder && !mine)) && (
        <div className="grid gap-3 sm:grid-cols-2">
          {members.map((p) => (
            <button
              className="panel aria-pressed:border-cyan"
              key={p.id}
              aria-pressed={who === p.id}
              onClick={() => select(who === p.id ? "" : p.id)}
            >
              <Identity p={p} />
            </button>
          ))}
        </div>
      )}
      {founder && !groupId && (
        <div className="flex flex-wrap gap-3">
          <GroupSelect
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
                {name(p.id)}
              </option>
            ))}
          </Select>
          <DatePicker
            label="Date"
            value={date}
            onChange={(e) => set(e.target.value)}
          />
        </div>
      )}
      {!list.length && <EmptyState title="No work updates" />}
      {list.slice(0, limit).map((w, i) => (
        <div key={w.id} className="stack">
          {list[i - 1]?.day !== w.day && <h2>{formatDate(w.day)}</h2>}
          <article className="panel stack">
            <div className="subtle">{name(w.author)}</div>
            <h2>{w.title}</h2>
            <p className="whitespace-pre-wrap">{w.note}</p>
            {w.files.map((file, j) => (
              <FileChip
                key={j}
                name={file.name}
                onOpen={() => download(file)}
              />
            ))}
            {w.follow && (
              <p className="text-waiting">
                Follow up {formatDate(w.follow)} · {w.names}
              </p>
            )}
          </article>
        </div>
      ))}
      {list.length > limit && (
        <Button onClick={() => more(limit + 20)}>Load more</Button>
      )}
    </>
  );
}
