/**
 * Fills the App Store / Play review account with a believable notebook: a week of tasks (some done,
 * some timed, one overdue), notes in two folders, ideas at different stages, saved links with tags,
 * and a space that ties a project together. Reviewers sign in and see every part of Nox working.
 *
 * Signs in as the demo account with the app's own public URL + anon key (apps/mobile/.env), so every
 * row goes through the same row-level security as the app — no service key, no admin access.
 *
 *   1. Create the demo account in the app first (nox-app.in → Start for free), and finish onboarding.
 *   2. In your own Terminal (the password never goes anywhere else):
 *        DEMO_EMAIL='…' DEMO_PASSWORD='…' bun run scripts/seed-demo.ts
 *
 * Safe by design: it stops without writing anything if the account has tasks, notes or ideas of its
 * own, so it can't touch a real account by mistake; re-running it after a stop adds only what's missing.
 */
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { createClient } from "@supabase/supabase-js";

const here = dirname(fileURLToPath(import.meta.url));
const env: Record<string, string> = {};
for (const line of readFileSync(join(here, "..", "apps", "mobile", ".env"), "utf8").split(/\r?\n/)) {
  const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
  if (m?.[1]) env[m[1]] = m[2] ?? "";
}
const url = env.EXPO_PUBLIC_SUPABASE_URL;
const anon = env.EXPO_PUBLIC_SUPABASE_ANON_KEY;
const email = process.env.DEMO_EMAIL;
const password = process.env.DEMO_PASSWORD;
if (!url || !anon) throw new Error("Missing EXPO_PUBLIC_SUPABASE_URL / EXPO_PUBLIC_SUPABASE_ANON_KEY in apps/mobile/.env");
if (!email || !password) throw new Error("Set DEMO_EMAIL and DEMO_PASSWORD (in your own Terminal).");

const db = createClient(url, anon, { auth: { persistSession: false, autoRefreshToken: false } });
const { data: auth, error: signInError } = await db.auth.signInWithPassword({ email, password });
if (signInError || !auth.user) throw new Error(`Couldn't sign in as the demo account: ${signInError?.message ?? "no user"}`);
const uid = auth.user.id;

// Never write into an account that has its own things in it. The only things allowed are ones this
// script adds (by title), left by a run that stopped part-way; those are kept, not added twice.
const SEEDED: Record<"tasks" | "notes" | "ideas", string[]> = {
  tasks: ["Morning run", "Finish the case study draft", "Team stand-up", "Call the bank about the card", "Reply to Priya about the trip dates", "Submit the internship application", "Dentist", "Buy a domain for the portfolio", "Book the Goa stay", "Publish the portfolio", "Read 20 pages"],
  notes: ["Weekly plan", "Portfolio — case study outline", "Interview prep", "Things to buy", "Goa — packing list"],
  ideas: ["A weekly photo journal", "Study group for the GRE", "Portfolio: add a 'now' page", "Budget tracker for the trip"],
};
for (const table of ["tasks", "notes", "ideas"] as const) {
  const { data, error } = await db.from(table).select("title").eq("deleted", false);
  if (error) throw new Error(`Couldn't read ${table}: ${error.message}`);
  const foreign = (data ?? []).filter((r) => !SEEDED[table].includes(r.title as string));
  if (foreign.length > 0) {
    console.error(`This account already has ${foreign.length} ${table} of its own. Nothing was written. Use a fresh demo account.`);
    process.exit(1);
  }
}

// Dates relative to today, in this machine's time zone (what the reviewer will see as "Today").
const day = (offset: number) => {
  const d = new Date();
  d.setDate(d.getDate() + offset);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};
const ago = (days: number) => new Date(Date.now() - days * 86_400_000).toISOString();
const p = (text: string) => ({ type: "paragraph", text });
const h = (text: string) => ({ type: "heading", level: 2, text });

// One row at a time: a multi-row insert sends every column any row has, and fills the ones a row
// leaves out with null instead of the column's default (is_pinned, status…), which the table refuses.
// A row already there (same name or title, from a run that stopped part-way) is reused, not doubled.
async function insert<T extends object>(table: string, rows: T[]): Promise<{ id: string }[]> {
  const out: { id: string }[] = [];
  let added = 0;
  for (const r of rows) {
    const key = "name" in r ? "name" : "title";
    const { data: found, error: readError } = await db.from(table).select("id").eq(key, (r as Record<string, unknown>)[key]).eq("deleted", false).limit(1);
    if (readError) throw new Error(`Couldn't read ${table}: ${readError.message}`);
    if (found?.[0]) {
      out.push(found[0] as { id: string });
      continue;
    }
    const { data, error } = await db.from(table).insert({ user_id: uid, ...r }).select("id").single();
    if (error) throw new Error(`Couldn't add ${table}: ${error.message}`);
    out.push(data as { id: string });
    added++;
  }
  console.log(`  ${table}: ${out.length}${added < out.length ? ` (${out.length - added} already there)` : ""}`);
  return out;
}

console.log(`Filling ${email}…`);

// A space that ties a project together.
const [launch] = await insert("spaces", [
  { name: "Portfolio site", icon: "rocket", description: "Launch a personal portfolio before the internship applications open.", due_date: day(12) },
]);
const [trip] = await insert("spaces", [{ name: "Goa trip", icon: "plane", description: "Four days in March with college friends.", position: 1 }]);

// Folders and notes.
const [work, personal] = await insert("folders", [{ name: "Work" }, { name: "Personal" }]);
await insert("notes", [
  {
    title: "Weekly plan",
    is_pinned: true,
    tags: ["planning"],
    content: [h("This week"), p("Finish the portfolio case studies, send two internship applications, gym four times."), p("Big rock: the portfolio launch on the 15th.")],
    updated_at: ago(0),
  },
  {
    title: "Portfolio — case study outline",
    folder_id: work!.id,
    space_id: launch!.id,
    tags: ["portfolio"],
    content: [h("Structure"), p("Problem → what I tried → what worked → numbers."), p("Lead with the expense-tracker app: 1,200 downloads in the first month.")],
    updated_at: ago(1),
  },
  {
    title: "Interview prep",
    folder_id: work!.id,
    tags: ["career"],
    content: [p("Tell me about yourself: 60 seconds, end on why this team."), p("Two stories ready: the deadline rescue, and the bug I shipped and fixed.")],
    updated_at: ago(3),
  },
  {
    title: "Things to buy",
    folder_id: personal!.id,
    content: [p("Running shoes, a desk lamp, a notebook for the trip, sunscreen.")],
    updated_at: ago(2),
  },
  {
    title: "Goa — packing list",
    folder_id: personal!.id,
    space_id: trip!.id,
    tags: ["travel"],
    content: [p("Tickets (downloaded), ID, chargers, swimwear, sunglasses, medicines.")],
    updated_at: ago(5),
  },
]);

// A week of tasks: done, timed, anytime, upcoming, one overdue, one in each space.
await insert("tasks", [
  { title: "Morning run", due_date: day(0), due_time: "07:00", duration_minutes: 30, status: "complete", completed_at: ago(0), priority: "low", repeat: "daily" },
  { title: "Finish the case study draft", due_date: day(0), due_time: "10:00", duration_minutes: 90, priority: "high", space_id: launch!.id },
  { title: "Team stand-up", due_date: day(0), due_time: "12:30", duration_minutes: 15, priority: "medium", repeat: "weekdays" },
  { title: "Call the bank about the card", due_date: day(0), priority: "medium" },
  { title: "Reply to Priya about the trip dates", due_date: day(0), priority: "low", space_id: trip!.id },
  { title: "Submit the internship application", due_date: day(-1), priority: "high", notes: "Cover letter is in Notes → Work." },
  { title: "Dentist", due_date: day(1), due_time: "16:00", duration_minutes: 45, priority: "medium" },
  { title: "Buy a domain for the portfolio", due_date: day(2), priority: "medium", space_id: launch!.id },
  { title: "Book the Goa stay", due_date: day(3), priority: "high", space_id: trip!.id },
  { title: "Publish the portfolio", due_date: day(12), priority: "high", space_id: launch!.id },
  { title: "Read 20 pages", status: "complete", completed_at: ago(1), due_date: day(-1), priority: "low" },
]);

// Ideas at different stages.
await insert("ideas", [
  { title: "A weekly photo journal", description: "One photo a day, one line under it. A year in 365 frames.", status: "exploring", tags: ["creative"] },
  { title: "Study group for the GRE", description: "Four people, two evenings a week, shared mistake log.", status: "raw", tags: ["study"] },
  { title: "Portfolio: add a 'now' page", description: "What I'm working on this month — keeps the site fresh.", status: "validating", space_id: launch!.id },
  { title: "Budget tracker for the trip", description: "Split costs as we go instead of at the end.", status: "raw", space_id: trip!.id },
]);

// Tags and saved links.
const tags = await insert("tags", [
  { name: "Design", color: "#3E5BA9" },
  { name: "Career", color: "#4F7A4A" },
  { name: "Travel", color: "#B07A1E" },
]);
const [design, career, travel] = tags.map((t) => t.id);
await insert("resources", [
  { type: "link", url: "https://www.refactoringui.com/", title: "Refactoring UI", domain: "refactoringui.com", tag_ids: [design], space_id: launch!.id },
  { type: "link", url: "https://developer.apple.com/design/human-interface-guidelines/", title: "Human Interface Guidelines", domain: "developer.apple.com", tag_ids: [design] },
  { type: "link", url: "https://www.levels.fyi/", title: "levels.fyi — salaries", domain: "levels.fyi", tag_ids: [career] },
  { type: "text", title: "Elevator pitch", body: "I build small, fast apps that people actually keep using.", tag_ids: [career] },
  { type: "link", url: "https://www.goa-tourism.com/", title: "Goa Tourism", domain: "goa-tourism.com", tag_ids: [travel], space_id: trip!.id },
]);

console.log("Done. Sign in to the demo account to check it.");
