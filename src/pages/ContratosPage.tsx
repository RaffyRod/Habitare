import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  choiceFilter,
  DataTable,
  DATA_TABLE_CELL,
  DATA_TABLE_SECONDARY_CELL,
  DATA_TABLE_STICKY_TRAILING,
} from "../components/DataTable";
import {
  BtnGhost,
  Field,
  PageHeader,
  Panel,
  PanelBody,
  PanelHead,
  SearchField,
} from "../components/ui";
import { StatusPill } from "../components/StatusPill";
import { useAuth } from "../context/AuthContext";
import { useLocale } from "../context/LocaleContext";
import { useToast } from "../context/ToastContext";
import { apiRequest } from "../lib/api";
import { daysUntilContractExpiry } from "../lib/tenantExpiry";
import { paginateItems } from "../lib/tablePagination";
import { useSortState } from "../lib/tableSort";
import type { TenantDto } from "../types/tenant";

type ContractFilter = "all" | "with" | "without" | "expired";
type SortKey = "tenant" | "unit" | "rent" | "expiry" | "start" | "contract";

/** Local calendar date — avoid UTC off-by-one on YYYY-MM-DD. */
function formatLocalIsoDate(iso: string): string {
  return new Date(`${iso.slice(0, 10)}T00:00:00`).toLocaleDateString("es-DO");
}

function contractStatus(t: TenantDto): "with" | "without" | "expired" {
  if (!t.contractExpiresOn) return "without";
  const d = daysUntilContractExpiry(t.contractExpiresOn);
  if (Number.isFinite(d) && d < 0) return "expired";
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
  const { sortKey, sortDir, toggleSort } = useSortState<SortKey>(
    "tenant",
    "asc",
    ["rent", "expiry", "start"],
  );
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!token) return;
    let cancelled = false;
    void apiRequest<{ items: TenantDto[] }>("/api/tenants", { token })
      .then((data) => {
        if (!cancelled) setTenants(data.items.filter((row) => row.isActive));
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
  }, [token, toast, t]);

  const stats = useMemo(() => {
    let withC = 0;
    let without = 0;
    let expired = 0;
    for (const row of tenants) {
      const s = contractStatus(row);
      if (s === "with") withC += 1;
      else if (s === "expired") expired += 1;
      else without += 1;
    }
    return { withC, without, expired, total: tenants.length };
  }, [tenants]);

  const rows = useMemo(() => {
    const q = query.trim().toLowerCase();
    const dir = sortDir === "asc" ? 1 : -1;
    return tenants
      .filter((tenant) => {
        const s = contractStatus(tenant);
        if (filter === "with" && s !== "with") return false;
        if (filter === "without" && s !== "without") return false;
        if (filter === "expired" && s !== "expired") return false;
        if (!q) return true;
        return (
          tenant.fullName.toLowerCase().includes(q) ||
          tenant.apartment.toLowerCase().includes(q) ||
          tenant.section.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => {
        if (sortKey === "unit") {
          const au = `${a.section}-${a.apartment}`;
          const bu = `${b.section}-${b.apartment}`;
          return au.localeCompare(bu, "es") * dir;
        }
        if (sortKey === "rent") {
          return (a.rentAmount - b.rentAmount) * dir;
        }
        if (sortKey === "expiry") {
          const ae = a.contractExpiresOn
            ? new Date(`${a.contractExpiresOn}T00:00:00`).getTime()
            : Number.POSITIVE_INFINITY;
          const be = b.contractExpiresOn
            ? new Date(`${b.contractExpiresOn}T00:00:00`).getTime()
            : Number.POSITIVE_INFINITY;
          return (ae - be) * dir;
        }
        if (sortKey === "start") {
          const as = a.rentStartsOn
            ? new Date(`${a.rentStartsOn}T00:00:00`).getTime()
            : Number.POSITIVE_INFINITY;
          const bs = b.rentStartsOn
            ? new Date(`${b.rentStartsOn}T00:00:00`).getTime()
            : Number.POSITIVE_INFINITY;
          return (as - bs) * dir;
        }
        if (sortKey === "contract") {
          return contractStatus(a).localeCompare(contractStatus(b), "es") * dir;
        }
        return a.fullName.localeCompare(b.fullName, "es") * dir;
      });
  }, [tenants, filter, query, sortKey, sortDir]);

  useEffect(() => {
    setPage(1);
  }, [filter, query, sortKey, sortDir]);

  const { slice: pagedRows, safePage } = useMemo(
    () => paginateItems(rows, page),
    [rows, page],
  );

  const columns = useMemo(
    () => [
      {
        id: "tenant" as const,
        label: t("pages.contracts.colTenant"),
        sortLabel: t("pages.contracts.sortLabel", {
          label: t("pages.contracts.colTenant"),
        }),
      },
      {
        id: "unit" as const,
        label: t("pages.contracts.colUnit"),
        sortLabel: t("pages.contracts.sortLabel", {
          label: t("pages.contracts.colUnit"),
        }),
      },
      {
        id: "rent" as const,
        label: t("pages.contracts.colRent"),
        sortLabel: t("pages.contracts.sortLabel", {
          label: t("pages.contracts.colRent"),
        }),
      },
      {
        id: "start" as const,
        label: t("pages.tenants.fieldRentStartsOn"),
        sortLabel: t("pages.contracts.sortLabel", {
          label: t("pages.tenants.fieldRentStartsOn"),
        }),
        priority: "secondary" as const,
      },
      {
        id: "expiry" as const,
        label: t("pages.contracts.colExpiry"),
        sortLabel: t("pages.contracts.sortLabel", {
          label: t("pages.contracts.colExpiry"),
        }),
      },
      {
        id: "contract" as const,
        label: t("pages.contracts.colContract"),
        sortLabel: t("pages.contracts.sortLabel", {
          label: t("pages.contracts.colContract"),
        }),
        align: "center" as const,
        filter: choiceFilter({
          label: t("pages.contracts.fieldStatus"),
          options: [
            { value: "all", label: t("pages.contracts.filterAll") },
            { value: "with", label: t("pages.contracts.filterWith") },
            { value: "without", label: t("pages.contracts.filterWithout") },
            { value: "expired", label: t("pages.contracts.filterExpired") },
          ],
          value: filter,
          clearValue: "all",
          onChange: (v) => setFilter(v as ContractFilter),
          testId: "contracts-status-filter",
          align: "right",
        }),
      },
    ],
    [t, filter],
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
          <div className="mb-4">
            <Field label={t("common.search")} htmlFor="c-q">
              <SearchField
                id="c-q"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={t("pages.contracts.searchPlaceholder")}
                aria-label={t("common.search")}
                className="w-full"
              />
            </Field>
          </div>

          <DataTable
            columns={columns}
            sortKey={sortKey}
            sortDir={sortDir}
            onSort={toggleSort}
            page={safePage}
            totalItems={rows.length}
            onPageChange={setPage}
            testIdPrefix="contracts"
            empty={rows.length === 0 ? t("pages.contracts.empty") : null}
            trailingHeaders={
              <th
                className={`${DATA_TABLE_CELL} ${DATA_TABLE_STICKY_TRAILING}`}
              />
            }
          >
            {pagedRows.map((tenant) => {
              const status = contractStatus(tenant);
              return (
                <tr key={tenant.id} className="border-t border-[var(--line)]">
                  <td
                    className={`${DATA_TABLE_CELL} whitespace-nowrap font-semibold`}
                  >
                    {tenant.fullName}
                  </td>
                  <td className={DATA_TABLE_CELL}>
                    {tenant.section}-{tenant.apartment}
                  </td>
                  <td className={`${DATA_TABLE_CELL} text-left tabular-nums`}>
                    RD$ {tenant.rentAmount.toLocaleString("es-DO")}
                  </td>
                  <td
                    className={`${DATA_TABLE_CELL} text-left tabular-nums text-[var(--muted)] ${DATA_TABLE_SECONDARY_CELL}`}
                  >
                    {tenant.rentStartsOn
                      ? formatLocalIsoDate(tenant.rentStartsOn)
                      : "—"}
                  </td>
                  <td
                    className={`${DATA_TABLE_CELL} text-left tabular-nums text-[var(--muted)] whitespace-nowrap`}
                  >
                    {tenant.contractExpiresOn
                      ? formatLocalIsoDate(tenant.contractExpiresOn)
                      : "—"}
                  </td>
                  <td className={`${DATA_TABLE_CELL} text-center`}>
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
                  <td
                    className={`${DATA_TABLE_CELL} text-right ${DATA_TABLE_STICKY_TRAILING}`}
                  >
                    <Link
                      className="btn-table inline-flex"
                      to={`/inquilinos?edit=${tenant.id}`}
                    >
                      {t("pages.contracts.manage")}
                    </Link>
                  </td>
                </tr>
              );
            })}
          </DataTable>
        </PanelBody>
      </Panel>
    </div>
  );
}
