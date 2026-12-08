import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { Link, Navigate } from "react-router-dom";
import { StatusPill } from "../components/StatusPill";
import { TablePagination } from "../components/TablePagination";
import {
  BtnGhost,
  BtnPrimary,
  Field,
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
import { paginateItems } from "../lib/tablePagination";
import {
  canManageUsers,
  isPrivilegedAdmin,
  isSuperAdmin,
  type AuthUser,
  type UserRole,
} from "../lib/auth";
import {
  ASSIGNABLE_PAGE_KEYS,
  defaultPermissionsForRole,
  pageKeysFrom,
  type PermissionKey,
} from "../lib/permissions";

type Translate = (
  key: MessageKey,
  vars?: Record<string, string | number>,
) => string;

function pageLabel(t: Translate, key: PermissionKey): string {
  const id = key.replace(/^pages\./, "");
  const shortKey = `nav.${id}Short` as MessageKey;
  const fullKey = `nav.${id}` as MessageKey;
  const shortKeys = new Set<string>([
    "nav.dashboardShort",
    "nav.tenantsShort",
    "nav.contractsShort",
    "nav.receipts_newShort",
    "nav.notificationsShort",
    "nav.receipts_historyShort",
    "nav.paymentsShort",
    "nav.maintenanceShort",
  ]);
  return t(shortKeys.has(shortKey) ? shortKey : fullKey);
}

function pagesCountLabel(
  t: Translate,
  role: string,
  permissions: readonly string[],
): string {
  if (role === "admin" || role === "super_admin") return t("common.all");
  const n = pageKeysFrom(permissions).length;
  if (n === 0) return t("users.pagesCountZero");
  if (n === 1) return t("users.pagesCountOne");
  return t("users.pagesCount", { n });
}

function pagesSummary(t: Translate, permissions: readonly string[]): string {
  const pages = pageKeysFrom(permissions);
  if (pages.length === 0) return t("users.pagesCountZero");
  return pages.map((key) => pageLabel(t, key)).join(" · ");
}

type ApiUser = {
  id: string;
  username: string;
  displayName: string;
  email: string | null;
  role: UserRole;
  isActive: boolean;
  permissions: PermissionKey[];
};

type SortKey = "name" | "user" | "role" | "pages" | "status";
type SortDir = "asc" | "desc";

const LOCKED_PAGE_KEYS: PermissionKey[] = ["pages.ganancias", "pages.config"];

const ROLE_PILL: Record<UserRole, string> = {
  super_admin: "bg-[#f5c542] text-[#5c3d00] ring-1 ring-[#e0a820]",
  admin: "bg-[#1f8a5b] text-white ring-1 ring-[#18724b]",
  subadmin: "bg-[#5b6b8c] text-white ring-1 ring-[#4a5874]",
  operator: "bg-[#2f9ecf] text-white ring-1 ring-[#2286b3]",
};

/**
 * Admin-only: create users and choose which menu pages they can open.
 */
export function UsuariosPage() {
  const { token, user } = useAuth();
  const { t } = useLocale();
  const toast = useToast();
  const allowed = canManageUsers(user);

  const [users, setUsers] = useState<ApiUser[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [sortKey, setSortKey] = useState<SortKey>("name");
  const [sortDir, setSortDir] = useState<SortDir>("asc");
  const [page, setPage] = useState(1);
  const [showCreate, setShowCreate] = useState(false);
  const [editing, setEditing] = useState<ApiUser | null>(null);
  const [draftPages, setDraftPages] = useState<PermissionKey[]>([]);
  const [newUser, setNewUser] = useState({
    username: "",
    displayName: "",
    role: "subadmin" as UserRole,
    password: "",
    pages: pageKeysFrom(defaultPermissionsForRole("subadmin")),
  });

  const load = useCallback(async () => {
    if (!token || !allowed) return;
    setError(null);
    const res = await apiRequest<{ items: ApiUser[] }>("/api/users", {
      token,
    });
    setUsers(res.items);
  }, [token, allowed]);

  useEffect(() => {
    void load().catch((err: Error) => {
      setError(err.message);
      toast.error(err.message);
    });
  }, [load, toast]);

  function toggleSort(key: SortKey) {
    if (sortKey === key) {
      setSortDir((d) => (d === "asc" ? "desc" : "asc"));
      return;
    }
    setSortKey(key);
    setSortDir("asc");
  }

  const sorted = useMemo(() => {
    const rows = [...users];
    const dir = sortDir === "asc" ? 1 : -1;
    rows.sort((a, b) => {
      let cmp = 0;
      if (sortKey === "name") {
        cmp = a.displayName.localeCompare(b.displayName, "es");
      } else if (sortKey === "user") {
        cmp = a.username.localeCompare(b.username, "es");
      } else if (sortKey === "role") {
        cmp = a.role.localeCompare(b.role, "es");
      } else if (sortKey === "pages") {
        const pa = isPrivilegedAdmin(a.role)
          ? 999
          : pageKeysFrom(a.permissions).length;
        const pb = isPrivilegedAdmin(b.role)
          ? 999
          : pageKeysFrom(b.permissions).length;
        cmp = pa - pb;
      } else {
        cmp = Number(b.isActive) - Number(a.isActive);
      }
      if (cmp !== 0) return cmp * dir;
      return a.username.localeCompare(b.username, "es");
    });
    return rows;
  }, [users, sortKey, sortDir]);

  useEffect(() => {
    setPage(1);
  }, [sortKey, sortDir]);

  const { slice: pagedUsers, safePage } = useMemo(
    () => paginateItems(sorted, page),
    [sorted, page],
  );

  function openEdit(u: ApiUser) {
    setShowCreate(false);
    setEditing(u);
    setDraftPages(pageKeysFrom(u.permissions));
  }

  function toggleDraft(key: PermissionKey) {
    setDraftPages((prev) =>
      prev.includes(key) ? prev.filter((p) => p !== key) : [...prev, key],
    );
  }

  function toggleNewPage(key: PermissionKey) {
    setNewUser((prev) => ({
      ...prev,
      pages: prev.pages.includes(key)
        ? prev.pages.filter((p) => p !== key)
        : [...prev.pages, key],
    }));
  }

  async function createUser() {
    if (!token) return;
    setBusy(true);
    setError(null);
    const permissions =
      newUser.role === "admin"
        ? defaultPermissionsForRole("admin")
        : newUser.pages;
    await apiRequest("/api/users", {
      method: "POST",
      token,
      body: {
        username: newUser.username,
        displayName: newUser.displayName,
        email: null,
        role: newUser.role,
        password: newUser.password,
        permissions,
      },
    });
    toast.success(t("users.created", { user: newUser.username }));
    setNewUser({
      username: "",
      displayName: "",
      role: "subadmin",
      password: "",
      pages: pageKeysFrom(defaultPermissionsForRole("subadmin")),
    });
    setShowCreate(false);
    await load();
    setBusy(false);
  }

  async function savePages() {
    if (!token || !editing) return;
    setBusy(true);
    setError(null);
    await apiRequest(`/api/users/${editing.id}/permissions`, {
      method: "PUT",
      token,
      body: { permissions: draftPages },
    });
    toast.success(t("users.pagesUpdated", { user: editing.username }));
    setEditing(null);
    await load();
    setBusy(false);
  }

  function canEditPages(u: ApiUser, actor: AuthUser | null): boolean {
    if (!actor) return false;
    if (isSuperAdmin(u.role)) return false;
    if (u.role === "admin") return isSuperAdmin(actor.role);
    return !isPrivilegedAdmin(u.role);
  }

  if (!allowed) {
    return <Navigate to="/dashboard" replace />;
  }

  return (
    <div>
      <PageHeader
        title={t("users.title")}
        description={t("users.description")}
      />

      {error ? (
        <p className="mb-3 text-sm font-semibold text-red-700 dark:text-red-300">
          {error}
        </p>
      ) : null}

      <Panel>
        <PanelHead
          title={t("users.panelTitle")}
          actions={
            <div className="flex flex-wrap gap-2">
              <Link
                to="/configuracion"
                className="inline-flex items-center rounded-xl border border-[var(--line)] px-4 py-2.5 text-sm font-bold hover:bg-black/5 dark:hover:bg-white/5"
              >
                {t("users.groups")}
              </Link>
              <BtnPrimary
                type="button"
                onClick={() => {
                  setEditing(null);
                  setShowCreate(true);
                }}
              >
                {t("users.new")}
              </BtnPrimary>
            </div>
          }
        />
        <PanelBody>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] text-sm">
              <thead>
                <tr className="bg-[#0f4a36] text-left text-xs tracking-wide text-[#f7efd9] uppercase dark:bg-[#0a3326]">
                  {(
                    [
                      ["name", t("users.colName")],
                      ["user", t("users.colUser")],
                      ["role", t("users.colRole")],
                      ["pages", t("users.colPages")],
                      ["status", t("users.colStatus")],
                    ] as const
                  ).map(([key, label]) => {
                    const active = sortKey === key;
                    return (
                      <th key={key} className="px-2.5 py-3">
                        <button
                          type="button"
                          className="inline-flex items-center gap-1.5 font-extrabold tracking-wide uppercase hover:text-white"
                          aria-label={t("users.sortLabel", { label })}
                          aria-pressed={active}
                          onClick={() => toggleSort(key)}
                        >
                          {label}
                          <span
                            aria-hidden
                            className={`text-[0.85rem] normal-case ${active ? "" : "opacity-40"}`}
                          >
                            {active ? (sortDir === "desc" ? "↓" : "↑") : "↕"}
                          </span>
                        </button>
                      </th>
                    );
                  })}
                  <th className="px-2.5 py-3" />
                </tr>
              </thead>
              <tbody>
                {pagedUsers.map((u) => {
                  const pagesLabel = pagesCountLabel(t, u.role, u.permissions);
                  const tip = isPrivilegedAdmin(u.role)
                    ? t("users.pagesAll")
                    : pagesSummary(t, u.permissions);
                  const editable = canEditPages(u, user);
                  return (
                    <tr
                      key={u.id}
                      className="border-t border-[var(--line)] odd:bg-[#f3faf6] dark:odd:bg-[#15241e]"
                    >
                      <td className="px-2.5 py-3">{u.displayName}</td>
                      <td className="px-2.5 py-3 font-extrabold text-[var(--green-800)] dark:text-[var(--ink)]">
                        {u.username}
                      </td>
                      <td className="px-2.5 py-3">
                        <span
                          className={`inline-flex rounded-full px-2.5 py-1 text-[0.68rem] font-extrabold tracking-wide uppercase ${ROLE_PILL[u.role]}`}
                        >
                          {t(`roles.${u.role}` as MessageKey)}
                        </span>
                      </td>
                      <td className="px-2.5 py-3">
                        <span
                          className="inline-flex cursor-help border-b border-dotted border-[var(--muted)] font-bold text-[var(--green-700)] dark:text-[#5ecf9a]"
                          title={tip}
                        >
                          {pagesLabel}
                        </span>
                      </td>
                      <td className="px-2.5 py-3">
                        <StatusPill tone={u.isActive ? "ok" : "warn"}>
                          {u.isActive
                            ? t("common.active")
                            : t("common.inactive")}
                        </StatusPill>
                      </td>
                      <td className="px-2.5 py-3 text-right whitespace-nowrap">
                        <button
                          type="button"
                          disabled={!editable || busy}
                          className={`inline-flex min-h-8 items-center rounded-[10px] px-2.5 text-xs font-extrabold ${
                            editable
                              ? "bg-[var(--green-700)] text-white"
                              : "cursor-not-allowed border border-[var(--line)] text-[var(--muted)] opacity-60"
                          }`}
                          onClick={() => openEdit(u)}
                        >
                          {t("users.pagesAction")}
                        </button>
                      </td>
                    </tr>
                  );
                })}
                {sorted.length === 0 ? (
                  <tr>
                    <td
                      colSpan={6}
                      className="px-2 py-8 text-center text-[var(--muted)]"
                    >
                      {t("users.empty")}
                    </td>
                  </tr>
                ) : null}
              </tbody>
            </table>
          </div>
          <TablePagination
            page={safePage}
            totalItems={sorted.length}
            onPageChange={setPage}
            testIdPrefix="usuarios"
          />
        </PanelBody>
      </Panel>

      {showCreate ? (
        <ModalShell
          title={t("users.createTitle")}
          subtitle={t("users.createSubtitle")}
          onClose={() => setShowCreate(false)}
          closeLabel={t("common.close")}
        >
          <form
            className="grid gap-3"
            onSubmit={(e) => {
              e.preventDefault();
              void createUser().catch((err: Error) => {
                setError(err.message);
                toast.error(err.message);
                setBusy(false);
              });
            }}
          >
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label={t("users.login")} htmlFor="nu-user">
                <input
                  id="nu-user"
                  className={inputClassName()}
                  value={newUser.username}
                  onChange={(e) =>
                    setNewUser((p) => ({ ...p, username: e.target.value }))
                  }
                  required
                />
              </Field>
              <Field label={t("users.fullName")} htmlFor="nu-name">
                <input
                  id="nu-name"
                  className={inputClassName()}
                  value={newUser.displayName}
                  onChange={(e) =>
                    setNewUser((p) => ({ ...p, displayName: e.target.value }))
                  }
                  required
                />
              </Field>
              <Field label={t("users.role")} htmlFor="nu-role">
                <select
                  id="nu-role"
                  className={selectClassName()}
                  value={newUser.role}
                  onChange={(e) => {
                    const role = e.target.value as UserRole;
                    setNewUser((p) => ({
                      ...p,
                      role,
                      pages: pageKeysFrom(defaultPermissionsForRole(role)),
                    }));
                  }}
                >
                  <option value="operator">{t("roles.operator")}</option>
                  <option value="subadmin">{t("roles.subadmin")}</option>
                  {isSuperAdmin(user?.role) ? (
                    <option value="admin">{t("roles.admin")}</option>
                  ) : null}
                </select>
              </Field>
              <Field label={t("users.tempPassword")} htmlFor="nu-pass">
                <input
                  id="nu-pass"
                  type="password"
                  className={inputClassName()}
                  value={newUser.password}
                  onChange={(e) =>
                    setNewUser((p) => ({ ...p, password: e.target.value }))
                  }
                  minLength={6}
                  required
                />
              </Field>
            </div>

            {!isPrivilegedAdmin(newUser.role) ? (
              <PagesChecklist
                selected={newUser.pages}
                onToggle={toggleNewPage}
                onAll={() =>
                  setNewUser((p) => ({
                    ...p,
                    pages: [...ASSIGNABLE_PAGE_KEYS],
                  }))
                }
                onNone={() =>
                  setNewUser((p) => ({ ...p, pages: ["pages.dashboard"] }))
                }
                onPreset={() =>
                  setNewUser((p) => ({
                    ...p,
                    pages: pageKeysFrom(defaultPermissionsForRole(p.role)),
                  }))
                }
              />
            ) : (
              <p className="text-sm font-semibold text-[var(--muted)]">
                {t("users.adminAllPages")}
              </p>
            )}

            <div className="flex flex-wrap justify-end gap-2 pt-2">
              <BtnGhost type="button" onClick={() => setShowCreate(false)}>
                {t("common.cancel")}
              </BtnGhost>
              <BtnPrimary type="submit" disabled={busy}>
                {t("users.createSubmit")}
              </BtnPrimary>
            </div>
          </form>
        </ModalShell>
      ) : null}

      {editing ? (
        <ModalShell
          title={t("users.editTitle", { user: editing.username })}
          subtitle={t("users.editSubtitle", { name: editing.displayName })}
          onClose={() => setEditing(null)}
          closeLabel={t("common.close")}
        >
          <PagesChecklist
            selected={draftPages}
            onToggle={toggleDraft}
            onAll={() => setDraftPages([...ASSIGNABLE_PAGE_KEYS])}
            onNone={() => setDraftPages(["pages.dashboard"])}
            onPreset={() =>
              setDraftPages(
                pageKeysFrom(defaultPermissionsForRole(editing.role)),
              )
            }
          />
          <div className="mt-4 flex flex-wrap justify-end gap-2">
            <BtnGhost type="button" onClick={() => setEditing(null)}>
              {t("common.cancel")}
            </BtnGhost>
            <BtnPrimary
              type="button"
              disabled={busy}
              onClick={() => {
                void savePages().catch((err: Error) => {
                  setError(err.message);
                  toast.error(err.message);
                  setBusy(false);
                });
              }}
            >
              {t("users.savePages")}
            </BtnPrimary>
          </div>
        </ModalShell>
      ) : null}
    </div>
  );
}

function ModalShell({
  title,
  subtitle,
  onClose,
  closeLabel,
  children,
}: {
  title: string;
  subtitle: string;
  onClose: () => void;
  closeLabel: string;
  children: ReactNode;
}) {
  return (
    <div
      className="fixed inset-0 z-40 grid place-items-center bg-[rgba(6,38,28,0.45)] p-4"
      role="dialog"
      aria-modal="true"
      aria-label={title}
    >
      <div className="max-h-[min(90vh,860px)] w-full max-w-xl overflow-auto rounded-[20px] border border-[var(--line)] bg-[var(--surface)] shadow-[0_28px_80px_rgba(6,38,28,0.28)]">
        <div className="sticky top-0 z-10 flex items-start justify-between gap-3 border-b border-[var(--line)] bg-[color-mix(in_srgb,var(--surface)_92%,white)] px-4 py-3 backdrop-blur-sm">
          <div>
            <h3 className="m-0 font-brand text-[1.45rem] font-semibold">
              {title}
            </h3>
            <p className="m-0 mt-1 text-sm font-semibold text-[var(--muted)]">
              {subtitle}
            </p>
          </div>
          <BtnGhost type="button" aria-label={closeLabel} onClick={onClose}>
            ✕
          </BtnGhost>
        </div>
        <div className="px-4 py-4">{children}</div>
      </div>
    </div>
  );
}

function PagesChecklist({
  selected,
  onToggle,
  onAll,
  onNone,
  onPreset,
}: {
  selected: PermissionKey[];
  onToggle: (key: PermissionKey) => void;
  onAll: () => void;
  onNone: () => void;
  onPreset: () => void;
}) {
  const { t } = useLocale();
  return (
    <div className="rounded-2xl border border-[var(--line)] bg-[color-mix(in_srgb,var(--green-100)_35%,white)] p-3 dark:bg-[color-mix(in_srgb,var(--green-800)_28%,#0d1512)]">
      <h4 className="m-0 font-brand text-[1.15rem] font-semibold">
        {t("users.pagesBoxTitle")}
      </h4>
      <p className="mb-3 mt-1 text-sm font-semibold text-[var(--muted)]">
        {t("users.pagesBoxHint")}
      </p>
      <div className="mb-3 flex flex-wrap gap-2">
        <BtnGhost type="button" onClick={onAll}>
          {t("users.pagesAllBtn")}
        </BtnGhost>
        <BtnGhost type="button" onClick={onNone}>
          {t("users.pagesDashboardOnly")}
        </BtnGhost>
        <BtnGhost type="button" onClick={onPreset}>
          {t("users.pagesByRole")}
        </BtnGhost>
      </div>
      <div className="grid gap-2 sm:grid-cols-2">
        {ASSIGNABLE_PAGE_KEYS.map((key) => {
          const on = selected.includes(key);
          return (
            <label
              key={key}
              className={`flex cursor-pointer items-start gap-2.5 rounded-xl border px-3 py-2.5 ${
                on
                  ? "border-[#1f8a5b] bg-[#e8f8f0] dark:bg-[color-mix(in_srgb,#1f8a5b_22%,#0d1512)]"
                  : "border-[var(--line)] bg-[var(--surface)]"
              }`}
            >
              <input
                type="checkbox"
                className="mt-1"
                checked={on}
                onChange={() => onToggle(key)}
              />
              <span>
                <strong className="block text-sm">{pageLabel(t, key)}</strong>
                <span className="block text-xs font-semibold text-[var(--muted)]">
                  {t("users.menuMain")}
                </span>
              </span>
            </label>
          );
        })}
        {LOCKED_PAGE_KEYS.map((key) => (
          <label
            key={key}
            className="flex cursor-not-allowed items-start gap-2.5 rounded-xl border border-[var(--line)] bg-[var(--surface)] px-3 py-2.5 opacity-55"
          >
            <input type="checkbox" className="mt-1" disabled checked={false} />
            <span>
              <strong className="block text-sm">{pageLabel(t, key)}</strong>
              <span className="block text-xs font-semibold text-[var(--muted)]">
                {t("users.notForRole")}
              </span>
            </span>
          </label>
        ))}
      </div>
    </div>
  );
}
