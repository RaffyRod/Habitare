import type { AppPath } from "./auth";

/**
 * Chat panel 15 usuarios + 5 QAs (+ visual light/dark).
 * Mirrors server/src/infrastructure/db/qaPersonas.ts seed.
 */
export type ChatPersona = {
  username: string;
  password: string;
  displayName: string;
  focus: string;
  canMora: boolean;
  canConfigPct: boolean;
  /** Screens this persona may open end-to-end. */
  paths: AppPath[];
};

/** Full admin surface (nav + account + profile). */
export const ADMIN_PATHS: AppPath[] = [
  "/dashboard",
  "/inquilinos",
  "/contratos",
  "/recibo",
  "/notificaciones",
  "/notificaciones/mora",
  "/historial",
  "/pagos",
  "/mantenimientos",
  "/ganancias",
  "/configuracion",
  "/acciones",
  "/personal",
  "/usuarios",
  "/perfil",
];

/** Paths used to assert ACL denials. */
export const ALL_APP_PATHS: AppPath[] = [...ADMIN_PATHS];

const op = (...paths: AppPath[]): AppPath[] => [
  "/dashboard",
  ...paths,
  "/perfil",
];

export const CHAT_USER_PERSONAS: ChatPersona[] = [
  {
    username: "mariel",
    password: "mariel123",
    displayName: "Mariel Moreta",
    focus: "Admin / dueña",
    canMora: true,
    canConfigPct: true,
    paths: ADMIN_PATHS,
  },
  {
    username: "elena",
    password: "elena123",
    displayName: "Elena Contable",
    focus: "Contabilidad",
    canMora: true,
    canConfigPct: true,
    paths: ADMIN_PATHS,
  },
  {
    username: "carlos",
    password: "carlos123",
    displayName: "Carlos Cobrador",
    focus: "Recibos / cobros",
    canMora: true,
    canConfigPct: false,
    paths: op("/recibo", "/pagos", "/notificaciones", "/notificaciones/mora"),
  },
  {
    username: "sofia",
    password: "sofia123",
    displayName: "Sofía Inquilinos",
    focus: "Inquilinos",
    canMora: false,
    canConfigPct: false,
    paths: op("/inquilinos", "/contratos"),
  },
  {
    username: "diego",
    password: "diego123",
    displayName: "Diego Inversión",
    focus: "Inversión",
    canMora: false,
    canConfigPct: false,
    paths: op("/mantenimientos"),
  },
  {
    username: "laura",
    password: "laura123",
    displayName: "Laura Pagos",
    focus: "Solo Pagos",
    canMora: false,
    canConfigPct: false,
    paths: op("/pagos"),
  },
  {
    username: "andres",
    password: "andres123",
    displayName: "Andrés Notificaciones",
    focus: "Notificaciones + mora",
    canMora: true,
    canConfigPct: false,
    paths: op("/notificaciones", "/notificaciones/mora", "/historial"),
  },
  {
    username: "patricia",
    password: "patricia123",
    displayName: "Patricia Contratos",
    focus: "Contratos",
    canMora: false,
    canConfigPct: false,
    paths: op("/contratos", "/inquilinos"),
  },
  {
    username: "miguel",
    password: "miguel123",
    displayName: "Miguel Config",
    focus: "Config / backup",
    canMora: true,
    canConfigPct: true,
    paths: ADMIN_PATHS,
  },
  {
    username: "rosa",
    password: "rosa123",
    displayName: "Rosa Historial",
    focus: "Historial",
    canMora: true,
    canConfigPct: false,
    paths: op("/historial", "/notificaciones", "/notificaciones/mora"),
  },
  {
    username: "tomas",
    password: "tomas123",
    displayName: "Tomás Móvil",
    focus: "Móvil",
    canMora: true,
    canConfigPct: false,
    paths: op(
      "/inquilinos",
      "/contratos",
      "/recibo",
      "/notificaciones",
      "/notificaciones/mora",
      "/historial",
    ),
  },
  {
    username: "helen",
    password: "helen123",
    displayName: "Helen English",
    focus: "UI English",
    canMora: true,
    canConfigPct: true,
    paths: ADMIN_PATHS,
  },
  {
    username: "javier",
    password: "javier123",
    displayName: "Javier Filtros",
    focus: "Filtros Contabilidad",
    canMora: true,
    canConfigPct: true,
    paths: ADMIN_PATHS,
  },
  {
    username: "carmen",
    password: "carmen123",
    displayName: "Carmen Año",
    focus: "Alcance año",
    canMora: true,
    canConfigPct: true,
    paths: ADMIN_PATHS,
  },
  {
    username: "luis",
    password: "luis123",
    displayName: "Luis Bajas",
    focus: "Bajas / anular",
    canMora: true,
    canConfigPct: true,
    paths: ADMIN_PATHS,
  },
];

export const CHAT_QA_PERSONAS: ChatPersona[] = [
  {
    username: "qa_money",
    password: "qa_money123",
    displayName: "QA1 Strict-Money",
    focus: "Identidades $",
    canMora: true,
    canConfigPct: true,
    paths: ADMIN_PATHS,
  },
  {
    username: "qa_i18n",
    password: "qa_i18n123",
    displayName: "QA2 i18n-A11y",
    focus: "EN + móvil",
    canMora: true,
    canConfigPct: true,
    paths: ADMIN_PATHS,
  },
  {
    username: "qa_api",
    password: "qa_api123",
    displayName: "QA3 API-Edges",
    focus: "Schemas / ACL",
    canMora: true,
    canConfigPct: true,
    paths: ADMIN_PATHS,
  },
  {
    username: "qa_billing",
    password: "qa_billing123",
    displayName: "QA4 Billing",
    focus: "Periodos",
    canMora: true,
    canConfigPct: true,
    paths: ADMIN_PATHS,
  },
  {
    username: "qa_regress",
    password: "qa_regress123",
    displayName: "QA5 Regression",
    focus: "Regresión",
    canMora: true,
    canConfigPct: true,
    paths: ADMIN_PATHS,
  },
  {
    username: "qa_light",
    password: "qa_light123",
    displayName: "QA Visual Light",
    focus: "Contraste light",
    canMora: true,
    canConfigPct: true,
    paths: ADMIN_PATHS,
  },
  {
    username: "qa_dark",
    password: "qa_dark123",
    displayName: "QA Visual Dark",
    focus: "Contraste dark",
    canMora: true,
    canConfigPct: true,
    paths: ADMIN_PATHS,
  },
];

/** C1–C5 senior accountants · Contabilidad. */
export const CHAT_CONTADOR_PERSONAS: ChatPersona[] = [
  {
    username: "cont_balanza",
    password: "cont_balanza123",
    displayName: "Nora Balanza",
    focus: "Balanza Contabilidad",
    canMora: true,
    canConfigPct: true,
    paths: ADMIN_PATHS,
  },
  {
    username: "cont_renta",
    password: "cont_renta123",
    displayName: "Héctor Esperada",
    focus: "Renta esperada / pending",
    canMora: true,
    canConfigPct: true,
    paths: ADMIN_PATHS,
  },
  {
    username: "cont_egresos",
    password: "cont_egresos123",
    displayName: "Irene Egresos",
    focus: "Egresos / nómina",
    canMora: true,
    canConfigPct: true,
    paths: ADMIN_PATHS,
  },
  {
    username: "cont_tendencia",
    password: "cont_tendencia123",
    displayName: "Óscar Tendencia",
    focus: "Año / chart / ranks",
    canMora: true,
    canConfigPct: true,
    paths: ADMIN_PATHS,
  },
  {
    username: "cont_cruce",
    password: "cont_cruce123",
    displayName: "Paula Cruce",
    focus: "Cruce módulos $",
    canMora: true,
    canConfigPct: true,
    paths: ADMIN_PATHS,
  },
];

export const ALL_CHAT_PERSONAS: ChatPersona[] = [
  ...CHAT_USER_PERSONAS,
  ...CHAT_QA_PERSONAS,
  ...CHAT_CONTADOR_PERSONAS,
];

/** Visible landmark proving the screen mounted (ES|EN). */
export const PATH_LANDMARK: Record<AppPath, RegExp> = {
  "/dashboard": /Tablero|Dashboard|Hola,|Hello,/i,
  "/inquilinos": /Inquilinos|Tenants/i,
  "/contratos": /Contratos|Contracts/i,
  "/recibo": /Generar recibo|Generate receipt|Recibo|Receipt/i,
  "/notificaciones": /Notificaciones|Notifications/i,
  "/notificaciones/mora": /Cola de mora|Late-fee queue/i,
  "/historial": /Historial|History/i,
  "/pagos": /Pagos|Payments|Historial de pagos/i,
  "/mantenimientos": /Inversión|Investment|Mantenimiento|Maintenance/i,
  "/ganancias": /Contabilidad|Accounting|Ganancias|Earnings/i,
  "/configuracion": /Configuración|Settings|Configuration/i,
  "/acciones": /Historial de acciones|Action history|Acciones|Audit/i,
  "/personal": /Manejo de empleados|Employee management|Personal|Staff/i,
  "/usuarios": /Usuarios|Users/i,
  "/perfil": /Perfil|Profile|Mi perfil|My profile/i,
};
