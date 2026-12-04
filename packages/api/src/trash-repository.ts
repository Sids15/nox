import { supabase } from "@nox/db";

/** Something deleted in the last 30 days that can be brought back. */
export interface DeletedItem {
  kind: "task" | "note" | "idea" | "resource";
  id: string;
  title: string;
  /** When it was deleted (its last change). */
  at: string;
  spaceId: string | null;
  /** Made by this account (else by a teammate, in a space this account is in). */
  mine: boolean;
}

const TABLE = { task: "tasks", note: "notes", idea: "ideas", resource: "resources" } as const;
const TITLE = { task: "title", note: "title", idea: "title", resource: "title, url" } as const;
export const TRASH_DAYS = 30;

/**
 * "Recently deleted": deletes in Nox only mark a row deleted, so for 30 days it can be restored.
 * Row Level Security decides what each person sees — their own things, and things in spaces they're
 * in — and who may restore (the maker, or the space's owner and editors). This is how an owner
 * undoes a teammate deleting or emptying a shared space.
 */
export const TrashRepository = {
  async list(): Promise<DeletedItem[]> {
    const { data: auth } = await supabase.auth.getUser();
    const me = auth.user?.id;
    if (!me) throw new Error("Not authenticated");
    const since = new Date(Date.now() - TRASH_DAYS * 86_400_000).toISOString();
    const kinds = Object.keys(TABLE) as DeletedItem["kind"][];
    const results = await Promise.all(
      kinds.map((kind) =>
        supabase
          .from(TABLE[kind])
          .select(`id, user_id, space_id, updated_at, ${TITLE[kind]}`)
          .eq("deleted", true)
          .gte("updated_at", since)
          .order("updated_at", { ascending: false })
          .limit(200),
      ),
    );
    const out: DeletedItem[] = [];
    results.forEach((res, i) => {
      if (res.error) throw res.error;
      const kind = kinds[i]!;
      for (const r of (res.data ?? []) as unknown as Record<string, string | null>[]) {
        out.push({
          kind,
          id: r.id!,
          title: (r.title ?? r.url ?? "").trim() || "Untitled",
          at: r.updated_at!,
          spaceId: r.space_id ?? null,
          mine: r.user_id === me,
        });
      }
    });
    return out.sort((a, b) => b.at.localeCompare(a.at));
  },

  async restore(kind: DeletedItem["kind"], id: string): Promise<void> {
    const { error } = await supabase.from(TABLE[kind]).update({ deleted: false }).eq("id", id);
    if (error) throw error;
  },
};
