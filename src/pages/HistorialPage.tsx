import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { Link, useSearchParams } from "react-router-dom";
import {
  DashboardPeriodMeta,
  type DashboardPeriod,
} from "../components/DashboardPeriodMeta";
import {
  choiceFilter,
  DataTable,
  DATA_TABLE_CELL,
  DATA_TABLE_SECONDARY_CELL,
  DATA_TABLE_STICKY_TRAILING,
} from "../components/DataTable";
import { StatusPill } from "../components/StatusPill";
import {
  VoidReceiptModal,
  type VoidReceiptSummary,
} from "../components/VoidReceiptModal";
import {
  AptBadge,
  BtnGhost,
  BtnPrimary,
  Field,
  inputClassName,
  Modal,
  MoneyInput,
  PageHeader,
  Panel,
  PanelBody,
  SearchField,
  selectClassName,
  textareaClassName,
} from "../components/ui";
import { useAuth } from "../context/AuthContext";
import { useLocale } from "../context/LocaleContext";
import type { MessageKey } from "../i18n/messages";
import { useToast } from "../context/ToastContext";
import { apiRequest } from "../lib/api";
import { getDefaultBillingPeriod } from "../lib/billingPeriod";
import { formatRd } from "../lib/money";
import { receiptListedAmount } from "../lib/paymentHistory";
import { monthName } from "../lib/receiptPath";
import { matchesReceiptSearch } from "../lib/receiptNumber";
import {
  NOTIFICATION_KIND_LABEL,
  type NotificationKind,
  type NotificationStatus,
} from "../lib/notificationTypes";
import { paginateItems } from "../lib/tablePagination";
import { useSortState } from "../lib/tableSort";
import type { TenantDto } from "../types/tenant";

/** Last N years × 12 months so historial can pick any recent period. */
function recentPeriodOptions(now: Date, yearsBack = 2): DashboardPeriod[] {
  const items: DashboardPeriod[] = [];
  const y0 = now.getFullYear();
  for (let y = y0; y >= y0 - yearsBack; y -= 1) {
    for (let m = 12; m >= 1; m -= 1) {
      items.push({ year: y, month: m });
    }
  }
  return items;
}

type DocMode = "recibos" | "notificaciones" | "todos";

type ReceiptDto = {
  id: string;
  number: string;
  tenantId: string;
  type: "alquiler" | "mantenimiento" | "servicios" | "otro" | "deposito";
  issueDate: string;
  periodYear: number;
  periodMonth: number;
  amount: number;
  status: "pagado" | "parcial" | "pendiente" | "anulado";
  isHistoric: boolean;
  createdAt: string;
  details?: Record<string, unknown> | null;
};

type NotificationDto = {
  id: string;
  number: string;
  tenantId: string;
  kind: NotificationKind;
  issueDate: string;
  periodYear: number;
  periodMonth: number;
  currentRentAmount: number | null;
  newRentAmount: number | null;
  percent: number | null;
  effectiveDate: string;
  contractDate: string | null;
  letterCity: string | null;
  subject: string | null;
  bodyText: string | null;
  chargeAmount: number | null;
  status: "emitida" | "anulada" | "cobrada" | "desestimada";
  statusReason: string | null;
  createdAt: string;
};

type ReceiptRow = ReceiptDto & {
  doc: "recibo";
  tenantName: string;
  apartment: string;
};

type NotificationRow = NotificationDto & {
  doc: "notif";
  tenantName: string;
  apartment: string;
};

type HistoryRow = ReceiptRow | NotificationRow;
type HistorySortKey = "tenant" | "detail";

type EditReceiptForm = {
  type: ReceiptDto["type"];
  issueDate: string;
  periodYear: number;
  periodMonth: number;
  amount: string;
  status: ReceiptDto["status"];
  adminPassword: string;
};

type EditNotifForm = {
  kind: NotificationKind;
  issueDate: string;
  periodYear: number;
  periodMonth: number;
  currentRentAmount: string;
  newRentAmount: string;
  percent: string;
  effectiveDate: string;
  contractDate: string;
  letterCity: string;
  subject: string;
  bodyText: string;
  chargeAmount: string;
  status: NotificationDto["status"];
  reason: string;
  adminPassword: string;
};

function emptyEditReceipt(row: ReceiptRow): EditReceiptForm {
  return {
    type: row.type,
    issueDate: row.issueDate,
    periodYear: row.periodYear,
    periodMonth: row.periodMonth,
    amount: String(row.amount),
    status: row.status,
    adminPassword: "",
  };
}

function emptyEditNotif(row: NotificationRow): EditNotifForm {
  return {
    kind: row.kind,
    issueDate: row.issueDate,
    periodYear: row.periodYear,
    periodMonth: row.periodMonth,
    currentRentAmount:
      row.currentRentAmount !== null ? String(row.currentRentAmount) : "",
    newRentAmount: row.newRentAmount !== null ? String(row.newRentAmount) : "",
    percent: row.percent !== null ? String(row.percent) : "",
    subject: row.subject ?? "",
    bodyText: row.bodyText ?? "",
    chargeAmount:
      row.chargeAmount !== null && row.chargeAmount !== undefined
        ? String(row.chargeAmount)
        : "",
    effectiveDate: row.effectiveDate,
    contractDate: row.contractDate ?? "",
    letterCity: row.letterCity ?? "",
    status: row.status,
    reason: row.statusReason?.trim() ? row.statusReason : "",
    adminPassword: "",
  };
}

function notifStatusLabel(
  status: NotificationStatus,
  translate: (key: MessageKey) => string,
): string {
  if (status === "emitida") return translate("pages.history.statusIssued");
  if (status === "anulada") return translate("pages.history.statusAnnulled");
  if (status === "cobrada") return translate("pages.history.statusCollected");
  if (status === "desestimada") {
    return translate("pages.history.statusDismissed");
  }
  return status;
}

function notifStatusTone(
  status: NotificationStatus,
): "ok" | "warn" | "bad" | "info" {
  if (status === "emitida") return "ok";
  if (status === "cobrada") return "info";
  if (status === "desestimada") return "warn";
  return "bad";
}

function notifDetail(
  row: NotificationRow,
  translate: (key: MessageKey) => string,
): string {
  if (row.kind === "aumento") {
    const pct = row.percent !== null ? `+${row.percent}%` : "Aumento";
    const nxt =
      row.newRentAmount !== null
        ? ` · nuevo ${formatRd(row.newRentAmount)}`
        : "";
    return `${pct}${nxt}`;
  }
  if (row.kind === "mora") {
    const pct = row.percent !== null ? String(row.percent) : "—";
    const amount =
      row.currentRentAmount !== null
        ? ` · ${formatRd(row.currentRentAmount)}`
        : "";
    return `${translate("pages.history.moraDetail").replace("{percent}", pct)}${amount}`;
  }
  if (row.kind === "personalizada") {
    const subject =
      row.subject?.trim() || translate("pages.history.kindCustom");
    const charge =
      row.chargeAmount !== null && row.chargeAmount > 0
        ? ` · ${formatRd(row.chargeAmount)}`
        : "";
    return `${subject}${charge}`;
  }
  return translate("pages.history.formalRequest");
}

/**
 * Historial unificado: recibos y notificaciones (segmented A).
 */
export function HistorialPage() {
  const { token, user } = useAuth();
  const { t, locale } = useLocale();
  const toast = useToast();
  const now = useMemo(() => new Date(), []);

  const TYPE_LABEL = useMemo<Record<ReceiptDto["type"], string>>(
    () => ({
      alquiler: t("pages.history.typeRent"),
      mantenimiento: t("pages.history.typeMaint"),
      servicios: t("pages.history.typeServices"),
      otro: t("pages.history.typeOther"),
      deposito: t("pages.history.typeDeposit"),
    }),
    [t],
  );

  const STATUS_LABEL = useMemo<Record<ReceiptDto["status"], string>>(
    () => ({
      pagado: t("pages.history.statusPaid"),
      parcial: t("pages.history.statusPartial"),
      pendiente: t("pages.history.statusPending"),
      anulado: t("pages.history.statusVoided"),
    }),
    [t],
  );
  const isAdmin = user?.role === "admin" || user?.role === "super_admin";

  const [searchParams] = useSearchParams();
  const [docMode, setDocMode] = useState<DocMode>("recibos");
  const [query, setQuery] = useState("");
  const [period, setPeriod] = useState<DashboardPeriod>(() => {
    const y = Number(searchParams.get("year"));
    const m = Number(searchParams.get("month"));
    if (
      Number.isInteger(y) &&
      y >= 2000 &&
      y <= 2100 &&
      Number.isInteger(m) &&
      m >= 1 &&
      m <= 12
    ) {
      return { year: y, month: m };
    }
    // Same default as Dashboard / Cobros: next_month → previous calendar month.
    return getDefaultBillingPeriod(now);
  });
  const year = period.year;
  const month = period.month;
  const availablePeriods = useMemo(() => recentPeriodOptions(now), [now]);
  const [type, setType] = useState<string>("");
  const [status, setStatus] = useState<string>("");
  const {
    sortKey,
    sortDir,
    toggleSort: toggleHistorySort,
  } = useSortState<HistorySortKey>("tenant", "asc", ["detail"]);
  const [page, setPage] = useState(1);

  function detailSortValue(row: HistoryRow): number | string {
    if (row.doc === "recibo") return receiptListedAmount(row);
    if (row.kind === "aumento") {
      return row.newRentAmount ?? row.percent ?? 0;
    }
    if (row.kind === "mora") {
      return row.currentRentAmount ?? row.percent ?? 0;
    }
    if (row.kind === "personalizada") {
      return row.chargeAmount ?? 0;
    }
    return notifDetail(row, t);
  }
  const [receipts, setReceipts] = useState<ReceiptDto[]>([]);
  const [notifications, setNotifications] = useState<NotificationDto[]>([]);
  const [tenants, setTenants] = useState<TenantDto[]>([]);
  const [loading, setLoading] = useState(true);

  const [editingReceipt, setEditingReceipt] = useState<ReceiptRow | null>(null);
  const [editReceiptForm, setEditReceiptForm] =
    useState<EditReceiptForm | null>(null);
  const [voidingReceipt, setVoidingReceipt] =
    useState<VoidReceiptSummary | null>(null);
  const [voidError, setVoidError] = useState<string | null>(null);
  const [voidBusy, setVoidBusy] = useState(false);
  const [editingNotif, setEditingNotif] = useState<NotificationRow | null>(
    null,
  );
  const [editNotifForm, setEditNotifForm] = useState<EditNotifForm | null>(
    null,
  );
  const [editBusy, setEditBusy] = useState(false);
  const [editError, setEditError] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!token) return;
    setLoading(true);
    const params = new URLSearchParams();
    params.set("periodYear", String(year));
    params.set("periodMonth", String(month));

    const receiptParams = new URLSearchParams(params);
    if (
      type === "alquiler" ||
      type === "mantenimiento" ||
      type === "servicios" ||
      type === "otro" ||
      type === "deposito"
    ) {
      receiptParams.set("type", type);
    }

    const notifParams = new URLSearchParams(params);
    if (
      type === "aumento" ||
      type === "desalojo" ||
      type === "mora" ||
      type === "personalizada"
    ) {
      notifParams.set("kind", type);
    }
    if (
      status === "emitida" ||
      status === "anulada" ||
      status === "cobrada" ||
      status === "desestimada"
    ) {
      notifParams.set("status", status);
    }

    const needReceipts = docMode === "recibos" || docMode === "todos";
    const needNotifs = docMode === "notificaciones" || docMode === "todos";

    const [receiptData, notifData, tenantData] = await Promise.all([
      needReceipts
        ? apiRequest<{ items: ReceiptDto[] }>(
            `/api/receipts?${receiptParams.toString()}`,
            { token },
          )
        : Promise.resolve({ items: [] as ReceiptDto[] }),
      needNotifs
        ? apiRequest<{ items: NotificationDto[] }>(
            `/api/notifications?${notifParams.toString()}`,
            { token },
          )
        : Promise.resolve({ items: [] as NotificationDto[] }),
      apiRequest<{ items: TenantDto[] }>("/api/tenants", { token }),
    ]);

    setReceipts(receiptData.items);
    setNotifications(notifData.items);
    setTenants(tenantData.items);
    setLoading(false);
  }, [token, year, month, type, status, docMode]);

  useEffect(() => {
    void load().catch((err: Error) => {
      setLoading(false);
      toast.error(err.message);
    });
  }, [load, toast]);

  const tenantById = useMemo(() => {
    const map = new Map<string, TenantDto>();
    for (const t of tenants) map.set(t.id, t);
    return map;
  }, [tenants]);

  const rows = useMemo(() => {
    const mapped: HistoryRow[] = [];

    if (docMode === "recibos" || docMode === "todos") {
      for (const r of receipts) {
        const tenant = tenantById.get(r.tenantId);
        const row: ReceiptRow = {
          ...r,
          doc: "recibo",
          tenantName: tenant?.fullName ?? t("common.tenant"),
          apartment: tenant?.apartment ?? "—",
        };
        if (status && status !== row.status) continue;
        if (
          !matchesReceiptSearch(query, {
            number: row.number,
            tenantName: row.tenantName,
            apartment: row.apartment,
          })
        ) {
          continue;
        }
        mapped.push(row);
      }
    }

    if (docMode === "notificaciones" || docMode === "todos") {
      for (const n of notifications) {
        const tenant = tenantById.get(n.tenantId);
        const row: NotificationRow = {
          ...n,
          doc: "notif",
          tenantName: tenant?.fullName ?? t("common.tenant"),
          apartment: tenant?.apartment ?? "—",
        };
        if (
          status &&
          (status === "pagado" ||
            status === "parcial" ||
            status === "pendiente" ||
            status === "anulado") &&
          docMode === "todos"
        ) {
          // receipt-only status while viewing todos → skip notifs
          continue;
        }
        if (
          status &&
          (status === "emitida" ||
            status === "cobrada" ||
            status === "desestimada" ||
            status === "anulada") &&
          docMode === "todos" &&
          row.status !== status
        ) {
          continue;
        }
        if (
          !matchesReceiptSearch(query, {
            number: row.number,
            tenantName: row.tenantName,
            apartment: row.apartment,
          })
        ) {
          continue;
        }
        mapped.push(row);
      }
    }

    return mapped;
  }, [receipts, notifications, tenantById, query, status, docMode, t]);

  const grouped = useMemo(() => {
    const map = new Map<string, HistoryRow[]>();
    for (const row of rows) {
      const key = `${row.periodYear}-${row.periodMonth}`;
      const list = map.get(key) ?? [];
      list.push(row);
      map.set(key, list);
    }
    const dir = sortDir === "asc" ? 1 : -1;
    return [...map.entries()]
      .sort((a, b) => b[0].localeCompare(a[0]))
      .map(([key, items]) => {
        const [y, m] = key.split("-").map(Number);
        return {
          key,
          label: `${monthName((m ?? 1) - 1, locale)} ${y}`,
          items: [...items].sort((a, b) => {
            if (sortKey === "detail") {
              const av = detailSortValue(a);
              const bv = detailSortValue(b);
              if (typeof av === "number" && typeof bv === "number") {
                return (av - bv) * dir;
              }
              return (
                String(av).localeCompare(String(bv), "es", {
                  numeric: true,
                }) * dir
              );
            }
            const byTenant =
              a.tenantName.localeCompare(b.tenantName, "es") * dir;
            if (byTenant !== 0) return byTenant;
            return a.apartment.localeCompare(b.apartment, "es") * dir;
          }),
        };
      });
  }, [rows, locale, sortKey, sortDir, t]);

  const flatRows = useMemo(
    () => grouped.flatMap((group) => group.items),
    [grouped],
  );

  useEffect(() => {
    setPage(1);
  }, [query, type, status, docMode, year, month, sortKey, sortDir]);

  const { slice: pagedRows, safePage } = useMemo(
    () => paginateItems(flatRows, page),
    [flatRows, page],
  );

  const receiptCount = rows.filter((r) => r.doc === "recibo").length;
  const notifCount = rows.filter((r) => r.doc === "notif").length;

  const typeChipLabel =
    type === "aumento" ||
    type === "desalojo" ||
    type === "mora" ||
    type === "personalizada"
      ? NOTIFICATION_KIND_LABEL[type]
      : type && type in TYPE_LABEL
        ? TYPE_LABEL[type as ReceiptDto["type"]]
        : type;

  const statusChipLabel =
    status === "emitida" ||
    status === "anulada" ||
    status === "cobrada" ||
    status === "desestimada"
      ? notifStatusLabel(status, t)
      : status && status in STATUS_LABEL
        ? STATUS_LABEL[status as ReceiptDto["status"]]
        : status;

  const typeFilterOptions = useMemo(() => {
    const opts = [{ value: "", label: t("pages.history.allTypes") }];
    if (docMode !== "notificaciones") {
      opts.push(
        { value: "alquiler", label: t("pages.history.typeRent") },
        { value: "mantenimiento", label: t("pages.history.typeMaint") },
        { value: "servicios", label: t("pages.history.typeServices") },
        { value: "otro", label: t("pages.history.typeOther") },
        { value: "deposito", label: t("pages.history.typeDeposit") },
      );
    }
    if (docMode !== "recibos") {
      opts.push(
        { value: "aumento", label: t("pages.history.kindRaise") },
        { value: "desalojo", label: t("pages.history.kindEviction") },
        { value: "mora", label: t("pages.history.kindMora") },
        { value: "personalizada", label: t("pages.history.kindCustom") },
      );
    }
    return opts;
  }, [docMode, t]);

  const statusFilterOptions = useMemo(() => {
    const opts = [{ value: "", label: t("pages.history.allStatus") }];
    if (docMode !== "notificaciones") {
      opts.push(
        { value: "pagado", label: t("pages.history.statusPaid") },
        { value: "parcial", label: t("pages.history.statusPartial") },
        { value: "pendiente", label: t("pages.history.statusPending") },
        {
          value: "anulado",
          label:
            docMode === "todos"
              ? t("pages.history.statusVoidedReceipt")
              : t("pages.history.statusVoided"),
        },
      );
    }
    if (docMode !== "recibos") {
      opts.push(
        { value: "emitida", label: t("pages.history.statusIssued") },
        { value: "cobrada", label: t("pages.history.statusCollected") },
        { value: "desestimada", label: t("pages.history.statusDismissed") },
        {
          value: "anulada",
          label:
            docMode === "todos"
              ? t("pages.history.statusAnnulledNotif")
              : t("pages.history.statusAnnulled"),
        },
      );
    }
    return opts;
  }, [docMode, t]);

  const historyColumns = useMemo(() => {
    const amountLabel =
      docMode === "recibos"
        ? t("pages.history.colAmount")
        : t("pages.history.colAmountDetail");
    const cols: {
      id: string;
      label: string;
      sortLabel?: string;
      filter?: ReactNode;
      priority?: "primary" | "secondary";
    }[] = [{ id: "num", label: t("pages.history.colNum") }];
    if (docMode === "todos") {
      cols.push({ id: "doc", label: t("pages.history.colDoc") });
    }
    cols.push(
      { id: "apt", label: t("pages.history.colApt") },
      {
        id: "tenant",
        label: t("pages.history.colTenant"),
        sortLabel: t("pages.history.sortLabel", {
          label: t("pages.history.colTenant"),
        }),
      },
      {
        id: "type",
        label: t("pages.history.colType"),
        priority: "secondary" as const,
        filter: choiceFilter({
          label: t("pages.history.filterType"),
          options: typeFilterOptions,
          value: type,
          clearValue: "",
          onChange: setType,
          testId: "historial-type-filter",
        }),
      },
      {
        id: "detail",
        label: amountLabel,
        sortLabel: t("pages.history.sortLabel", { label: amountLabel }),
      },
      {
        id: "status",
        label: t("pages.history.colStatus"),
        filter: choiceFilter({
          label: t("pages.history.filterStatus"),
          options: statusFilterOptions,
          value: status,
          clearValue: "",
          onChange: setStatus,
          testId: "historial-status-filter",
        }),
      },
    );
    return cols;
  }, [docMode, t, type, status, typeFilterOptions, statusFilterOptions]);

  function openEditReceipt(row: ReceiptRow) {
    setEditingReceipt(row);
    setEditReceiptForm(emptyEditReceipt(row));
    setEditError(null);
  }

  function openEditNotif(row: NotificationRow) {
    setEditingNotif(row);
    setEditNotifForm(emptyEditNotif(row));
    setEditError(null);
  }

  function closeEdit(force = false) {
    if (editBusy && !force) return;
    setEditingReceipt(null);
    setEditReceiptForm(null);
    setEditingNotif(null);
    setEditNotifForm(null);
    setEditError(null);
  }

  function openVoidReceipt(row: ReceiptRow) {
    setVoidError(null);
    setVoidingReceipt({
      id: row.id,
      number: row.number,
      tenantLabel: `${row.tenantName} · ${row.apartment}`,
      periodLabel: `${row.periodMonth}/${row.periodYear}`,
      amount: row.amount,
    });
  }

  function closeVoid(force = false) {
    if (voidBusy && !force) return;
    setVoidingReceipt(null);
    setVoidError(null);
  }

  function confirmVoidReceipt(input: {
    reason: string;
    adminPassword: string;
  }) {
    if (!voidingReceipt || !token) return;
    setVoidBusy(true);
    setVoidError(null);
    void apiRequest<{ id: string; number: string }>(
      `/api/receipts/${voidingReceipt.id}/void`,
      {
        method: "POST",
        token,
        body: {
          reason: input.reason,
          adminPassword: input.adminPassword,
        },
      },
    )
      .then(async (saved) => {
        toast.success(
          t("pages.history.toastReceiptVoided", { number: saved.number }),
        );
        setVoidBusy(false);
        closeVoid(true);
        await load();
      })
      .catch((err: Error) => {
        setVoidError(err.message);
        toast.error(err.message);
        setVoidBusy(false);
      });
  }

  function saveEditReceipt(e: React.FormEvent) {
    e.preventDefault();
    if (!editingReceipt || !editReceiptForm || !token) return;
    const amount = Number(editReceiptForm.amount);
    if (!Number.isFinite(amount) || amount < 0) {
      setEditError(t("pages.history.invalidAmount"));
      return;
    }
    setEditBusy(true);
    setEditError(null);
    void apiRequest<{ id: string; number: string }>(
      `/api/receipts/${editingReceipt.id}`,
      {
        method: "PATCH",
        token,
        body: {
          type: editReceiptForm.type,
          issueDate: editReceiptForm.issueDate,
          periodYear: editReceiptForm.periodYear,
          periodMonth: editReceiptForm.periodMonth,
          amount,
          status: editReceiptForm.status,
          adminPassword: editReceiptForm.adminPassword,
        },
      },
    )
      .then(async (saved) => {
        toast.success(
          t("pages.history.toastReceiptUpdated", { number: saved.number }),
        );
        setEditBusy(false);
        closeEdit(true);
        await load();
      })
      .catch((err: Error) => {
        setEditError(err.message);
        toast.error(err.message);
        setEditBusy(false);
      });
  }

  function saveEditNotif(e: React.FormEvent) {
    e.preventDefault();
    if (!editingNotif || !editNotifForm || !token) return;
    setEditBusy(true);
    setEditError(null);
    const cur = editNotifForm.currentRentAmount
      ? Number(editNotifForm.currentRentAmount)
      : null;
    const nxt = editNotifForm.newRentAmount
      ? Number(editNotifForm.newRentAmount)
      : null;
    const pct = editNotifForm.percent ? Number(editNotifForm.percent) : null;
    const charge = editNotifForm.chargeAmount
      ? Number(editNotifForm.chargeAmount)
      : null;
    void apiRequest<{ id: string; number: string }>(
      `/api/notifications/${editingNotif.id}`,
      {
        method: "PATCH",
        token,
        body: {
          kind: editNotifForm.kind,
          issueDate: editNotifForm.issueDate,
          periodYear: editNotifForm.periodYear,
          periodMonth: editNotifForm.periodMonth,
          currentRentAmount: cur,
          newRentAmount: nxt,
          percent: pct,
          effectiveDate: editNotifForm.effectiveDate,
          contractDate: editNotifForm.contractDate || null,
          letterCity: editNotifForm.letterCity || null,
          subject:
            editNotifForm.kind === "personalizada"
              ? editNotifForm.subject.trim() || null
              : null,
          bodyText:
            editNotifForm.kind === "personalizada"
              ? editNotifForm.bodyText.trim() || null
              : null,
          chargeAmount:
            editNotifForm.kind === "personalizada" &&
            Number.isFinite(charge) &&
            charge !== null
              ? charge
              : null,
          status: editNotifForm.status,
          ...(editNotifForm.status === "desestimada"
            ? { reason: editNotifForm.reason.trim() }
            : {}),
          adminPassword: editNotifForm.adminPassword,
        },
      },
    )
      .then(async (saved) => {
        toast.success(
          t("pages.history.toastNotifUpdated", { number: saved.number }),
        );
        setEditBusy(false);
        closeEdit(true);
        await load();
      })
      .catch((err: Error) => {
        setEditError(err.message);
        toast.error(err.message);
        setEditBusy(false);
      });
  }

  const cta =
    docMode === "notificaciones" ? (
      <Link to="/notificaciones">
        <BtnPrimary type="button">{t("pages.history.newNotif")}</BtnPrimary>
      </Link>
    ) : (
      <Link to="/recibo">
        <BtnPrimary type="button">{t("pages.history.newReceipt")}</BtnPrimary>
      </Link>
    );

  const countLabel =
    docMode === "recibos"
      ? t("pages.history.countReceipts", { n: receiptCount })
      : docMode === "notificaciones"
        ? t("pages.history.countNotifs", { n: notifCount })
        : t("pages.history.countBoth", { r: receiptCount, n: notifCount });

  return (
    <div>
      <PageHeader
        title={t("pages.history.title")}
        description={t("pages.history.description")}
        actions={cta}
      />

      <Panel>
        <PanelBody>
          <div className="historial-filters mb-4 flex w-full flex-wrap items-center gap-2">
            <div
              className="inline-flex h-9 shrink-0 items-stretch gap-0.5 rounded-xl border border-[var(--line)] p-0.5"
              style={{
                background: "color-mix(in srgb, var(--muted) 10%, transparent)",
              }}
              role="tablist"
              aria-label={t("pages.history.docTypeLabel")}
            >
              {(
                [
                  ["recibos", t("pages.history.tabReceipts")],
                  ["notificaciones", t("pages.history.tabNotifs")],
                  ["todos", t("pages.history.tabAll")],
                ] as const
              ).map(([mode, label]) => {
                const on = docMode === mode;
                return (
                  <button
                    key={mode}
                    type="button"
                    role="tab"
                    aria-selected={on}
                    className={`inline-flex items-center rounded-lg px-2.5 text-[0.78rem] font-extrabold whitespace-nowrap ${
                      on
                        ? "bg-white text-[var(--green-800)] shadow-[0_4px_12px_rgba(6,38,28,0.12)] dark:bg-[var(--green-700)] dark:text-[var(--gold-100)]"
                        : "text-[var(--muted)]"
                    }`}
                    onClick={() => {
                      setDocMode(mode);
                      setType("");
                      setStatus("");
                    }}
                  >
                    {label}
                  </button>
                );
              })}
            </div>
            <DashboardPeriodMeta
              period={period}
              onChange={setPeriod}
              availablePeriods={availablePeriods}
              showInlineToday={false}
              className="historial-filters__period !mt-0 shrink-0"
            />
            <SearchField
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={t("pages.history.placeholder")}
              aria-label={t("common.search")}
            />
          </div>

          <div className="mb-4 flex flex-wrap items-center gap-2 text-xs font-bold">
            {query.trim() ? (
              <span className="inline-flex items-center gap-1 rounded-full bg-[var(--green-700)]/10 px-2.5 py-1">
                “{query.trim()}”
                <button
                  type="button"
                  aria-label={t("common.remove")}
                  onClick={() => setQuery("")}
                >
                  ×
                </button>
              </span>
            ) : null}
            {type ? (
              <span className="inline-flex items-center gap-1 rounded-full bg-[var(--green-700)]/10 px-2.5 py-1">
                {typeChipLabel}
                <button
                  type="button"
                  aria-label={t("common.remove")}
                  onClick={() => setType("")}
                >
                  ×
                </button>
              </span>
            ) : null}
            {status ? (
              <span className="inline-flex items-center gap-1 rounded-full bg-[var(--green-700)]/10 px-2.5 py-1">
                {statusChipLabel}
                <button
                  type="button"
                  aria-label={t("common.remove")}
                  onClick={() => setStatus("")}
                >
                  ×
                </button>
              </span>
            ) : null}
            <span className="font-semibold text-[var(--muted)]">
              {loading ? t("common.loading") : countLabel}
            </span>
          </div>

          <div className="mb-3 rounded-xl border border-[var(--line)]">
            {grouped.length > 1 ? (
              <div className="font-brand flex items-center justify-between gap-3 px-4 py-3 text-lg font-semibold">
                <span>{grouped.map((g) => g.label).join(" · ")}</span>
                <span className="text-sm font-semibold text-[var(--muted)]">
                  {t("pages.history.groupCount", { n: flatRows.length })}
                </span>
              </div>
            ) : null}
            <DataTable
              className={`${
                grouped.length > 1 ? "border-t border-[var(--line)]" : ""
              } px-2 pb-2 pt-1`}
              columns={historyColumns}
              sortKey={sortKey}
              sortDir={sortDir}
              onSort={(key) => toggleHistorySort(key as HistorySortKey)}
              minWidth="640px"
              page={safePage}
              totalItems={flatRows.length}
              onPageChange={setPage}
              testIdPrefix="historial"
              empty={
                !loading && flatRows.length === 0
                  ? t("pages.history.empty")
                  : null
              }
              trailingHeaders={
                <th
                  className={`${DATA_TABLE_CELL} whitespace-nowrap ${DATA_TABLE_STICKY_TRAILING}`}
                >
                  {t("pages.history.colActions")}
                </th>
              }
            >
              {pagedRows.map((row) => (
                <tr
                  key={`${row.doc}-${row.id}`}
                  className="border-t border-[var(--line)]"
                >
                  <td
                    className={`${DATA_TABLE_CELL} font-semibold whitespace-nowrap tabular-nums`}
                  >
                    {row.number}
                  </td>
                  {docMode === "todos" ? (
                    <td className={`${DATA_TABLE_CELL} whitespace-nowrap`}>
                      <span
                        className={`inline-flex rounded-full px-2 py-0.5 text-[0.72rem] font-bold ${
                          row.doc === "recibo"
                            ? "bg-[#0284c7] text-white"
                            : "bg-[#d97706] text-white"
                        }`}
                      >
                        {row.doc === "recibo"
                          ? t("pages.history.badgeReceipt")
                          : t("pages.history.badgeNotif")}
                      </span>
                    </td>
                  ) : null}
                  <td className={`${DATA_TABLE_CELL} whitespace-nowrap`}>
                    <AptBadge>{row.apartment}</AptBadge>
                  </td>
                  <td className={`${DATA_TABLE_CELL} whitespace-nowrap`}>
                    {row.tenantName}
                  </td>
                  <td
                    className={`${DATA_TABLE_CELL} whitespace-nowrap ${DATA_TABLE_SECONDARY_CELL}`}
                  >
                    {row.doc === "recibo"
                      ? TYPE_LABEL[row.type]
                      : NOTIFICATION_KIND_LABEL[row.kind]}
                  </td>
                  <td
                    className={`${DATA_TABLE_CELL} font-semibold whitespace-nowrap tabular-nums ${
                      row.doc === "recibo" && row.status === "anulado"
                        ? "text-[var(--muted)] line-through"
                        : ""
                    }`}
                  >
                    {row.doc === "recibo"
                      ? formatRd(receiptListedAmount(row))
                      : notifDetail(row, t)}
                  </td>
                  <td
                    className={`${DATA_TABLE_CELL} text-left whitespace-nowrap`}
                  >
                    {row.doc === "recibo" ? (
                      <StatusPill
                        tone={
                          row.status === "pagado"
                            ? "ok"
                            : row.status === "parcial"
                              ? "warn"
                              : row.status === "anulado"
                                ? "bad"
                                : "info"
                        }
                      >
                        {STATUS_LABEL[row.status]}
                      </StatusPill>
                    ) : (
                      <StatusPill tone={notifStatusTone(row.status)}>
                        {notifStatusLabel(row.status, t)}
                      </StatusPill>
                    )}
                  </td>
                  <td
                    className={`${DATA_TABLE_CELL} whitespace-nowrap ${DATA_TABLE_STICKY_TRAILING}`}
                  >
                    <div className="inline-flex flex-nowrap items-center gap-1.5">
                      {isAdmin &&
                      !(row.doc === "recibo" && row.status === "anulado") ? (
                        <button
                          type="button"
                          className="rounded-lg border border-[var(--line)] bg-[var(--green-100)] px-2.5 py-1 text-xs font-bold text-[var(--green-800)] dark:text-[var(--cream-100)]"
                          onClick={() =>
                            row.doc === "recibo"
                              ? openEditReceipt(row)
                              : openEditNotif(row)
                          }
                        >
                          {t("pages.history.actionEdit")}
                        </button>
                      ) : null}
                      {row.doc === "recibo" ? (
                        <>
                          <Link
                            to={`/recibo?receiptId=${row.id}`}
                            className="inline-flex h-[1.625rem] items-center rounded-lg border border-[var(--line)] px-2.5 text-xs font-bold leading-none"
                          >
                            {t("pages.history.actionView")}
                          </Link>
                          {row.status !== "anulado" ? (
                            <Link
                              to={`/recibo?receiptId=${row.id}&print=1`}
                              className="inline-flex h-[1.625rem] items-center rounded-lg border border-[var(--line)] px-2.5 text-xs font-bold leading-none"
                            >
                              {t("pages.history.actionPdf")}
                            </Link>
                          ) : (
                            <span className="inline-flex h-[1.625rem] items-center rounded-lg border border-transparent px-2.5 text-xs font-bold leading-none text-[var(--muted)]">
                              {t("pages.history.excludedFromTotals")}
                            </span>
                          )}
                          {isAdmin && row.status !== "anulado" ? (
                            <button
                              type="button"
                              className="rounded-lg border border-red-300 bg-red-50 px-2.5 py-1 text-xs font-bold text-red-900 dark:border-red-800 dark:bg-red-950/40 dark:text-red-200"
                              onClick={() => openVoidReceipt(row)}
                            >
                              {t("pages.history.actionVoid")}
                            </button>
                          ) : null}
                        </>
                      ) : (
                        <>
                          <Link
                            to={`/notificaciones?notificationId=${row.id}`}
                            className="rounded-lg border border-[var(--line)] px-2.5 py-1 text-xs font-bold"
                          >
                            {t("pages.history.actionView")}
                          </Link>
                          <Link
                            to={`/notificaciones?notificationId=${row.id}&print=1`}
                            className="rounded-lg border border-[var(--line)] px-2.5 py-1 text-xs font-bold"
                          >
                            {t("pages.history.actionPdf")}
                          </Link>
                        </>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </DataTable>
          </div>
        </PanelBody>
      </Panel>

      <Modal
        open={Boolean(editingReceipt && editReceiptForm)}
        size="lg"
        title={
          editingReceipt
            ? `${t("pages.history.editReceiptTitle")} · ${editingReceipt.number}`
            : t("pages.history.editReceiptTitle")
        }
        onClose={closeEdit}
      >
        {editingReceipt && editReceiptForm ? (
          <>
            <p className="mb-3 text-sm text-[var(--muted)]">
              {editingReceipt.tenantName} · Apt {editingReceipt.apartment}.{" "}
              {t("pages.history.confirmAdminPwd")}
            </p>
            {editError ? (
              <p
                className="mb-3 text-sm font-semibold text-red-700"
                role="alert"
              >
                {editError}
              </p>
            ) : null}
            <form
              className="grid gap-4 sm:grid-cols-2"
              onSubmit={saveEditReceipt}
            >
              <Field label={t("pages.history.fieldType")} htmlFor="edit-type">
                <select
                  id="edit-type"
                  className={selectClassName()}
                  value={editReceiptForm.type}
                  onChange={(e) =>
                    setEditReceiptForm((p) =>
                      p
                        ? {
                            ...p,
                            type: e.target.value as ReceiptDto["type"],
                          }
                        : p,
                    )
                  }
                >
                  <option value="alquiler">
                    {t("pages.history.typeRent")}
                  </option>
                  <option value="mantenimiento">
                    {t("pages.history.typeMaint")}
                  </option>
                  <option value="servicios">
                    {t("pages.history.typeServices")}
                  </option>
                  <option value="otro">{t("pages.history.typeOther")}</option>
                  <option value="deposito">
                    {t("pages.history.typeDeposit")}
                  </option>
                </select>
              </Field>
              <Field
                label={t("pages.history.fieldStatus")}
                htmlFor="edit-status"
              >
                <select
                  id="edit-status"
                  className={selectClassName()}
                  value={editReceiptForm.status}
                  onChange={(e) =>
                    setEditReceiptForm((p) =>
                      p
                        ? {
                            ...p,
                            status: e.target.value as ReceiptDto["status"],
                          }
                        : p,
                    )
                  }
                >
                  <option value="pagado">
                    {t("pages.history.statusPaid")}
                  </option>
                  {editReceiptForm.status === "parcial" ? (
                    <option value="parcial">
                      {t("pages.history.statusPartial")}
                    </option>
                  ) : null}
                  <option value="pendiente">
                    {t("pages.history.statusPending")}
                  </option>
                </select>
              </Field>
              <Field label={t("common.issueDate")} htmlFor="edit-issue">
                <input
                  id="edit-issue"
                  type="date"
                  className={inputClassName()}
                  value={editReceiptForm.issueDate}
                  onChange={(e) =>
                    setEditReceiptForm((p) =>
                      p ? { ...p, issueDate: e.target.value } : p,
                    )
                  }
                  required
                />
              </Field>
              <Field
                label={t("pages.history.fieldAmount")}
                htmlFor="edit-amount"
              >
                <MoneyInput
                  id="edit-amount"
                  value={editReceiptForm.amount}
                  onChange={(v) =>
                    setEditReceiptForm((p) => (p ? { ...p, amount: v } : p))
                  }
                />
              </Field>
              <Field
                label={t("pages.history.fieldYearPeriod")}
                htmlFor="edit-year"
              >
                <input
                  id="edit-year"
                  type="number"
                  className={inputClassName()}
                  value={editReceiptForm.periodYear}
                  onChange={(e) =>
                    setEditReceiptForm((p) =>
                      p ? { ...p, periodYear: Number(e.target.value) } : p,
                    )
                  }
                  required
                />
              </Field>
              <Field
                label={t("pages.history.fieldMonthPeriod")}
                htmlFor="edit-month"
              >
                <select
                  id="edit-month"
                  className={selectClassName()}
                  value={editReceiptForm.periodMonth}
                  onChange={(e) =>
                    setEditReceiptForm((p) =>
                      p ? { ...p, periodMonth: Number(e.target.value) } : p,
                    )
                  }
                >
                  {Array.from({ length: 12 }, (_, i) => (
                    <option key={i + 1} value={i + 1}>
                      {monthName(i, locale)}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label={t("common.adminPassword")} htmlFor="edit-pass">
                <input
                  id="edit-pass"
                  type="password"
                  className={inputClassName()}
                  value={editReceiptForm.adminPassword}
                  onChange={(e) =>
                    setEditReceiptForm((p) =>
                      p ? { ...p, adminPassword: e.target.value } : p,
                    )
                  }
                  required
                  autoComplete="current-password"
                />
              </Field>
              <div className="flex flex-wrap gap-2 sm:col-span-2">
                <BtnPrimary type="submit" disabled={editBusy}>
                  {editBusy ? t("pages.history.saving") : t("common.save")}
                </BtnPrimary>
                <BtnGhost
                  type="button"
                  disabled={editBusy}
                  onClick={() => closeEdit()}
                >
                  {t("common.cancel")}
                </BtnGhost>
              </div>
            </form>
          </>
        ) : null}
      </Modal>

      <Modal
        open={Boolean(editingNotif && editNotifForm)}
        size="lg"
        title={
          editingNotif
            ? `${t("pages.history.editNotifTitle")} · ${editingNotif.number}`
            : t("pages.history.editNotifTitle")
        }
        onClose={closeEdit}
      >
        {editingNotif && editNotifForm ? (
          <>
            <p className="mb-3 text-sm text-[var(--muted)]">
              {editingNotif.tenantName} · Apt {editingNotif.apartment}.{" "}
              {t("pages.history.confirmAdminPwd")}
            </p>
            {editError ? (
              <p
                className="mb-3 text-sm font-semibold text-red-700"
                role="alert"
              >
                {editError}
              </p>
            ) : null}
            <form
              className="grid gap-4 sm:grid-cols-2"
              onSubmit={saveEditNotif}
            >
              <Field label={t("pages.history.fieldType")} htmlFor="edit-n-kind">
                <select
                  id="edit-n-kind"
                  className={selectClassName()}
                  value={editNotifForm.kind}
                  onChange={(e) =>
                    setEditNotifForm((p) =>
                      p
                        ? {
                            ...p,
                            kind: e.target.value as NotificationKind,
                          }
                        : p,
                    )
                  }
                >
                  <option value="aumento">
                    {t("pages.history.kindRaiseOption")}
                  </option>
                  <option value="desalojo">
                    {t("pages.history.kindEvictionOption")}
                  </option>
                  <option value="mora">
                    {t("pages.history.kindMoraOption")}
                  </option>
                  <option value="personalizada">
                    {t("pages.history.kindCustomOption")}
                  </option>
                </select>
              </Field>
              <Field
                label={t("pages.history.fieldStatus")}
                htmlFor="edit-n-status"
              >
                <select
                  id="edit-n-status"
                  className={selectClassName()}
                  value={editNotifForm.status}
                  onChange={(e) =>
                    setEditNotifForm((p) =>
                      p
                        ? {
                            ...p,
                            status: e.target.value as NotificationDto["status"],
                          }
                        : p,
                    )
                  }
                >
                  {editNotifForm.kind === "mora" ? (
                    editingNotif?.status === "desestimada" ? (
                      <>
                        <option value="desestimada">
                          {t("pages.history.statusDismissed")}
                        </option>
                        <option value="emitida">
                          {t("pages.history.statusIssued")}
                        </option>
                      </>
                    ) : editingNotif?.status === "cobrada" ? (
                      <>
                        <option value="cobrada">
                          {t("pages.history.statusCollected")}
                        </option>
                        <option value="emitida">
                          {t("pages.history.statusIssued")}
                        </option>
                      </>
                    ) : editingNotif?.status === "anulada" ? (
                      <option value="anulada">
                        {t("pages.history.statusAnnulled")}
                      </option>
                    ) : (
                      <>
                        <option value="emitida">
                          {t("pages.history.statusIssued")}
                        </option>
                        <option value="cobrada">
                          {t("pages.history.statusCollected")}
                        </option>
                        <option value="desestimada">
                          {t("pages.history.statusDismissed")}
                        </option>
                      </>
                    )
                  ) : (
                    <>
                      <option value="emitida">
                        {t("pages.history.statusIssued")}
                      </option>
                      <option value="anulada">
                        {t("pages.history.statusAnnulled")}
                      </option>
                    </>
                  )}
                </select>
              </Field>
              <Field label={t("common.issueDate")} htmlFor="edit-n-issue">
                <input
                  id="edit-n-issue"
                  type="date"
                  className={inputClassName()}
                  value={editNotifForm.issueDate}
                  onChange={(e) =>
                    setEditNotifForm((p) =>
                      p ? { ...p, issueDate: e.target.value } : p,
                    )
                  }
                  required
                />
              </Field>
              <Field
                label={t("pages.history.fieldEffectiveDate")}
                htmlFor="edit-n-eff"
              >
                <input
                  id="edit-n-eff"
                  type="date"
                  className={inputClassName()}
                  value={editNotifForm.effectiveDate}
                  onChange={(e) =>
                    setEditNotifForm((p) =>
                      p ? { ...p, effectiveDate: e.target.value } : p,
                    )
                  }
                  required
                />
              </Field>
              {editNotifForm.kind === "personalizada" ? (
                <>
                  <Field
                    label={t("pages.notifications.fieldSubject")}
                    htmlFor="edit-n-subject"
                    className="sm:col-span-2"
                  >
                    <input
                      id="edit-n-subject"
                      className={inputClassName()}
                      value={editNotifForm.subject}
                      onChange={(e) =>
                        setEditNotifForm((p) =>
                          p ? { ...p, subject: e.target.value } : p,
                        )
                      }
                      required
                    />
                  </Field>
                  <Field
                    label={t("pages.notifications.fieldBody")}
                    htmlFor="edit-n-body"
                    className="sm:col-span-2"
                  >
                    <textarea
                      id="edit-n-body"
                      className={textareaClassName()}
                      value={editNotifForm.bodyText}
                      onChange={(e) =>
                        setEditNotifForm((p) =>
                          p ? { ...p, bodyText: e.target.value } : p,
                        )
                      }
                      required
                    />
                  </Field>
                  <Field
                    label={t("pages.notifications.fieldCharge")}
                    htmlFor="edit-n-charge"
                  >
                    <MoneyInput
                      id="edit-n-charge"
                      value={editNotifForm.chargeAmount}
                      onChange={(v) =>
                        setEditNotifForm((p) =>
                          p ? { ...p, chargeAmount: v } : p,
                        )
                      }
                    />
                  </Field>
                </>
              ) : null}
              <Field
                label={t("pages.history.fieldCurrentRent")}
                htmlFor="edit-n-cur"
              >
                <MoneyInput
                  id="edit-n-cur"
                  value={editNotifForm.currentRentAmount}
                  onChange={(v) =>
                    setEditNotifForm((p) =>
                      p ? { ...p, currentRentAmount: v } : p,
                    )
                  }
                />
              </Field>
              <Field
                label={t("pages.history.fieldNewRent")}
                htmlFor="edit-n-new"
              >
                <MoneyInput
                  id="edit-n-new"
                  value={editNotifForm.newRentAmount}
                  onChange={(v) =>
                    setEditNotifForm((p) =>
                      p ? { ...p, newRentAmount: v } : p,
                    )
                  }
                />
              </Field>
              <Field label={t("pages.history.fieldPct")} htmlFor="edit-n-pct">
                <input
                  id="edit-n-pct"
                  type="number"
                  className={inputClassName()}
                  value={editNotifForm.percent}
                  onChange={(e) =>
                    setEditNotifForm((p) =>
                      p ? { ...p, percent: e.target.value } : p,
                    )
                  }
                />
              </Field>
              {editNotifForm.kind === "mora" &&
              editNotifForm.status === "desestimada" ? (
                <Field
                  label={t("pages.mora.dismissReason")}
                  htmlFor="edit-n-reason"
                  className="sm:col-span-2"
                >
                  <textarea
                    id="edit-n-reason"
                    className={inputClassName()}
                    value={editNotifForm.reason}
                    onChange={(e) =>
                      setEditNotifForm((p) =>
                        p ? { ...p, reason: e.target.value } : p,
                      )
                    }
                    rows={3}
                    minLength={3}
                    maxLength={500}
                    placeholder={t("pages.mora.dismissReasonPh")}
                    required
                    data-testid="historial-mora-dismiss-reason"
                  />
                </Field>
              ) : null}
              <Field label={t("common.adminPassword")} htmlFor="edit-n-pass">
                <input
                  id="edit-n-pass"
                  type="password"
                  className={inputClassName()}
                  value={editNotifForm.adminPassword}
                  onChange={(e) =>
                    setEditNotifForm((p) =>
                      p ? { ...p, adminPassword: e.target.value } : p,
                    )
                  }
                  required
                  autoComplete="current-password"
                />
              </Field>
              <div className="flex flex-wrap gap-2 sm:col-span-2">
                <BtnPrimary type="submit" disabled={editBusy}>
                  {editBusy ? t("pages.history.saving") : t("common.save")}
                </BtnPrimary>
                <BtnGhost
                  type="button"
                  disabled={editBusy}
                  onClick={() => closeEdit()}
                >
                  {t("common.cancel")}
                </BtnGhost>
              </div>
            </form>
          </>
        ) : null}
      </Modal>

      <VoidReceiptModal
        open={Boolean(voidingReceipt)}
        receipt={voidingReceipt}
        busy={voidBusy}
        error={voidError}
        onClose={() => closeVoid()}
        onConfirm={confirmVoidReceipt}
      />
    </div>
  );
}
