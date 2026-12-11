import { AiRepository } from "@nox/api";
import {
  assistantTask,
  routeUtterance,
  useCreateIdea,
  useCreateNote,
  useCreateResource,
  useCreateTask,
  useDeleteIdea,
  useDeleteNote,
  useDeleteResource,
  useDeleteTask,
  useUpdateResource,
  type AssistantKind,
} from "@nox/features";
import type { AiAnswer } from "@nox/types";
import { capitalize, domainFrom, formatTime12, relativeDayLabel, todayKey } from "@nox/utils";
import { useState } from "react";
import { usePages } from "../brain/pages";
import { rankContext, type AskItem } from "../../lib/ask-context";
import { useAiCall, useAiEnabled } from "../../lib/use-ai";
import { fetchUrlMeta, videoThumbnail } from "../../lib/url-meta";

/** One thing the assistant did: saved an item (which Undo removes again) or answered a question. */
export interface AssistantResult {
  key: string;
  kind: AssistantKind;
  /** The saved item's id; none for a question. */
  id?: string;
  title: string;
  /** "Tomorrow at 6:00 PM" for a task with a day, the site for a link. */
  detail?: string;
  answer?: AiAnswer | null;
  /** The question couldn't be answered (AI off, or failed): why. */
  error?: string;
  undone?: boolean;
}

export interface AssistantItem {
  kind: AssistantKind;
  title: string;
  /** From the AI: the words to read the day and time from (they beat its own guess). */
  words?: string;
  body?: string;
  date?: string;
  time?: string;
  priority?: "low" | "medium" | "high";
  url?: string;
}

const toTime = (d: Date) => `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;

const MAX_CONTEXT = 24;
const MAX_CHARS = 500;

/** A note's name: its first sentence, kept short; the full words go in its body. */
function noteTitle(text: string): string {
  const first = text.split(/(?<=[.!?])\s/)[0] ?? text;
  return first.length > 60 ? `${first.slice(0, 57).trimEnd()}…` : first;
}

/**
 * The Nox assistant: say or type what you want and it's saved straight away — a task, note, idea or
 * link — or a question is answered from your own things. Clear commands are understood on the device
 * for free (routeUtterance); only a message with no command phrase goes to Nox AI, and with AI off or
 * unavailable it's kept as a task rather than lost. Every saved item can be undone.
 */
export function useAssistant() {
  const aiOn = useAiEnabled();
  const pages = usePages();
  const classify = useAiCall(AiRepository.assistant);
  const ask = useAiCall(AiRepository.ask);
  const createTask = useCreateTask();
  const createNote = useCreateNote();
  const createIdea = useCreateIdea();
  const createResource = useCreateResource();
  const updateResource = useUpdateResource();
  const delTask = useDeleteTask();
  const delNote = useDeleteNote();
  const delIdea = useDeleteIdea();
  const delResource = useDeleteResource();
  const [busy, setBusy] = useState(false);

  /** What to send with a question: open tasks first, then the notes, ideas and links that match it. */
  const contextFor = (question: string): AskItem[] => {
    const tasks: AskItem[] = pages.tasks
      .filter((t) => !t.deleted && t.status === "pending" && !(t.repeat !== "none" && t.origin_task_id === null))
      .sort((a, b) => (a.due_date ?? "9").localeCompare(b.due_date ?? "9"))
      .slice(0, 12)
      .map((t) => ({ id: t.id, kind: "task", title: t.title, text: `Open${t.due_date ? `, due ${t.due_date}${t.due_time ? ` ${t.due_time}` : ""}` : ""}. ${t.notes ?? ""}`.slice(0, MAX_CHARS) }));
    const words = (blocks: readonly object[]) => blocks.map((b) => ("text" in b && typeof b.text === "string" ? b.text : "")).join("\n");
    const rest: AskItem[] = [
      ...pages.notes.filter((n) => !n.is_archived).map((n) => ({ id: n.id, kind: "note" as const, title: n.title || "Note", text: words(n.content) })),
      ...pages.ideas.filter((i) => !i.is_archived).map((i) => ({ id: i.id, kind: "idea" as const, title: i.title, text: words(i.content) })),
      ...pages.resources.filter((r) => !r.is_archived).map((r) => ({ id: r.id, kind: "resource" as const, title: r.title ?? r.url ?? "Link", text: [r.domain, r.url, r.body].filter(Boolean).join(" ") })),
    ];
    return [...tasks, ...rankContext(question, rest, MAX_CONTEXT - tasks.length, MAX_CHARS)];
  };

  const save = async (it: AssistantItem, key: string, said: string): Promise<AssistantResult> => {
    const today = todayKey();
    if (it.kind === "question") {
      if (!aiOn) return { key, kind: "question", title: it.title, error: "Turn on Nox AI in Settings to ask questions." };
      const answer = await ask.run(it.title, today, contextFor(it.title));
      return { key, kind: "question", title: it.title, answer, ...(answer ? {} : { error: "Couldn't answer that just now." }) };
    }
    if (it.kind === "task") {
      const now = toTime(new Date());
      const input = assistantTask(it.words ?? it.title, said, today, now, it.words ? it : {});
      const id = createTask.create({ ...input, notes: it.body ?? null, space_id: null });
      const detail =
        [
          [input.due_date ? capitalize(relativeDayLabel(input.due_date, today)) : null, formatTime12(input.due_time)].filter(Boolean).join(" at "),
          input.reminder_times.length ? "reminder set" : null,
        ]
          .filter(Boolean)
          .join(" · ") || undefined;
      return { key, kind: "task", id, title: input.title, detail };
    }
    if (it.kind === "note") {
      const full = it.body ?? it.title;
      const title = it.body ? it.title : noteTitle(full);
      const id = createNote.create({
        title: title.slice(0, 200),
        type: "text",
        content: [{ type: "paragraph", text: full === title ? "" : full }],
        folder_id: null,
        tags: [],
        space_id: null,
        stage: null,
      });
      return { key, kind: "note", id, title };
    }
    if (it.kind === "idea") {
      const id = createIdea.create({
        title: it.title.slice(0, 200),
        description: null,
        content: it.body ? [{ type: "paragraph", text: it.body }] : [],
        priority: "medium",
        status: "raw",
        tags: [],
        space_id: null,
        stage: null,
      });
      return { key, kind: "idea", id, title: it.title };
    }
    // A link: saved now, its page title filled in when it arrives.
    const raw = it.url ?? it.title;
    const url = /^https?:\/\//i.test(raw) ? raw : `https://${raw}`;
    const thumb = videoThumbnail(url) ?? null;
    const id = createResource.create({ type: thumb ? "video" : "link", url, title: null, domain: domainFrom(url), thumbnail_url: thumb, duration: null, body: null, tag_ids: [], space_id: null });
    void fetchUrlMeta(url).then((meta) => {
      if (meta?.title || (meta?.image && !thumb)) updateResource.mutate({ id, patch: { title: meta.title ?? null, ...(meta.image && !thumb ? { thumbnail_url: meta.image } : {}) } });
    });
    return { key, kind: "link", id, title: domainFrom(url) ?? url, detail: url };
  };

  /** Understand `text`, save what it asks for, and say what was done. */
  const run = async (text: string): Promise<AssistantResult[]> => {
    const said = text.trim();
    if (!said) return [];
    setBusy(true);
    try {
      const routed = routeUtterance(said);
      let items: AssistantItem[] = routed.items.map((r) => ({ kind: r.kind, title: r.text }));
      if (routed.unsure && aiOn) {
        const ai = await classify.run(said, todayKey());
        if (ai?.items.length) items = ai.items.map((i) => ({ ...i, words: ai.items.length === 1 ? said : i.title, body: i.body ?? undefined, url: i.url ?? undefined }));
      }
      const stamp = Date.now().toString(36);
      const out: AssistantResult[] = [];
      for (const [n, it] of items.entries()) out.push(await save(it, `${stamp}-${n}`, said));
      return out;
    } finally {
      setBusy(false);
    }
  };

  const undo = (r: AssistantResult) => {
    if (!r.id) return;
    if (r.kind === "task") delTask.mutate(r.id);
    else if (r.kind === "note") delNote.mutate(r.id);
    else if (r.kind === "idea") delIdea.mutate(r.id);
    else if (r.kind === "link") delResource.mutate(r.id);
  };

  return { run, save, undo, busy: busy || classify.busy || ask.busy, error: classify.error };
}
