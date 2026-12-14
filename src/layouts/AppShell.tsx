import { useEffect, useId, useRef, useState } from "react";
import { Link, NavLink, Outlet } from "react-router-dom";
import { CollectionTrayCard } from "../components/CollectionTrayCard";
import { CollectionTraySnoozeSheet } from "../components/CollectionTraySnoozeSheet";
import { RoleIcon } from "../components/RoleIcon";
import { useAuth } from "../context/AuthContext";
import { useLocale } from "../context/LocaleContext";
import { useTheme } from "../context/ThemeContext";
import { canManageUsers, isPrivilegedAdmin, userHas } from "../lib/auth";
import type { MessageKey } from "../i18n/messages";
import {
  canAccessPage,
  visibleNavFor,
  type AppPageId,
} from "../lib/pageAccess";
import { useAutoLocalBackup } from "../lib/useAutoLocalBackup";
import { useCollectionReminders } from "../lib/useCollectionReminders";
import { AVATAR_CHANGED_EVENT, loadUserAvatar } from "../lib/userAvatar";
import appIconUrl from "../../assets/habitare-icon.svg";

/**
 * Nav B · Segmented control (elegida en mocks):
 * brand + admin arriba · menú segmentado debajo · admin nunca bajo el nav.
 * Items filtrados por páginas permitidas al usuario.
 */
function navLabelKey(id: AppPageId): MessageKey {
  return `nav.${id}` as MessageKey;
}

function navShortKey(id: AppPageId): MessageKey {
  return `nav.${id}Short` as MessageKey;
}

export function AppShell() {
  const { user, logout, token } = useAuth();
  const { theme } = useTheme();
  const { t } = useLocale();
  const nav = visibleNavFor(user);
  const menuId = useId();
  const menuRef = useRef<HTMLDivElement>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const [avatarUrl, setAvatarUrl] = useState<string | null>(() =>
    loadUserAvatar(user?.id),
  );

  useAutoLocalBackup(token, user);
  const collection = useCollectionReminders(token);

  const initials =
    user?.displayName
      .split(" ")
      .filter(Boolean)
      .slice(0, 2)
      .map((p) => p[0]?.toUpperCase() ?? "")
      .join("") || "U";

  useEffect(() => {
    setAvatarUrl(loadUserAvatar(user?.id));
    const onAvatar = (e: Event) => {
      const detail = (e as CustomEvent<{ userId: string }>).detail;
      if (!user?.id || detail?.userId !== user.id) return;
      setAvatarUrl(loadUserAvatar(user.id));
    };
    window.addEventListener(AVATAR_CHANGED_EVENT, onAvatar);
    return () => window.removeEventListener(AVATAR_CHANGED_EVENT, onAvatar);
  }, [user?.id, user?.displayName]);

  useEffect(() => {
    if (!menuOpen) return;
    const onDoc = (e: MouseEvent) => {
      if (!menuRef.current?.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setMenuOpen(false);
    };
    document.addEventListener("mousedown", onDoc);
    window.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDoc);
      window.removeEventListener("keydown", onKey);
    };
  }, [menuOpen]);

  return (
    <div className="app-shell flex min-h-screen flex-col">
      <header
        className="no-print shrink-0 px-4 pb-3 pt-4 text-[var(--cream-100)] md:px-6"
        style={{
          background: "linear-gradient(180deg, #06261c, #0b3d2e)",
        }}
      >
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4">
          <div className="flex min-w-0 items-center gap-3">
            <img
              src={appIconUrl}
              alt="Habitare"
              className="h-11 w-11 rounded-[22%] border border-[var(--gold-500)]/50 object-cover shadow-[0_4px_12px_rgba(0,0,0,0.25)]"
            />
            <div className="min-w-0">
              <strong className="block font-brand text-[1.55rem] font-semibold leading-tight tracking-wide">
                Habitare
              </strong>
              <span className="text-[0.72rem] uppercase tracking-[0.08em] opacity-75">
                Moreta Reyes
              </span>
            </div>
          </div>

          <div
            className="relative flex shrink-0 items-center gap-3"
            ref={menuRef}
          >
            <div className="hidden text-right sm:block">
              <strong className="inline-flex items-center justify-end gap-1.5 text-sm">
                {user?.displayName}
                {user ? <RoleIcon role={user.role} /> : null}
              </strong>
            </div>
            <button
              type="button"
              className="flex h-9 w-9 items-center justify-center overflow-hidden rounded-full border border-[var(--gold-500)] bg-[var(--gold-500)] text-sm font-bold text-[var(--green-900)] outline-none ring-offset-2 ring-offset-[#0b3d2e] focus-visible:ring-2 focus-visible:ring-[var(--gold-500)]"
              aria-haspopup="menu"
              aria-expanded={menuOpen}
              aria-controls={menuId}
              aria-label={
                user
                  ? `${t("common.account")} · ${t(`roles.${user.role}` as MessageKey)}`
                  : t("common.account")
              }
              title={
                user
                  ? `${t("common.account")} · ${t(`roles.${user.role}` as MessageKey)}`
                  : t("common.account")
              }
              onClick={() => setMenuOpen((v) => !v)}
            >
              {avatarUrl ? (
                <img
                  src={avatarUrl}
                  alt=""
                  className="h-full w-full object-cover"
                />
              ) : (
                initials
              )}
            </button>

            {menuOpen ? (
              <div
                id={menuId}
                role="menu"
                className="absolute right-0 top-[calc(100%+0.5rem)] z-40 min-w-[12.5rem] overflow-hidden rounded-xl border border-[var(--line)] bg-[var(--surface)] text-[var(--ink)] shadow-[0_16px_40px_rgba(6,38,28,0.28)]"
              >
                <div className="border-b border-[var(--line)] px-3 py-2.5 sm:hidden">
                  <strong className="inline-flex items-center gap-1.5 text-sm">
                    {user?.displayName}
                    {user ? <RoleIcon role={user.role} /> : null}
                  </strong>
                </div>
                <Link
                  role="menuitem"
                  to="/perfil"
                  className="block px-3 py-2.5 text-sm font-semibold hover:bg-black/[0.04] dark:hover:bg-white/[0.06]"
                  onClick={() => setMenuOpen(false)}
                >
                  {t("nav.profile")}
                </Link>
                {canAccessPage(user, "pages.ganancias") ? (
                  <Link
                    role="menuitem"
                    to="/ganancias"
                    className="block border-t border-[var(--line)] px-3 py-2.5 text-sm font-semibold hover:bg-black/[0.04] dark:hover:bg-white/[0.06]"
                    onClick={() => setMenuOpen(false)}
                  >
                    {t("nav.ganancias")}
                  </Link>
                ) : null}
                {userHas(user, "audit.view") ? (
                  <Link
                    role="menuitem"
                    to="/acciones"
                    className="block border-t border-[var(--line)] px-3 py-2.5 text-sm font-semibold hover:bg-black/[0.04] dark:hover:bg-white/[0.06]"
                    onClick={() => setMenuOpen(false)}
                  >
                    {t("nav.audit")}
                  </Link>
                ) : null}
                {canAccessPage(user, "pages.config") ? (
                  <Link
                    role="menuitem"
                    to="/configuracion"
                    className="block border-t border-[var(--line)] px-3 py-2.5 text-sm font-semibold hover:bg-black/[0.04] dark:hover:bg-white/[0.06]"
                    onClick={() => setMenuOpen(false)}
                  >
                    {t("nav.config")}
                  </Link>
                ) : null}
                {isPrivilegedAdmin(user?.role) ? (
                  <Link
                    role="menuitem"
                    to="/personal"
                    className="block border-t border-[var(--line)] px-3 py-2.5 text-sm font-semibold hover:bg-black/[0.04] dark:hover:bg-white/[0.06]"
                    onClick={() => setMenuOpen(false)}
                  >
                    {t("nav.personal")}
                  </Link>
                ) : null}
                {canManageUsers(user) ? (
                  <Link
                    role="menuitem"
                    to="/usuarios"
                    className="block border-t border-[var(--line)] px-3 py-2.5 text-sm font-semibold hover:bg-black/[0.04] dark:hover:bg-white/[0.06]"
                    onClick={() => setMenuOpen(false)}
                  >
                    {t("nav.users")}
                  </Link>
                ) : null}
                <button
                  type="button"
                  role="menuitem"
                  className="block w-full border-t border-[var(--line)] px-3 py-2.5 text-left text-sm font-semibold text-red-800 hover:bg-red-50 dark:text-red-300 dark:hover:bg-red-950/40"
                  onClick={() => {
                    setMenuOpen(false);
                    logout();
                  }}
                >
                  {t("nav.logout")}
                </button>
              </div>
            ) : null}
          </div>
        </div>

        <nav
          className="mx-auto mt-3 flex max-w-6xl flex-nowrap gap-1 overflow-x-auto rounded-[14px] p-1"
          style={{
            background:
              theme === "dark" ? "rgba(255,255,255,0.06)" : "rgba(0,0,0,0.22)",
          }}
          aria-label={t("nav.sections")}
        >
          {nav.map((item) => {
            const short = t(navShortKey(item.id));
            return (
              <NavLink
                key={item.to}
                to={item.to}
                title={t(navLabelKey(item.id))}
                aria-label={t(navLabelKey(item.id))}
                className={({ isActive }) =>
                  [
                    "flex min-h-11 min-w-0 flex-1 flex-col items-center justify-center gap-0.5 rounded-[10px] px-1 py-2 text-center text-[0.68rem] font-bold leading-tight transition sm:min-h-[58px]",
                    isActive
                      ? theme === "dark"
                        ? "bg-[#1f6b4d] text-[#f3faf6] shadow-[inset_0_0_0_1px_rgba(201,168,76,0.45)]"
                        : "bg-white text-[#0b3d2e]"
                      : "text-white/80 hover:bg-white/10 hover:text-white",
                  ].join(" ")
                }
              >
                <span className="text-base" aria-hidden>
                  {item.icon}
                </span>
                <span className="hidden max-w-full truncate px-0.5 leading-tight sm:block">
                  {short}
                </span>
              </NavLink>
            );
          })}
        </nav>

        <div className="mx-auto mt-2 max-w-6xl">
          <div className="inline-flex items-center gap-2 rounded-full bg-black/20 px-3 py-1 text-xs text-white/80">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
            {t("nav.backgroundOk")}
          </div>
        </div>
      </header>

      <main className="app-shell__main min-w-0 flex-1 p-5 md:p-8">
        <div className="app-shell__content mx-auto max-w-6xl">
          <Outlet />
        </div>
      </main>

      {collection.current ? (
        <CollectionTrayCard
          tenant={collection.current}
          logoSrc={collection.logoSrc}
          nextLabel={collection.nextLabel}
          onGenerateReceipt={collection.generateReceipt}
          onLater={collection.openSnooze}
        />
      ) : null}
      {collection.current && collection.snoozeOpen ? (
        <CollectionTraySnoozeSheet
          onConfirm={collection.confirmSnooze}
          onCancel={collection.cancelSnooze}
        />
      ) : null}
    </div>
  );
}
