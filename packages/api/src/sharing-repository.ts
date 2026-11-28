import { supabase } from "@nox/db";
import { invitePreview, spaceInvite, spaceMember, spacePerson, type InvitePreview, type InviteRole, type SpaceInvite, type SpaceMember, type SpacePerson } from "@nox/types";

const isMissing = (error: { code?: string } | null) => ["42P01", "PGRST205", "PGRST202", "42883"].includes(error?.code ?? "");

async function userId(): Promise<string> {
  const {
    data: { session },
  } = await supabase.auth.getSession();
  if (!session) throw new Error("Not authenticated");
  return session.user.id;
}

/** Shared spaces (migration 0022): members, invite links, joining and leaving. RLS decides who may do what. */
export const SharingRepository = {
  /** Every membership row you can see: yours in other people's spaces, and other people's in yours. */
  async memberships(): Promise<SpaceMember[]> {
    const { data, error } = await supabase.from("space_members").select("space_id, user_id, role, created_at");
    if (isMissing(error)) return [];
    if (error) throw error;
    return spaceMember.array().parse(data ?? []);
  },

  /** Everyone in a space (owner first), with names and emails — for its members only. */
  async people(spaceId: string): Promise<SpacePerson[]> {
    const { data, error } = await supabase.rpc("space_people", { p_space: spaceId });
    if (isMissing(error)) return [];
    if (error) throw error;
    return spacePerson.array().parse(data ?? []);
  },

  /** The space's live invite links (owner only). */
  async invites(spaceId: string): Promise<SpaceInvite[]> {
    const { data, error } = await supabase.from("space_invites").select("id, space_id, token, role, revoked, created_at").eq("space_id", spaceId).eq("revoked", false).order("created_at");
    if (isMissing(error)) return [];
    if (error) throw error;
    return spaceInvite.array().parse(data ?? []);
  },

  /** A new invite link; the database makes the token. */
  async createInvite(spaceId: string, role: InviteRole): Promise<SpaceInvite> {
    const { data, error } = await supabase.from("space_invites").insert({ space_id: spaceId, role, created_by: await userId() }).select("id, space_id, token, role, revoked, created_at").single();
    if (error) throw error;
    return spaceInvite.parse(data);
  },

  /** Turn a link off: anyone who hasn't joined yet can't use it. */
  async revokeInvite(id: string): Promise<void> {
    const { error } = await supabase.from("space_invites").update({ revoked: true }).eq("id", id);
    if (error) throw error;
  },

  /** What a link is for, before joining. Null when it doesn't work. */
  async previewInvite(token: string): Promise<InvitePreview | null> {
    if (!/^[0-9a-f]{64}$/.test(token)) return null;
    const { data, error } = await supabase.rpc("peek_space_invite", { p_token: token });
    if (error) return null;
    const row = Array.isArray(data) ? data[0] : data;
    const parsed = invitePreview.safeParse(row);
    return parsed.success ? parsed.data : null;
  },

  /** Join a space with an invite link; returns its id. */
  async acceptInvite(token: string): Promise<string> {
    const { data, error } = await supabase.rpc("accept_space_invite", { p_token: token });
    if (error) throw error;
    return String(data);
  },

  /** Change someone's role (owner only). */
  async setRole(spaceId: string, memberId: string, role: InviteRole): Promise<void> {
    const { error } = await supabase.from("space_members").update({ role }).eq("space_id", spaceId).eq("user_id", memberId);
    if (error) throw error;
  },

  /** Remove someone (owner), or leave (yourself). */
  async remove(spaceId: string, memberId: string): Promise<void> {
    const { error } = await supabase.from("space_members").delete().eq("space_id", spaceId).eq("user_id", memberId);
    if (error) throw error;
  },
};
