import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { apiRequest } from "./api";
import { getDefaultBillingPeriod } from "./billingPeriod";
import { loadStoredLogoDataUrl } from "./brandingStorage";
import {
  currentAutomaticSlot,
  formatSlotLabel,
  loadRemindersEnabled,
  markReminderChimed,
  markReminderDone,
  nextAutomaticSlot,
  snoozeReminderUntil,
  tenantsDueForCollection,
} from "./collectionReminders";
import { playSoftChime } from "./softChime";
import type { TenantDto } from "../types/tenant";

type ReceiptRow = {
  tenantId: string;
  type: string;
  status: string;
};

/**
 * Tenant ids with a pagado alquiler receipt in the live collection period.
 */
function fullyPaidIdsFromReceipts(receipts: ReceiptRow[]): Set<string> {
  const ids = new Set<string>();
  for (const r of receipts) {
    if (r.type === "alquiler" && r.status === "pagado") {
      ids.add(r.tenantId);
    }
  }
  return ids;
}

/**
 * Loads due-today tenants and drives the B tray card queue with soft chime.
 * Window: from 8:00 AM, re-chimes every 2h until receipt or snooze+time.
 */
export function useCollectionReminders(token: string | null) {
  const navigate = useNavigate();
  const [queue, setQueue] = useState<TenantDto[]>([]);
  const [enabled, setEnabled] = useState(() => loadRemindersEnabled());
  const [snoozeOpen, setSnoozeOpen] = useState(false);
  const [nowTick, setNowTick] = useState(() => Date.now());
  const [logoSrc, setLogoSrc] = useState<string | null>(() =>
    loadStoredLogoDataUrl(),
  );
  const chimedSlotKey = useRef<string | null>(null);
  const allTenants = useRef<TenantDto[]>([]);
  const paidCollectionIds = useRef<Set<string>>(new Set());
  const previewLock = useRef(false);

  useEffect(() => {
    setLogoSrc(loadStoredLogoDataUrl());
  }, []);

  useEffect(() => {
    const id = window.setInterval(() => setNowTick(Date.now()), 30_000);
    return () => window.clearInterval(id);
  }, []);

  useEffect(() => {
    const onChanged = (e: Event) => {
      const detail = (
        e as CustomEvent<{ enabled?: boolean; startHour?: number }>
      ).detail;
      if (typeof detail?.enabled === "boolean") setEnabled(detail.enabled);
      else setEnabled(loadRemindersEnabled());
      // Recompute queue when start hour / toggle changes.
      if (!previewLock.current) {
        setQueue(
          tenantsDueForCollection(
            allTenants.current,
            new Date(),
            undefined,
            paidCollectionIds.current,
          ),
        );
      }
      setNowTick(Date.now());
    };
    const onPreview = () => {
      const sample = allTenants.current.find((t) => t.isActive);
      if (!sample) return;
      previewLock.current = true;
      setSnoozeOpen(false);
      setQueue([sample]);
      chimedSlotKey.current = null;
    };
    window.addEventListener("habitare:reminders-changed", onChanged);
    window.addEventListener("habitare:preview-collection-tray", onPreview);
    return () => {
      window.removeEventListener("habitare:reminders-changed", onChanged);
      window.removeEventListener("habitare:preview-collection-tray", onPreview);
    };
  }, []);

  useEffect(() => {
    if (!token) {
      setQueue([]);
      allTenants.current = [];
      previewLock.current = false;
      setSnoozeOpen(false);
      return;
    }

    let cancelled = false;

    const refresh = () => {
      const period = getDefaultBillingPeriod();
      const receiptParams = new URLSearchParams({
        periodYear: String(period.year),
        periodMonth: String(period.month),
        type: "alquiler",
      });
      void Promise.all([
        apiRequest<{ items: TenantDto[] }>("/api/tenants", { token }),
        apiRequest<{ items: ReceiptRow[] }>(
          `/api/receipts?${receiptParams.toString()}`,
          { token },
        ),
      ]).then(([tenantsData, receiptsData]) => {
        if (cancelled) return;
        allTenants.current = tenantsData.items;
        paidCollectionIds.current = fullyPaidIdsFromReceipts(
          receiptsData.items,
        );
        if (previewLock.current) return;
        if (!loadRemindersEnabled()) {
          setQueue([]);
          setSnoozeOpen(false);
          return;
        }
        setQueue(
          tenantsDueForCollection(
            tenantsData.items,
            new Date(),
            undefined,
            paidCollectionIds.current,
          ),
        );
      });
    };

    refresh();
    const id = window.setInterval(refresh, 30_000);
    return () => {
      cancelled = true;
      window.clearInterval(id);
    };
  }, [token, enabled]);

  const current = queue[0] ?? null;

  useEffect(() => {
    if (!current) {
      chimedSlotKey.current = null;
      return;
    }
    const clock = new Date(nowTick);
    const slot = currentAutomaticSlot(clock);
    const key = `${current.id}:${slot.toISOString()}`;
    if (chimedSlotKey.current === key) return;
    chimedSlotKey.current = key;
    markReminderChimed(current.id, clock);
    playSoftChime(0.06);
  }, [current, nowTick]);

  const next = nextAutomaticSlot(new Date(nowTick));
  const nextLabel = current
    ? next
      ? `Próximo aviso automático · ${formatSlotLabel(next)}`
      : "Último aviso automático del día"
    : null;

  function openSnooze() {
    if (!current) return;
    setSnoozeOpen(true);
  }

  function cancelSnooze() {
    setSnoozeOpen(false);
  }

  function confirmSnooze(until: Date) {
    if (!current) return;
    previewLock.current = false;
    snoozeReminderUntil(current.id, until);
    setSnoozeOpen(false);
    setQueue((prev) => prev.filter((t) => t.id !== current.id));
  }

  function generateReceipt() {
    if (!current) return;
    const id = current.id;
    previewLock.current = false;
    setSnoozeOpen(false);
    markReminderDone(id);
    setQueue((prev) => prev.filter((t) => t.id !== id));
    navigate(`/recibo?tenantId=${encodeURIComponent(id)}`);
  }

  return {
    current,
    logoSrc,
    nextLabel,
    snoozeOpen,
    openSnooze,
    cancelSnooze,
    confirmSnooze,
    generateReceipt,
  };
}
