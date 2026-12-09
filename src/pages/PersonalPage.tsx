import { useCallback, useEffect, useMemo, useState } from "react";
import { Navigate } from "react-router-dom";
import { RowActionsMenu } from "../components/RowActionsMenu";
import { StatusPill } from "../components/StatusPill";
import {
  BtnGhost,
  BtnPrimary,
  Field,
  Modal,
  MoneyInput,
  PageHeader,
  Panel,
  PanelBody,
  PanelHead,
  inputClassName,
  selectClassName,
} from "../components/ui";
import { useAuth } from "../context/AuthContext";
import { useLocale } from "../context/LocaleContext";
import { useToast } from "../context/ToastContext";
import type { MessageKey } from "../i18n/messages";
import { apiRequest } from "../lib/api";
import { isPrivilegedAdmin } from "../lib/auth";
import { formatRd } from "../lib/money";
import {
  countCalendarDaysInRange,
  countWorkDaysInRange,
  type WorkSchedule,
} from "../lib/workSchedule";

type PayFrequency = "monthly" | "biweekly" | "weekly";
type TabId = "staff" | "vacations";

type EmployeeDto = {
  id: string;
  fullName: string;
  roleTitle: string;
  salaryAmount: number;
  payFrequency: PayFrequency;
  workSchedule: WorkSchedule;
  isActive: boolean;
  hiredOn: string;
  leftOn: string | null;
  notes: string | null;
  createdAt: string;
  updatedAt: string;
};

type VacationDto = {
  id: string;
  employeeId: string;
  startDate: string;
  endDate: string;
  notes: string | null;
  createdAt: string;
  updatedAt: string;
};

type FormState = {
  fullName: string;
  roleTitle: string;
  salaryAmount: string;
  payFrequency: PayFrequency;
  workSchedule: WorkSchedule;
  isActive: boolean;
  hiredOn: string;
  leftOn: string;
  notes: string;
};

type VacationForm = {
  employeeId: string;
  startDate: string;
  endDate: string;
  notes: string;
};

function todayIso(): string {
  const n = new Date();
  return `${n.getFullYear()}-${String(n.getMonth() + 1).padStart(2, "0")}-${String(n.getDate()).padStart(2, "0")}`;
}

function emptyForm(): FormState {
  return {
    fullName: "",
    roleTitle: "",
    salaryAmount: "0",
    payFrequency: "monthly",
    workSchedule: "mon_fri",
    isActive: true,
    hiredOn: todayIso(),
    leftOn: "",
    notes: "",
  };
}

function emptyVacationForm(employeeId = ""): VacationForm {
  return {
    employeeId,
    startDate: todayIso(),
    endDate: todayIso(),
    notes: "",
  };
}

function monthFactor(frequency: PayFrequency): number {
  if (frequency === "biweekly") return 2;
  if (frequency === "weekly") return 4;
  return 1;
}

function monthlyized(amount: number, frequency: PayFrequency): number {
  return amount * monthFactor(frequency);
}

function formatShortDate(iso: string): string {
  const d = new Date(`${iso}T12:00:00`);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString("es-DO", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

const FREQ_KEYS: Record<PayFrequency, MessageKey> = {
  monthly: "personal.freq.monthly",
  biweekly: "personal.freq.biweekly",
  weekly: "personal.freq.weekly",
};

const SCHEDULE_KEYS: Record<WorkSchedule, MessageKey> = {
  mon_fri: "personal.schedule.monFri",
  mon_sat: "personal.schedule.monSat",
  all_week: "personal.schedule.allWeek",
};

/**
 * Admin-only building staff payroll + vacation tracking.
 */
export function PersonalPage() {
  const { token, user } = useAuth();
  const { t } = useLocale();
  const toast = useToast();
  const allowed = isPrivilegedAdmin(user?.role);

  const [tab, setTab] = useState<TabId>("staff");
  const [items, setItems] = useState<EmployeeDto[]>([]);
  const [vacations, setVacations] = useState<VacationDto[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [filter, setFilter] = useState<"active" | "all">("active");
  const [form, setForm] = useState<FormState>(emptyForm);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [formAdminPassword, setFormAdminPassword] = useState("");
  const [originalLeftOn, setOriginalLeftOn] = useState<string | null>(null);
  const [leaveTarget, setLeaveTarget] = useState<EmployeeDto | null>(null);
  const [leaveDate, setLeaveDate] = useState(todayIso());
  const [leavePassword, setLeavePassword] = useState("");
  const [deleteTarget, setDeleteTarget] = useState<EmployeeDto | null>(null);
  const [deletePassword, setDeletePassword] = useState("");
  const [vacationForm, setVacationForm] =
    useState<VacationForm>(emptyVacationForm);
  const [editingVacationId, setEditingVacationId] = useState<string | null>(
    null,
  );
  const [showVacationForm, setShowVacationForm] = useState(false);

  const load = useCallback(async () => {
    if (!token || !allowed) return;
    setError(null);
    const [empRes, vacRes] = await Promise.all([
      apiRequest<{ items: EmployeeDto[] }>("/api/employees", { token }),
      apiRequest<{ items: VacationDto[] }>("/api/employee-vacations", {
        token,
      }),
    ]);
    setItems(empRes.items);
    setVacations(vacRes.items);
  }, [token, allowed]);

  useEffect(() => {
    void load().catch((err: Error) => {
      setError(err.message);
      toast.error(err.message);
    });
  }, [load, toast]);

  const employeeNameById = useMemo(() => {
    const map = new Map<string, string>();
    for (const e of items) map.set(e.id, e.fullName);
    return map;
  }, [items]);

  const visible = useMemo(
    () => (filter === "active" ? items.filter((e) => e.isActive) : items),
    [items, filter],
  );

  const activePayroll = useMemo(
    () =>
      items
        .filter((e) => e.isActive)
        .reduce(
          (sum, e) => sum + monthlyized(e.salaryAmount, e.payFrequency),
          0,
        ),
    [items],
  );

  const activeCount = useMemo(
    () => items.filter((e) => e.isActive).length,
    [items],
  );

  if (!allowed) {
    return <Navigate to="/dashboard" replace />;
  }

  function startCreate() {
    setEditingId(null);
    setOriginalLeftOn(null);
    setFormAdminPassword("");
    setForm(emptyForm());
    setShowForm(true);
  }

  function startEdit(row: EmployeeDto) {
    setEditingId(row.id);
    setOriginalLeftOn(row.leftOn);
    setFormAdminPassword("");
    setForm({
      fullName: row.fullName,
      roleTitle: row.roleTitle,
      salaryAmount: String(row.salaryAmount),
      payFrequency: row.payFrequency,
      workSchedule: row.workSchedule ?? "mon_fri",
      isActive: row.isActive,
      hiredOn: row.hiredOn,
      leftOn: row.leftOn ?? "",
      notes: row.notes ?? "",
    });
    setShowForm(true);
  }

  function startLeave(row: EmployeeDto) {
    setLeaveTarget(row);
    setLeaveDate(todayIso());
    setLeavePassword("");
  }

  function scheduleForEmployee(employeeId: string): WorkSchedule {
    return items.find((e) => e.id === employeeId)?.workSchedule ?? "mon_fri";
  }

  function startVacationCreate() {
    setEditingVacationId(null);
    setVacationForm(emptyVacationForm(items[0]?.id ?? ""));
    setShowVacationForm(true);
  }

  function startVacationEdit(row: VacationDto) {
    setEditingVacationId(row.id);
    setVacationForm({
      employeeId: row.employeeId,
      startDate: row.startDate,
      endDate: row.endDate,
      notes: row.notes ?? "",
    });
    setShowVacationForm(true);
  }

  async function save() {
    if (!token) return;
    setBusy(true);
    setError(null);
    const salaryAmount = Number(form.salaryAmount);
    const leftOn = form.leftOn.trim() || null;
    const willSetLeave =
      Boolean(editingId) && originalLeftOn == null && leftOn != null;
    if (editingId && !formAdminPassword.trim()) {
      setBusy(false);
      setError(t("personal.editPasswordRequired"));
      toast.error(t("personal.editPasswordRequired"));
      return;
    }
    const payload: Record<string, unknown> = {
      fullName: form.fullName.trim(),
      roleTitle: form.roleTitle.trim(),
      salaryAmount: Number.isFinite(salaryAmount) ? salaryAmount : 0,
      payFrequency: form.payFrequency,
      workSchedule: form.workSchedule,
      isActive: leftOn ? false : form.isActive,
      hiredOn: form.hiredOn,
      notes: form.notes.trim() || null,
    };
    if (editingId) {
      payload.leftOn = leftOn;
      payload.adminPassword = formAdminPassword;
      await apiRequest(`/api/employees/${editingId}`, {
        method: "PATCH",
        token,
        body: payload,
      });
      toast.success(
        willSetLeave
          ? t("personal.leaveToastDone")
          : t("personal.toastUpdated"),
      );
    } else {
      await apiRequest("/api/employees", {
        method: "POST",
        token,
        body: payload,
      });
      toast.success(t("personal.toastCreated"));
    }
    setShowForm(false);
    setEditingId(null);
    setOriginalLeftOn(null);
    setFormAdminPassword("");
    setForm(emptyForm());
    await load();
    setBusy(false);
  }

  async function confirmLeave() {
    if (!token || !leaveTarget) return;
    if (!leaveDate.trim()) {
      toast.error(t("personal.leaveDateRequired"));
      return;
    }
    if (!leavePassword.trim()) {
      toast.error(t("personal.leavePasswordRequired"));
      return;
    }
    setBusy(true);
    setError(null);
    await apiRequest(`/api/employees/${leaveTarget.id}`, {
      method: "PATCH",
      token,
      body: {
        leftOn: leaveDate,
        isActive: false,
        adminPassword: leavePassword,
      },
    });
    toast.success(t("personal.leaveToastDone"));
    setLeaveTarget(null);
    setLeavePassword("");
    await load();
    setBusy(false);
  }

  function startDelete(row: EmployeeDto) {
    setDeleteTarget(row);
    setDeletePassword("");
  }

  async function confirmDelete() {
    if (!token || !deleteTarget) return;
    if (!deletePassword.trim()) {
      toast.error(t("personal.deletePasswordRequired"));
      return;
    }
    setBusy(true);
    setError(null);
    await apiRequest(`/api/employees/${deleteTarget.id}`, {
      method: "DELETE",
      token,
      body: { adminPassword: deletePassword },
    });
    toast.success(t("personal.toastDeleted"));
    setDeleteTarget(null);
    setDeletePassword("");
    await load();
    setBusy(false);
  }

  async function saveVacation() {
    if (!token) return;
    setBusy(true);
    setError(null);
    const payload = {
      employeeId: vacationForm.employeeId,
      startDate: vacationForm.startDate,
      endDate: vacationForm.endDate,
      notes: vacationForm.notes.trim() || null,
    };
    if (editingVacationId) {
      await apiRequest(`/api/employee-vacations/${editingVacationId}`, {
        method: "PATCH",
        token,
        body: {
          startDate: payload.startDate,
          endDate: payload.endDate,
          notes: payload.notes,
        },
      });
      toast.success(t("personal.vacationToastUpdated"));
    } else {
      await apiRequest("/api/employee-vacations", {
        method: "POST",
        token,
        body: payload,
      });
      toast.success(t("personal.vacationToastCreated"));
    }
    setShowVacationForm(false);
    setEditingVacationId(null);
    setVacationForm(emptyVacationForm());
    await load();
    setBusy(false);
  }

  async function removeVacation(row: VacationDto) {
    if (!token) return;
    const name = employeeNameById.get(row.employeeId) ?? "empleado";
    const ok = window.confirm(t("personal.vacationConfirmDelete", { name }));
    if (!ok) return;
    setBusy(true);
    await apiRequest(`/api/employee-vacations/${row.id}`, {
      method: "DELETE",
      token,
    });
    toast.success(t("personal.vacationToastDeleted"));
    await load();
    setBusy(false);
  }

  const previewMonthly = monthlyized(
    Number(form.salaryAmount) || 0,
    form.payFrequency,
  );

  return (
    <div data-testid="personal-page">
      <PageHeader
        title={t("personal.title")}
        description={t("personal.description")}
      />

      {error ? (
        <p className="mb-4 text-sm font-semibold text-[var(--loss)]">{error}</p>
      ) : null}

      <div className="mb-4 grid gap-3 sm:grid-cols-2">
        <Panel>
          <PanelBody>
            <p className="text-sm font-extrabold text-[var(--muted)]">
              {t("personal.activeCount")}
            </p>
            <p className="font-brand mt-1 text-3xl font-bold text-[var(--green-900)] dark:text-[var(--cream-100)]">
              {activeCount}
            </p>
          </PanelBody>
        </Panel>
        <Panel>
          <PanelBody>
            <p className="text-sm font-extrabold text-[var(--muted)]">
              {t("personal.payrollMonthly")}
            </p>
            <p
              className="font-brand mt-1 text-3xl font-bold text-[var(--green-900)] dark:text-[var(--cream-100)]"
              data-testid="personal-payroll"
            >
              {formatRd(activePayroll)}
            </p>
          </PanelBody>
        </Panel>
      </div>

      <div
        className="mb-4 inline-flex h-10 items-stretch gap-1 rounded-xl border border-[var(--line)] bg-black/[0.04] p-1 dark:bg-white/[0.06]"
        role="tablist"
        aria-label={t("personal.title")}
      >
        <button
          type="button"
          role="tab"
          aria-selected={tab === "staff"}
          className={`rounded-lg px-4 text-sm font-extrabold ${
            tab === "staff"
              ? "bg-[var(--surface)] text-[var(--green-800)] shadow-sm dark:bg-[var(--green-700)] dark:text-[var(--gold-100)]"
              : "text-[var(--muted)]"
          }`}
          onClick={() => setTab("staff")}
        >
          {t("personal.tabStaff")}
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === "vacations"}
          className={`rounded-lg px-4 text-sm font-extrabold ${
            tab === "vacations"
              ? "bg-[var(--surface)] text-[var(--green-800)] shadow-sm dark:bg-[var(--green-700)] dark:text-[var(--gold-100)]"
              : "text-[var(--muted)]"
          }`}
          onClick={() => setTab("vacations")}
        >
          {t("personal.tabVacations")}
        </button>
      </div>

      {tab === "staff" ? (
        <Panel>
          <PanelHead
            title={t("personal.listTitle")}
            meta={
              <div
                className="inline-flex h-9 items-stretch gap-1 rounded-xl border border-[var(--line)] bg-black/[0.04] p-1 dark:bg-white/[0.06]"
                role="tablist"
                aria-label={t("personal.filterAll")}
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={filter === "active"}
                  className={`rounded-lg px-3 text-sm font-extrabold ${
                    filter === "active"
                      ? "bg-[var(--surface)] text-[var(--green-800)] shadow-sm dark:bg-[var(--green-700)] dark:text-[var(--gold-100)]"
                      : "text-[var(--muted)]"
                  }`}
                  onClick={() => setFilter("active")}
                >
                  {t("personal.filterActive")}
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={filter === "all"}
                  className={`rounded-lg px-3 text-sm font-extrabold ${
                    filter === "all"
                      ? "bg-[var(--surface)] text-[var(--green-800)] shadow-sm dark:bg-[var(--green-700)] dark:text-[var(--gold-100)]"
                      : "text-[var(--muted)]"
                  }`}
                  onClick={() => setFilter("all")}
                >
                  {t("personal.filterAll")}
                </button>
              </div>
            }
            actions={
              <BtnPrimary type="button" onClick={startCreate}>
                {t("personal.add")}
              </BtnPrimary>
            }
          />
          <PanelBody>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[760px] text-sm">
                <thead>
                  <tr className="bg-[#0f4a36] text-left text-sm tracking-wide uppercase dark:bg-[#0a3326]">
                    {(
                      [
                        "personal.colName",
                        "personal.colRole",
                        "personal.colSalary",
                        "personal.colFreq",
                        "personal.colSchedule",
                        "personal.colHired",
                        "personal.colMonthly",
                        "personal.colStatus",
                      ] as const
                    ).map((key) => (
                      <th
                        key={key}
                        className="!text-[#f7efd9] px-2.5 py-3 font-extrabold"
                      >
                        {t(key)}
                      </th>
                    ))}
                    <th className="px-2.5 py-3" />
                  </tr>
                </thead>
                <tbody>
                  {visible.length === 0 ? (
                    <tr>
                      <td
                        colSpan={9}
                        className="px-2.5 py-8 text-center font-semibold text-[var(--muted)]"
                      >
                        {t("personal.empty")}
                      </td>
                    </tr>
                  ) : (
                    visible.map((row) => (
                      <tr
                        key={row.id}
                        className={`border-t border-[var(--line)] odd:bg-[#f3faf6] dark:odd:bg-[#15241e] ${
                          row.isActive ? "" : "opacity-60"
                        }`}
                        data-testid={`personal-row-${row.id}`}
                      >
                        <td className="px-2.5 py-3 font-bold">
                          {row.fullName}
                        </td>
                        <td className="px-2.5 py-3 font-semibold">
                          {row.roleTitle}
                        </td>
                        <td className="px-2.5 py-3">
                          <span
                            data-testid={`personal-salary-${row.id}`}
                            className="inline-block text-[0.98rem] font-extrabold tabular-nums tracking-tight text-[var(--green-900)] dark:text-[#8ef0c0]"
                          >
                            {formatRd(row.salaryAmount)}
                          </span>
                        </td>
                        <td className="px-2.5 py-3 font-semibold">
                          {t(FREQ_KEYS[row.payFrequency])}
                        </td>
                        <td className="px-2.5 py-3 font-semibold">
                          {t(SCHEDULE_KEYS[row.workSchedule ?? "mon_fri"])}
                        </td>
                        <td className="px-2.5 py-3 font-semibold">
                          {formatShortDate(row.hiredOn)}
                        </td>
                        <td className="px-2.5 py-3">
                          <span
                            data-testid={`personal-monthly-${row.id}`}
                            className="inline-block text-[0.95rem] font-extrabold tabular-nums tracking-tight text-[var(--green-800)] dark:text-[#b7f5d4]"
                          >
                            {formatRd(
                              monthlyized(row.salaryAmount, row.payFrequency),
                            )}
                          </span>
                        </td>
                        <td className="px-2.5 py-3">
                          {row.isActive ? (
                            <StatusPill tone="ok">
                              {t("personal.statusActive")}
                            </StatusPill>
                          ) : row.leftOn ? (
                            <StatusPill tone="warn">
                              {t("personal.statusLeft", {
                                date: formatShortDate(row.leftOn),
                              })}
                            </StatusPill>
                          ) : (
                            <StatusPill tone="info">
                              {t("personal.statusInactive")}
                            </StatusPill>
                          )}
                        </td>
                        <td className="px-2.5 py-3 text-right whitespace-nowrap">
                          <RowActionsMenu
                            label={t("common.actions")}
                            items={[
                              {
                                id: "edit",
                                label: t("personal.edit"),
                                onSelect: () => startEdit(row),
                              },
                              ...(row.isActive
                                ? [
                                    {
                                      id: "leave",
                                      label: t("personal.leaveAction"),
                                      tone: "danger" as const,
                                      testId: `personal-leave-${row.id}`,
                                      onSelect: () => startLeave(row),
                                    },
                                  ]
                                : []),
                              {
                                id: "delete",
                                label: t("personal.delete"),
                                tone: "danger" as const,
                                testId: `personal-delete-${row.id}`,
                                onSelect: () => startDelete(row),
                              },
                            ]}
                          />
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
            <p className="mt-3 text-xs font-semibold text-[var(--muted)]">
              {t("personal.calcHint")}
            </p>
          </PanelBody>
        </Panel>
      ) : (
        <Panel>
          <PanelHead
            title={t("personal.vacationTitle")}
            meta={
              <p className="m-0 text-xs font-semibold text-[var(--muted)]">
                {t("personal.vacationHint")}
              </p>
            }
            actions={
              <BtnPrimary
                type="button"
                disabled={items.length === 0}
                onClick={startVacationCreate}
              >
                {t("personal.vacationAdd")}
              </BtnPrimary>
            }
          />
          <PanelBody>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[640px] text-sm">
                <thead>
                  <tr className="bg-[#0f4a36] text-left text-sm tracking-wide uppercase dark:bg-[#0a3326]">
                    {(
                      [
                        "personal.colName",
                        "personal.vacationFrom",
                        "personal.vacationTo",
                        "personal.vacationDays",
                        "personal.notes",
                      ] as const
                    ).map((key) => (
                      <th
                        key={key}
                        className="!text-[#f7efd9] px-2.5 py-3 font-extrabold"
                      >
                        {t(key)}
                      </th>
                    ))}
                    <th className="px-2.5 py-3" />
                  </tr>
                </thead>
                <tbody>
                  {vacations.length === 0 ? (
                    <tr>
                      <td
                        colSpan={6}
                        className="px-2.5 py-8 text-center font-semibold text-[var(--muted)]"
                      >
                        {t("personal.vacationEmpty")}
                      </td>
                    </tr>
                  ) : (
                    vacations.map((row) => (
                      <tr
                        key={row.id}
                        className="border-t border-[var(--line)] odd:bg-[#f3faf6] dark:odd:bg-[#15241e]"
                        data-testid={`personal-vacation-${row.id}`}
                      >
                        <td className="px-2.5 py-3 font-bold">
                          {employeeNameById.get(row.employeeId) ?? "—"}
                        </td>
                        <td className="px-2.5 py-3 font-semibold">
                          {formatShortDate(row.startDate)}
                        </td>
                        <td className="px-2.5 py-3 font-semibold">
                          {formatShortDate(row.endDate)}
                        </td>
                        <td className="px-2.5 py-3 tabular-nums font-bold">
                          {t("personal.vacationDaysValue", {
                            n: countWorkDaysInRange(
                              row.startDate,
                              row.endDate,
                              scheduleForEmployee(row.employeeId),
                            ),
                          })}
                        </td>
                        <td className="px-2.5 py-3 text-[var(--muted)]">
                          {row.notes || "—"}
                        </td>
                        <td className="px-2.5 py-3 text-right whitespace-nowrap">
                          <RowActionsMenu
                            label={t("common.actions")}
                            items={[
                              {
                                id: "edit",
                                label: t("personal.edit"),
                                onSelect: () => startVacationEdit(row),
                              },
                              {
                                id: "delete",
                                label: t("personal.delete"),
                                tone: "danger",
                                onSelect: () => {
                                  void removeVacation(row).catch(
                                    (err: Error) => {
                                      setBusy(false);
                                      toast.error(err.message);
                                    },
                                  );
                                },
                              },
                            ]}
                          />
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </PanelBody>
        </Panel>
      )}

      <Modal
        open={showForm}
        title={editingId ? t("personal.editTitle") : t("personal.createTitle")}
        onClose={() => {
          setShowForm(false);
          setEditingId(null);
          setOriginalLeftOn(null);
          setFormAdminPassword("");
        }}
        size="lg"
      >
        <div data-testid="personal-form" className="grid gap-3 sm:grid-cols-2">
          <Field label={t("personal.colName")} htmlFor="emp-name">
            <input
              id="emp-name"
              className={inputClassName()}
              value={form.fullName}
              onChange={(e) =>
                setForm((f) => ({ ...f, fullName: e.target.value }))
              }
            />
          </Field>
          <Field label={t("personal.colRole")} htmlFor="emp-role">
            <input
              id="emp-role"
              className={inputClassName()}
              value={form.roleTitle}
              onChange={(e) =>
                setForm((f) => ({ ...f, roleTitle: e.target.value }))
              }
            />
          </Field>
          <Field label={t("personal.colSalary")} htmlFor="emp-salary">
            <MoneyInput
              id="emp-salary"
              value={form.salaryAmount}
              onChange={(v) => setForm((f) => ({ ...f, salaryAmount: v }))}
            />
          </Field>
          <Field label={t("personal.colFreq")} htmlFor="emp-freq">
            <select
              id="emp-freq"
              className={selectClassName()}
              value={form.payFrequency}
              onChange={(e) =>
                setForm((f) => ({
                  ...f,
                  payFrequency: e.target.value as PayFrequency,
                }))
              }
            >
              <option value="monthly">{t("personal.freq.monthly")}</option>
              <option value="biweekly">{t("personal.freq.biweekly")}</option>
              <option value="weekly">{t("personal.freq.weekly")}</option>
            </select>
          </Field>
          <Field label={t("personal.colSchedule")} htmlFor="emp-schedule">
            <select
              id="emp-schedule"
              className={selectClassName()}
              value={form.workSchedule}
              onChange={(e) =>
                setForm((f) => ({
                  ...f,
                  workSchedule: e.target.value as WorkSchedule,
                }))
              }
            >
              <option value="mon_fri">{t("personal.schedule.monFri")}</option>
              <option value="mon_sat">{t("personal.schedule.monSat")}</option>
              <option value="all_week">{t("personal.schedule.allWeek")}</option>
            </select>
          </Field>
          <Field label={t("personal.colHired")} htmlFor="emp-hired">
            <input
              id="emp-hired"
              type="date"
              className={inputClassName()}
              value={form.hiredOn}
              onChange={(e) =>
                setForm((f) => ({ ...f, hiredOn: e.target.value }))
              }
            />
          </Field>
          {editingId ? (
            <Field
              label={t("personal.colLeft")}
              htmlFor="emp-left"
              hint={t("personal.leaveFieldHint")}
            >
              <input
                id="emp-left"
                type="date"
                className={inputClassName()}
                value={form.leftOn}
                onChange={(e) => {
                  const leftOn = e.target.value;
                  setForm((f) => ({
                    ...f,
                    leftOn,
                    isActive: leftOn ? false : f.isActive,
                  }));
                  if (!leftOn) setFormAdminPassword("");
                }}
              />
            </Field>
          ) : null}
          <Field label={t("personal.colStatus")}>
            <label className="flex h-10 items-center gap-2 text-sm font-bold">
              <input
                type="checkbox"
                className="h-4 w-4 accent-[var(--green-700)]"
                checked={form.isActive && !form.leftOn}
                disabled={Boolean(form.leftOn)}
                onChange={(e) =>
                  setForm((f) => ({
                    ...f,
                    isActive: e.target.checked,
                    leftOn: e.target.checked ? "" : f.leftOn || todayIso(),
                  }))
                }
              />
              {form.isActive && !form.leftOn
                ? t("personal.statusActive")
                : t("personal.statusInactive")}
            </label>
          </Field>
          {editingId ? (
            <Field
              label={t("common.adminPassword")}
              htmlFor="emp-edit-pass"
              className="sm:col-span-2"
              hint={t("personal.editPasswordHint")}
            >
              <input
                id="emp-edit-pass"
                type="password"
                className={inputClassName()}
                value={formAdminPassword}
                onChange={(e) => setFormAdminPassword(e.target.value)}
                autoComplete="current-password"
                required
              />
            </Field>
          ) : null}
          <Field label={t("personal.colMonthly")}>
            <input
              className={`${inputClassName()} font-extrabold tabular-nums text-[var(--green-900)] dark:text-[#8ef0c0]`}
              value={formatRd(previewMonthly)}
              readOnly
            />
          </Field>
          <Field
            label={t("personal.notes")}
            htmlFor="emp-notes"
            className="sm:col-span-2"
          >
            <input
              id="emp-notes"
              className={inputClassName()}
              value={form.notes}
              onChange={(e) =>
                setForm((f) => ({ ...f, notes: e.target.value }))
              }
            />
          </Field>
          <div className="flex flex-wrap gap-2 sm:col-span-2">
            <BtnPrimary
              type="button"
              disabled={busy}
              onClick={() => {
                void save().catch((err: Error) => {
                  setBusy(false);
                  setError(err.message);
                  toast.error(err.message);
                });
              }}
            >
              {t("common.save")}
            </BtnPrimary>
            <BtnGhost
              type="button"
              onClick={() => {
                setShowForm(false);
                setEditingId(null);
                setOriginalLeftOn(null);
                setFormAdminPassword("");
              }}
            >
              {t("common.cancel")}
            </BtnGhost>
          </div>
        </div>
      </Modal>

      <Modal
        open={Boolean(deleteTarget)}
        title={
          deleteTarget
            ? t("personal.deleteTitle", { name: deleteTarget.fullName })
            : t("personal.delete")
        }
        onClose={() => {
          if (busy) return;
          setDeleteTarget(null);
          setDeletePassword("");
        }}
      >
        {deleteTarget ? (
          <form
            data-testid="personal-delete-form"
            className="grid gap-3"
            onSubmit={(e) => {
              e.preventDefault();
              void confirmDelete().catch((err: Error) => {
                setBusy(false);
                setError(err.message);
                toast.error(err.message);
              });
            }}
          >
            <p className="m-0 text-sm text-[var(--muted)]">
              {t("personal.deleteConfirmBody")}
            </p>
            <Field label={t("common.adminPassword")} htmlFor="emp-del-pass">
              <input
                id="emp-del-pass"
                type="password"
                className={inputClassName()}
                value={deletePassword}
                onChange={(e) => setDeletePassword(e.target.value)}
                autoComplete="current-password"
                required
              />
            </Field>
            <div className="flex flex-wrap gap-2">
              <BtnPrimary type="submit" disabled={busy}>
                {busy ? t("common.loading") : t("personal.deleteConfirm")}
              </BtnPrimary>
              <BtnGhost
                type="button"
                disabled={busy}
                onClick={() => {
                  setDeleteTarget(null);
                  setDeletePassword("");
                }}
              >
                {t("common.cancel")}
              </BtnGhost>
            </div>
          </form>
        ) : null}
      </Modal>

      <Modal
        open={Boolean(leaveTarget)}
        title={
          leaveTarget
            ? t("personal.leaveTitle", { name: leaveTarget.fullName })
            : t("personal.leaveAction")
        }
        onClose={() => {
          if (busy) return;
          setLeaveTarget(null);
          setLeavePassword("");
        }}
      >
        {leaveTarget ? (
          <form
            data-testid="personal-leave-form"
            className="grid gap-3"
            onSubmit={(e) => {
              e.preventDefault();
              void confirmLeave().catch((err: Error) => {
                setBusy(false);
                setError(err.message);
                toast.error(err.message);
              });
            }}
          >
            <p className="m-0 text-sm text-[var(--muted)]">
              {t("personal.leaveConfirmBody")}
            </p>
            <Field label={t("personal.colLeft")} htmlFor="leave-date">
              <input
                id="leave-date"
                type="date"
                className={inputClassName()}
                value={leaveDate}
                min={leaveTarget.hiredOn}
                onChange={(e) => setLeaveDate(e.target.value)}
                required
              />
            </Field>
            <Field label={t("common.adminPassword")} htmlFor="leave-pass">
              <input
                id="leave-pass"
                type="password"
                className={inputClassName()}
                value={leavePassword}
                onChange={(e) => setLeavePassword(e.target.value)}
                autoComplete="current-password"
                required
              />
            </Field>
            <div className="flex flex-wrap gap-2">
              <BtnPrimary type="submit" disabled={busy}>
                {busy ? t("common.loading") : t("personal.leaveConfirm")}
              </BtnPrimary>
              <BtnGhost
                type="button"
                disabled={busy}
                onClick={() => {
                  setLeaveTarget(null);
                  setLeavePassword("");
                }}
              >
                {t("common.cancel")}
              </BtnGhost>
            </div>
          </form>
        ) : null}
      </Modal>

      <Modal
        open={showVacationForm}
        title={
          editingVacationId
            ? t("personal.vacationEditTitle")
            : t("personal.vacationCreateTitle")
        }
        onClose={() => {
          setShowVacationForm(false);
          setEditingVacationId(null);
        }}
      >
        <div
          data-testid="personal-vacation-form"
          className="grid gap-3 sm:grid-cols-2"
        >
          <Field
            label={t("personal.colName")}
            htmlFor="vac-emp"
            className="sm:col-span-2"
          >
            <select
              id="vac-emp"
              className={selectClassName()}
              value={vacationForm.employeeId}
              disabled={Boolean(editingVacationId)}
              onChange={(e) =>
                setVacationForm((f) => ({
                  ...f,
                  employeeId: e.target.value,
                }))
              }
            >
              {items.map((e) => (
                <option key={e.id} value={e.id}>
                  {e.fullName}
                </option>
              ))}
            </select>
          </Field>
          <Field label={t("personal.vacationFrom")} htmlFor="vac-from">
            <input
              id="vac-from"
              type="date"
              className={inputClassName()}
              value={vacationForm.startDate}
              onChange={(e) =>
                setVacationForm((f) => ({ ...f, startDate: e.target.value }))
              }
            />
          </Field>
          <Field label={t("personal.vacationTo")} htmlFor="vac-to">
            <input
              id="vac-to"
              type="date"
              className={inputClassName()}
              value={vacationForm.endDate}
              onChange={(e) =>
                setVacationForm((f) => ({ ...f, endDate: e.target.value }))
              }
            />
          </Field>
          <Field label={t("personal.vacationDays")} className="sm:col-span-2">
            <input
              className={inputClassName()}
              value={(() => {
                const schedule = scheduleForEmployee(vacationForm.employeeId);
                const work = countWorkDaysInRange(
                  vacationForm.startDate,
                  vacationForm.endDate,
                  schedule,
                );
                const cal = countCalendarDaysInRange(
                  vacationForm.startDate,
                  vacationForm.endDate,
                );
                return t("personal.vacationDaysDetail", {
                  work,
                  calendar: cal,
                  schedule: t(SCHEDULE_KEYS[schedule]),
                });
              })()}
              readOnly
            />
          </Field>
          <Field
            label={t("personal.notes")}
            htmlFor="vac-notes"
            className="sm:col-span-2"
          >
            <input
              id="vac-notes"
              className={inputClassName()}
              value={vacationForm.notes}
              onChange={(e) =>
                setVacationForm((f) => ({ ...f, notes: e.target.value }))
              }
            />
          </Field>
          <div className="flex flex-wrap gap-2 sm:col-span-2">
            <BtnPrimary
              type="button"
              disabled={busy || !vacationForm.employeeId}
              onClick={() => {
                void saveVacation().catch((err: Error) => {
                  setBusy(false);
                  setError(err.message);
                  toast.error(err.message);
                });
              }}
            >
              {t("common.save")}
            </BtnPrimary>
            <BtnGhost
              type="button"
              onClick={() => {
                setShowVacationForm(false);
                setEditingVacationId(null);
              }}
            >
              {t("common.cancel")}
            </BtnGhost>
          </div>
        </div>
      </Modal>
    </div>
  );
}
