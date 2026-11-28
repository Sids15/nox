import { SharingRepository } from "@nox/api";
import { useAuth, usePrefs, useThemeColors } from "@nox/features";
import type { InvitePreview } from "@nox/types";
import { useQueryClient } from "@tanstack/react-query";
import { router, useLocalSearchParams } from "expo-router";
import { Users } from "lucide-react-native";
import { useEffect, useState } from "react";
import { ActivityIndicator, Pressable, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { pressScale } from "../../components/menu";

const ROLE_LINE = { editor: "You'll be able to add and change its tasks, notes, ideas and links.", viewer: "You'll be able to see everything in it, but not change it." } as const;

/**
 * Where an invite link lands. Shows which space it's for and who invited you; Join adds you. Signed
 * out, it remembers the invite, sends you to sign in or sign up, and finishes joining afterwards.
 */
export default function JoinScreen() {
  const c = useThemeColors();
  const qc = useQueryClient();
  const { isAuthenticated } = useAuth();
  const setPending = usePrefs((s) => s.setPendingInvite);
  const { token } = useLocalSearchParams<{ token: string }>();
  const t = typeof token === "string" ? token : "";
  const [preview, setPreview] = useState<InvitePreview | null | undefined>(undefined);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    SharingRepository.previewInvite(t).then(setPreview).catch(() => setPreview(null));
  }, [t]);
  // Signed in and on the page: the remembered invite has done its job (no loop back here later).
  useEffect(() => {
    if (isAuthenticated) setPending(null);
  }, [isAuthenticated, setPending]);

  const join = async () => {
    setBusy(true);
    setError(null);
    try {
      const spaceId = await SharingRepository.acceptInvite(t);
      setPending(null);
      await Promise.all([qc.invalidateQueries({ queryKey: ["spaces"] }), qc.invalidateQueries({ queryKey: ["space_members"] })]);
      router.replace(`/space/${spaceId}`);
    } catch {
      setError("Couldn't join. The link may have been turned off — ask for a new one.");
    } finally {
      setBusy(false);
    }
  };

  const signIn = () => {
    setPending(t);
    router.push("/(auth)/login");
  };

  return (
    <SafeAreaView className="bg-bg flex-1 items-center justify-center px-6">
      <View className="border-line bg-surface w-full max-w-[440px] items-center rounded-[18px] border px-6 py-8">
        {preview === undefined ? (
          <ActivityIndicator color={c.accent} />
        ) : preview === null ? (
          <>
            <Text className="text-ink text-center text-[20px] font-semibold">This invite doesn't work</Text>
            <Text className="text-ink-3 mt-2 text-center text-[14px] leading-[20px]">It may have been turned off. Ask the person who sent it for a new link.</Text>
          </>
        ) : (
          <>
            <View className="bg-chip h-14 w-14 items-center justify-center rounded-[14px]">
              {preview.space_icon ? <Text className="text-[30px]">{preview.space_icon}</Text> : <Users size={24} color={c.ink2} strokeWidth={2} />}
            </View>
            <Text className="text-ink-3 mt-4 text-center text-[13px]">{preview.invited_by ? `${preview.invited_by} invited you to` : "You're invited to"}</Text>
            <Text className="text-ink mt-1 text-center font-serif text-[24px] font-bold">{preview.space_name}</Text>
            <Text className="text-ink-3 mt-3 text-center text-[14px] leading-[20px]">{ROLE_LINE[preview.role]}</Text>
            <Pressable
              onPress={() => void (isAuthenticated ? join() : signIn())}
              disabled={busy}
              accessibilityRole="button"
              style={(st) => ({ ...pressScale(st), opacity: busy ? 0.6 : 1 })}
              className="bg-accent mt-6 h-[44px] w-full items-center justify-center rounded-[12px]"
            >
              <Text className="text-on-accent text-[15px] font-semibold">{isAuthenticated ? (busy ? "Joining…" : "Join space") : "Sign in to join"}</Text>
            </Pressable>
            {!isAuthenticated ? <Text className="text-ink-3 mt-2 text-center text-[12px]">New to Nox? You can create an account on the next screen.</Text> : null}
            {error ? <Text className="text-high mt-3 text-center text-[13px]">{error}</Text> : null}
          </>
        )}
      </View>
    </SafeAreaView>
  );
}
