import { useSessionStore, useSpaceAccess, useSpacePeople, useSpaces, useThemeColors } from "@nox/features";
import { personName } from "@nox/types";
import { UserRound } from "lucide-react-native";
import { useRef, useState } from "react";
import { Pressable, Text, View } from "react-native";
import { MenuRow } from "../menu";
import { Popover } from "../popover";

/**
 * Who a task in a shared space is for: its owner or an editor. The assigned task also shows on that
 * person's own Tasks page. Shown only for tasks in a shared space, and changeable only by people who
 * can edit the space.
 */
export function AssigneeField({ spaceId, assigneeId, onChange }: { spaceId: string | null; assigneeId: string | null; onChange: (id: string | null) => void }) {
  const c = useThemeColors();
  const me = useSessionStore((s) => s.session?.user.id ?? null);
  const { data: spaces = [] } = useSpaces();
  const space = spaces.find((s) => s.id === spaceId);
  const access = useSpaceAccess(space);
  const { data: people = [] } = useSpacePeople(spaceId ?? "", !!space && access.shared);
  const [open, setOpen] = useState(false);
  const ref = useRef<View>(null);

  if (!space || !access.shared) return null;
  const doers = people.filter((p) => p.role !== "viewer");
  const current = people.find((p) => p.user_id === assigneeId);
  const label = current ? (current.user_id === me ? "You" : personName(current)) : "Unassigned";

  return (
    <>
      <View ref={ref} collapsable={false} className="self-start">
        <Pressable
          onPress={() => access.canEdit && setOpen(true)}
          disabled={!access.canEdit}
          accessibilityRole="button"
          accessibilityLabel={`Assigned to: ${label}`}
          className={`-ml-2 h-[30px] flex-row items-center gap-1.5 rounded-[8px] px-2 ${open ? "bg-chip" : "hover:bg-chip active:bg-chip"}`}
        >
          <UserRound size={15} color={current ? c.accent : c.ink3} strokeWidth={2} />
          <Text className={`text-[14px] ${current ? "text-ink font-medium" : "text-ink-3"}`}>{label}</Text>
        </Pressable>
      </View>
      <Popover anchorRef={ref} open={open} onClose={() => setOpen(false)} width={260} accessibilityLabel="Assign to">
        <View className="p-1.5">
          <MenuRow
            label="Nobody"
            selected={!assigneeId}
            onPress={() => {
              setOpen(false);
              onChange(null);
            }}
          />
          {doers.map((p) => (
            <MenuRow
              key={p.user_id}
              label={p.user_id === me ? `${personName(p)} (you)` : personName(p)}
              hint={p.role === "owner" ? "Owner" : undefined}
              selected={p.user_id === assigneeId}
              onPress={() => {
                setOpen(false);
                onChange(p.user_id);
              }}
            />
          ))}
        </View>
      </Popover>
    </>
  );
}
