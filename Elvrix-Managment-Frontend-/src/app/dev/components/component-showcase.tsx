"use client";
import { useState, useEffect } from "react";
import {
  CodeXml,
  Layers,
  SlidersHorizontal,
  Paperclip,
  TableProperties,
  PanelsTopLeft,
  ChevronRight,
  ArrowRight,
  RotateCcw,
  Clock3,
  Menu,
} from "lucide-react";
import { z } from "zod";
import { ClockRing } from "@/components/motion/clock-ring";
import {
  Button,
  Input,
  Select,
  Textarea,
  DatePicker,
  Switch,
  StatusBadge,
  statuses,
  type Status,
  StatTile,
  DataTable,
  FileDrop,
  FileChip,
  Dialog,
  ConfirmDialog,
  SidePanel,
  PersonAvatar,
  EmptyState,
  ErrorState,
  Skeleton,
  useToast,
} from "@/components/ui";
import { errorMessage } from "@/lib/errors";
import { formatDate, rupees } from "@/lib/format";

const sections = [
  { id: "overview", name: "Overview", icon: Layers },
  { id: "attendance", name: "Attendance", icon: Clock3 },
  { id: "controls", name: "Form controls", icon: SlidersHorizontal },
  { id: "files", name: "File upload", icon: Paperclip },
  { id: "data", name: "Data display", icon: TableProperties },
  { id: "feedback", name: "Dialogs & feedback", icon: PanelsTopLeft },
];
const modes = ["Normal", "Loading", "Error", "Disabled"];
const choices = Object.keys(statuses) as Status[];
const titleRule = z
  .string()
  .trim()
  .min(3, "Enter at least 3 characters.")
  .max(120, "Use at most 120 characters.");
function Heading({ section }: { section: number }) {
  const { icon: Icon, name } = sections[section];
  return (
    <h2 className="flex items-center gap-3 mb-5">
      <Icon className="text-cyan" size={21} />
      {name}
    </h2>
  );
}
export default function Showcase() {
  const [amount, setAmount] = useState("");
  const [mode, setMode] = useState("Normal");
  const [active, setActive] = useState("overview");
  const [status, setStatus] = useState<Status>("Present");
  const [popup, show] = useState("");
  const [files, setFiles] = useState<File[]>([]);
  const [resetCount, setResetCount] = useState(0);
  const [title, setTitle] = useState("");
  const [note, setNote] = useState("");
  const [day, setDay] = useState("");
  const [enabled, toggle] = useState(true);
  const [issue, setIssue] = useState<string>();
  const toast = useToast();
  const loading = mode === "Loading",
    disabled = mode === "Disabled" || loading,
    error = mode === "Error";
  const close = () => show("");
  const recover = () => setMode("Normal");
  useEffect(() => {
    const sync = () => setActive(location.hash.slice(1) || "overview");
    sync();
    window.addEventListener("hashchange", sync);
    return () => window.removeEventListener("hashchange", sync);
  }, []);
  function clear() {
    setAmount("");
    setTitle("");
    setNote("");
    setDay("");
    toggle(true);
    setFiles([]);
    setResetCount((count) => count + 1);
    setIssue(undefined);
    setStatus("Present");
    recover();
    close();
    toast("Preview reset.");
  }
  const nav = (
    <nav aria-label="Components" className="space-y-1">
      {sections.map(({ id, icon: Icon, name }) => (
        <a
          key={id}
          href={"#" + id}
          onClick={close}
          aria-current={active === id ? "location" : undefined}
          className="flex gap-3 items-center rounded-control h-12 px-4 text-quiet font-medium hover:bg-raised aria-current:bg-cyan/10 aria-current:text-cyan"
        >
          <Icon size={18} />
          {name}
        </a>
      ))}
    </nav>
  );
  return (
    <div id="overview">
      <aside className="fixed inset-y-0 w-60 hidden lg:flex flex-col border-r border-raised bg-surface/60 p-4">
        <div className="flex items-center gap-3 px-3 py-5">
          <Layers className="text-cyan" size={31} />
          <div className="font-display font-bold text-2xl leading-none">
            Elvrix
            <span className="block font-body text-xs font-normal text-quiet mt-1">
              Management
            </span>
          </div>
        </div>
        <p className="mt-9 mb-4 px-4 text-quiet text-xs font-semibold tracking-widest">
          COMPONENTS
        </p>
        {nav}
        <div className="mt-auto border-t border-raised pt-5 pb-2 px-3 text-xs text-quiet flex gap-2 items-center">
          <CodeXml size={17} />
          Development preview
        </div>
      </aside>
      <main className="lg:ml-60">
        <header className="h-16 border-b border-raised flex items-center gap-2 px-4 sm:px-9 text-quiet">
          <button
            aria-label="Menu"
            className="size-11 grid place-items-center lg:hidden"
            onClick={() => show("menu")}
          >
            <Menu size={20} />
          </button>
          <span className="hidden sm:inline">Design system</span>
          <ChevronRight size={15} className="hidden sm:block" />
          <span className="text-text">Components</span>
          <button
            className="ml-auto min-h-11 flex items-center gap-2 hover:text-cyan"
            onClick={() => show("reset")}
          >
            <RotateCcw size={16} />
            Reset<span className="hidden sm:inline">preview</span>
          </button>
        </header>
        <div className="mx-auto max-w-[1280px] p-4 sm:p-9 space-y-6">
          <div className="flex flex-wrap gap-4 items-center justify-between">
            <div>
              <h1>Component library</h1>
              <p className="mt-1 text-quiet">
                Preview shared controls for the founder and team portals.
              </p>
            </div>
            <div
              role="group"
              aria-label="Preview state"
              className="segment max-sm:w-full max-sm:text-xs"
            >
              {modes.map((m) => (
                <button
                  key={m}
                  aria-pressed={mode === m}
                  onClick={() => setMode(m)}
                >
                  {m}
                </button>
              ))}
            </div>
          </div>
          <div className="grid gap-5 md:grid-cols-[minmax(0,4fr)_minmax(0,5fr)]">
            <section className="panel flex flex-col" id="attendance">
              <Heading section={1} />
              <div className="my-auto py-3">
                {loading ? (
                  <Skeleton className="mx-auto size-52 rounded-full" />
                ) : error ? (
                  <ErrorState
                    message={errorMessage({ message: "" })}
                    retry={recover}
                  />
                ) : (
                  <ClockRing status={status} />
                )}
              </div>
              <div className="grid grid-cols-2 gap-2 mt-5">
                {choices.map((s) => (
                  <button
                    key={s}
                    disabled={disabled || error}
                    aria-pressed={s === status}
                    onClick={() => setStatus(s)}
                    className="min-h-11 rounded-control border border-raised hover:bg-raised aria-pressed:border-quiet/60 aria-pressed:bg-raised/40"
                  >
                    <StatusBadge status={s} />
                  </button>
                ))}
              </div>
            </section>
            <section className="panel" id="controls">
              <Heading section={2} />
              <form
                className="space-y-4"
                onSubmit={(e) => {
                  e.preventDefault();
                  const parsed = titleRule.safeParse(title);
                  setIssue(parsed.error?.issues[0].message);
                  if (parsed.success) {
                    recover();
                    toast("Title validated. No data was sent.");
                  }
                }}
              >
                <Input
                  disabled={disabled}
                  label="Title"
                  placeholder="Enter a title"
                  value={title}
                  onChange={(e) => {
                    setTitle(e.target.value);
                    setIssue(undefined);
                  }}
                  error={
                    issue ||
                    (error ? "Enter at least 3 characters." : undefined)
                  }
                />
                <div className="grid sm:grid-cols-2 gap-4">
                  <Select
                    disabled={disabled}
                    label="Status"
                    value={status}
                    onChange={(e) => setStatus(e.target.value as Status)}
                  >
                    {choices.map((s) => (
                      <option key={s}>{s}</option>
                    ))}
                  </Select>
                  <DatePicker
                    label="Follow-up date"
                    disabled={disabled}
                    value={day}
                    onChange={(e) => setDay(e.target.value)}
                  />
                </div>
                <Textarea
                  label="Notes"
                  disabled={disabled}
                  rows={3}
                  placeholder="Write a note…"
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                />
                <div className="flex justify-between gap-2 items-center flex-wrap">
                  <Switch
                    label="Notifications"
                    checked={enabled}
                    disabled={disabled}
                    onCheckedChange={toggle}
                  />
                  <div className="flex gap-2">
                    <Button
                      disabled={disabled}
                      variant="secondary"
                      onClick={() => show("dialog")}
                    >
                      Preview
                    </Button>
                    <Button disabled={disabled} type="submit" loading={loading}>
                      Validate {!loading && <ArrowRight size={16} />}
                    </Button>
                  </div>
                </div>
              </form>
            </section>
          </div>
          <section id="files" className="panel">
            <Heading section={3} />
            <FileDrop
              key={resetCount}
              disabled={disabled}
              files={files}
              onChange={setFiles}
              error={
                error ? errorMessage({ message: "FILE_NOT_FOUND" }) : undefined
              }
            />
            {files.map((file, i) => (
              <FileChip
                key={i}
                name={file.name}
                disabled={disabled}
                progress={loading ? 0 : undefined}
                onRemove={() => setFiles(files.filter((_, j) => i !== j))}
                onOpen={() => {
                  const url = URL.createObjectURL(file);
                  const a = document.createElement("a");
                  a.href = url;
                  a.download = file.name;
                  a.click();
                  setTimeout(() => URL.revokeObjectURL(url), 60000);
                }}
              />
            ))}
            {loading && !files.length && <Skeleton className="mt-3" />}
          </section>
          <section id="data">
            <Heading section={4} />
            {loading ? (
              <Skeleton className="h-56" />
            ) : error ? (
              <ErrorState
                message={errorMessage({ message: "" })}
                retry={recover}
              />
            ) : (
              <div className="grid md:grid-cols-[1fr_2fr] gap-5">
                <div className="space-y-4">
                  <StatTile label="Selected files" value={files.length} />
                  <div className="panel flex items-center gap-3">
                    <PersonAvatar name={title || "Elvrix Management"} />
                    <span className="truncate">
                      {title || "Elvrix Management"}
                    </span>
                  </div>
                </div>
                <div className="panel">
                  <DataTable
                    rows={choices}
                    rowKey={(s) => s}
                    columns={[
                      {
                        label: "Status",
                        render: (s) => <StatusBadge status={s} />,
                      },
                      {
                        label: "Ring progress",
                        render: (s) => statuses[s].fraction * 100 + "%",
                      },
                      {
                        label: "Selection",
                        render: (s) => (
                          <Button
                            disabled={disabled || status === s}
                            variant="secondary"
                            onClick={() => setStatus(s)}
                          >
                            {status === s ? "Selected" : "Select"}
                          </Button>
                        ),
                      },
                    ]}
                  />
                </div>
              </div>
            )}
          </section>
          <section id="feedback" className="panel">
            <Heading section={5} />
            <div className="flex flex-wrap gap-3">
              <Button
                disabled={disabled}
                loading={loading}
                onClick={() => show("dialog")}
              >
                Open dialog
              </Button>
              <Button
                variant="secondary"
                disabled={disabled}
                onClick={() => show("panel")}
              >
                Side panel
              </Button>
              <Button
                variant="secondary"
                disabled={disabled}
                onClick={() =>
                  toast(
                    error
                      ? errorMessage({ message: "TITLE_REQUIRED" })
                      : "Preview ready.",
                  )
                }
              >
                Show toast
              </Button>
              <Button
                variant="danger"
                disabled={disabled}
                onClick={() => show("reset")}
              >
                Reset preview
              </Button>
            </div>
            {loading ? (
              <Skeleton className="mt-6" />
            ) : error ? (
              <ErrorState
                message={errorMessage({ message: "NOTE_OR_FILE_REQUIRED" })}
                retry={recover}
              />
            ) : (
              !files.length && (
                <EmptyState title="No files selected">
                  Choose files above to preview attachments.
                </EmptyState>
              )
            )}
          </section>
        </div>
      </main>
      <SidePanel
        open={popup === "menu"}
        title="Elvrix Management"
        onClose={close}
      >
        {nav}
      </SidePanel>
      <SidePanel
        open={popup === "panel"}
        title="Indian currency"
        onClose={close}
      >
        <Input
          label="Amount in rupees"
          type="number"
          min="0"
          step=".01"
          value={amount}
          onChange={(e) => setAmount(e.target.value)}
          help="Use up to two decimal places."
        />
        <output>{rupees(Number(amount))}</output>
      </SidePanel>
      <Dialog open={popup === "dialog"} title="Form preview" onClose={close}>
        <div className="space-y-3 break-words">
          <StatusBadge status={status} />
          <h3>{title || "No title entered"}</h3>
          <p className="whitespace-pre-wrap">{note}</p>
          {day && <p>{formatDate(day)}</p>}
          <p>Notifications {enabled ? "on" : "off"}</p>
        </div>
      </Dialog>
      <ConfirmDialog
        open={popup === "reset"}
        action="Reset"
        onConfirm={clear}
        title="Reset preview?"
        onClose={close}
      >
        This clears the form and removes selected files from this preview.
      </ConfirmDialog>
    </div>
  );
}
