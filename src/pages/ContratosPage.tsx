import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  BtnGhost,
  Field,
  PageHeader,
  Panel,
  PanelBody,
  PanelHead,
  inputClassName,
  selectClassName,
} from "../components/ui";
import { StatusPill } from "../components/StatusPill";
import { TablePagination } from "../components/TablePagination";
import { useAuth } from "../context/AuthContext";
import { useLocale } from "../context/LocaleContext";
import { useToast } from "../context/ToastContext";
import { apiRequest } from "../lib/api";
import { paginateItems } from "../lib/tablePagination";
import type { TenantDto } from "../types/tenant";

type ContractFilter = "all" | "with" | "without" | "expired";

function daysUntil(iso: string | null): number | null {
  if (!iso) return null;
  const exp = new Date(iso).getTime();
  if (!Number.isFinite(exp)) return null;
  return (exp - Date.now()) / (1000 * 60 * 60 * 24);
}

function contractStatus(t: TenantDto): "with" | "without" | "expired" {
  if (!t.contractExpiresOn) return "without";
  const d = daysUntil(t.contractExpiresOn);
  if (d != null && d < 0) return "expired";
  return "with";
}

/**
 * Contract desk: which tenants have a contract date and which do not.
 */
export function ContratosPage() {
  const { token } = useAuth();
  const { t } = useLocale();
  const toast = useToast();
  const [tenants, setTenants] = useState<TenantDto[]>([]);
  const [filter, setFilter] = useState<ContractFilter>("all");
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(1);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!token) return;
    let cancelled = false;
    void apiRequest<{ items: TenantDto[] }>("/api/tenants", { token })
      .then((data) => {
        if (!cancelled) setTenants(data.items.filter((t) => t.isActive));
      })
      .catch(() => {
        if (!cancelled) {
          setError(t("pages.contracts.couldNotLoad"));
          toast.error(t("pages.contracts.couldNotLoad"));
        }
      });
    return () => {
      cancelled = true;
    };
  }, [token, toast]);

  const stats = useMemo(() => {
    let withC = 0;
    let without = 0;
    let expired = 0;
    for (const t of tenants) {
      const s = contractStatus(t);
      if (s === "with") withC += 1;
      else if (s === "expired") expired += 1;
      else without += 1;
    }
    return { withC, without, expired, total: tenants.length };
  }, [tenants]);

  const rows = useMemo(() => {
    const q = query.trim().toLowerCase();
    return tenants
      .filter((t) => {
        const s = contractStatus(t);
        if (filter === "with" && s !== "with") return false;
        if (filter === "without" && s !== "without") return false;
        if (filter === "expired" && s !== "expired") return false;
        if (!q) return true;
        return (
          t.fullName.toLowerCase().includes(q) ||
          t.apartment.toLowerCase().includes(q) ||
          t.section.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => a.fullName.localeCompare(b.fullName, "es"));
  }, [tenants, filter, query]);

  useEffect(() => {
    setPage(1);
  }, [filter, query]);

  const { slice: pagedRows, safePage } = useMemo(
    () => paginateItems(rows, page),
    [rows, page],
  );

  return (
    <div>
      <PageHeader
        title={t("pages.contracts.title")}
        description={t("pages.contracts.description")}
        actions={
          <Link to="/inquilinos">
            <BtnGhost type="button">
              {t("pages.contracts.goToTenants")}
            </BtnGhost>
          </Link>
        }
      />

      <div className="mb-4 grid gap-3 sm:grid-cols-4">
        <div className="stat-card">
          <div className="stat-card__label">
            {t("pages.contracts.statActive")}
          </div>
          <div className="stat-card__value">{stats.total}</div>
        </div>
        <div className="stat-card">
          <div className="stat-card__label">
            {t("pages.contracts.statWith")}
          </div>
          <div className="stat-card__value text-success">{stats.withC}</div>
        </div>
        <div className="stat-card">
          <div className="stat-card__label">
            {t("pages.contracts.statWithout")}
          </div>
          <div className="stat-card__value">{stats.without}</div>
        </div>
        <div className="stat-card">
          <div className="stat-card__label">
            {t("pages.contracts.statExpired")}
          </div>
          <div className="stat-card__value text-danger">{stats.expired}</div>
        </div>
      </div>

      <Panel>
        <PanelHead
          title={t("pages.contracts.panelTitle")}
          meta={
            <StatusPill tone="info">
              {rows.length} visible · {stats.total}{" "}
              {t("pages.contracts.statActive").toLowerCase()}
            </StatusPill>
          }
        />
        <PanelBody>
          {error ? (
            <p className="mb-3 text-sm text-danger" role="alert">
              {error}
            </p>
          ) : null}
          <div className="mb-4 grid gap-3 sm:grid-cols-2">
            <Field label={t("common.search")} htmlFor="c-q">
              <input
                id="c-q"
                className={inputClassName()}
                placeholder={t("pages.contracts.searchPlaceholder")}
                value={query}
                onChange={(e) => setQuery(e.target.value)}
              />
            </Field>
            <Field label={t("pages.contracts.fieldStatus")} htmlFor="c-f">
              <select
                id="c-f"
                className={selectClassName()}
                value={filter}
                onChange={(e) => setFilter(e.target.value as ContractFilter)}
              >
                <option value="all">{t("pages.contracts.filterAll")}</option>
                <option value="with">{t("pages.contracts.filterWith")}</option>
                <option value="without">
                  {t("pages.contracts.filterWithout")}
                </option>
                <option value="expired">
                  {t("pages.contracts.filterExpired")}
                </option>
              </select>
            </Field>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full min-w-[720px] text-sm">
              <thead className="bg-black/[0.03] text-left font-brand text-xs font-semibold uppercase tracking-wide text-[var(--ink)] dark:bg-white/[0.04]">
                <tr>
                  <th className="px-3 py-3">
                    {t("pages.contracts.colTenant")}
                  </th>
                  <th className="px-3 py-3">{t("pages.contracts.colUnit")}</th>
                  <th className="px-3 py-3 text-left">
                    {t("pages.contracts.colRent")}
                  </th>
                  <th className="px-3 py-3 text-left">
                    {t("pages.contracts.colExpiry")}
                  </th>
                  <th className="px-3 py-3 text-center">
                    {t("pages.contracts.colContract")}
                  </th>
                  <th className="px-3 py-3" />
                </tr>
              </thead>
              <tbody>
                {pagedRows.map((tenant) => {
                  const status = contractStatus(tenant);
                  return (
                    <tr
                      key={tenant.id}
                      className="border-t border-[var(--line)]"
                    >
                      <td className="px-3 py-3 whitespace-nowrap font-semibold">
                        {tenant.fullName}
                      </td>
                      <td className="px-3 py-3">
                        {tenant.section}-{tenant.apartment}
                      </td>
                      <td className="px-3 py-3 text-left tabular-nums">
                        RD$ {tenant.rentAmount.toLocaleString("es-DO")}
                      </td>
                      <td className="px-3 py-3 text-left tabular-nums text-[var(--muted)]">
                        {tenant.contractExpiresOn
                          ? new Date(
                              tenant.contractExpiresOn,
                            ).toLocaleDateString("es-DO")
                          : "—"}
                      </td>
                      <td className="px-3 py-3 text-center">
                        {status === "with" ? (
                          <StatusPill tone="ok">
                            {t("pages.contracts.withContract")}
                          </StatusPill>
                        ) : status === "expired" ? (
                          <StatusPill tone="bad">
                            {t("pages.contracts.expired")}
                          </StatusPill>
                        ) : (
                          <StatusPill tone="warn">
                            {t("pages.contracts.withoutContract")}
                          </StatusPill>
                        )}
                      </td>
                      <td className="px-3 py-3 text-right">
                        <Link
                          className="btn-table inline-flex"
                          to={`/inquilinos`}
                        >
                          {t("pages.contracts.manage")}
                        </Link>
                      </td>
                    </tr>
                  );
                })}
                {rows.length === 0 ? (
                  <tr>
                    <td
                      colSpan={6}
                      className="px-3 py-8 text-center text-[var(--muted)]"
                    >
                      {t("pages.contracts.empty")}
                    </td>
                  </tr>
                ) : null}
              </tbody>
            </table>
          </div>
          <TablePagination
            page={safePage}
            totalItems={rows.length}
            onPageChange={setPage}
            testIdPrefix="contracts"
          />
        </PanelBody>
      </Panel>
    </div>
  );
}
