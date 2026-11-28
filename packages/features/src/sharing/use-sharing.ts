import { SharingRepository } from "@nox/api";
import type { InviteRole, Space, SpaceRole } from "@nox/types";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useSessionStore } from "../auth/session-store";

/** Also the realtime table name, so membership changes refresh this. */
export const sharingKeys = {
  memberships: ["space_members"] as const,
  people: (spaceId: string) => ["space_members", "people", spaceId] as const,
  invites: (spaceId: string) => ["space_members", "invites", spaceId] as const,
};

export function useMemberships() {
  return useQuery({ queryKey: sharingKeys.memberships, queryFn: SharingRepository.memberships, staleTime: 30_000 });
}

/** Your role in a space, and whether it's shared at all (has anyone besides its owner). */
export function useSpaceAccess(space: Space | undefined): { role: SpaceRole; shared: boolean; canEdit: boolean; isOwner: boolean } {
  const me = useSessionStore((s) => s.session?.user.id ?? null);
  const { data: rows = [] } = useMemberships();
  if (!space) return { role: "viewer", shared: false, canEdit: false, isOwner: false };
  const mine = rows.find((m) => m.space_id === space.id && m.user_id === me);
  const isOwner = !space.user_id || space.user_id === me;
  const role: SpaceRole = isOwner ? "owner" : (mine?.role ?? "viewer");
  return { role, shared: rows.some((m) => m.space_id === space.id), canEdit: role !== "viewer", isOwner };
}

export function useSpacePeople(spaceId: string, enabled = true) {
  return useQuery({ queryKey: sharingKeys.people(spaceId), queryFn: () => SharingRepository.people(spaceId), enabled, staleTime: 30_000 });
}

export function useSpaceInvites(spaceId: string, enabled = true) {
  return useQuery({ queryKey: sharingKeys.invites(spaceId), queryFn: () => SharingRepository.invites(spaceId), enabled });
}

/** Invite links, roles and removals. Online-only (each needs the server's answer), refreshing what changed. */
export function useSharingActions(spaceId: string) {
  const qc = useQueryClient();
  const refresh = () => {
    void qc.invalidateQueries({ queryKey: ["space_members"] });
    void qc.invalidateQueries({ queryKey: ["spaces"] });
  };
  return {
    createInvite: useMutation({ mutationFn: (role: InviteRole) => SharingRepository.createInvite(spaceId, role), onSettled: refresh }),
    revokeInvite: useMutation({ mutationFn: (id: string) => SharingRepository.revokeInvite(id), onSettled: refresh }),
    setRole: useMutation({ mutationFn: (v: { userId: string; role: InviteRole }) => SharingRepository.setRole(spaceId, v.userId, v.role), onSettled: refresh }),
    remove: useMutation({ mutationFn: (memberId: string) => SharingRepository.remove(spaceId, memberId), onSettled: refresh }),
  };
}
