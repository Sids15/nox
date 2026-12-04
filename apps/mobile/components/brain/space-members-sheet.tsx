import { useSessionStore, useSharingActions, useSpaceAccess, useSpaceInvites, useSpacePeople, useThemeColors, useThemeVars } from "@nox/features";
import { personName, type InviteRole, type Space, type SpaceInvite } from "@nox/types";
import { router } from "expo-router";
import { Link2, LogOut, Users, X } from "lucide-react-native";
import { vars } from "nativewind";
import { useState } from "react";
import { ActivityIndicator, Modal, Platform, Pressable, ScrollView, Share, Text, View } from "react-native";
import { Alert } from "../../lib/alert";
import { webBase } from "../../lib/web-base";
import { pressScale } from "../menu";

const ROLE_LABEL = { owner: "Owner", editor: "Can edit", viewer: "Can view" } as const;
const ROLE_HINT: Record<InviteRole, string> = {
  editor: "Add and change tasks, notes, ideas and links",
  viewer: "See everything, change nothing",
};

/**
 * Who's in a space, and how to bring people in: invite links (made, copied and turned off by the
 * owner), roles, removing people, and leaving. Only what's in this space is shared — nothing else.
 */
export function SpaceMembersSheet({ space, visible, onClose }: { space: Space; visible: boolean; onClose: () => void }) {
  const c = useThemeColors();
  const themeVars = useThemeVars();
  const me = useSessionStore((s) => s.session?.user.id ?? null);
  const access = useSpaceAccess(space);
  const people = useSpacePeople(space.id, visible);
  const invites = useSpaceInvites(space.id, visible && access.isOwner);
  const act = useSharingActions(space.id);
  const [copied, setCopied] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const base = webBase();

  const linkFor = (inv: SpaceInvite) => (base ? `${base}/join/${inv.token}` : null);
  const copy = async (inv: SpaceInvite) => {
    const link = linkFor(inv);
    if (!link) return;
    if (Platform.OS === "web" && navigator.clipboard) {
      await navigator.clipboard.writeText(link);
      setCopied(inv.id);
      setTimeout(() => setCopied(null), 1800);
    } else await Share.share({ message: `Join “${space.name}” on Nox: ${link}`, url: link });
  };
  const run = async (fn: () => Promise<unknown>) => {
    setError(null);
    try {
      await fn();
    } catch {
      setError("That didn't work. Check your connection, and that the database is up to date (migration 0022).");
    }
  };

  const leave = () =>
    Alert.alert(`Leave “${space.name}”?`, "You'll lose access to everything in it. Things you made stay in the space.", [
      { text: "Cancel", style: "cancel" },
      {
        text: "Leave",
        style: "destructive",
        onPress: () =>
          void run(async () => {
            await act.remove.mutateAsync(me!);
            onClose();
            router.replace("/spaces");
          }),
      },
    ]);

  if (!visible) return null;
  return (
    <Modal transparent statusBarTranslucent navigationBarTranslucent visible animationType="fade" onRequestClose={onClose}>
      <Pressable onPress={onClose} style={vars(themeVars)} className="flex-1 items-center justify-center bg-black/50 px-5">
        <Pressable onPress={() => {}} className="border-line bg-elev rounded-card w-full max-w-[500px] border p-4" style={{ maxHeight: "85%" }}>
          <View className="flex-row items-center gap-2">
            <Users size={17} color={c.accent} strokeWidth={2} />
            <Text numberOfLines={1} className="text-ink flex-1 text-[17px] font-semibold">
              People in “{space.name}”
            </Text>
            <Pressable onPress={onClose} hitSlop={8} accessibilityRole="button" accessibilityLabel="Close" className="hover:bg-chip active:bg-chip h-[30px] w-[30px] items-center justify-center rounded-[8px]">
              <X size={16} color={c.ink3} strokeWidth={2} />
            </Pressable>
          </View>
          <Text className="text-ink-3 mt-1 text-[13px] leading-[18px]">Everyone here sees this space's tasks, notes, ideas and links — nothing else in your Nox.</Text>

          <ScrollView className="mt-3" style={{ flexGrow: 0 }}>
            {people.isLoading ? (
              <ActivityIndicator color={c.accent} className="my-4" />
            ) : (
              (people.data ?? []).map((p) => {
                const isMe = p.user_id === me;
                return (
                  <View key={p.user_id} className="border-line flex-row items-center gap-3 border-b py-2.5">
                    <View className="bg-accent/[0.14] h-9 w-9 items-center justify-center rounded-full">
                      <Text className="text-accent text-[13px] font-bold">{personName(p).slice(0, 2).toUpperCase()}</Text>
                    </View>
                    <View className="min-w-0 flex-1">
                      <Text numberOfLines={1} className="text-ink text-[14px] font-medium">
                        {personName(p)}
                        {isMe ? <Text className="text-ink-3 font-normal"> (you)</Text> : null}
                      </Text>
                      {p.email ? (
                        <Text numberOfLines={1} className="text-ink-3 text-[12px]">
                          {p.email}
                        </Text>
                      ) : null}
                    </View>
                    {access.isOwner && p.role !== "owner" ? (
                      <View className="flex-row items-center gap-1">
                        <Pressable
                          onPress={() => void run(() => act.setRole.mutateAsync({ userId: p.user_id, role: p.role === "editor" ? "viewer" : "editor" }))}
                          accessibilityRole="button"
                          accessibilityLabel={`${personName(p)}: ${ROLE_LABEL[p.role]}. Tap to change.`}
                          hitSlop={8}
                          className="bg-chip hover:opacity-80 h-[30px] justify-center rounded-[8px] px-2.5"
                        >
                          <Text className="text-ink-2 text-[12px] font-semibold">{ROLE_LABEL[p.role]} ⇄</Text>
                        </Pressable>
                        <Pressable
                          onPress={() =>
                            Alert.alert(`Remove ${personName(p)}?`, "They lose access to this space. What they made stays.", [
                              { text: "Cancel", style: "cancel" },
                              { text: "Remove", style: "destructive", onPress: () => void run(() => act.remove.mutateAsync(p.user_id)) },
                            ])
                          }
                          hitSlop={8}
                          accessibilityRole="button"
                          accessibilityLabel={`Remove ${personName(p)}`}
                          className="hover:bg-chip active:bg-chip h-[30px] w-[30px] items-center justify-center rounded-[8px]"
                        >
                          <X size={14} color={c.ink3} strokeWidth={2.2} />
                        </Pressable>
                      </View>
                    ) : (
                      <Text className="text-ink-3 text-[12px] font-medium">{ROLE_LABEL[p.role]}</Text>
                    )}
                  </View>
                );
              })
            )}

            {access.isOwner ? (
              <View className="mt-4">
                <Text className="text-ink text-[14px] font-semibold">Invite links</Text>
                <Text className="text-ink-3 mt-0.5 text-[12px] leading-[17px]">Anyone with a link can join after signing in. Turn a link off any time; people already in stay.</Text>
                {!base ? <Text className="text-ink-2 mt-2 text-[13px]">Invite links open in the Nox web app. Set its address (EXPO_PUBLIC_WEB_URL) or invite from Nox in your browser.</Text> : null}
                {(invites.data ?? []).map((inv) => (
                  <View key={inv.id} className="bg-chip mt-2 flex-row items-center gap-2 rounded-[10px] px-3 py-2">
                    <Link2 size={14} color={c.ink3} strokeWidth={2} />
                    <View className="min-w-0 flex-1">
                      <Text className="text-ink text-[13px] font-semibold">{ROLE_LABEL[inv.role]}</Text>
                      <Text numberOfLines={1} className="text-ink-3 text-[12px]">
                        {linkFor(inv) ?? "—"}
                      </Text>
                    </View>
                    <Pressable onPress={() => void copy(inv)} hitSlop={8} accessibilityRole="button" className="bg-accent h-[30px] justify-center rounded-[8px] px-3">
                      <Text className="text-on-accent text-[12px] font-semibold">{copied === inv.id ? "Copied" : Platform.OS === "web" ? "Copy" : "Share"}</Text>
                    </Pressable>
                    <Pressable onPress={() => void run(() => act.revokeInvite.mutateAsync(inv.id))} hitSlop={8} accessibilityRole="button" accessibilityLabel={`Turn off the ${ROLE_LABEL[inv.role].toLowerCase()} link`} className="h-[30px] justify-center rounded-[8px] px-2">
                      <Text className="text-high text-[12px] font-semibold">Turn off</Text>
                    </Pressable>
                  </View>
                ))}
                <View className="mt-3 flex-row gap-2">
                  {(["editor", "viewer"] as const).map((role) => (
                    <Pressable
                      key={role}
                      onPress={() => void run(() => act.createInvite.mutateAsync(role))}
                      disabled={act.createInvite.isPending || !base}
                      accessibilityRole="button"
                      style={pressScale}
                      className="border-line hover:bg-chip active:bg-chip flex-1 rounded-[10px] border px-3 py-2"
                    >
                      <Text className="text-ink text-[13px] font-semibold">+ {role === "editor" ? "Editor" : "Viewer"} link</Text>
                      <Text className="text-ink-3 mt-0.5 text-[11px]">{ROLE_HINT[role]}</Text>
                    </Pressable>
                  ))}
                </View>
              </View>
            ) : (
              <Pressable onPress={leave} accessibilityRole="button" className="mt-4 flex-row items-center gap-2 self-start rounded-[8px] px-2 py-1.5">
                <LogOut size={15} color={c.high} strokeWidth={2} />
                <Text className="text-high text-[14px] font-semibold">Leave this space</Text>
              </Pressable>
            )}
            {error ? <Text className="text-high mt-3 text-[13px]">{error}</Text> : null}
          </ScrollView>
        </Pressable>
      </Pressable>
    </Modal>
  );
}
