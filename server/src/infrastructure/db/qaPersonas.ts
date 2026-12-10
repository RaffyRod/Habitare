import type { PermissionKey } from "../../domain/permissionCatalog.js";
import {
  defaultPermissionsForRole,
  expandPermissionsWithPageImplies,
} from "../../domain/permissionCatalog.js";
import type { UserRole } from "../../domain/user.js";

/**
 * Chat panel 15 usuarios + 5 QAs + visual light/dark + 5 contadores Contabilidad.
 * Passwords are seed-only — change in production.
 */
export type QaPersonaSeed = {
  username: string;
  displayName: string;
  password: string;
  role: UserRole;
  focus: string;
  /** When set, replaces role defaults (still expanded with page implies). */
  permissions?: PermissionKey[];
};

const opPages = (
  pages: PermissionKey[],
  extras: PermissionKey[] = [],
): PermissionKey[] =>
  expandPermissionsWithPageImplies([
    "pages.dashboard",
    ...pages,
    "receipts.view",
    "tenants.view",
    "units.view",
    ...extras,
  ]);

/** U1–U15 from the strict QA panel in this chat. */
export const CHAT_USER_PERSONAS: QaPersonaSeed[] = [
  {
    username: "mariel",
    displayName: "Mariel Moreta",
    password: "mariel123",
    role: "admin",
    focus: "Admin / dueña · Contabilidad, Cobrado, backup",
  },
  {
    username: "elena",
    displayName: "Elena Contable",
    password: "elena123",
    role: "admin",
    focus: "Contabilidad · cards vs tabla",
  },
  {
    username: "carlos",
    displayName: "Carlos Cobrador",
    password: "carlos123",
    role: "operator",
    focus: "Recibos / cobros diarios",
    permissions: opPages(
      ["pages.receipts_new", "pages.payments", "pages.notifications"],
      ["receipts.generate"],
    ),
  },
  {
    username: "sofia",
    displayName: "Sofía Inquilinos",
    password: "sofia123",
    role: "operator",
    focus: "Inquilinos",
    permissions: opPages(
      ["pages.tenants", "pages.contracts"],
      ["tenants.create"],
    ),
  },
  {
    username: "diego",
    displayName: "Diego Inversión",
    password: "diego123",
    role: "operator",
    focus: "Inversión / mantenimiento",
    permissions: opPages(
      ["pages.maintenance"],
      ["maintenance.view", "maintenance.create"],
    ),
  },
  {
    username: "laura",
    displayName: "Laura Pagos",
    password: "laura123",
    role: "operator",
    focus: "Solo Pagos",
    permissions: opPages(["pages.payments"]),
  },
  {
    username: "andres",
    displayName: "Andrés Notificaciones",
    password: "andres123",
    role: "operator",
    focus: "Notificaciones + Cola de mora",
    permissions: opPages(
      ["pages.notifications", "pages.receipts_history"],
      ["receipts.generate"],
    ),
  },
  {
    username: "patricia",
    displayName: "Patricia Contratos",
    password: "patricia123",
    role: "operator",
    focus: "Contratos",
    permissions: opPages(["pages.contracts", "pages.tenants"]),
  },
  {
    username: "miguel",
    displayName: "Miguel Config",
    password: "miguel123",
    role: "admin",
    focus: "Config / backup",
  },
  {
    username: "rosa",
    displayName: "Rosa Historial",
    password: "rosa123",
    role: "operator",
    focus: "Historial",
    permissions: opPages(["pages.receipts_history", "pages.notifications"]),
  },
  {
    username: "tomas",
    displayName: "Tomás Móvil",
    password: "tomas123",
    role: "operator",
    focus: "Móvil / nav a11y",
    permissions: defaultPermissionsForRole("operator"),
  },
  {
    username: "helen",
    displayName: "Helen English",
    password: "helen123",
    role: "admin",
    focus: "UI English / i18n",
  },
  {
    username: "javier",
    displayName: "Javier Filtros",
    password: "javier123",
    role: "admin",
    focus: "Filtros Contabilidad",
  },
  {
    username: "carmen",
    displayName: "Carmen Año",
    password: "carmen123",
    role: "admin",
    focus: "Alcance año / ranks",
  },
  {
    username: "luis",
    displayName: "Luis Bajas",
    password: "luis123",
    role: "admin",
    focus: "Bajas / anular recibos",
  },
];

/** QA1–QA5 from the strict panel + visual light/dark. */
export const CHAT_QA_PERSONAS: QaPersonaSeed[] = [
  {
    username: "qa_money",
    displayName: "QA1 Strict-Money",
    password: "qa_money123",
    role: "admin",
    focus: "Identidades $ · Cobrado/Falta/mora %",
  },
  {
    username: "qa_i18n",
    displayName: "QA2 i18n-A11y",
    password: "qa_i18n123",
    role: "admin",
    focus: "EN + móvil a11y",
  },
  {
    username: "qa_api",
    displayName: "QA3 API-Edges",
    password: "qa_api123",
    role: "admin",
    focus: "Schemas / parcial / ACL mora",
  },
  {
    username: "qa_billing",
    displayName: "QA4 Billing",
    password: "qa_billing123",
    role: "admin",
    focus: "next_month / periodos",
  },
  {
    username: "qa_regress",
    displayName: "QA5 Regression",
    password: "qa_regress123",
    role: "admin",
    focus: "Regresión post-fix",
  },
  {
    username: "qa_light",
    displayName: "QA Visual Light",
    password: "qa_light123",
    role: "admin",
    focus: "Contraste light / WCAG",
  },
  {
    username: "qa_dark",
    displayName: "QA Visual Dark",
    password: "qa_dark123",
    role: "admin",
    focus: "Contraste dark / WCAG",
  },
];

/** C1–C5 senior accountants · Contabilidad cuadre exacto. */
export const CHAT_CONTADOR_PERSONAS: QaPersonaSeed[] = [
  {
    username: "cont_balanza",
    displayName: "Nora Balanza",
    password: "cont_balanza123",
    role: "admin",
    focus: "Contabilidad · balanza hero/API/Σ filas",
  },
  {
    username: "cont_renta",
    displayName: "Héctor Esperada",
    password: "cont_renta123",
    role: "admin",
    focus: "Contabilidad · renta esperada / pending",
  },
  {
    username: "cont_egresos",
    displayName: "Irene Egresos",
    password: "cont_egresos123",
    role: "admin",
    focus: "Contabilidad · mant/legal/nómina",
  },
  {
    username: "cont_tendencia",
    displayName: "Óscar Tendencia",
    password: "cont_tendencia123",
    role: "admin",
    focus: "Contabilidad · año / chart / ranks",
  },
  {
    username: "cont_cruce",
    displayName: "Paula Cruce",
    password: "cont_cruce123",
    role: "admin",
    focus: "Contabilidad · cruce Tablero/Historial/mora",
  },
];

export const ALL_CHAT_PERSONAS: QaPersonaSeed[] = [
  ...CHAT_USER_PERSONAS,
  ...CHAT_QA_PERSONAS,
  ...CHAT_CONTADOR_PERSONAS,
];
