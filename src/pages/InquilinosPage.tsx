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
import { apiRequest } from "../lib/api";
import { canManageUsers, userHas } from "../lib/auth";
import { paginateItems } from "../lib/tablePagination";
import { parseTenantCsv } from "../lib/tenantCsv";
import type { TenantDto } from "../types/tenant";

type TenantForm = {
  section: string;
  apartment: string;
  fullName: string;
  phone: string;
  rentAmount: string;
  paymentDay: string;
  contractExpiresOn: string;
};

const emptyForm = (): TenantForm => ({
  section: "A",
  apartment: "",
  fullName: "",
  phone: "",
  rentAmount: "0",
  paymentDay: "5",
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
    contractExpiresOn: t.contractExpiresOn ?? "",
  };
}

export function InquilinosPage() {
  const { token, user } = useAuth();
  const { t } = useLocale();
  const toast = useToast();
  const isAdmin = canManageUsers(user);
  const canCreate = userHas(user, "tenants.create");
  const canEdit = userHas(user, "tenants.update");
  const fileRef = useRef<HTMLInputElement>(null);

  const [tenants, setTenants] = useState<TenantDto[]>([]);
  const [query, setQuery] = useState("");
  const [section, setSection] = useState("all");
  const [contract, setContract] = useState("all");
  const [expiry, setExpiry] = useState("all");
  const [sort, setSort] = useState("apt");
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
  const [bajaBusy, setBajaBusy] = useState(false);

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

    return [...list].sort((a, b) => {
      if (sort === "name") return a.fullName.localeCompare(b.fullName, "es");
      if (sort === "amount") return b.rentAmount - a.rentAmount;
      if (sort === "expiry") {
        const ae = a.contractExpiresOn ?? "";
        const be = b.contractExpiresOn ?? "";
        return ae.localeCompare(be);
      }
      return a.apartment.localeCompare(b.apartment, "es", { numeric: true });
    });
  }, [tenants, query, section, contract, expiry, sort]);

  useEffect(() => {
    setPage(1);
  }, [query, section, contract, expiry, sort]);

  const { slice: pagedTenants, safePage } = useMemo(
    () => paginateItems(filtered, page),
    [filtered, page],
  );

  const sections = [...new Set(tenants.map((t) => t.section))].sort();
  const activeFilters =
    (query ? 1 : 0) +
    (section !== "all" ? 1 : 0) +
    (contract !== "all" ? 1 : 0) +
    (expiry !== "all" ? 1 : 0);

  function clearFilters() {
    setQuery("");
    setSection("all");
    setContract("all");
    setExpiry("all");
    setSort("apt");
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
    const body = {
      section: form.section,
      apartment: form.apartment,
      fullName: form.fullName,
      phone: form.phone || null,
      rentAmount: Number(form.rentAmount),
      paymentDay: Number(form.paymentDay),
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
          <div className="mb-4 grid gap-3 lg:grid-cols-[minmax(0,1.4fr)_repeat(4,minmax(11rem,1fr))]">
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
            <Field label={t("pages.tenants.fieldSort")}>
              <select
                className={selectClassName()}
                value={sort}
                onChange={(e) => setSort(e.target.value)}
              >
                <option value="apt">{t("pages.tenants.sortApt")}</option>
                <option value="name">{t("pages.tenants.sortName")}</option>
                <option value="amount">{t("pages.tenants.sortAmount")}</option>
                <option value="expiry">{t("pages.tenants.sortExpiry")}</option>
              </select>
            </Field>
          </div>

          <div className="mb-3 flex flex-wrap items-center gap-2">
            {query ? (
              <span className="inline-flex items-center gap-1 rounded-full bg-[var(--green-700)]/10 px-2.5 py-1 text-xs font-bold">
                “{query}”
                <button
                  type="button"
                  aria-label="Quitar"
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
                  aria-label="Quitar"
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
                  aria-label="Quitar"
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
              {activeFilters ? ` · ${activeFilters} filtros` : ""}
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full min-w-[900px] text-sm">
              <thead className="bg-black/[0.03] text-left text-xs uppercase tracking-wide text-[var(--muted)] dark:bg-white/[0.04]">
                <tr>
                  <th className="px-3 py-3">{t("pages.tenants.colSection")}</th>
                  <th className="px-3 py-3">{t("pages.tenants.colApt")}</th>
                  <th className="px-3 py-3">{t("pages.tenants.colName")}</th>
                  <th className="px-3 py-3 text-left">
                    {t("pages.tenants.colPhone")}
                  </th>
                  <th className="px-3 py-3 text-left">
                    {t("pages.tenants.colRent")}
                  </th>
                  <th className="px-3 py-3 text-left">
                    {t("pages.tenants.colPayDay")}
                  </th>
                  <th className="px-3 py-3 text-left">
                    {t("pages.tenants.colExpiry")}
                  </th>
                  <th className="px-3 py-3 text-center">
                    {t("pages.tenants.colStatus")}
                  </th>
                  <th className="px-3 py-3" />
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
                      {tenant.paymentDay}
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
                    <td className="px-3 py-3 text-right whitespace-nowrap">
                      {tenant.isActive ? (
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
                            setBajaDate(new Date().toISOString().slice(0, 10));
                            setError(null);
                          }}
                        >
                          {t("pages.tenants.actionDeactivate")}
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
                  },
                })
                  .then(async () => {
                    toast.success(
                      t("pages.tenants.toastDeactivated", {
                        name: bajaTarget.fullName,
                        date: bajaDate,
                      }),
                    );
                    setBajaTarget(null);
                    setBajaPassword("");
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
              <div className="flex flex-wrap gap-2 sm:col-span-2">
                <BtnPrimary type="submit" disabled={bajaBusy}>
                  {bajaBusy
                    ? t("pages.tenants.processing")
                    : t("pages.tenants.confirmDeactivate")}
                </BtnPrimary>
                <BtnGhost
                  type="button"
                  disabled={bajaBusy}
                  onClick={() => {
                    setBajaTarget(null);
                    setBajaPassword("");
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
                  {["A", "B", "C", "D", "E", "F"].map((s) => (
                    <option key={s}>{s}</option>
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
          </FormSection>

          <FormSection title={t("pages.tenants.sectionReminder")}>
            <Field label={t("pages.tenants.reminderLabel")}>
              <LockedValue>{t("pages.tenants.reminderValue")}</LockedValue>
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
