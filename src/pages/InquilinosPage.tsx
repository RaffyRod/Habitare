import { useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { StatusPill } from "../components/StatusPill";
import { TablePagination } from "../components/TablePagination";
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
  selectClassName,
} from "../components/ui";
import { UnitsAdminSection } from "../components/UnitsAdminSection";
import { useAuth } from "../context/AuthContext";
import { useLocale } from "../context/LocaleContext";
import { useToast } from "../context/ToastContext";
import type { MessageKey } from "../i18n/messages";
import { apiRequest } from "../lib/api";
import { canManageUsers, canPrintReceipts, userHas } from "../lib/auth";
import {
  formatReminderStartLabel,
  loadReminderStartHour,
} from "../lib/collectionReminders";
import { paginateItems } from "../lib/tablePagination";
import {
  parseRentRecurrence,
  type RentRecurrence,
} from "../lib/rentRecurrence";
import { parseTenantCsv } from "../lib/tenantCsv";
import type { TenantDto } from "../types/tenant";

type TenantForm = {
  section: string;
  apartment: string;
  fullName: string;
  phone: string;
  rentAmount: string;
  paymentDay: string;
  rentRecurrence: RentRecurrence;
  billingMonth: string;
  rentStartsOn: string;
  contractExpiresOn: string;
};

const emptyForm = (): TenantForm => ({
  section: "A",
  apartment: "",
  fullName: "",
  phone: "",
  rentAmount: "0",
  paymentDay: "5",
  rentRecurrence: "monthly",
  billingMonth: String(new Date().getMonth() + 1),
  rentStartsOn: new Date().toISOString().slice(0, 10),
  contractExpiresOn: "",
});

function fromTenant(t: TenantDto): TenantForm {
  return {
    section: t.section,
    apartment: t.apartment,
    fullName: t.fullName,
    phone: t.phone ?? "",
    rentAmount: String(t.rentAmount),
    paymentDay: String(t.paymentDay),
    rentRecurrence: parseRentRecurrence(t.rentRecurrence),
    billingMonth: String(t.billingMonth ?? new Date().getMonth() + 1),
    rentStartsOn:
      t.rentStartsOn ??
      (t.createdAt
        ? t.createdAt.slice(0, 10)
        : new Date().toISOString().slice(0, 10)),
    contractExpiresOn: t.contractExpiresOn ?? "",
  };
}

export function InquilinosPage() {
  const { token, user } = useAuth();
  const { t, locale } = useLocale();
  const toast = useToast();
  const isAdmin = canManageUsers(user);
  const canCreate = userHas(user, "tenants.create");
  const canEdit = userHas(user, "tenants.update");
  const canReceipt = canPrintReceipts(user);
  const fileRef = useRef<HTMLInputElement>(null);

  const [tenants, setTenants] = useState<TenantDto[]>([]);
  const [query, setQuery] = useState("");
  const [section, setSection] = useState("all");
  const [contract, setContract] = useState("all");
  const [expiry, setExpiry] = useState("all");
  const [statusFilter, setStatusFilter] = useState<
    "all" | "active" | "inactive"
  >("active");
  type SortKey =
    | "section"
    | "apt"
    | "name"
    | "phone"
    | "amount"
    | "payDay"
    | "expiry"
    | "status";
  type SortDir = "asc" | "desc";
  const [sortKey, setSortKey] = useState<SortKey>("apt");
  const [sortDir, setSortDir] = useState<SortDir>("asc");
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

  async function reload() {
    const data = await apiRequest<{ items: TenantDto[] }>("/api/tenants", {
      token,
    });
    setTenants(data.items);
  }

  useEffect(() => {
    let cancelled = false;
    async function load() {
      try {
        const data = await apiRequest<{ items: TenantDto[] }>("/api/tenants", {
          token,
        });
        if (!cancelled) setTenants(data.items);
      } catch {
        if (!cancelled) {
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

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const now = Date.now();
    const list = tenants.filter((t) => {
      if (statusFilter === "active" && !t.isActive) return false;
      if (statusFilter === "inactive" && t.isActive) return false;
      if (section !== "all" && t.section !== section) return false;
      if (contract === "with" && !t.contractExpiresOn) return false;
      if (contract === "without" && t.contractExpiresOn) return false;
      if (expiry !== "all" && t.contractExpiresOn) {
        const exp = new Date(t.contractExpiresOn).getTime();
        const days = (exp - now) / (1000 * 60 * 60 * 24);
        if (expiry === "30" && (days < 0 || days > 30)) return false;
        if (expiry === "90" && (days < 0 || days > 90)) return false;
        if (expiry === "overdue" && days >= 0) return false;
      } else if (expiry === "overdue" && !t.contractExpiresOn) {
        return false;
      } else if ((expiry === "30" || expiry === "90") && !t.contractExpiresOn) {
        return false;
      }
      if (!q) return true;
      return (
        t.fullName.toLowerCase().includes(q) ||
        t.apartment.toLowerCase().includes(q) ||
        (t.phone ?? "").includes(q)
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
  }, [
    tenants,
    query,
    section,
    contract,
    expiry,
    statusFilter,
    sortKey,
    sortDir,
  ]);

  function toggleSort(key: SortKey) {
    if (sortKey === key) {
      setSortDir((d) => (d === "asc" ? "desc" : "asc"));
      return;
    }
    setSortKey(key);
    setSortDir(key === "amount" || key === "expiry" ? "desc" : "asc");
  }

  useEffect(() => {
    setPage(1);
  }, [query, section, contract, expiry, sortKey, sortDir]);

  const { slice: pagedTenants, safePage } = useMemo(
    () => paginateItems(filtered, page),
    [filtered, page],
  );

  const sections = [...new Set(tenants.map((t) => t.section))].sort();
  const activeFilters =
    (query ? 1 : 0) +
    (section !== "all" ? 1 : 0) +
    (contract !== "all" ? 1 : 0) +
    (expiry !== "all" ? 1 : 0) +
    (statusFilter !== "active" ? 1 : 0);

  function clearFilters() {
    setQuery("");
    setSection("all");
    setContract("all");
    setExpiry("all");
    setStatusFilter("active");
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
    setBusy(true);
    setError(null);
    const rentRecurrence = parseRentRecurrence(form.rentRecurrence);
    const body = {
      section: form.section,
      apartment: form.apartment,
      fullName: form.fullName,
      phone: form.phone || null,
      rentAmount: Number(form.rentAmount),
      paymentDay: Number(form.paymentDay),
      rentRecurrence,
      billingMonth:
        rentRecurrence === "annual" ? Number(form.billingMonth) || 1 : null,
      rentStartsOn: form.rentStartsOn || null,
      contractExpiresOn: form.contractExpiresOn || null,
    };
    if (editingId) {
      await apiRequest(`/api/tenants/${editingId}`, {
        method: "PATCH",
        token,
        body,
      });
      toast.success(t("pages.tenants.toastUpdated", { name: form.fullName }));
    } else {
      await apiRequest("/api/tenants", {
        method: "POST",
        token,
        body,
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
          <div className="mb-4 grid gap-3 lg:grid-cols-[minmax(0,1.4fr)_repeat(5,minmax(10rem,1fr))]">
            <Field label={t("common.search")}>
              <input
                className={inputClassName()}
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={t("pages.tenants.searchPlaceholder")}
              />
            </Field>
            <Field label={t("pages.tenants.fieldSection")}>
              <select
                className={selectClassName()}
                value={section}
                onChange={(e) => setSection(e.target.value)}
              >
                <option value="all">{t("common.all")}</option>
                {sections.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </Field>
            <Field label={t("pages.tenants.fieldContract")}>
              <select
                className={selectClassName()}
                value={contract}
                onChange={(e) => setContract(e.target.value)}
              >
                <option value="all">{t("common.all")}</option>
                <option value="with">{t("pages.tenants.withDate")}</option>
                <option value="without">
                  {t("pages.tenants.withoutDate")}
                </option>
              </select>
            </Field>
            <Field label={t("pages.tenants.fieldExpiry")}>
              <select
                className={selectClassName()}
                value={expiry}
                onChange={(e) => setExpiry(e.target.value)}
              >
                <option value="all">{t("common.all")}</option>
                <option value="30">{t("pages.tenants.expiry30")}</option>
                <option value="90">{t("pages.tenants.expiry90")}</option>
                <option value="overdue">
                  {t("pages.tenants.overdueExpiry")}
                </option>
              </select>
            </Field>
            <Field label={t("pages.tenants.filterStatus")}>
              <select
                className={selectClassName()}
                value={statusFilter}
                onChange={(e) =>
                  setStatusFilter(
                    e.target.value as "all" | "active" | "inactive",
                  )
                }
              >
                <option value="active">
                  {t("pages.tenants.filterStatusActive")}
                </option>
                <option value="inactive">
                  {t("pages.tenants.filterStatusInactive")}
                </option>
                <option value="all">
                  {t("pages.tenants.filterStatusAll")}
                </option>
              </select>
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
            {contract !== "all" ? (
              <span className="inline-flex items-center gap-1 rounded-full bg-[var(--green-700)]/10 px-2.5 py-1 text-xs font-bold">
                {contract === "with"
                  ? t("pages.tenants.withContract")
                  : t("pages.tenants.withoutContract")}
                <button
                  type="button"
                  aria-label={t("common.remove")}
                  onClick={() => setContract("all")}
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

          <div className="overflow-x-auto">
            <table className="w-full min-w-[900px] text-sm">
              <thead className="bg-black/[0.03] text-left text-xs font-extrabold uppercase tracking-wide text-[var(--ink)] dark:bg-white/[0.04]">
                <tr>
                  {(
                    [
                      ["section", t("pages.tenants.colSection"), "left"],
                      ["apt", t("pages.tenants.colApt"), "left"],
                      ["name", t("pages.tenants.colName"), "left"],
                      ["phone", t("pages.tenants.colPhone"), "left"],
                      ["amount", t("pages.tenants.colRent"), "left"],
                      ["payDay", t("pages.tenants.colPayDay"), "left"],
                      ["expiry", t("pages.tenants.colExpiry"), "left"],
                      ["status", t("pages.tenants.colStatus"), "center"],
                    ] as const
                  ).map(([key, label, align]) => {
                    const active = sortKey === key;
                    return (
                      <th
                        key={key}
                        className={`px-3 py-3 ${align === "center" ? "text-center" : "text-left"}`}
                      >
                        <button
                          type="button"
                          className={`inline-flex items-center gap-1.5 font-extrabold tracking-wide uppercase hover:text-[var(--ink)] ${
                            align === "center" ? "justify-center" : ""
                          }`}
                          aria-label={t("pages.tenants.sortLabel", { label })}
                          aria-pressed={active}
                          onClick={() => toggleSort(key)}
                        >
                          {label}
                          <span
                            aria-hidden
                            className={`text-[0.85rem] normal-case ${active ? "text-[var(--green-700)]" : "opacity-40"}`}
                          >
                            {active ? (sortDir === "desc" ? "↓" : "↑") : "↕"}
                          </span>
                        </button>
                      </th>
                    );
                  })}
                  <th className="px-3 py-3 text-left">{t("common.actions")}</th>
                </tr>
              </thead>
              <tbody>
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
                    <td className="px-3 py-3 text-left font-semibold tabular-nums">
                      {tenant.rentAmount.toLocaleString("es-DO")}
                    </td>
                    <td className="px-3 py-3 text-left tabular-nums">
                      <span className="block">{tenant.paymentDay}</span>
                      <span className="block text-[0.7rem] font-semibold uppercase tracking-wide text-[var(--muted)]">
                        {parseRentRecurrence(tenant.rentRecurrence) === "annual"
                          ? t("pages.tenants.recurrenceAnnual")
                          : t("pages.tenants.recurrenceMonthly")}
                      </span>
                      {parseRentRecurrence(tenant.rentRecurrence) ===
                        "annual" && tenant.billingMonth != null ? (
                        <span className="block text-[0.68rem] font-medium text-[var(--muted)]">
                          {t("pages.tenants.listBillingMonth", {
                            month: t(
                              `common.month.${tenant.billingMonth}` as MessageKey,
                            ),
                          })}
                        </span>
                      ) : null}
                      {tenant.rentStartsOn ? (
                        <span className="block text-[0.68rem] font-medium text-[var(--muted)]">
                          {t("pages.tenants.listRentStartsOn", {
                            date: tenant.rentStartsOn,
                          })}
                        </span>
                      ) : null}
                    </td>
                    <td className="px-3 py-3 text-left tabular-nums text-[var(--muted)]">
                      {tenant.contractExpiresOn
                        ? new Date(tenant.contractExpiresOn).toLocaleDateString(
                            "es-DO",
                          )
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
                    <td className="px-3 py-3 text-left whitespace-nowrap">
                      {tenant.isActive && canReceipt ? (
                        <Link
                          to={`/recibo?tenantId=${tenant.id}`}
                          className="btn-table mr-2 inline-flex"
                        >
                          {t("pages.tenants.actionReceipt")}
                        </Link>
                      ) : null}
                      {(canEdit || isAdmin) && tenant.isActive ? (
                        <button
                          type="button"
                          className="btn-table"
                          onClick={() => openEdit(tenant)}
                        >
                          {t("pages.tenants.actionEdit")}
                        </button>
                      ) : null}
                      {isAdmin && tenant.isActive ? (
                        <button
                          type="button"
                          className="btn-table btn-table--danger ml-2"
                          onClick={() => {
                            setBajaTarget(tenant);
                            setBajaPassword("");
                            setBajaMarkAvailable(true);
                            setBajaDate(new Date().toISOString().slice(0, 10));
                            setError(null);
                          }}
                        >
                          {t("pages.tenants.actionDeactivate")}
                        </button>
                      ) : null}
                      {isAdmin && !tenant.isActive ? (
                        <button
                          type="button"
                          className="btn-table"
                          onClick={() => {
                            setReactivateTarget(tenant);
                            setReactivatePassword("");
                            setError(null);
                          }}
                        >
                          {t("pages.tenants.actionReactivate")}
                        </button>
                      ) : null}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <TablePagination
            page={safePage}
            totalItems={filtered.length}
            onPageChange={setPage}
            testIdPrefix="tenants"
          />
        </PanelBody>
      </Panel>

      <UnitsAdminSection token={token} currentUser={user} />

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
              >
                <MoneyInput
                  id="t-rent"
                  value={form.rentAmount}
                  onChange={(v) => setForm((p) => ({ ...p, rentAmount: v }))}
                />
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
