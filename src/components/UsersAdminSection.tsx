import { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { StatusPill } from "./StatusPill";
import { TablePagination } from "./TablePagination";
import {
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
import { paginateItems } from "../lib/tablePagination";
import {
  canManageUsers,
  isPrivilegedAdmin,
  type AuthUser,
  type UserRole,
} from "../lib/auth";
import type { MessageKey } from "../i18n/messages";
import {
  defaultPermissionsForRole,
  PERMISSION_CATALOG,
  type PermissionKey,
} from "../lib/permissions";

type ApiUser = {
  id: string;
  username: string;
  displayName: string;
  email: string | null;
  role: UserRole;
  isActive: boolean;
  permissions: PermissionKey[];
};

type WorkGroup = {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  memberUserIds: string[];
};

type Props = {
  token: string | null;
  currentUser: AuthUser | null;
};

/**
 * Admin-only panel: users, granular permissions, work groups.
 */
export function UsersAdminSection({ token, currentUser }: Props) {
  const { t } = useLocale();
  const toast = useToast();
  const allowed = canManageUsers(currentUser);
  const [users, setUsers] = useState<ApiUser[]>([]);
  const [groups, setGroups] = useState<WorkGroup[]>([]);
  const [usersPage, setUsersPage] = useState(1);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [showUserForm, setShowUserForm] = useState(false);
  const [showGroupForm, setShowGroupForm] = useState(false);
  const [editingPermsUser, setEditingPermsUser] = useState<ApiUser | null>(
    null,
  );
  const [draftPerms, setDraftPerms] = useState<PermissionKey[]>([]);

  const [newUser, setNewUser] = useState({
    username: "",
    displayName: "",
    email: "",
    role: "subadmin" as UserRole,
    password: "",
    permissions: defaultPermissionsForRole("subadmin"),
  });
  const [newGroup, setNewGroup] = useState({
    name: "",
    description: "",
  });
  const [assign, setAssign] = useState({ groupId: "", userId: "" });

  const { slice: pagedUsers, safePage: usersSafePage } = useMemo(
    () => paginateItems(users, usersPage),
    [users, usersPage],
  );

  const permGroups = useMemo(() => {
    const map = new Map<string, typeof PERMISSION_CATALOG>();
    for (const item of PERMISSION_CATALOG) {
      const list = map.get(item.group) ?? [];
      list.push(item);
      map.set(item.group, list);
    }
    return [...map.entries()];
  }, []);

  const load = useCallback(async () => {
    if (!token || !allowed) return;
    setError(null);
    const [usersRes, groupsRes] = await Promise.all([
      apiRequest<{ items: ApiUser[] }>("/api/users", { token }),
      apiRequest<{ items: WorkGroup[] }>("/api/work-groups", { token }),
    ]);
    setUsers(usersRes.items);
    setGroups(groupsRes.items);
  }, [token, allowed]);

  useEffect(() => {
    void load().catch((err: Error) =>
      setError(err.message || "No se pudo cargar usuarios"),
    );
  }, [load]);

  if (!allowed) {
    return (
      <Panel className="mt-4">
        <PanelHead title={t("users.title")} />
        <PanelBody>
          <p className="text-sm text-[var(--muted)]">
            {t("users.adminOnlyHint")}
          </p>
        </PanelBody>
      </Panel>
    );
  }

  function toggleDraft(key: PermissionKey) {
    setDraftPerms((prev) =>
      prev.includes(key) ? prev.filter((p) => p !== key) : [...prev, key],
    );
  }

  function toggleNewUserPerm(key: PermissionKey) {
    setNewUser((prev) => ({
      ...prev,
      permissions: prev.permissions.includes(key)
        ? prev.permissions.filter((p) => p !== key)
        : [...prev.permissions, key],
    }));
  }

  async function createUser() {
    if (!token) return;
    setBusy(true);
    setError(null);
    await apiRequest("/api/users", {
      method: "POST",
      token,
      body: {
        username: newUser.username,
        displayName: newUser.displayName,
        email: newUser.email || null,
        role: newUser.role,
        password: newUser.password,
        permissions: newUser.permissions,
      },
    });
    setNewUser({
      username: "",
      displayName: "",
      email: "",
      role: "subadmin",
      password: "",
      permissions: defaultPermissionsForRole("subadmin"),
    });
    setShowUserForm(false);
    toast.success(t("users.toastCreatedPerms"));
    await load();
    setBusy(false);
  }

  async function savePermissions() {
    if (!token || !editingPermsUser) return;
    setBusy(true);
    setError(null);
    await apiRequest(`/api/users/${editingPermsUser.id}/permissions`, {
      method: "PUT",
      token,
      body: { permissions: draftPerms },
    });
    toast.success(
      t("users.toastPermsUpdated", { user: editingPermsUser.username }),
    );
    setEditingPermsUser(null);
    await load();
    setBusy(false);
  }

  async function createGroup() {
    if (!token) return;
    setBusy(true);
    setError(null);
    await apiRequest("/api/work-groups", {
      method: "POST",
      token,
      body: {
        name: newGroup.name,
        description: newGroup.description || null,
      },
    });
    const createdName = newGroup.name;
    setNewGroup({ name: "", description: "" });
    setShowGroupForm(false);
    toast.success(t("users.toastGroupCreated", { name: createdName }));
    await load();
    setBusy(false);
  }

  async function assignMember() {
    if (!token || !assign.groupId || !assign.userId) return;
    setBusy(true);
    setError(null);
    await apiRequest(`/api/work-groups/${assign.groupId}/members`, {
      method: "POST",
      token,
      body: { userId: assign.userId },
    });
    setAssign({ groupId: "", userId: "" });
    toast.success(t("users.toastAssignedGroup"));
    await load();
    setBusy(false);
  }

  function PermissionChecklist({
    selected,
    onToggle,
    locked,
  }: {
    selected: PermissionKey[];
    onToggle: (key: PermissionKey) => void;
    locked?: boolean;
  }) {
    return (
      <div className="grid gap-3 sm:grid-cols-2">
        {permGroups.map(([group, items]) => (
          <div
            key={group}
            className="rounded-xl border border-[var(--line)] p-3"
          >
            <strong className="mb-2 block text-sm">{group}</strong>
            <ul className="grid gap-1.5">
              {items.map((item) => (
                <li key={item.key}>
                  <label className="flex cursor-pointer items-start gap-2 text-sm">
                    <input
                      type="checkbox"
                      className="mt-0.5"
                      checked={selected.includes(item.key) || Boolean(locked)}
                      disabled={locked || busy}
                      onChange={() => onToggle(item.key)}
                    />
                    <span>{item.label}</span>
                  </label>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    );
  }

  return (
    <>
      <Panel className="mt-4">
        <PanelHead
          title={t("users.title")}
          actions={
            <BtnPrimary
              type="button"
              onClick={() => {
                setShowUserForm((v) => !v);
                setEditingPermsUser(null);
              }}
            >
              {t("users.addUser")}
            </BtnPrimary>
          }
        />
        <PanelBody>
          <p className="mb-3 text-sm text-[var(--muted)]">
            {t("users.adminPanelHint")}
          </p>
          {error ? (
            <p className="mb-3 text-sm font-semibold text-red-700">{error}</p>
          ) : null}

          {showUserForm ? (
            <form
              className="mb-4 grid gap-3 rounded-xl border border-[var(--line)] p-3"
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
                <Field label={t("common.name")} htmlFor="nu-name">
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
                <Field label={t("common.username")} htmlFor="nu-user">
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
                <Field label={t("common.email")} htmlFor="nu-email">
                  <input
                    id="nu-email"
                    type="email"
                    className={inputClassName()}
                    value={newUser.email}
                    onChange={(e) =>
                      setNewUser((p) => ({ ...p, email: e.target.value }))
                    }
                  />
                </Field>
                <Field label={t("users.fieldBaseRole")} htmlFor="nu-role">
                  <select
                    id="nu-role"
                    className={selectClassName()}
                    value={newUser.role}
                    onChange={(e) => {
                      const role = e.target.value as UserRole;
                      setNewUser((p) => ({
                        ...p,
                        role,
                        permissions: defaultPermissionsForRole(role),
                      }));
                    }}
                  >
                    <option value="subadmin">{t("roles.subadmin")}</option>
                    <option value="operator">{t("roles.operator")}</option>
                    <option value="admin">{t("roles.admin")}</option>
                  </select>
                </Field>
                <Field
                  label={t("users.fieldPassword")}
                  htmlFor="nu-pass"
                  className="sm:col-span-2"
                >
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
              <div>
                <p className="mb-2 font-brand text-base font-semibold">
                  {t("users.initialPerms")}
                </p>
                <PermissionChecklist
                  selected={newUser.permissions}
                  onToggle={toggleNewUserPerm}
                  locked={newUser.role === "admin"}
                />
              </div>
              <div className="flex gap-2">
                <BtnPrimary type="submit" disabled={busy}>
                  {t("users.saveUser")}
                </BtnPrimary>
                <BtnGhost type="button" onClick={() => setShowUserForm(false)}>
                  {t("common.cancel")}
                </BtnGhost>
              </div>
            </form>
          ) : null}

          {editingPermsUser ? (
            <div className="mb-4 rounded-xl border border-[var(--line)] p-3">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <strong>
                    {t("users.permsTitle", {
                      name: editingPermsUser.displayName,
                      user: editingPermsUser.username,
                    })}
                  </strong>
                  <p className="text-xs text-[var(--muted)]">
                    {t("users.permsPagesHint")}
                  </p>
                </div>
                <div className="flex gap-2">
                  <BtnPrimary
                    type="button"
                    disabled={busy || editingPermsUser.role === "admin"}
                    onClick={() => {
                      void savePermissions().catch((err: Error) => {
                        setError(err.message);
                        toast.error(err.message);
                        setBusy(false);
                      });
                    }}
                  >
                    {t("users.savePerms")}
                  </BtnPrimary>
                  <BtnGhost
                    type="button"
                    onClick={() => setEditingPermsUser(null)}
                  >
                    {t("users.closePanel")}
                  </BtnGhost>
                </div>
              </div>
              <PermissionChecklist
                selected={draftPerms}
                onToggle={toggleDraft}
                locked={editingPermsUser.role === "admin"}
              />
            </div>
          ) : null}

          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] text-sm">
              <thead className="text-left font-brand text-xs font-semibold uppercase tracking-wide text-[var(--ink)]">
                <tr>
                  <th className="px-2 py-2">{t("users.colName")}</th>
                  <th className="px-2 py-2">{t("users.colUser")}</th>
                  <th className="px-2 py-2 text-center">
                    {t("users.colRole")}
                  </th>
                  <th className="px-2 py-2">{t("users.colPermissions")}</th>
                  <th className="px-2 py-2 text-center">
                    {t("users.colStatus")}
                  </th>
                  <th className="px-2 py-2" />
                </tr>
              </thead>
              <tbody>
                {pagedUsers.map((u) => (
                  <tr key={u.id} className="border-t border-[var(--line)]">
                    <td className="px-2 py-2">{u.displayName}</td>
                    <td className="px-2 py-2">{u.username}</td>
                    <td className="px-2 py-2 text-center">
                      <StatusPill
                        tone={u.role === "admin" ? "info" : undefined}
                      >
                        {t(`roles.${u.role}` as MessageKey)}
                      </StatusPill>
                    </td>
                    <td className="px-2 py-2">
                      {isPrivilegedAdmin(u.role)
                        ? t("users.permFullAccess")
                        : (u.permissions ?? []).length === 0
                          ? t("users.permNone")
                          : (u.permissions ?? []).includes("receipts.generate")
                            ? t("users.permCountWithReceipts", {
                                n: (u.permissions ?? []).length,
                              })
                            : t("users.permCountAssigned", {
                                n: (u.permissions ?? []).length,
                              })}
                    </td>
                    <td className="px-2 py-2 text-center">
                      <StatusPill tone={u.isActive ? "ok" : "warn"}>
                        {u.isActive
                          ? t("users.statusActive")
                          : t("users.statusSuspended")}
                      </StatusPill>
                    </td>
                    <td className="px-2 py-2 text-right">
                      <button
                        type="button"
                        className="rounded-lg border border-[var(--line)] px-3 py-1.5 text-xs font-bold"
                        onClick={() => {
                          setShowUserForm(false);
                          setEditingPermsUser(u);
                          setDraftPerms([...(u.permissions ?? [])]);
                        }}
                      >
                        {t("users.permissionsBtn")}
                      </button>
                    </td>
                  </tr>
                ))}
                {users.length === 0 ? (
                  <tr>
                    <td
                      colSpan={6}
                      className="px-2 py-4 text-center text-[var(--muted)]"
                    >
                      {t("users.empty")}
                    </td>
                  </tr>
                ) : null}
              </tbody>
            </table>
          </div>
          <TablePagination
            page={usersSafePage}
            totalItems={users.length}
            onPageChange={setUsersPage}
            testIdPrefix="users"
          />
        </PanelBody>
      </Panel>

      <Panel className="mt-4">
        <PanelHead
          title={t("users.groupsTitle")}
          actions={
            <BtnPrimary
              type="button"
              onClick={() => setShowGroupForm((v) => !v)}
            >
              {t("users.newGroup")}
            </BtnPrimary>
          }
        />
        <PanelBody>
          <p className="mb-3 text-sm text-[var(--muted)]">
            {t("users.groupHint")}
          </p>

          {showGroupForm ? (
            <form
              className="mb-4 grid gap-3 rounded-xl border border-[var(--line)] p-3 sm:grid-cols-2"
              onSubmit={(e) => {
                e.preventDefault();
                void createGroup().catch((err: Error) => {
                  setError(err.message);
                  toast.error(err.message);
                  setBusy(false);
                });
              }}
            >
              <Field label={t("common.name")} htmlFor="ng-name">
                <input
                  id="ng-name"
                  className={inputClassName()}
                  value={newGroup.name}
                  onChange={(e) =>
                    setNewGroup((p) => ({ ...p, name: e.target.value }))
                  }
                  placeholder="Mantenimiento"
                  required
                />
              </Field>
              <Field label={t("users.groupFieldDesc")} htmlFor="ng-desc">
                <input
                  id="ng-desc"
                  className={inputClassName()}
                  value={newGroup.description}
                  onChange={(e) =>
                    setNewGroup((p) => ({ ...p, description: e.target.value }))
                  }
                />
              </Field>
              <div className="flex gap-2 sm:col-span-2">
                <BtnPrimary type="submit" disabled={busy}>
                  {t("users.createGroup")}
                </BtnPrimary>
                <BtnGhost type="button" onClick={() => setShowGroupForm(false)}>
                  {t("common.cancel")}
                </BtnGhost>
              </div>
            </form>
          ) : null}

          <ul className="mb-4 grid gap-2">
            {groups.map((g) => (
              <li
                key={g.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--line)] px-3 py-2 text-sm"
              >
                <div>
                  <strong>{g.name}</strong>
                  <span className="ml-2 text-xs text-[var(--muted)]">
                    {g.slug} · {g.memberUserIds.length} miembro
                    {g.memberUserIds.length === 1 ? "" : "s"}
                  </span>
                </div>
              </li>
            ))}
          </ul>

          <div className="grid gap-3 rounded-xl border border-[var(--line)] p-3 sm:grid-cols-3">
            <Field label={t("users.groupFieldGroup")} htmlFor="as-group">
              <select
                id="as-group"
                className={selectClassName()}
                value={assign.groupId}
                onChange={(e) =>
                  setAssign((p) => ({ ...p, groupId: e.target.value }))
                }
              >
                <option value="">{t("common.selectPlaceholder")}</option>
                {groups.map((g) => (
                  <option key={g.id} value={g.id}>
                    {g.name}
                  </option>
                ))}
              </select>
            </Field>
            <Field label={t("common.username")} htmlFor="as-user">
              <select
                id="as-user"
                className={selectClassName()}
                value={assign.userId}
                onChange={(e) =>
                  setAssign((p) => ({ ...p, userId: e.target.value }))
                }
              >
                <option value="">{t("common.selectPlaceholder")}</option>
                {users
                  .filter((u) => u.role !== "admin")
                  .map((u) => (
                    <option key={u.id} value={u.id}>
                      {u.displayName} ({u.username})
                    </option>
                  ))}
              </select>
            </Field>
            <div className="flex items-end">
              <BtnPrimary
                type="button"
                disabled={busy || !assign.groupId || !assign.userId}
                onClick={() => {
                  void assignMember().catch((err: Error) => {
                    setError(err.message);
                    toast.error(err.message);
                    setBusy(false);
                  });
                }}
              >
                {t("users.assignToGroup")}
              </BtnPrimary>
            </div>
          </div>
        </PanelBody>
      </Panel>

      <Panel className="mt-4">
        <PanelHead title={t("audit.title")} />
        <PanelBody>
          <p className="mb-3 text-sm text-[var(--muted)]">
            {t("users.auditPanelHint")}
          </p>
          <Link
            to="/acciones"
            className="inline-flex rounded-xl border border-[var(--line)] px-4 py-2.5 text-sm font-bold hover:bg-black/5 dark:hover:bg-white/5"
          >
            {t("users.openAuditLog")}
          </Link>
        </PanelBody>
      </Panel>
    </>
  );
}
