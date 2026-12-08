/** Default page size for all list tables in the app. */
export const TABLE_PAGE_SIZE = 10;

/** Cards shown per kanban column before paging. */
export const BOARD_COL_PAGE_SIZE = 5;

export type TablePageSlice<T> = {
  slice: T[];
  safePage: number;
  totalPages: number;
  from: number;
  to: number;
};

/**
 * Slices items for 1-based page navigation (10 per page by default).
 */
export function paginateItems<T>(
  items: T[],
  page: number,
  pageSize: number = TABLE_PAGE_SIZE,
): TablePageSlice<T> {
  const totalPages = Math.max(1, Math.ceil(items.length / pageSize));
  const safePage = Math.min(Math.max(1, page), totalPages);
  const from = items.length === 0 ? 0 : (safePage - 1) * pageSize + 1;
  const to = Math.min(safePage * pageSize, items.length);
  const slice = items.slice((safePage - 1) * pageSize, safePage * pageSize);
  return { slice, safePage, totalPages, from, to };
}
