import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { choiceFilter, DataTable } from "../components/DataTable";
import { RowActionsMenu } from "../components/RowActionsMenu";
import { StatusPill } from "../components/StatusPill";
import {
  AptBadge,
  BtnGhost,
  BtnPrimary,
  Field,
  FormSection,
  inputClassName,
  LockedValue,
  MoneyInput,
  Modal,
  PageHeader,
  Panel,
  PanelBody,
  SearchField,
  selectClassName,
} from "../components/ui";
import { UnitsAdminSection } from "../components/UnitsAdminSection";
import { useAuth } from "../context/AuthContext";
import { useLocale } from "../context/LocaleContext";
import { useToast } from "../context/ToastContext";
import type { MessageKey } from "../i18n/messages";
import { apiRequest } from "../lib/api";
import { isValidEmail } from "../lib/email";
import {
  patchTenantRentStartsOn,
  RentStartPatchCancelled,
} from "../lib/tenantRentStart";
import {
  canManageUsers,
  canPrintReceipts,
  isPrivilegedAdmin,
  userHas,
} from "../lib/auth";
import {
  formatReminderStartLabel,
  loadReminderStartHour,
} from "../lib/collectionReminders";
import { paginateItems } from "../lib/tablePagination";
import { useSortState } from "../lib/tableSort";
import {
  parseRentRecurrence,
  type RentRecurrence,
} from "../lib/rentRecurrence";
import { parseTenantCsv } from "../lib/tenantCsv";
import {
  resolveExpiryFilterForTenants,
  tenantMatchesExpiryFilter,
  type ExpiryFilter,
  type TenantStatusFilter,
} from "../lib/tenantExpiry";
import type { TenantDto } from "../types/tenant";

type TenantSortKey =
  | "section"
  | "apt"
  | "name"
  | "phone"
  | "email"
  | "amount"
  | "payDay"
  | "expiry"
  | "status";

type TenantForm = {
  section: string;
  apartment: string;
  fullName: string;
  phone: string;
  email: string;
  rentAmount: string;
  paymentDay: string;
  rentRecurrence: RentRecurrence;
  billingMonth: string;
  rentStartsOn: string;
  contractExpiresOn: string;
};

/** Local YYYY-MM-DD — toISOString() can jump a day in UTC-4. */
function todayLocalIsoDate(): string {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

const emptyForm = (): TenantForm => ({
  section: "A",
  apartment: "",
  fullName: "",
  phone: "",
  email: "",
  rentAmount: "0",
  paymentDay: "5",
  rentRecurrence: "monthly",
  billingMonth: String(new Date().getMonth() + 1),
  rentStartsOn: todayLocalIsoDate(),
  contractExpiresOn: "",
});

function fromTenant(t: TenantDto): TenantForm {
  return {
    section: t.section,
    apartment: t.apartment,
    fullName: t.fullName,
    phone: t.phone ?? "",
    email: t.email ?? "",
    rentAmount: String(t.rentAmount),
    paymentDay: String(t.paymentDay),
    rentRecurrence: parseRentRecurrence(t.rentRecurrence),
    billingMonth: String(t.billingMonth ?? new Date().getMonth() + 1),
    // Keep empty when null so saving other fields does not invent a start date.
    rentStartsOn: t.rentStartsOn ?? "",
    contractExpiresOn: t.contractExpiresOn ?? "",
  };
}

export function InquilinosPage() {
  const { token, user } = useAuth();
  const { t, locale } = useLocale();
  const toast = useToast();
  const navigate = useNavigate();
  const isAdmin = canManageUsers(user);
  const canAdjustRent = isPrivilegedAdmin(user?.role);
  const canCreate = userHas(user, "tenants.create");
  const canEdit = userHas(user, "tenants.update");
  const canReceipt = canPrintReceipts(user);
  const fileRef = useRef<HTMLInputElement>(null);

  const [searchParams, setSearchParams] = useSearchParams();
  const [tenants, setTenants] = useState<TenantDto[]>([]);
  /** True after first /api/tenants attempt (success or empty). */
  const [tenantsReady, setTenantsReady] = useState(false);
  const [query, setQuery] = useState("");
  const [section, setSection] = useState("all");
  /** “Vence” window: all by default; ≤30 only via dashboard deep-link when matches exist. */
  function parseExpiryParam(raw: string | null): ExpiryFilter {
    return raw === "30" || raw === "90" || raw === "overdue" || raw === "all"
      ? raw
      : "all";
  }
  function parseStatusParam(raw: string | null): TenantStatusFilter {
    return raw === "all" || raw === "active" || raw === "inactive"
      ? raw
      : "active";
  }
  const [expiry, setExpiryState] = useState<ExpiryFilter>(() =>
    parseExpiryParam(searchParams.get("expiry")),
  );
  const [statusFilter, setStatusFilterState] = useState<TenantStatusFilter>(
    () => parseStatusParam(searchParams.get("status")),
  );

  /** Keep list filters aligned when dashboard (or another page) deep-links here. */
  useEffect(() => {
    setExpiryState(parseExpiryParam(searchParams.get("expiry")));
    setStatusFilterState(parseStatusParam(searchParams.get("status")));
  }, [searchParams]);

  function writeTenantListParams(
    nextExpiry: ExpiryFilter,
    nextStatus: TenantStatusFilter,
  ) {
    setSearchParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        if (nextStatus === "active") next.delete("status");
        else next.set("status", nextStatus);
        if (nextExpiry === "all") next.delete("expiry");
        else next.set("expiry", nextExpiry);
        return next;
      },
      { replace: true },
    );
  }

  function setExpiry(value: string) {
    writeTenantListParams(parseExpiryParam(value), statusFilter);
  }

  function setStatusFilter(value: string) {
    writeTenantListParams(expiry, parseStatusParam(value));
  }
  const { sortKey, sortDir, toggleSort, setSortKey, setSortDir } =
    useSortState<TenantSortKey>("apt", "asc", ["amount", "expiry"]);
  const [page, setPage] = useState(1);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<TenantForm>(emptyForm);
  const [showForm, setShowForm] = useState(false);

  const [bajaTarget, setBajaTarget] = useState<TenantDto | null>(null);
  const [bajaDate, setBajaDate] = useState(
    new Date().toISOString().slice(0, 10),
  );
  const [bajaPassword, setBajaPassword] = useState("");
  const [bajaMarkAvailable, setBajaMarkAvailable] = useState(true);
  const [bajaBusy, setBajaBusy] = useState(false);
  const [reactivateTarget, setReactivateTarget] = useState<TenantDto | null>(
    null,
  );
  const [reactivatePassword, setReactivatePassword] = useState("");
  const [reactivateBusy, setReactivateBusy] = useState(false);

  const [adjustTarget, setAdjustTarget] = useState<TenantDto | null>(null);
  const [adjustAmount, setAdjustAmount] = useState("");
  const [adjustEffective, setAdjustEffective] = useState("");
  const [adjustPassword, setAdjustPassword] = useState("");
  const [adjustBusy, setAdjustBusy] = useState(false);

  /** Add calendar days to YYYY-MM-DD without timezone drift. */
  function addDaysIso(iso: string, days: number): string {
    const [y, m, d] = iso.split("-").map(Number);
    const dt = new Date(Date.UTC(y, m - 1, d + days));
    return dt.toISOString().slice(0, 10);
  }

  /** Compact list date e.g. 8 mar 25 — keeps Día pago on one line. */
  function formatCompactListDate(iso: string): string {
    const [y, m, d] = iso.split("-").map(Number);
    if (!y || !m || !d) return iso;
    return new Date(y, m - 1, d).toLocaleDateString(
      locale === "en" ? "en-GB" : "es-DO",
      { day: "numeric", month: "short", year: "2-digit" },
    );
  }

  /** Floor for next rent adjust: latest rate or occupancy start. */
  function adjustRateFloor(tenant: TenantDto): string {
    const occupancy =
      tenant.rentStartsOn ??
      (tenant.createdAt ? tenant.createdAt.slice(0, 10) : todayLocalIsoDate());
    const latest = tenant.latestRentEffectiveFrom?.slice(0, 10) ?? occupancy;
    return latest > occupancy ? latest : occupancy;
  }

  function openAdjustRent(tenant: TenantDto) {
    const floor = adjustRateFloor(tenant);
    setAdjustTarget(tenant);
    setAdjustAmount(String(tenant.rentAmount));
    setAdjustEffective(addDaysIso(floor, 1));
    setAdjustPassword("");
    setError(null);
  }

  async function reload() {
    const data = await apiRequest<{ items: TenantDto[] }>("/api/tenants", {
      token,
    });
    setTenants(data.items);
    setTenantsReady(true);
  }

  useEffect(() => {
    let cancelled = false;
    async function load() {
      try {
        const data = await apiRequest<{ items: TenantDto[] }>("/api/tenants", {
          token,
        });
        if (!cancelled) {
          setTenants(data.items);
          setTenantsReady(true);
        }
      } catch {
        if (!cancelled) {
          setTenantsReady(true);
          setError(t("pages.tenants.couldNotLoad"));
          toast.error(t("pages.tenants.couldNotLoad"));
        }
      }
    }
    void load();
    return () => {
      cancelled = true;
    };
  }, [token]);

  /** Deep-link from Contratos → Gestionar (`?edit=<tenantId>`). */
  useEffect(() => {
    if (!tenantsReady) return;
    const editId = searchParams.get("edit");
    if (!editId) return;
    const tenant = tenants.find((row) => row.id === editId);
    if (tenant) {
      if (!canEdit && !isAdmin) {
        toast.error(t("pages.tenants.noEditPermission"));
      } else {
        setEditingId(tenant.id);
        setForm(fromTenant(tenant));
        setShowForm(true);
        setError(null);
      }
    }
    // Always clear ?edit= (including unknown ids) so the URL does not stick.
    const next = new URLSearchParams(searchParams);
    next.delete("edit");
    setSearchParams(next, { replace: true });
  }, [
    tenantsReady,
    tenants,
    searchParams,
    setSearchParams,
    canEdit,
    isAdmin,
    toast,
    t,
  ]);

  /**
   * ≤30 from the card applies iff someone actually expires in that window;
   * otherwise drop to Todas (avoids an empty list after a stale deep-link).
   */
  useEffect(() => {
    if (!tenantsReady || expiry === "all") return;
    const resolved = resolveExpiryFilterForTenants(expiry, tenants, {
      statusFilter,
    });
    if (resolved === expiry) return;
    writeTenantListParams(resolved, statusFilter);
  }, [tenantsReady, tenants, expiry, statusFilter]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const now = new Date();
    const list = tenants.filter((t) => {
      if (statusFilter === "active" && !t.isActive) return false;
      if (statusFilter === "inactive" && t.isActive) return false;
      if (section !== "all" && t.section !== section) return false;
      if (!tenantMatchesExpiryFilter(t.contractExpiresOn, expiry, now)) {
        return false;
      }
      if (!q) return true;
      return (
        t.fullName.toLowerCase().includes(q) ||
        t.apartment.toLowerCase().includes(q) ||
        (t.phone ?? "").includes(q) ||
        (t.email ?? "").toLowerCase().includes(q)
      );
    });

    const dir = sortDir === "asc" ? 1 : -1;
    return [...list].sort((a, b) => {
      let cmp = 0;
      if (sortKey === "section") {
        cmp = a.section.localeCompare(b.section, "es");
      } else if (sortKey === "name") {
        cmp = a.fullName.localeCompare(b.fullName, "es");
      } else if (sortKey === "phone") {
        cmp = (a.phone ?? "").localeCompare(b.phone ?? "", "es");
      } else if (sortKey === "email") {
        cmp = (a.email ?? "").localeCompare(b.email ?? "", "es");
      } else if (sortKey === "amount") {
        cmp = a.rentAmount - b.rentAmount;
      } else if (sortKey === "payDay") {
        cmp = a.paymentDay - b.paymentDay;
      } else if (sortKey === "expiry") {
        cmp = (a.contractExpiresOn ?? "").localeCompare(
          b.contractExpiresOn ?? "",
        );
      } else if (sortKey === "status") {
        cmp = Number(b.isActive) - Number(a.isActive);
      } else {
        cmp = a.apartment.localeCompare(b.apartment, "es", { numeric: true });
      }
      return cmp * dir;
    });
  }, [tenants, query, section, expiry, statusFilter, sortKey, sortDir]);

  useEffect(() => {
    setPage(1);
  }, [query, section, expiry, sortKey, sortDir]);

  const { slice: pagedTenants, safePage } = useMemo(
    () => paginateItems(filtered, page),
    [filtered, page],
  );

  const sections = [...new Set(tenants.map((t) => t.section))].sort();

  const tenantColumns = useMemo(
    () => [
      {
        id: "section" as const,
        label: t("pages.tenants.colSection"),
        sortLabel: t("pages.tenants.sortLabel", {
          label: t("pages.tenants.colSection"),
        }),
        filter: choiceFilter({
          label: t("pages.tenants.fieldSection"),
          options: [
            { value: "all", label: t("common.all") },
            ...sections.map((s) => ({ value: s, label: s })),
          ],
          value: section,
          clearValue: "all",
          onChange: setSection,
          testId: "tenants-section-filter",
        }),
      },
      {
        id: "apt" as const,
        label: t("pages.tenants.colApt"),
        sortLabel: t("pages.tenants.sortLabel", {
          label: t("pages.tenants.colApt"),
        }),
      },
      {
        id: "name" as const,
        label: t("pages.tenants.colName"),
        sortLabel: t("pages.tenants.sortLabel", {
          label: t("pages.tenants.colName"),
        }),
      },
      {
        id: "phone" as const,
        label: t("pages.tenants.colPhone"),
        sortLabel: t("pages.tenants.sortLabel", {
          label: t("pages.tenants.colPhone"),
        }),
      },
      {
        id: "email" as const,
        label: t("pages.tenants.colEmail"),
        sortLabel: t("pages.tenants.sortLabel", {
          label: t("pages.tenants.colEmail"),
        }),
      },
      {
        id: "amount" as const,
        label: t("pages.tenants.colRent"),
        sortLabel: t("pages.tenants.sortLabel", {
          label: t("pages.tenants.colRent"),
        }),
      },
      {
        id: "payDay" as const,
        label: t("pages.tenants.colPayDay"),
        sortLabel: t("pages.tenants.sortLabel", {
          label: t("pages.tenants.colPayDay"),
        }),
      },
      {
        id: "expiry" as const,
        label: t("pages.tenants.colExpiry"),
        sortLabel: t("pages.tenants.sortLabel", {
          label: t("pages.tenants.colExpiry"),
        }),
        filter: choiceFilter({
          label: t("pages.tenants.fieldExpiry"),
          options: [
            { value: "all", label: t("common.all") },
            { value: "30", label: t("pages.tenants.expiry30") },
            { value: "90", label: t("pages.tenants.expiry90") },
            { value: "overdue", label: t("pages.tenants.overdueExpiry") },
          ],
          value: expiry,
          clearValue: "all",
          onChange: setExpiry,
          testId: "tenants-expiry-filter",
        }),
      },
      {
        id: "status" as const,
        label: t("pages.tenants.colStatus"),
        sortLabel: t("pages.tenants.sortLabel", {
          label: t("pages.tenants.colStatus"),
        }),
        align: "center" as const,
        filter: choiceFilter({
          label: t("pages.tenants.filterStatus"),
          options: [
            { value: "active", label: t("pages.tenants.filterStatusActive") },
            {
              value: "inactive",
              label: t("pages.tenants.filterStatusInactive"),
            },
            { value: "all", label: t("pages.tenants.filterStatusAll") },
          ],
          value: statusFilter,
          clearValue: "active",
          onChange: setStatusFilter,
          testId: "tenants-status-filter",
          align: "right",
        }),
      },
    ],
    [t, sections, section, expiry, statusFilter],
  );
  const activeFilters =
    (query ? 1 : 0) +
    (section !== "all" ? 1 : 0) +
    (expiry !== "all" ? 1 : 0) +
    (statusFilter !== "active" ? 1 : 0);

  function clearFilters() {
    setQuery("");
    setSection("all");
    setExpiryState("all");
    setStatusFilterState("active");
    writeTenantListParams("all", "active");
    setSortKey("apt");
    setSortDir("asc");
  }

  function closeTenantForm() {
    if (busy) return;
    setShowForm(false);
    setEditingId(null);
    setForm(emptyForm());
  }

  function openCreate() {
    setEditingId(null);
    setForm(emptyForm());
    setShowForm(true);
    setError(null);
  }

  function openEdit(tenant: TenantDto) {
    if (!canEdit && !isAdmin) {
      toast.error(t("pages.tenants.noEditPermission"));
      return;
    }
    setEditingId(tenant.id);
    setForm(fromTenant(tenant));
    setShowForm(true);
    setError(null);
  }

  async function saveTenant() {
    if (!token) return;
    const email = form.email.trim();
    if (email && !isValidEmail(email)) {
      toast.error(t("common.emailInvalid"));
      return;
    }
    setBusy(true);
    setError(null);
    const rentRecurrence = parseRentRecurrence(form.rentRecurrence);
    const shared = {
      section: form.section,
      apartment: form.apartment,
      fullName: form.fullName,
      phone: form.phone || null,
      email: email || null,
      paymentDay: Number(form.paymentDay),
      rentRecurrence,
      billingMonth:
        rentRecurrence === "annual" ? Number(form.billingMonth) || 1 : null,
      contractExpiresOn: form.contractExpiresOn || null,
    };
    if (editingId) {
      const existing = tenants.find((row) => row.id === editingId);
      const nextStart = form.rentStartsOn || null;
      const startChanged = nextStart !== (existing?.rentStartsOn ?? null);
      if (startChanged) {
        await patchTenantRentStartsOn(token, editingId, nextStart, {
          confirmPrompt: t("pages.tenants.rentStartsOnConfirmAfterReceipts"),
          extraBody: shared,
        });
      } else {
        await apiRequest(`/api/tenants/${editingId}`, {
          method: "PATCH",
          token,
          body: shared,
        });
      }
      toast.success(t("pages.tenants.toastUpdated", { name: form.fullName }));
    } else {
      await apiRequest("/api/tenants", {
        method: "POST",
        token,
        body: {
          ...shared,
          rentStartsOn: form.rentStartsOn || todayLocalIsoDate(),
          rentAmount: Number(form.rentAmount),
        },
      });
      toast.success(t("pages.tenants.toastCreated", { name: form.fullName }));
    }
    setShowForm(false);
    setEditingId(null);
    setForm(emptyForm());
    await reload();
    setBusy(false);
  }

  async function importCsv(file: File) {
    if (!token) return;
    setBusy(true);
    setError(null);
    const text = await file.text();
    const rows = parseTenantCsv(text);
    if (rows.length === 0) {
      toast.error(t("common.csvInvalid"));
      setBusy(false);
      return;
    }
    let ok = 0;
    for (const row of rows) {
      await apiRequest("/api/tenants", {
        method: "POST",
        token,
        body: row,
      });
      ok += 1;
    }
    toast.success(t("pages.tenants.toastImported", { count: ok }));
    await reload();
    setBusy(false);
  }

  return (
    <div>
      <PageHeader
        title={t("pages.tenants.title")}
        description={t("pages.tenants.description")}
        actions={
          <>
            {canCreate ? (
              <>
                <input
                  ref={fileRef}
                  type="file"
                  accept=".csv,text/csv"
                  className="hidden"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    e.target.value = "";
                    if (!file) return;
                    void importCsv(file).catch((err: Error) => {
                      setError(err.message);
                      toast.error(err.message);
                      setBusy(false);
                    });
                  }}
                />
                <BtnGhost
                  type="button"
                  disabled={busy}
                  onClick={() => fileRef.current?.click()}
                >
                  {t("pages.tenants.import")}
                </BtnGhost>
                <BtnPrimary type="button" onClick={openCreate}>
                  {t("pages.tenants.new")}
                </BtnPrimary>
              </>
            ) : null}
          </>
        }
      />

      {!showForm && !bajaTarget && error ? (
        <p role="alert" className="mb-4 text-sm text-danger">
          {error}
        </p>
      ) : null}

      <Panel>
        <PanelBody>
          <div className="mb-4">
            <Field label={t("common.search")}>
              <SearchField
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={t("pages.tenants.searchPlaceholder")}
                aria-label={t("common.search")}
                className="w-full max-w-xl"
              />
            </Field>
          </div>

          <div className="mb-3 flex flex-wrap items-center gap-2">
            {query ? (
              <span className="inline-flex items-center gap-1 rounded-full bg-[var(--green-700)]/10 px-2.5 py-1 text-xs font-bold">
                “{query}”
                <button
                  type="button"
                  aria-label={t("common.remove")}
                  onClick={() => setQuery("")}
                >
                  ×
                </button>
              </span>
            ) : null}
            {section !== "all" ? (
              <span className="inline-flex items-center gap-1 rounded-full bg-[var(--green-700)]/10 px-2.5 py-1 text-xs font-bold">
                {t("pages.tenants.fieldSection")} {section}
                <button
                  type="button"
                  aria-label={t("common.remove")}
                  onClick={() => setSection("all")}
                >
                  ×
                </button>
              </span>
            ) : null}
            {expiry !== "all" ? (
              <span className="inline-flex items-center gap-1 rounded-full bg-[var(--green-700)]/10 px-2.5 py-1 text-xs font-bold">
                {expiry === "30"
                  ? t("pages.tenants.expiry30")
                  : expiry === "90"
                    ? t("pages.tenants.expiry90")
                    : t("pages.tenants.overdueExpiry")}
                <button
                  type="button"
                  aria-label={t("common.remove")}
                  onClick={() => setExpiry("all")}
                >
                  ×
                </button>
              </span>
            ) : null}
            {activeFilters > 0 ? (
              <BtnGhost
                type="button"
                className="!px-3 !py-1.5 text-xs"
                onClick={clearFilters}
              >
                {t("pages.tenants.clearFilters")}
              </BtnGhost>
            ) : null}
            <span className="text-xs text-[var(--muted)]">
              {tenants.length} total · {filtered.length} visible
              {activeFilters
                ? ` · ${t("pages.tenants.activeFiltersCount", { n: activeFilters })}`
                : ""}
            </span>
          </div>

          <DataTable
            columns={tenantColumns}
            sortKey={sortKey}
            sortDir={sortDir}
            onSort={toggleSort}
            minWidth="900px"
            page={safePage}
            totalItems={filtered.length}
            onPageChange={setPage}
            testIdPrefix="tenants"
            trailingHeaders={
              <th className="px-3 py-3 text-right">{t("common.actions")}</th>
            }
          >
            {pagedTenants.map((tenant) => (
              <tr key={tenant.id} className="border-t border-[var(--line)]">
                <td className="px-3 py-3">{tenant.section}</td>
                <td className="px-3 py-3">
                  <AptBadge>{tenant.apartment}</AptBadge>
                </td>
                <td className="px-3 py-3 whitespace-nowrap">
                  {tenant.fullName}
                </td>
                <td className="px-3 py-3 text-left tabular-nums">
                  {tenant.phone ?? "—"}
                </td>
                <td className="px-3 py-3 text-left">{tenant.email ?? "—"}</td>
                <td className="px-3 py-3 text-left font-semibold tabular-nums whitespace-nowrap">
                  <span className="text-[var(--muted)] font-bold">$</span>
                  {tenant.rentAmount.toLocaleString("es-DO")}
                </td>
                <td className="px-3 py-3 text-left tabular-nums whitespace-nowrap">
                  <span className="inline-flex max-w-full items-baseline gap-1.5">
                    <span className="font-semibold text-[var(--ink)]">
                      {tenant.paymentDay}
                    </span>
                    <span
                      className="text-[var(--line)] dark:text-white/25"
                      aria-hidden
                    >
                      ·
                    </span>
                    <span className="text-[0.72rem] font-semibold uppercase tracking-wide text-[var(--muted)]">
                      {parseRentRecurrence(tenant.rentRecurrence) === "annual"
                        ? t("pages.tenants.recurrenceAnnual")
                        : t("pages.tenants.recurrenceMonthly")}
                    </span>
                    {parseRentRecurrence(tenant.rentRecurrence) === "annual" &&
                    tenant.billingMonth != null ? (
                      <>
                        <span
                          className="text-[var(--line)] dark:text-white/25"
                          aria-hidden
                        >
                          ·
                        </span>
                        <span className="text-[0.72rem] font-medium text-[var(--muted)]">
                          {t(
                            `common.month.${tenant.billingMonth}` as MessageKey,
                          )}
                        </span>
                      </>
                    ) : null}
                    {tenant.rentStartsOn ? (
                      <>
                        <span
                          className="text-[var(--line)] dark:text-white/25"
                          aria-hidden
                        >
                          ·
                        </span>
                        <span className="text-[0.72rem] font-medium text-[var(--muted)]">
                          {formatCompactListDate(tenant.rentStartsOn)}
                        </span>
                      </>
                    ) : null}
                  </span>
                </td>
                <td className="px-3 py-3 text-left tabular-nums text-[var(--muted)]">
                  {tenant.contractExpiresOn
                    ? formatCompactListDate(tenant.contractExpiresOn)
                    : "—"}
                </td>
                <td className="px-3 py-3 text-center">
                  <StatusPill
                    tone={
                      !tenant.isActive
                        ? "warn"
                        : !tenant.contractExpiresOn
                          ? "warn"
                          : "ok"
                    }
                  >
                    {!tenant.isActive
                      ? tenant.inactiveFrom
                        ? t("pages.tenants.badgeInactiveFrom", {
                            date: tenant.inactiveFrom,
                          })
                        : t("pages.tenants.inactive")
                      : !tenant.contractExpiresOn
                        ? t("pages.tenants.withoutContract")
                        : t("common.active")}
                  </StatusPill>
                </td>
                <td className="px-3 py-3 text-right whitespace-nowrap">
                  <RowActionsMenu
                    label={t("pages.tenants.actionsMenu")}
                    iconOnly
                    items={[
                      ...(canAdjustRent && canEdit && tenant.isActive
                        ? [
                            {
                              id: "adjust",
                              label: t("pages.tenants.actionAdjustRent"),
                              onSelect: () => openAdjustRent(tenant),
                              testId: "tenants-adjust-rent",
                            },
                          ]
                        : []),
                      ...(canEdit && tenant.isActive
                        ? [
                            {
                              id: "edit",
                              label: t("pages.tenants.actionEdit"),
                              onSelect: () => openEdit(tenant),
                            },
                          ]
                        : []),
                      ...(canReceipt && tenant.isActive
                        ? [
                            {
                              id: "receipt",
                              label: t("pages.tenants.actionReceipt"),
                              onSelect: () =>
                                void navigate(`/recibo?tenantId=${tenant.id}`),
                            },
                          ]
                        : []),
                      ...(userHas(user, "tenants.view")
                        ? [
                            {
                              id: "expediente",
                              label: t("pages.tenants.actionExpediente"),
                              onSelect: () =>
                                void navigate(
                                  `/inquilinos/${tenant.id}/expediente`,
                                ),
                              testId: "tenants-expediente",
                            },
                          ]
                        : []),
                      ...(isAdmin && tenant.isActive
                        ? [
                            {
                              id: "deactivate",
                              label: t("pages.tenants.actionDeactivate"),
                              tone: "danger" as const,
                              onSelect: () => {
                                setBajaTarget(tenant);
                                setBajaPassword("");
                                setBajaMarkAvailable(true);
                                setBajaDate(
                                  new Date().toISOString().slice(0, 10),
                                );
                                setError(null);
                              },
                            },
                          ]
                        : []),
                      ...(isAdmin && !tenant.isActive
                        ? [
                            {
                              id: "reactivate",
                              label: t("pages.tenants.actionReactivate"),
                              onSelect: () => {
                                setReactivateTarget(tenant);
                                setReactivatePassword("");
                                setError(null);
                              },
                            },
                          ]
                        : []),
                    ]}
                  />
                </td>
              </tr>
            ))}
          </DataTable>
        </PanelBody>
      </Panel>

      <UnitsAdminSection token={token} currentUser={user} />

      <Modal
        open={Boolean(adjustTarget)}
        title={
          adjustTarget
            ? `${t("pages.tenants.adjustRentTitle")} · ${adjustTarget.fullName}`
            : t("pages.tenants.adjustRentTitle")
        }
        onClose={() => {
          if (adjustBusy) return;
          setAdjustTarget(null);
          setAdjustPassword("");
        }}
      >
        {adjustTarget ? (
          <>
            <p className="mb-3 text-sm text-[var(--muted)]">
              {t("pages.tenants.adjustRentDesc")}
            </p>
            <div className="mb-3 rounded-xl border border-[color-mix(in_srgb,var(--green-700)_18%,var(--line))] bg-[color-mix(in_srgb,var(--green-700)_10%,var(--surface))] px-3.5 py-2.5 text-sm font-semibold text-[var(--ink)]">
              {adjustTarget.fullName} · {adjustTarget.section}
              {adjustTarget.apartment} ·{" "}
              <span className="tabular-nums">
                RD$ {adjustTarget.rentAmount.toLocaleString("es-DO")}
              </span>
            </div>
            {(() => {
              const current = adjustTarget.rentAmount;
              const next = Number(String(adjustAmount).replace(/[^\d.]/g, ""));
              const validNext =
                Number.isFinite(next) && next > 0 ? next : current;
              const diff = validNext - current;
              const pct = current ? (diff / current) * 100 : 0;
              const sign = diff > 0 ? "+" : diff < 0 ? "−" : "";
              return (
                <div className="mb-3 grid grid-cols-[1fr_auto_1fr] items-center gap-3 rounded-xl border border-[var(--line)] bg-[var(--surface-muted)] px-3.5 py-3">
                  <div>
                    <div className="text-[0.7rem] font-extrabold uppercase tracking-wide text-[var(--muted)]">
                      {t("pages.tenants.adjustCurrent")}
                    </div>
                    <div className="text-lg font-extrabold tabular-nums">
                      RD$ {current.toLocaleString("es-DO")}
                    </div>
                  </div>
                  <div className="text-[var(--muted)]" aria-hidden>
                    →
                  </div>
                  <div>
                    <div className="text-[0.7rem] font-extrabold uppercase tracking-wide text-[var(--muted)]">
                      {t("pages.tenants.adjustNew")}
                    </div>
                    <div className="text-lg font-extrabold tabular-nums">
                      RD$ {validNext.toLocaleString("es-DO")}
                    </div>
                  </div>
                  <div className="col-span-3 flex flex-wrap gap-2">
                    <span className="rounded-full bg-[color-mix(in_srgb,var(--green-700)_14%,var(--surface))] px-2.5 py-0.5 text-xs font-extrabold text-[var(--green-800)]">
                      {diff === 0
                        ? "—"
                        : `${sign} RD$ ${Math.abs(Math.round(diff)).toLocaleString("es-DO")}`}
                    </span>
                    <span className="rounded-full bg-[color-mix(in_srgb,var(--ink)_8%,var(--surface))] px-2.5 py-0.5 text-xs font-extrabold text-[var(--muted)]">
                      {diff === 0
                        ? "0%"
                        : `${diff > 0 ? "+" : "−"}${Math.abs(pct).toFixed(1)}%`}
                    </span>
                  </div>
                </div>
              );
            })()}
            {error ? (
              <p className="mb-3 text-sm text-danger" role="alert">
                {error}
              </p>
            ) : null}
            <form
              className="grid gap-3"
              onSubmit={(e) => {
                e.preventDefault();
                const amount = Number(
                  String(adjustAmount).replace(/[^\d.]/g, ""),
                );
                if (!Number.isFinite(amount) || amount <= 0) {
                  setError(t("pages.tenants.adjustNewAmount"));
                  return;
                }
                if (!adjustEffective) {
                  setError(t("pages.tenants.adjustEffectiveDate"));
                  return;
                }
                if (!adjustPassword.trim()) {
                  setError(t("pages.tenants.adjustPasswordRequired"));
                  return;
                }
                setAdjustBusy(true);
                setError(null);
                void apiRequest(`/api/tenants/${adjustTarget.id}/adjust-rent`, {
                  method: "POST",
                  token,
                  body: {
                    newRentAmount: amount,
                    effectiveDate: adjustEffective,
                    adminPassword: adjustPassword,
                  },
                })
                  .then(async () => {
                    toast.success(
                      t("pages.tenants.toastAdjusted", {
                        name: adjustTarget.fullName,
                        date: adjustEffective,
                      }),
                    );
                    setAdjustTarget(null);
                    setAdjustPassword("");
                    await reload();
                  })
                  .catch((err: Error) => {
                    setError(err.message);
                    toast.error(err.message);
                  })
                  .finally(() => setAdjustBusy(false));
              }}
            >
              <div className="grid gap-3 sm:grid-cols-2">
                <Field
                  label={t("pages.tenants.adjustNewAmount")}
                  htmlFor="adjust-amount"
                >
                  <MoneyInput
                    id="adjust-amount"
                    value={adjustAmount}
                    onChange={setAdjustAmount}
                  />
                </Field>
                <Field
                  label={t("pages.tenants.adjustEffectiveDate")}
                  htmlFor="adjust-effective"
                >
                  <input
                    id="adjust-effective"
                    type="date"
                    className={inputClassName()}
                    value={adjustEffective}
                    min={addDaysIso(adjustRateFloor(adjustTarget), 1)}
                    onChange={(e) => setAdjustEffective(e.target.value)}
                    required
                  />
                </Field>
              </div>
              <p className="m-0 text-sm font-semibold text-[var(--muted)]">
                {t("pages.tenants.adjustEffectiveHint")}
              </p>
              <p className="m-0 text-xs text-[var(--muted)]">
                {t("pages.tenants.adjustEffectiveMin", {
                  date: adjustRateFloor(adjustTarget),
                })}
              </p>
              <div className="rounded-xl border border-[var(--line)] bg-[var(--surface-muted)] px-3.5 py-3">
                <div className="mb-2 text-[0.75rem] font-extrabold uppercase tracking-wide text-[var(--ink)]">
                  {t("pages.tenants.adjustImpactTitle")}
                </div>
                <div className="grid gap-1.5 text-sm font-semibold">
                  <div className="flex justify-between gap-3">
                    <span>{t("pages.tenants.adjustImpactPast")}</span>
                    <span className="tabular-nums">
                      RD$ {adjustTarget.rentAmount.toLocaleString("es-DO")}
                    </span>
                  </div>
                  <div className="flex justify-between gap-3">
                    <span>{t("pages.tenants.adjustImpactBefore")}</span>
                    <span className="tabular-nums">
                      RD$ {adjustTarget.rentAmount.toLocaleString("es-DO")}
                    </span>
                  </div>
                  <div className="flex justify-between gap-3 rounded-lg bg-[color-mix(in_srgb,var(--green-700)_12%,transparent)] px-2 py-1.5">
                    <span>{t("pages.tenants.adjustImpactFrom")}</span>
                    <span className="font-extrabold tabular-nums text-[var(--green-800)]">
                      RD${" "}
                      {(
                        Number(String(adjustAmount).replace(/[^\d.]/g, "")) ||
                        adjustTarget.rentAmount
                      ).toLocaleString("es-DO")}
                    </span>
                  </div>
                </div>
              </div>
              <div className="rounded-xl border border-[color-mix(in_srgb,var(--green-700)_28%,var(--line))] bg-[color-mix(in_srgb,var(--green-700)_8%,var(--surface))] px-3.5 py-3">
                <Field
                  label={t("pages.tenants.adjustPassword")}
                  htmlFor="adjust-pwd"
                >
                  <input
                    id="adjust-pwd"
                    type="password"
                    className={inputClassName()}
                    value={adjustPassword}
                    onChange={(e) => setAdjustPassword(e.target.value)}
                    autoComplete="current-password"
                    placeholder={t("pages.tenants.adjustPasswordPlaceholder")}
                    required
                    data-testid="tenants-adjust-password"
                  />
                </Field>
              </div>
              <div className="flex flex-wrap justify-end gap-2">
                <BtnGhost
                  type="button"
                  disabled={adjustBusy}
                  onClick={() => {
                    setAdjustTarget(null);
                    setAdjustPassword("");
                  }}
                >
                  {t("common.cancel")}
                </BtnGhost>
                <BtnPrimary
                  type="submit"
                  disabled={adjustBusy}
                  data-testid="tenants-adjust-save"
                >
                  {adjustBusy
                    ? t("pages.tenants.adjustSaving")
                    : t("pages.tenants.adjustSave")}
                </BtnPrimary>
              </div>
            </form>
          </>
        ) : null}
      </Modal>

      <Modal
        open={Boolean(bajaTarget)}
        title={
          bajaTarget
            ? `${t("pages.tenants.actionDeactivate")} · ${bajaTarget.fullName}`
            : t("pages.tenants.actionDeactivate")
        }
        onClose={() => {
          if (bajaBusy) return;
          setBajaTarget(null);
          setBajaPassword("");
          setBajaMarkAvailable(true);
        }}
      >
        {bajaTarget ? (
          <>
            <p className="mb-3 text-sm text-[var(--muted)]">
              {t("pages.tenants.deactivateHint", { apt: bajaTarget.apartment })}
            </p>
            {error ? (
              <p className="mb-3 text-sm text-danger" role="alert">
                {error}
              </p>
            ) : null}
            <form
              className="grid gap-3 sm:grid-cols-2"
              onSubmit={(e) => {
                e.preventDefault();
                setBajaBusy(true);
                setError(null);
                void apiRequest(`/api/tenants/${bajaTarget.id}/deactivate`, {
                  method: "POST",
                  token,
                  body: {
                    inactiveFrom: bajaDate,
                    adminPassword: bajaPassword,
                    markUnitAvailable: bajaMarkAvailable,
                    availableNote: bajaMarkAvailable
                      ? t("units.available")
                      : undefined,
                  },
                })
                  .then(async () => {
                    toast.success(
                      bajaMarkAvailable
                        ? t("pages.tenants.toastDeactivatedAvailable", {
                            name: bajaTarget.fullName,
                            date: bajaDate,
                            apt: bajaTarget.apartment,
                          })
                        : t("pages.tenants.toastDeactivated", {
                            name: bajaTarget.fullName,
                            date: bajaDate,
                          }),
                    );
                    setBajaTarget(null);
                    setBajaPassword("");
                    setBajaMarkAvailable(true);
                    await reload();
                  })
                  .catch((err: Error) => {
                    setError(err.message);
                    toast.error(err.message);
                  })
                  .finally(() => setBajaBusy(false));
              }}
            >
              <Field
                label={t("pages.tenants.fieldDeactivateDate")}
                htmlFor="baja-date"
              >
                <input
                  id="baja-date"
                  type="date"
                  className={inputClassName()}
                  value={bajaDate}
                  onChange={(e) => setBajaDate(e.target.value)}
                  required
                />
              </Field>
              <Field
                label={t("pages.tenants.fieldAdminPwd")}
                htmlFor="baja-pass"
              >
                <input
                  id="baja-pass"
                  type="password"
                  className={inputClassName()}
                  value={bajaPassword}
                  onChange={(e) => setBajaPassword(e.target.value)}
                  required
                  autoComplete="current-password"
                />
              </Field>
              <div className="sm:col-span-2 rounded-xl border border-[color-mix(in_srgb,var(--green-700)_28%,var(--line))] bg-[color-mix(in_srgb,var(--green-700)_10%,var(--surface))] px-3.5 py-3">
                <strong className="block text-sm text-[var(--ink)]">
                  {t("pages.tenants.unitBoxTitle", {
                    apt: bajaTarget.apartment,
                    section: bajaTarget.section,
                  })}
                </strong>
                <p className="mt-1 mb-0 text-sm text-[var(--muted)]">
                  {t("pages.tenants.unitBoxHint")}
                </p>
                <label className="mt-3 flex cursor-pointer items-start gap-2.5">
                  <input
                    type="checkbox"
                    className="mt-1 h-4 w-4 shrink-0 accent-[var(--green-700)]"
                    checked={bajaMarkAvailable}
                    onChange={(e) => setBajaMarkAvailable(e.target.checked)}
                  />
                  <span>
                    <span className="block text-sm font-bold text-[var(--ink)]">
                      {t("pages.tenants.markUnitAvailable")}
                    </span>
                    <span className="mt-0.5 block text-xs font-semibold text-[var(--muted)]">
                      {t("pages.tenants.markUnitAvailableHelp")}
                    </span>
                  </span>
                </label>
              </div>
              <div className="flex flex-wrap gap-2 sm:col-span-2">
                <button
                  type="submit"
                  disabled={bajaBusy}
                  className="rounded-xl bg-[#b91c1c] px-4 py-2.5 text-sm font-bold text-white enabled:hover:bg-[#991b1b] disabled:cursor-not-allowed disabled:bg-[color-mix(in_srgb,#b91c1c_38%,var(--surface))] disabled:text-[color-mix(in_srgb,#fff_70%,transparent)] disabled:opacity-100 dark:enabled:bg-red-600 dark:enabled:hover:bg-red-500"
                >
                  {bajaBusy
                    ? t("pages.tenants.processing")
                    : t("pages.tenants.confirmDeactivate")}
                </button>
                <BtnGhost
                  type="button"
                  disabled={bajaBusy}
                  onClick={() => {
                    setBajaTarget(null);
                    setBajaPassword("");
                    setBajaMarkAvailable(true);
                  }}
                >
                  {t("common.cancel")}
                </BtnGhost>
              </div>
            </form>
          </>
        ) : null}
      </Modal>

      <Modal
        open={Boolean(reactivateTarget)}
        title={
          reactivateTarget
            ? `${t("pages.tenants.actionReactivate")} · ${reactivateTarget.fullName}`
            : t("pages.tenants.actionReactivate")
        }
        onClose={() => {
          if (reactivateBusy) return;
          setReactivateTarget(null);
          setReactivatePassword("");
        }}
      >
        {reactivateTarget ? (
          <>
            <p className="mb-3 text-sm text-[var(--muted)]">
              {t("pages.tenants.reactivateHint", {
                apt: reactivateTarget.apartment,
              })}
            </p>
            {error ? (
              <p className="mb-3 text-sm text-danger" role="alert">
                {error}
              </p>
            ) : null}
            <form
              className="grid gap-3"
              onSubmit={(e) => {
                e.preventDefault();
                setReactivateBusy(true);
                setError(null);
                void apiRequest(
                  `/api/tenants/${reactivateTarget.id}/reactivate`,
                  {
                    method: "POST",
                    token,
                    body: { adminPassword: reactivatePassword },
                  },
                )
                  .then(async () => {
                    toast.success(
                      t("pages.tenants.toastReactivated", {
                        name: reactivateTarget.fullName,
                      }),
                    );
                    setReactivateTarget(null);
                    setReactivatePassword("");
                    await reload();
                  })
                  .catch((err: Error) => {
                    setError(err.message);
                    toast.error(err.message);
                  })
                  .finally(() => setReactivateBusy(false));
              }}
            >
              <Field
                label={t("pages.tenants.fieldAdminPwd")}
                htmlFor="reactivate-pass"
              >
                <input
                  id="reactivate-pass"
                  type="password"
                  className={inputClassName()}
                  value={reactivatePassword}
                  onChange={(e) => setReactivatePassword(e.target.value)}
                  required
                  autoComplete="current-password"
                />
              </Field>
              <div className="flex flex-wrap gap-2">
                <BtnPrimary type="submit" disabled={reactivateBusy}>
                  {reactivateBusy
                    ? t("pages.tenants.processing")
                    : t("pages.tenants.confirmReactivate")}
                </BtnPrimary>
                <BtnGhost
                  type="button"
                  disabled={reactivateBusy}
                  onClick={() => {
                    setReactivateTarget(null);
                    setReactivatePassword("");
                  }}
                >
                  {t("common.cancel")}
                </BtnGhost>
              </div>
            </form>
          </>
        ) : null}
      </Modal>

      <Modal
        open={showForm}
        size="lg"
        title={
          editingId
            ? t("pages.tenants.editTitle")
            : t("pages.tenants.createTitle")
        }
        onClose={closeTenantForm}
      >
        {error ? (
          <p className="mb-3 text-sm text-danger" role="alert">
            {error}
          </p>
        ) : null}
        <form
          className="grid gap-1"
          onSubmit={(e) => {
            e.preventDefault();
            void saveTenant().catch((err: Error) => {
              if (err instanceof RentStartPatchCancelled) {
                setBusy(false);
                return;
              }
              setError(err.message);
              toast.error(err.message);
              setBusy(false);
            });
          }}
        >
          <FormSection title={t("pages.tenants.sectionUnit")}>
            <div className="grid grid-cols-1 items-start gap-4 sm:grid-cols-2">
              <Field label={t("pages.tenants.fieldSection")} htmlFor="t-sec">
                <select
                  id="t-sec"
                  className={selectClassName()}
                  value={form.section}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, section: e.target.value }))
                  }
                >
                  {[
                    ...new Set([
                      "A",
                      "B",
                      "C",
                      "D",
                      "E",
                      "F",
                      ...tenants.map((t) => t.section),
                      form.section,
                    ]),
                  ]
                    .filter(Boolean)
                    .sort((a, b) => a.localeCompare(b, "es"))
                    .map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                </select>
              </Field>
              <Field label={t("pages.tenants.fieldApartment")} htmlFor="t-apt">
                <input
                  id="t-apt"
                  className={inputClassName()}
                  value={form.apartment}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, apartment: e.target.value }))
                  }
                  required
                />
              </Field>
            </div>
          </FormSection>

          <FormSection title={t("pages.tenants.sectionTenantInfo")}>
            <Field label={t("pages.profile.fieldName")} htmlFor="t-name">
              <input
                id="t-name"
                className={inputClassName()}
                value={form.fullName}
                onChange={(e) =>
                  setForm((p) => ({ ...p, fullName: e.target.value }))
                }
                required
              />
            </Field>
            <Field label={t("pages.tenants.colPhone")} htmlFor="t-phone">
              <input
                id="t-phone"
                className={inputClassName()}
                value={form.phone}
                onChange={(e) =>
                  setForm((p) => ({ ...p, phone: e.target.value }))
                }
              />
            </Field>
            <Field
              label={t("pages.tenants.colEmail")}
              htmlFor="t-email"
              hint={t("pages.tenants.emailHint")}
            >
              <input
                id="t-email"
                type="email"
                className={inputClassName()}
                value={form.email}
                onChange={(e) =>
                  setForm((p) => ({ ...p, email: e.target.value }))
                }
                autoComplete="email"
              />
            </Field>
          </FormSection>

          <FormSection title={t("pages.tenants.sectionContract")}>
            <div className="grid grid-cols-1 items-start gap-4 sm:grid-cols-3">
              <Field
                label={t("pages.tenants.fieldRentStartsOn")}
                htmlFor="t-rent-start"
                hint={t("pages.tenants.fieldRentStartsOnHint")}
              >
                <input
                  id="t-rent-start"
                  type="date"
                  className={inputClassName()}
                  value={form.rentStartsOn}
                  onChange={(e) =>
                    setForm((p) => ({
                      ...p,
                      rentStartsOn: e.target.value,
                    }))
                  }
                  required
                />
              </Field>
              <Field label={t("pages.tenants.fieldExpiration")} htmlFor="t-exp">
                <input
                  id="t-exp"
                  type="date"
                  className={inputClassName()}
                  value={form.contractExpiresOn}
                  onChange={(e) =>
                    setForm((p) => ({
                      ...p,
                      contractExpiresOn: e.target.value,
                    }))
                  }
                />
              </Field>
              <Field
                label={t("pages.tenants.fieldRentAmount")}
                htmlFor="t-rent"
                hint={editingId ? t("pages.tenants.rentLockedHint") : undefined}
              >
                {editingId ? (
                  <LockedValue>
                    RD$ {Number(form.rentAmount || 0).toLocaleString("es-DO")}
                  </LockedValue>
                ) : (
                  <MoneyInput
                    id="t-rent"
                    value={form.rentAmount}
                    onChange={(v) => setForm((p) => ({ ...p, rentAmount: v }))}
                  />
                )}
              </Field>
              <Field label={t("pages.tenants.fieldPayDay")} htmlFor="t-day">
                <input
                  id="t-day"
                  type="number"
                  min={1}
                  max={30}
                  className={inputClassName()}
                  value={form.paymentDay}
                  onChange={(e) =>
                    setForm((p) => ({
                      ...p,
                      paymentDay: e.target.value,
                    }))
                  }
                  required
                />
              </Field>
            </div>
            <div className="mt-4 grid grid-cols-1 items-start gap-4 sm:grid-cols-3">
              <Field
                label={t("pages.tenants.fieldRecurrence")}
                htmlFor="t-recurrence"
              >
                <select
                  id="t-recurrence"
                  className={selectClassName()}
                  value={form.rentRecurrence}
                  onChange={(e) =>
                    setForm((p) => ({
                      ...p,
                      rentRecurrence: parseRentRecurrence(e.target.value),
                    }))
                  }
                >
                  <option value="monthly">
                    {t("pages.tenants.recurrenceMonthly")}
                  </option>
                  <option value="annual">
                    {t("pages.tenants.recurrenceAnnual")}
                  </option>
                </select>
              </Field>
              {form.rentRecurrence === "annual" ? (
                <Field
                  label={t("pages.tenants.fieldBillingMonth")}
                  htmlFor="t-billing-month"
                >
                  <select
                    id="t-billing-month"
                    className={selectClassName()}
                    value={form.billingMonth}
                    onChange={(e) =>
                      setForm((p) => ({
                        ...p,
                        billingMonth: e.target.value,
                      }))
                    }
                    required
                  >
                    {(
                      [
                        [1, "pages.tenants.month.1"],
                        [2, "pages.tenants.month.2"],
                        [3, "pages.tenants.month.3"],
                        [4, "pages.tenants.month.4"],
                        [5, "pages.tenants.month.5"],
                        [6, "pages.tenants.month.6"],
                        [7, "pages.tenants.month.7"],
                        [8, "pages.tenants.month.8"],
                        [9, "pages.tenants.month.9"],
                        [10, "pages.tenants.month.10"],
                        [11, "pages.tenants.month.11"],
                        [12, "pages.tenants.month.12"],
                      ] as const
                    ).map(([m, key]) => (
                      <option key={m} value={String(m)}>
                        {t(key)}
                      </option>
                    ))}
                  </select>
                </Field>
              ) : null}
            </div>
          </FormSection>

          <FormSection title={t("pages.tenants.sectionReminder")}>
            <Field label={t("pages.tenants.reminderLabel")}>
              <LockedValue>
                {t("pages.tenants.reminderValue", {
                  time: formatReminderStartLabel(
                    loadReminderStartHour(),
                    locale,
                  ),
                })}
              </LockedValue>
            </Field>
          </FormSection>

          <div className="mt-4 flex justify-end gap-2 border-t border-[var(--line)] pt-4">
            <BtnGhost type="button" disabled={busy} onClick={closeTenantForm}>
              {t("common.cancel")}
            </BtnGhost>
            <BtnPrimary type="submit" disabled={busy}>
              {busy
                ? t("common.saving")
                : editingId
                  ? t("common.save")
                  : t("pages.tenants.saveTenant")}
            </BtnPrimary>
          </div>
        </form>
      </Modal>
    </div>
  );
}
