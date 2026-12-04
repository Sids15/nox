import { TrashRepository, type DeletedItem } from "@nox/api";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

const KEY = ["trash"] as const;
const LIST_KEY = { task: "tasks", note: "notes", idea: "ideas", resource: "resources" } as const;

/** What was deleted in the last 30 days and can still be restored. */
export function useRecentlyDeleted() {
  return useQuery({ queryKey: KEY, queryFn: TrashRepository.list, staleTime: 0 });
}

/** Bring one back; it reappears where it was (its space, its folder). */
export function useRestore() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (item: Pick<DeletedItem, "kind" | "id">) => TrashRepository.restore(item.kind, item.id),
    onSuccess: (_d, item) => {
      void qc.invalidateQueries({ queryKey: KEY });
      void qc.invalidateQueries({ queryKey: [LIST_KEY[item.kind]] });
    },
  });
}
