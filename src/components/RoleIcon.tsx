import type { UserRole } from "../lib/auth";
import { useLocale } from "../context/LocaleContext";
import type { MessageKey } from "../i18n/messages";

const toneClass: Record<UserRole, string> = {
  super_admin: "text-[var(--gold-500)]",
  admin: "text-[var(--gold-500)]",
  subadmin: "text-[#8fd0b2]",
  operator: "text-[#b7c4bd]",
};

/**
 * Role mark next to the display name (proposal 9 · semántica fuerte):
 * super/admin = shield, subadmin = key, operator = grid.
 */
export function RoleIcon({
  role,
  className = "",
}: {
  role: UserRole;
  className?: string;
}) {
  const { t } = useLocale();
  const label = t(`roles.${role}` as MessageKey);
  return (
    <span
      className={`inline-flex shrink-0 ${toneClass[role]} ${className}`}
      title={label}
      aria-label={label}
    >
      {role === "super_admin" || role === "admin" ? (
        <svg
          viewBox="0 0 24 24"
          width="16"
          height="16"
          fill="currentColor"
          aria-hidden
        >
          <path d="M12 2l8 3v7c0 5-3.5 9.5-8 11-4.5-1.5-8-6-8-11V5l8-3zm0 2.1L6 6.2v5.8c0 3.8 2.5 7.2 6 8.6 3.5-1.4 6-4.8 6-8.6V6.2L12 4.1zm-1 4.4h2v3.5l2.5 1.5-.9 1.5L11 13V8.5z" />
        </svg>
      ) : null}
      {role === "subadmin" ? (
        <svg
          viewBox="0 0 24 24"
          width="16"
          height="16"
          fill="currentColor"
          aria-hidden
        >
          <path d="M7 14a5 5 0 1 1 4.9-6H20v3h-2v2h-2v2h-4.1A5 5 0 0 1 7 14zm0-2a3 3 0 1 0-3-3 3 3 0 0 0 3 3z" />
        </svg>
      ) : null}
      {role === "operator" ? (
        <svg
          viewBox="0 0 24 24"
          width="16"
          height="16"
          fill="currentColor"
          aria-hidden
        >
          <path d="M4 4h7v7H4V4zm9 0h7v7h-7V4zM4 13h7v7H4v-7zm9 3h3v-3h2v3h3v2h-3v3h-2v-3h-3v-2z" />
        </svg>
      ) : null}
    </span>
  );
}
