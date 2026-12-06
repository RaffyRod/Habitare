import { useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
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
  selectClassName,
} from "../components/ui";
import { UnitsAdminSection } from "../components/UnitsAdminSection";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";
import { apiRequest } from "../lib/api";
import { canManageUsers, userHas } from "../lib/auth";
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
          setError("No se pudieron cargar los inquilinos");
          toast.error("No se pudieron cargar los inquilinos");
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

  function openEdit(t: TenantDto) {
    if (!canEdit && !isAdmin) {
      toast.error("No tiene permiso para editar inquilinos");
      return;
    }
    setEditingId(t.id);
    setForm(fromTenant(t));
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
      toast.success(`Inquilino actualizado · ${form.fullName}`);
    } else {
      await apiRequest("/api/tenants", {
        method: "POST",
        token,
        body,
      });
      toast.success(`Inquilino creado · ${form.fullName}`);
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
      toast.error("El CSV no tiene filas válidas");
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
    toast.success(`Importados ${ok} inquilinos desde CSV`);
    await reload();
    setBusy(false);
  }

  return (
    <div>
      <PageHeader
        title="Inquilinos"
        description="Alta, edición y seguimiento de contratos por unidad"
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
                  Importar CSV
                </BtnGhost>
                <BtnPrimary type="button" onClick={openCreate}>
                  + Nuevo inquilino
                </BtnPrimary>
              </>
            ) : null}
          </>
        }
      />

      {!showForm && !bajaTarget && error ? (
        <p role="alert" className="mb-4 text-sm font-semibold text-red-700">
          {error}
        </p>
      ) : null}

      <Panel>
        <PanelBody>
          <div className="mb-4 grid gap-3 lg:grid-cols-[minmax(0,1.4fr)_repeat(4,minmax(11rem,1fr))]">
            <Field label="Buscar">
              <input
                className={inputClassName()}
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Nombre, apto, teléfono…"
              />
            </Field>
            <Field label="Sección">
              <select
                className={selectClassName()}
                value={section}
                onChange={(e) => setSection(e.target.value)}
              >
                <option value="all">Todas</option>
                {sections.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Contrato">
              <select
                className={selectClassName()}
                value={contract}
                onChange={(e) => setContract(e.target.value)}
              >
                <option value="all">Todos</option>
                <option value="with">Con fecha</option>
                <option value="without">Sin fecha</option>
              </select>
            </Field>
            <Field label="Vencimiento">
              <select
                className={selectClassName()}
                value={expiry}
                onChange={(e) => setExpiry(e.target.value)}
              >
                <option value="all">Todos</option>
                <option value="30">≤ 30 días</option>
                <option value="90">≤ 90 días</option>
                <option value="overdue">Vencidos</option>
              </select>
            </Field>
            <Field label="Orden">
              <select
                className={selectClassName()}
                value={sort}
                onChange={(e) => setSort(e.target.value)}
              >
                <option value="apt">Apartamento</option>
                <option value="name">Nombre</option>
                <option value="amount">Monto alquiler</option>
                <option value="expiry">Vence</option>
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
                Sección {section}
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
                {contract === "with" ? "Con contrato" : "Sin contrato"}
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
                Limpiar filtros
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
                  <th className="px-3 py-3">Sección</th>
                  <th className="px-3 py-3">Apt</th>
                  <th className="px-3 py-3">Nombre</th>
                  <th className="px-3 py-3 text-right">Teléfono</th>
                  <th className="px-3 py-3 text-right">Monto alquiler (RD$)</th>
                  <th className="px-3 py-3 text-right">Día pago</th>
                  <th className="px-3 py-3 text-right">Vence</th>
                  <th className="px-3 py-3 text-center">Estado</th>
                  <th className="px-3 py-3" />
                </tr>
              </thead>
              <tbody>
                {filtered.map((t) => (
                  <tr key={t.id} className="border-t border-[var(--line)]">
                    <td className="px-3 py-3">{t.section}</td>
                    <td className="px-3 py-3">
                      <AptBadge>{t.apartment}</AptBadge>
                    </td>
                    <td className="px-3 py-3 whitespace-nowrap">{t.fullName}</td>
                    <td className="px-3 py-3 text-right tabular-nums">
                      {t.phone ?? "—"}
                    </td>
                    <td className="px-3 py-3 text-right font-semibold tabular-nums">
                      {t.rentAmount.toLocaleString("es-DO")}
                    </td>
                    <td className="px-3 py-3 text-right tabular-nums">
                      {t.paymentDay}
                    </td>
                    <td className="px-3 py-3 text-right tabular-nums text-[var(--muted)]">
                      {t.contractExpiresOn
                        ? new Date(t.contractExpiresOn).toLocaleDateString(
                            "es-DO",
                          )
                        : "—"}
                    </td>
                    <td className="px-3 py-3 text-center">
                      <StatusPill
                        tone={
                          !t.isActive
                            ? "warn"
                            : !t.contractExpiresOn
                              ? "warn"
                              : "ok"
                        }
                      >
                        {!t.isActive
                          ? t.inactiveFrom
                            ? `Baja · ${t.inactiveFrom}`
                            : "Inactivo"
                          : !t.contractExpiresOn
                            ? "Sin contrato"
                            : "Activo"}
                      </StatusPill>
                    </td>
                    <td className="px-3 py-3 text-right whitespace-nowrap">
                      {t.isActive ? (
                        <Link
                          to={`/recibo?tenantId=${t.id}`}
                          className="mr-2 rounded-lg border border-[var(--line)] px-3 py-1.5 text-xs font-bold"
                        >
                          Recibo
                        </Link>
                      ) : null}
                      {(canEdit || isAdmin) && t.isActive ? (
                        <button
                          type="button"
                          className="rounded-lg border border-[var(--line)] px-3 py-1.5 text-xs font-bold"
                          onClick={() => openEdit(t)}
                        >
                          Editar
                        </button>
                      ) : null}
                      {isAdmin && t.isActive ? (
                        <button
                          type="button"
                          className="ml-2 rounded-lg border border-[var(--line)] px-3 py-1.5 text-xs font-bold text-red-800"
                          onClick={() => {
                            setBajaTarget(t);
                            setBajaPassword("");
                            setBajaDate(new Date().toISOString().slice(0, 10));
                            setError(null);
                          }}
                        >
                          Dar de baja
                        </button>
                      ) : null}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </PanelBody>
      </Panel>

      <UnitsAdminSection token={token} currentUser={user} />

      <Modal
        open={Boolean(bajaTarget)}
        title={
          bajaTarget
            ? `Dar de baja · ${bajaTarget.fullName}`
            : "Dar de baja"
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
              Apto {bajaTarget.apartment} · a partir de la fecha elegida no se
              generarán recibos ni se contará a este inquilino. Confirma con tu
              contraseña de admin.
            </p>
            {error ? (
              <p className="mb-3 text-sm font-semibold text-red-700" role="alert">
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
                      `${bajaTarget.fullName} dado de baja desde ${bajaDate}`,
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
              <Field label="Fecha de baja" htmlFor="baja-date">
                <input
                  id="baja-date"
                  type="date"
                  className={inputClassName()}
                  value={bajaDate}
                  onChange={(e) => setBajaDate(e.target.value)}
                  required
                />
              </Field>
              <Field label="Contraseña admin" htmlFor="baja-pass">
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
                  {bajaBusy ? "Procesando…" : "Confirmar baja"}
                </BtnPrimary>
                <BtnGhost
                  type="button"
                  disabled={bajaBusy}
                  onClick={() => {
                    setBajaTarget(null);
                    setBajaPassword("");
                  }}
                >
                  Cancelar
                </BtnGhost>
              </div>
            </form>
          </>
        ) : null}
      </Modal>

      <Modal
        open={showForm}
        size="lg"
        title={editingId ? "Editar inquilino" : "Nuevo inquilino"}
        onClose={closeTenantForm}
      >
        {error ? (
          <p className="mb-3 text-sm font-semibold text-red-700" role="alert">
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
          <FormSection title="Unidad">
            <div className="grid grid-cols-1 items-start gap-4 sm:grid-cols-2">
              <Field label="Sección" htmlFor="t-sec">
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
              <Field label="Apartamento" htmlFor="t-apt">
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

          <FormSection title="Inquilino">
            <Field label="Nombre completo" htmlFor="t-name">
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
            <Field label="Teléfono" htmlFor="t-phone">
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

          <FormSection title="Contrato y alquiler">
            <div className="grid grid-cols-1 items-start gap-4 sm:grid-cols-3">
              <Field label="Vencimiento" htmlFor="t-exp">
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
              <Field label="Monto alquiler" htmlFor="t-rent">
                <MoneyInput
                  id="t-rent"
                  value={form.rentAmount}
                  onChange={(v) =>
                    setForm((p) => ({ ...p, rentAmount: v }))
                  }
                />
              </Field>
              <Field label="Día de pago (1–30)" htmlFor="t-day">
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

          <FormSection title="Recordatorio">
            <Field label="Recordatorio al admin">
              <LockedValue>12:00 AM del día de pago → Gmail</LockedValue>
            </Field>
          </FormSection>

          <div className="mt-4 flex justify-end gap-2 border-t border-[var(--line)] pt-4">
            <BtnGhost type="button" disabled={busy} onClick={closeTenantForm}>
              Cancelar
            </BtnGhost>
            <BtnPrimary type="submit" disabled={busy}>
              {busy
                ? "Guardando…"
                : editingId
                  ? "Guardar cambios"
                  : "Guardar inquilino"}
            </BtnPrimary>
          </div>
        </form>
      </Modal>
    </div>
  );
}
