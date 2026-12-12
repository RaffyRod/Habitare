import { NavLink } from "react-router-dom";
import { useLocale } from "../context/LocaleContext";

/**
 * Secondary segment under Notificaciones: letter generator vs mora queue.
 * Keeps Cola de mora off the primary app nav.
 */
export function NotificacionesSectionTabs() {
  const { t } = useLocale();

  return (
    <div
      className="mb-4 inline-flex h-[48px] max-w-full items-stretch gap-1 overflow-x-auto rounded-2xl border border-[var(--line)] p-1"
      style={{
        background: "color-mix(in srgb, var(--muted) 10%, transparent)",
      }}
      role="tablist"
      aria-label={t("pages.notifications.sectionTabsLabel")}
      data-testid="notificaciones-section-tabs"
    >
      <NavLink
        to="/notificaciones"
        end
        role="tab"
        className={({ isActive }) =>
          `inline-flex items-center rounded-xl px-4 text-[0.95rem] font-extrabold whitespace-nowrap ${
            isActive
              ? "bg-white text-[var(--green-800)] shadow-[0_8px_18px_rgba(6,38,28,0.14)] dark:bg-[var(--green-700)] dark:text-[var(--gold-100)]"
              : "bg-transparent text-[var(--muted)] dark:text-white/80"
          }`
        }
      >
        {t("pages.notifications.tabGenerate")}
      </NavLink>
      <NavLink
        to="/notificaciones/mora"
        role="tab"
        className={({ isActive }) =>
          `inline-flex items-center rounded-xl px-4 text-[0.95rem] font-extrabold whitespace-nowrap ${
            isActive
              ? "bg-white text-[var(--green-800)] shadow-[0_8px_18px_rgba(6,38,28,0.14)] dark:bg-[var(--green-700)] dark:text-[var(--gold-100)]"
              : "bg-transparent text-[var(--muted)] dark:text-white/80"
          }`
        }
      >
        {t("pages.notifications.tabMoraQueue")}
      </NavLink>
    </div>
  );
}
