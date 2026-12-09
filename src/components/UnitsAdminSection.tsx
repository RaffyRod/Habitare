import { useCallback, useEffect, useMemo, useState } from "react";
import { StatusPill } from "./StatusPill";
import { TablePagination } from "./TablePagination";
import {
  AptBadge,
  BtnGhost,
  BtnPrimary,
  Field,
  inputClassName,
  Modal,
  Panel,
  PanelBody,
  PanelHead,
  selectClassName,
} from "./ui";
import { useLocale } from "../context/LocaleContext";
import { useToast } from "../context/ToastContext";
import { apiRequest } from "../lib/api";
import {
  canCreateData,
  canEditExistingData,
  isPrivilegedAdmin,
  type AuthUser,
} from "../lib/auth";
import { paginateItems } from "../lib/tablePagination";

type UnitDto = {
  id: string;
  section: string;
  apartment: string;
  notes: string | null;
  isActive: boolean;
  occupiedBy: string | null;
};

type SortKey = "section" | "apt" | "notes" | "status";
type SortDir = "asc" | "desc";

type Props = {
  token: string | null;
  currentUser: AuthUser | null;
};

function isAvailableNote(notes: string | null): boolean {
  const n = (notes ?? "").trim().toLowerCase();
  return n === "" || n === "disponible" || n === "available";
}

/**
 * Inventory of apartments/units — create for admin/subadmin; edit/delete only admin.
 */
export function UnitsAdminSection({ token, currentUser }: Props) {
  const { t } = useLocale();
  const toast = useToast();
  const canCreate = canCreateData(currentUser);
  const canEdit = canEditExistingData(currentUser);
  const canDelete = isPrivilegedAdmin(currentUser?.role);
  const [items, setItems] = useState<UnitDto[]>([]);
  const [page, setPage] = useState(1);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState<UnitDto | null>(null);
  const [form, setForm] = useState({
    section: "A",
    apartment: "",
    notes: "",
  });
  const [sortKey, setSortKey] = useState<SortKey>("apt");
  const [sortDir, setSortDir] = useState<SortDir>("asc");
  const [deleteTarget, setDeleteTarget] = useState<UnitDto | null>(null);
  const [deletePassword, setDeletePassword] = useState("");
  const [deleteBusy, setDeleteBusy] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const sortedItems = useMemo(() => {
    const dir = sortDir === "asc" ? 1 : -1;
    return [...items].sort((a, b) => {
      let cmp = 0;
      if (sortKey === "section") {
        cmp = a.section.localeCompare(b.section, "es");
      } else if (sortKey === "notes") {
        cmp = (a.notes ?? "").localeCompare(b.notes ?? "", "es");
      } else if (sortKey === "status") {
        const rank = (u: UnitDto) => {
          if (!u.isActive) return 3;
          if (u.occupiedBy) return 2;
          if (isAvailableNote(u.notes)) return 0;
          return 1;
        };
        cmp = rank(a) - rank(b);
      } else {
        cmp = a.apartment.localeCompare(b.apartment, "es", { numeric: true });
      }
      return cmp * dir;
    });
  }, [items, sortKey, sortDir]);

  const { slice: pagedUnits, safePage } = useMemo(
    () => paginateItems(sortedItems, page),
    [sortedItems, page],
  );

  useEffect(() => {
    setPage(1);
  }, [sortKey, sortDir]);

  function toggleSort(key: SortKey) {
    if (sortKey === key) {
      setSortDir((d) => (d === "asc" ? "desc" : "asc"));
      return;
    }
    setSortKey(key);
    setSortDir("asc");
  }

  const load = useCallback(async () => {
    if (!token) return;
    const data = await apiRequest<{ items: UnitDto[] }>("/api/units", {
      token,
    });
    setItems(
      data.items.map((u) => ({
        ...u,
        occupiedBy: u.occupiedBy ?? null,
      })),
    );
  }, [token]);

  useEffect(() => {
    void load().catch((err: Error) => {
      setError(err.message);
      toast.error(err.message);
    });
  }, [load, toast]);

  if (!canCreate && !canEdit) return null;

  async function saveNew() {
    if (!token) return;
    setBusy(true);
    setError(null);
    await apiRequest("/api/units", {
      method: "POST",
      token,
      body: {
        section: form.section,
        apartment: form.apartment,
        notes: form.notes || null,
      },
    });
    setForm({ section: "A", apartment: "", notes: "" });
    setShowForm(false);
    toast.success(
      t("units.saveSuccess", { section: form.section, apt: form.apartment }),
    );
    await load();
    setBusy(false);
  }

  async function saveEdit() {
    if (!token || !editing) return;
    setBusy(true);
    setError(null);
    await apiRequest(`/api/units/${editing.id}`, {
      method: "PATCH",
      token,
      body: {
        section: form.section,
        apartment: form.apartment,
        notes: form.notes || null,
      },
    });
    setEditing(null);
    setShowForm(false);
    toast.success(
      t("units.updateSuccess", { section: form.section, apt: form.apartment }),
    );
    await load();
    setBusy(false);
  }

  async function markAvailable(u: UnitDto) {
    if (!token || u.occupiedBy) return;
    setBusy(true);
    setError(null);
    const availableNote = t("units.available");
    await apiRequest(`/api/units/${u.id}`, {
      method: "PATCH",
      token,
      body: {
        section: u.section,
        apartment: u.apartment,
        notes: availableNote,
      },
    });
    setItems((prev) =>
      prev.map((row) =>
        row.id === u.id ? { ...row, notes: availableNote } : row,
      ),
    );
    toast.success(
      t("units.markAvailableSuccess", {
        section: u.section,
        apt: u.apartment,
      }),
    );
    setBusy(false);
    await load();
  }

  function openDelete(u: UnitDto) {
    setDeleteTarget(u);
    setDeletePassword("");
    setDeleteError(null);
  }

  function closeDelete(force = false) {
    if (deleteBusy && !force) return;
    setDeleteTarget(null);
    setDeletePassword("");
    setDeleteError(null);
  }

  async function confirmDelete() {
    if (!token || !deleteTarget) return;
    if (!deletePassword.trim()) {
      setDeleteError(t("units.deletePasswordRequired"));
      return;
    }
    if (deleteTarget.occupiedBy) {
      setDeleteError(
        t("units.deleteOccupied", { name: deleteTarget.occupiedBy }),
      );
      return;
    }
    const targetId = deleteTarget.id;
    setDeleteBusy(true);
    setDeleteError(null);
    await apiRequest(`/api/units/${targetId}/delete`, {
      method: "POST",
      token,
      body: { adminPassword: deletePassword },
    });
    setItems((prev) => prev.filter((u) => u.id !== targetId));
    toast.success(
      t("units.deleteSuccess", {
        section: deleteTarget.section,
        apt: deleteTarget.apartment,
      }),
    );
    setDeleteBusy(false);
    closeDelete(true);
    await load();
  }

  return (
    <Panel className="mt-4">
      <PanelHead
        title={t("units.title")}
        meta={
          <StatusPill tone="info">
            {t("units.countMeta", { count: String(items.length) })}
          </StatusPill>
        }
        actions={
          canCreate ? (
            <BtnPrimary
              type="button"
              onClick={() => {
                setEditing(null);
                setForm({ section: "A", apartment: "", notes: "" });
                setShowForm((v) => !v);
              }}
            >
              {t("units.addButton")}
            </BtnPrimary>
          ) : null
        }
      />
      <PanelBody>
        <p className="mb-3 text-sm text-[var(--muted)]">
          {t("units.panelHint")}
        </p>
        {error ? (
          <p className="mb-3 text-sm font-semibold text-red-700 dark:text-red-300">
            {error}
          </p>
        ) : null}

        {showForm ? (
          <form
            className="mb-4 grid gap-3 rounded-xl border border-[var(--line)] bg-[var(--surface)] p-3 sm:grid-cols-3"
            onSubmit={(e) => {
              e.preventDefault();
              const run = editing ? saveEdit : saveNew;
              void run().catch((err: Error) => {
                setError(err.message);
                toast.error(err.message);
                setBusy(false);
              });
            }}
          >
            <Field label={t("units.fieldSection")} htmlFor="u-sec">
              <select
                id="u-sec"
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
            <Field label={t("units.fieldApartment")} htmlFor="u-apt">
              <input
                id="u-apt"
                className={inputClassName()}
                value={form.apartment}
                onChange={(e) =>
                  setForm((p) => ({ ...p, apartment: e.target.value }))
                }
                placeholder="5A"
                required
              />
            </Field>
            <Field label={t("units.fieldNotes")} htmlFor="u-notes">
              <input
                id="u-notes"
                className={inputClassName()}
                value={form.notes}
                onChange={(e) =>
                  setForm((p) => ({ ...p, notes: e.target.value }))
                }
              />
            </Field>
            <div className="flex gap-2 sm:col-span-3">
              <BtnPrimary type="submit" disabled={busy}>
                {editing ? t("common.save") : t("common.addUnit")}
              </BtnPrimary>
              <BtnGhost
                type="button"
                onClick={() => {
                  setShowForm(false);
                  setEditing(null);
                }}
              >
                {t("common.cancel")}
              </BtnGhost>
            </div>
          </form>
        ) : null}

        <div className="overflow-x-auto">
          <table className="w-full min-w-[520px] text-sm">
            <thead className="bg-black/[0.03] text-left font-brand text-xs font-semibold uppercase tracking-wide text-[var(--ink)] dark:bg-white/[0.04]">
              <tr>
                {(
                  [
                    ["section", t("units.fieldSection"), "left"],
                    ["apt", t("units.colApt"), "left"],
                    ["notes", t("units.colNotes"), "left"],
                    ["status", t("units.colStatus"), "center"],
                  ] as const
                ).map(([key, label, align]) => {
                  const active = sortKey === key;
                  return (
                    <th
                      key={key}
                      className={`px-2 py-2 ${align === "center" ? "text-center" : ""}`}
                    >
                      <button
                        type="button"
                        className={`inline-flex items-center gap-1.5 font-extrabold tracking-wide uppercase hover:text-[var(--ink)] ${
                          align === "center" ? "justify-center" : ""
                        }`}
                        aria-label={t("units.sortLabel", { label })}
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
                <th className="px-2 py-2 text-right">{t("common.actions")}</th>
              </tr>
            </thead>
            <tbody>
              {pagedUnits.map((u) => {
                const occupied = Boolean(u.occupiedBy);
                const available = !occupied && isAvailableNote(u.notes);
                const pendingRelease = !occupied && !available;
                const noteLabel = occupied
                  ? t("units.occupiedBy", { name: u.occupiedBy! })
                  : u.notes?.trim() || t("units.available");
                const statusTone = !u.isActive
                  ? "warn"
                  : occupied
                    ? "ok"
                    : available
                      ? "info"
                      : "warn";
                const statusLabel = !u.isActive
                  ? t("units.statusInactive")
                  : occupied
                    ? t("units.statusOccupied")
                    : available
                      ? t("units.statusAvailable")
                      : t("units.statusToRelease");
                return (
                  <tr key={u.id} className="border-t border-[var(--line)]">
                    <td className="px-2 py-2">{u.section}</td>
                    <td className="px-2 py-2">
                      <AptBadge>{u.apartment}</AptBadge>
                    </td>
                    <td className="px-2 py-2 text-[var(--muted)]">
                      {noteLabel}
                    </td>
                    <td className="px-2 py-2 text-center">
                      <StatusPill tone={statusTone}>{statusLabel}</StatusPill>
                    </td>
                    <td className="px-2 py-2 text-right whitespace-nowrap">
                      {canEdit ? (
                        <button
                          type="button"
                          className="btn-table mr-2 inline-flex"
                          onClick={() => {
                            setEditing(u);
                            setForm({
                              section: u.section,
                              apartment: u.apartment,
                              notes: u.notes ?? "",
                            });
                            setShowForm(true);
                          }}
                        >
                          {t("units.editUnit")}
                        </button>
                      ) : null}
                      {canEdit && pendingRelease ? (
                        <button
                          type="button"
                          disabled={busy}
                          className="btn-table mr-2 inline-flex"
                          onClick={() => {
                            void markAvailable(u).catch((err: Error) => {
                              setError(err.message);
                              toast.error(err.message);
                              setBusy(false);
                            });
                          }}
                        >
                          {t("units.markAvailable")}
                        </button>
                      ) : null}
                      {canDelete ? (
                        <button
                          type="button"
                          disabled={occupied}
                          title={
                            occupied
                              ? t("units.deleteOccupied", {
                                  name: u.occupiedBy!,
                                })
                              : undefined
                          }
                          className="rounded-lg border border-red-300 px-3 py-1.5 text-xs font-bold text-red-800 hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-45 dark:border-red-800 dark:text-red-200 dark:hover:bg-red-950/40"
                          onClick={() => openDelete(u)}
                        >
                          {t("units.deleteUnit")}
                        </button>
                      ) : null}
                    </td>
                  </tr>
                );
              })}
              {items.length === 0 ? (
                <tr>
                  <td
                    colSpan={5}
                    className="px-2 py-4 text-center text-[var(--muted)]"
                  >
                    {t("units.noUnits")}
                  </td>
                </tr>
              ) : null}
            </tbody>
          </table>
        </div>
        <TablePagination
          page={safePage}
          totalItems={items.length}
          onPageChange={setPage}
          testIdPrefix="units"
        />
      </PanelBody>

      <Modal
        open={Boolean(deleteTarget)}
        title={t("units.deleteTitle")}
        onClose={() => closeDelete()}
      >
        {deleteTarget ? (
          <div className="grid gap-3">
            <p className="m-0 text-[0.95rem] leading-relaxed text-[var(--ink)]">
              {t("units.deleteHint", {
                section: deleteTarget.section,
                apt: deleteTarget.apartment,
              })}
            </p>
            <div className="rounded-xl border border-[color-mix(in_srgb,#b91c1c_35%,var(--line))] bg-[color-mix(in_srgb,#fee2e2_55%,var(--surface))] px-3.5 py-3 dark:border-red-400/45 dark:bg-[color-mix(in_srgb,#7f1d1d_42%,var(--surface))]">
              <div className="mb-2 flex items-center justify-between gap-2">
                <strong className="text-sm text-[var(--ink)]">
                  {t("units.deletePasswordTitle")}
                </strong>
                <span className="inline-flex rounded-full bg-[#fecaca] px-2.5 py-0.5 text-[0.72rem] font-extrabold text-[#7f1d1d] dark:bg-[#fecaca] dark:text-[#450a0a]">
                  {t("units.deleteRequired")}
                </span>
              </div>
              <Field
                label={t("units.deletePasswordLabel")}
                htmlFor="unit-del-pass"
              >
                <input
                  id="unit-del-pass"
                  type="password"
                  autoComplete="current-password"
                  className={inputClassName()}
                  value={deletePassword}
                  onChange={(e) => setDeletePassword(e.target.value)}
                  required
                />
              </Field>
            </div>
            {deleteError ? (
              <p
                className="m-0 text-sm font-semibold text-red-700 dark:text-red-200"
                role="alert"
              >
                {deleteError}
              </p>
            ) : null}
            <div className="flex justify-end gap-2">
              <BtnGhost
                type="button"
                disabled={deleteBusy}
                onClick={() => closeDelete()}
              >
                {t("common.cancel")}
              </BtnGhost>
              <button
                type="button"
                disabled={deleteBusy || !deletePassword.trim()}
                className="rounded-xl bg-[#b91c1c] px-4 py-2.5 text-sm font-bold text-white enabled:hover:bg-[#991b1b] disabled:cursor-not-allowed disabled:bg-[color-mix(in_srgb,#b91c1c_38%,var(--surface))] disabled:text-[color-mix(in_srgb,#fff_70%,transparent)] disabled:opacity-100 dark:enabled:bg-red-600 dark:enabled:hover:bg-red-500"
                onClick={() => {
                  void confirmDelete().catch((err: Error) => {
                    setDeleteError(err.message);
                    toast.error(err.message);
                    setDeleteBusy(false);
                  });
                }}
              >
                {deleteBusy ? t("units.deleting") : t("units.deleteConfirm")}
              </button>
            </div>
          </div>
        ) : null}
      </Modal>
    </Panel>
  );
}
