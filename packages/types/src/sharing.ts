import { z } from "zod";

export const spaceRoles = ["owner", "editor", "viewer"] as const;
export type SpaceRole = (typeof spaceRoles)[number];
export type InviteRole = Exclude<SpaceRole, "owner">;

/** Someone in a space (from space_people(), migration 0022). */
export const spacePerson = z.object({
  user_id: z.string().uuid(),
  display_name: z.string().max(200).nullable(),
  /** Shown only to the space's owner and to the person themself (migration 0025); null otherwise. */
  email: z.string().max(320).nullable(),
  role: z.enum(spaceRoles),
});
export type SpacePerson = z.infer<typeof spacePerson>;

/** A row of space_members: your membership in someone's space, or someone's in yours. */
export const spaceMember = z.object({
  space_id: z.string().uuid(),
  user_id: z.string().uuid(),
  role: z.enum(["editor", "viewer"]),
  created_at: z.string(),
});
export type SpaceMember = z.infer<typeof spaceMember>;

export const spaceInvite = z.object({
  id: z.string().uuid(),
  space_id: z.string().uuid(),
  token: z.string().regex(/^[0-9a-f]{64}$/),
  role: z.enum(["editor", "viewer"]),
  revoked: z.boolean(),
  created_at: z.string(),
});
export type SpaceInvite = z.infer<typeof spaceInvite>;

/** What an invite link is for, before joining. */
export const invitePreview = z.object({
  space_name: z.string().max(80),
  space_icon: z.string().max(16),
  invited_by: z.string().max(200).nullable(),
  role: z.enum(["editor", "viewer"]),
});
export type InvitePreview = z.infer<typeof invitePreview>;

/** A person's name to show: their display name, else the part of their email before the @. */
export function personName(p: { display_name: string | null; email: string | null }): string {
  return p.display_name?.trim() || p.email?.split("@")[0] || "Member";
}
