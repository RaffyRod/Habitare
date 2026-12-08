import { useCallback, useEffect, useMemo, useState } from "react";
import { StatusPill } from "./StatusPill";
import { TablePagination } from "./TablePagination";
import {
  AptBadge,
  BtnGhost,
  BtnPrimary,
  Field,
  inputClassName,
  Panel,
  PanelBody,
  PanelHead,
  selectClassName,
} from "./ui";
import { useLocale } from "../context/LocaleContext";
import { useToast } from "../context/ToastContext";
import { apiRequest } from "../lib/api";
import { canCreateData, canEditExistingData, type AuthUser } from "../lib/auth";
import { paginateItems } from "../lib/tablePagination";

type UnitDto = {
  id: string;
  section: string;
  apartment: string;
  notes: string | null;
  isActive: boolean;
};

type Props = {
  token: string | null;
  currentUser: AuthUser | null;
};

/**
 * Inventory of apartments/units — create for admin/subadmin; edit only admin.
 */
export function UnitsAdminSection({ token, currentUser }: Props) {
  const { t } = useLocale();
  const toast = useToast();
  const canCreate = canCreateData(currentUser);
  const canEdit = canEditExistingData(currentUser);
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

  const { slice: pagedUnits, safePage } = useMemo(
    () => paginateItems(items, page),
    [items, page],
  );

  const load = useCallback(async () => {
    if (!token) return;
    const data = await apiRequest<{ items: UnitDto[] }>("/api/units", {
      token,
    });
    setItems(data.items);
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
          <p className="mb-3 text-sm font-semibold text-red-700">{error}</p>
        ) : null}

        {showForm ? (
          <form
            className="mb-4 grid gap-3 rounded-xl border border-[var(--line)] p-3 sm:grid-cols-3"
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
            <thead className="text-left text-xs uppercase tracking-wide text-[var(--muted)]">
              <tr>
                <th className="px-2 py-2">{t("units.fieldSection")}</th>
                <th className="px-2 py-2">{t("units.colApt")}</th>
                <th className="px-2 py-2">{t("units.colNotes")}</th>
                <th className="px-2 py-2 text-center">Estado</th>
                <th className="px-2 py-2" />
              </tr>
            </thead>
            <tbody>
              {pagedUnits.map((u) => (
                <tr key={u.id} className="border-t border-[var(--line)]">
                  <td className="px-2 py-2">{u.section}</td>
                  <td className="px-2 py-2">
                    <AptBadge>{u.apartment}</AptBadge>
                  </td>
                  <td className="px-2 py-2 text-[var(--muted)]">
                    {u.notes ?? "—"}
                  </td>
                  <td className="px-2 py-2 text-center">
                    <StatusPill tone={u.isActive ? "ok" : "warn"}>
                      {u.isActive
                        ? t("units.statusActive")
                        : t("units.statusInactive")}
                    </StatusPill>
                  </td>
                  <td className="px-2 py-2 text-right">
                    {canEdit ? (
                      <button
                        type="button"
                        className="rounded-lg border border-[var(--line)] px-3 py-1.5 text-xs font-bold"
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
                  </td>
                </tr>
              ))}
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
    </Panel>
  );
}
