import { useRecentlyDeleted, useRestore, useSpaces, useThemeColors } from "@nox/features";
import { capitalize, relativeDayLabel, toDateKey } from "@nox/utils";
import { RotateCcw, Trash2 } from "lucide-react-native";
import { ActivityIndicator, Pressable, ScrollView, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { KindIcon } from "../components/brain/kind-icon";
import { EmptyState } from "../components/empty-state";
import { pressScale } from "../components/menu";
import { SubPageHeader } from "../components/page-header";
import { WithSidebar } from "../components/with-sidebar";
import { useIsDesktop } from "../lib/use-responsive";

const KIND_LABEL = { task: "Task", note: "Note", idea: "Idea", resource: "Saved link" } as const;

/**
 * Everything deleted in the last 30 days — yours, and in spaces you're in — with Restore. It's how a
 * space's owner undoes a teammate deleting or emptying the space.
 */
export default function RecentlyDeleted() {
  const c = useThemeColors();
  const isDesktop = useIsDesktop();
  const { data: items, isLoading, error, refetch } = useRecentlyDeleted();
  const { data: spaces = [] } = useSpaces();
  const restore = useRestore();
  const spaceName = (id: string | null) => (id ? spaces.find((s) => s.id === id)?.name : undefined);

  return (
    <SafeAreaView className="bg-bg flex-1" edges={["top"]}>
      <WithSidebar>
        <ScrollView contentContainerStyle={{ paddingBottom: 120, ...(isDesktop ? { paddingTop: 16 } : null) }}>
          <View className="px-screen" style={{ maxWidth: 720, width: "100%", alignSelf: "center" }}>
            <SubPageHeader
              title="Recently deleted"
              back="/settings"
              intro="Things deleted in the last 30 days — yours, and in spaces you're in. Restore puts one back where it was."
            />
            {isLoading ? (
              <ActivityIndicator className="mt-10" color={c.accent} />
            ) : error ? (
              <EmptyState icon={Trash2} title="Couldn't load" subtitle="Check your connection." actionLabel="Try again" onAction={() => void refetch()} />
            ) : !items?.length ? (
              <EmptyState icon={Trash2} title="Nothing deleted" subtitle="Anything deleted in the last 30 days shows up here." />
            ) : (
              <View className="border-line bg-surface mt-5 overflow-hidden rounded-[14px] border">
                {items.map((it, i) => {
                  const space = spaceName(it.spaceId);
                  const meta = [KIND_LABEL[it.kind], space ? `in ${space}` : null, it.mine ? null : "by a teammate", `deleted ${relativeDayLabel(toDateKey(new Date(it.at)))}`]
                    .filter(Boolean)
                    .join(" · ");
                  const busy = restore.isPending && restore.variables?.id === it.id;
                  return (
                    <View key={`${it.kind}:${it.id}`} className={`flex-row items-center gap-3 px-4 py-3 ${i ? "border-line border-t" : ""}`}>
                      <KindIcon kind={it.kind} color={c.ink3} size={16} />
                      <View className="min-w-0 flex-1">
                        <Text numberOfLines={1} className="text-ink text-[15px] font-medium">
                          {it.title}
                        </Text>
                        <Text numberOfLines={1} className="text-ink-3 mt-0.5 text-[12px]">
                          {capitalize(meta)}
                        </Text>
                      </View>
                      <Pressable
                        onPress={() => restore.mutate({ kind: it.kind, id: it.id })}
                        disabled={busy}
                        accessibilityRole="button"
                        accessibilityLabel={`Restore ${it.title}`}
                        style={pressScale}
                        className="border-line hover:bg-chip active:bg-chip h-[34px] flex-row items-center gap-1.5 rounded-[10px] border px-3"
                      >
                        {busy ? <ActivityIndicator size="small" color={c.ink2} /> : <RotateCcw size={14} color={c.ink2} strokeWidth={2.2} />}
                        <Text className="text-ink-2 text-[13px] font-semibold">Restore</Text>
                      </Pressable>
                    </View>
                  );
                })}
              </View>
            )}
            {restore.error ? <Text className="text-high mt-3 text-[13px]">{restore.error instanceof Error ? restore.error.message : "Couldn't restore it."}</Text> : null}
          </View>
        </ScrollView>
      </WithSidebar>
    </SafeAreaView>
  );
}
