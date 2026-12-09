import { BtnGhost } from "./ui";
import { TABLE_PAGE_SIZE } from "../lib/tablePagination";
import { useLocale } from "../context/LocaleContext";

type TablePaginationProps = {
  page: number;
  totalItems: number;
  pageSize?: number;
  onPageChange: (page: number) => void;
  testIdPrefix?: string;
};

/**
 * Shared footer: “from–to of total” + Anterior / Siguiente (10 per page).
 */
export function TablePagination({
  page,
  totalItems,
  pageSize = TABLE_PAGE_SIZE,
  onPageChange,
  testIdPrefix = "table",
}: TablePaginationProps) {
  const { t } = useLocale();
  const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));
  const safePage = Math.min(Math.max(1, page), totalPages);
  const from = totalItems === 0 ? 0 : (safePage - 1) * pageSize + 1;
  const to = Math.min(safePage * pageSize, totalItems);

  return (
    <div
      className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--line)] px-4 py-3"
      data-testid={`${testIdPrefix}-pagination`}
    >
      <p
        className="m-0 text-sm font-medium text-[var(--ink)]"
        data-testid={`${testIdPrefix}-results`}
      >
        {totalItems === 0
          ? t("common.tableResultsZero")
          : t("common.tableResultsRange", { from, to, total: totalItems })}
      </p>
      <div className="flex items-center gap-2">
        <BtnGhost
          type="button"
          className="text-xs"
          disabled={safePage <= 1}
          data-testid={`${testIdPrefix}-prev`}
          onClick={() => onPageChange(Math.max(1, safePage - 1))}
        >
          {t("common.tablePrev")}
        </BtnGhost>
        <span
          className="text-sm font-bold tabular-nums text-[var(--ink)]"
          data-testid={`${testIdPrefix}-page`}
        >
          {safePage} / {totalPages}
        </span>
        <BtnGhost
          type="button"
          className="text-xs"
          disabled={safePage >= totalPages}
          data-testid={`${testIdPrefix}-next`}
          onClick={() => onPageChange(Math.min(totalPages, safePage + 1))}
        >
          {t("common.tableNext")}
        </BtnGhost>
      </div>
    </div>
  );
}
