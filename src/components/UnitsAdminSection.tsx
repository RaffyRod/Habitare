import { useCallback, useEffect, useState } from "react";
import { StatusPill } from "./StatusPill";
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
import { useToast } from "../context/ToastContext";
import { apiRequest } from "../lib/api";
import {
  canCreateData,
  canEditExistingData,
  type AuthUser,
} from "../lib/auth";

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
  const toast = useToast();
  const canCreate = canCreateData(currentUser);
  const canEdit = canEditExistingData(currentUser);
  const [items, setItems] = useState<UnitDto[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState<UnitDto | null>(null);
  const [form, setForm] = useState({
    section: "A",
    apartment: "",
    notes: "",
  });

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
    toast.success(`Unidad ${form.section}-${form.apartment} creada`);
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
    toast.success(`Unidad ${form.section}-${form.apartment} actualizada`);
    await load();
    setBusy(false);
  }

  return (
    <Panel className="mt-4">
      <PanelHead
        title="Apartamentos / unidades"
        meta={<StatusPill tone="info">{items.length} unidades</StatusPill>}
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
              + Unidad
            </BtnPrimary>
          ) : null
        }
      />
      <PanelBody>
        <p className="mb-3 text-sm text-[var(--muted)]">
          Inventario de aptos. Agregar: admin y subadmin. Editar existentes: solo
          admin.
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
            <Field label="Sección" htmlFor="u-sec">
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
            <Field label="Apartamento" htmlFor="u-apt">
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
            <Field label="Notas" htmlFor="u-notes">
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
                {editing ? "Guardar cambios" : "Agregar unidad"}
              </BtnPrimary>
              <BtnGhost
                type="button"
                onClick={() => {
                  setShowForm(false);
                  setEditing(null);
                }}
              >
                Cancelar
              </BtnGhost>
            </div>
          </form>
        ) : null}

        <div className="overflow-x-auto">
          <table className="w-full min-w-[520px] text-sm">
            <thead className="text-left text-xs uppercase tracking-wide text-[var(--muted)]">
              <tr>
                <th className="px-2 py-2">Sección</th>
                <th className="px-2 py-2">Apt</th>
                <th className="px-2 py-2">Notas</th>
                <th className="px-2 py-2 text-center">Estado</th>
                <th className="px-2 py-2" />
              </tr>
            </thead>
            <tbody>
              {items.map((u) => (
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
                      {u.isActive ? "Activa" : "Inactiva"}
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
                        Editar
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
                    Sin unidades registradas
                  </td>
                </tr>
              ) : null}
            </tbody>
          </table>
        </div>
      </PanelBody>
    </Panel>
  );
}
