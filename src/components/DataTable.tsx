import type { ReactNode } from "react";
import {
  ColumnChoiceFilter,
  SortableFilterHeader,
  type ColumnChoiceOption,
} from "./ColumnChoiceFilter";
import { TablePagination } from "./TablePagination";
import type { SortDir } from "../lib/tableSort";

export type DataTableAlign = "left" | "center" | "right";

/** Primary = always visible; secondary = hide below `lg` to avoid horizontal scroll. */
export type DataTableColumnPriority = "primary" | "secondary";

export type DataTableColumn<K extends string = string> = {
  id: K;
  label: ReactNode;
  /** When set, header is sortable with this aria label. */
  sortLabel?: string;
  align?: DataTableAlign;
  className?: string;
  /** Optional funnel filter rendered beside the label/sort control. */
  filter?: ReactNode;
  /** Plain header content — skips sort button (still shows filter if set). */
  sortable?: boolean;
  /**
   * Layout priority. Secondary columns use `hidden lg:table-cell`
   * (apply the same class on matching body cells).
   */
  priority?: DataTableColumnPriority;
};

/** Sticky right edge for action headers/cells so key ops stay visible while scrolling. */
export const DATA_TABLE_STICKY_TRAILING =
  "sticky right-0 z-[1] bg-[var(--surface)] shadow-[-6px_0_8px_-6px_rgba(6,38,28,0.14)]";

/** Compact cell padding for operational list tables. */
export const DATA_TABLE_CELL = "px-2.5 py-2";

/** Class for secondary body cells (must match column priority). */
export const DATA_TABLE_SECONDARY_CELL = "hidden lg:table-cell";

type DataTableProps<K extends string> = {
  columns: DataTableColumn<K>[];
  sortKey?: K;
  sortDir?: SortDir;
  onSort?: (key: K) => void;
  /** Floor width; keep low so desktop fits without scroll when columns are prioritized. */
  minWidth?: string;
  tableClassName?: string;
  children: ReactNode;
  empty?: ReactNode;
  emptyColSpan?: number;
  page?: number;
  totalItems?: number;
  onPageChange?: (page: number) => void;
  testIdPrefix?: string;
  /** Extra trailing header cells (e.g. actions column). Prefer `DATA_TABLE_STICKY_TRAILING` on that `<th>`. */
  trailingHeaders?: ReactNode;
  className?: string;
};

function columnPriorityClass(
  priority: DataTableColumnPriority | undefined,
): string {
  return priority === "secondary" ? DATA_TABLE_SECONDARY_CELL : "";
}

/**
 * Shared list table shell: sort/filter headers, body slot, pagination.
 * Defaults favor dense operational lists without horizontal scroll on desktop.
 */
export function DataTable<K extends string>({
  columns,
  sortKey,
  sortDir = "asc",
  onSort,
  minWidth = "640px",
  tableClassName = "",
  children,
  empty,
  emptyColSpan,
  page,
  totalItems,
  onPageChange,
  testIdPrefix = "table",
  trailingHeaders,
  className = "",
}: DataTableProps<K>) {
  const span = emptyColSpan ?? columns.length + (trailingHeaders ? 1 : 0);
  const showPager =
    typeof page === "number" &&
    typeof totalItems === "number" &&
    typeof onPageChange === "function";

  return (
    <div className={className}>
      <div className="overflow-x-auto">
        <table
          className={`w-full text-sm ${tableClassName}`.trim()}
          style={{ minWidth }}
        >
          <thead className="bg-black/[0.03] text-left text-xs font-extrabold uppercase tracking-wide text-[var(--ink)] dark:bg-white/[0.04]">
            <tr>
              {columns.map((col) => {
                const align = col.align ?? "left";
                const canSort = Boolean(col.sortLabel && onSort);
                const priorityCls = columnPriorityClass(col.priority);
                const mergedClass = [col.className, priorityCls]
                  .filter(Boolean)
                  .join(" ");
                if (canSort) {
                  return (
                    <SortableFilterHeader
                      key={col.id}
                      label={col.label}
                      sortLabel={col.sortLabel!}
                      sortActive={sortKey === col.id}
                      sortDir={sortDir}
                      onSort={() => onSort?.(col.id)}
                      align={align}
                      className={mergedClass}
                      filter={col.filter}
                    />
                  );
                }
                const alignCls =
                  align === "center"
                    ? "text-center"
                    : align === "right"
                      ? "text-right"
                      : "text-left";
                return (
                  <th
                    key={col.id}
                    className={`${DATA_TABLE_CELL} whitespace-nowrap ${alignCls} ${mergedClass}`}
                  >
                    <div
                      className={`inline-flex items-center gap-1 ${
                        align === "center"
                          ? "justify-center"
                          : align === "right"
                            ? "justify-end"
                            : ""
                      }`}
                    >
                      <span>{col.label}</span>
                      {col.filter}
                    </div>
                  </th>
                );
              })}
              {trailingHeaders}
            </tr>
          </thead>
          <tbody>
            {children}
            {empty ? (
              <tr>
                <td
                  colSpan={span}
                  className={`${DATA_TABLE_CELL} text-center text-[var(--muted)] py-8`}
                >
                  {empty}
                </td>
              </tr>
            ) : null}
          </tbody>
        </table>
      </div>
      {showPager ? (
        <TablePagination
          page={page}
          totalItems={totalItems}
          onPageChange={onPageChange}
          testIdPrefix={testIdPrefix}
        />
      ) : null}
    </div>
  );
}

export type ChoiceFilterConfig = {
  label: string;
  options: ColumnChoiceOption[];
  value: string;
  onChange: (value: string) => void;
  clearValue?: string;
  testId?: string;
  align?: DataTableAlign;
};

/**
 * Helper to build a column funnel filter node.
 */
export function choiceFilter(config: ChoiceFilterConfig) {
  return (
    <ColumnChoiceFilter
      label={config.label}
      options={config.options}
      value={config.value}
      onChange={config.onChange}
      clearValue={config.clearValue}
      testId={config.testId}
      align={config.align}
    />
  );
}
