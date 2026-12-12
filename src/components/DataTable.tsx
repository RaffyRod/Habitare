import type { ReactNode } from "react";
import {
  ColumnChoiceFilter,
  SortableFilterHeader,
  type ColumnChoiceOption,
} from "./ColumnChoiceFilter";
import { TablePagination } from "./TablePagination";
import type { SortDir } from "../lib/tableSort";

export type DataTableAlign = "left" | "center" | "right";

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
};

type DataTableProps<K extends string> = {
  columns: DataTableColumn<K>[];
  sortKey?: K;
  sortDir?: SortDir;
  onSort?: (key: K) => void;
  minWidth?: string;
  tableClassName?: string;
  children: ReactNode;
  empty?: ReactNode;
  emptyColSpan?: number;
  page?: number;
  totalItems?: number;
  onPageChange?: (page: number) => void;
  testIdPrefix?: string;
  /** Extra trailing header cells (e.g. actions column). */
  trailingHeaders?: ReactNode;
  className?: string;
};

/**
 * Shared list table shell: sort/filter headers, body slot, pagination.
 */
export function DataTable<K extends string>({
  columns,
  sortKey,
  sortDir = "asc",
  onSort,
  minWidth = "720px",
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
                      className={col.className}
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
                    className={`px-3 py-3 whitespace-nowrap ${alignCls} ${col.className ?? ""}`}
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
                  className="px-3 py-8 text-center text-[var(--muted)]"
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
