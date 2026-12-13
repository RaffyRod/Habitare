import { useState } from "react";

export type SortDir = "asc" | "desc";

/**
 * Shared ascending/descending sort state for list tables.
 */
export function useSortState<K extends string>(
  initialKey: K,
  initialDir: SortDir = "asc",
  descOnFirstSelect: readonly K[] = [],
) {
  const [sortKey, setSortKey] = useState<K>(initialKey);
  const [sortDir, setSortDir] = useState<SortDir>(initialDir);

  function toggleSort(key: K) {
    if (sortKey === key) {
      setSortDir((d) => (d === "asc" ? "desc" : "asc"));
      return;
    }
    setSortKey(key);
    setSortDir(descOnFirstSelect.includes(key) ? "desc" : "asc");
  }

  return { sortKey, sortDir, toggleSort, setSortKey, setSortDir };
}
