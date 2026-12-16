import {
  NOTIFICATION_KIND_FILE_SLUG,
  type NotificationKind,
} from "./notificationTypes";
import { monthName, sanitizePathSegment, type PathLocale } from "./receiptPath";

/**
 * Documents\Habitare\Notificaciones\{Inquilino}\{tipo} - {Mes} {Año} - {id}.pdf
 * Tenant name lives only in the folder (not repeated in the file name).
 * Mes/Año = fecha de emisión de la carta. Id = filtro único (NTF-…).
 */
export type NotificationPathInput = {
  tenantName: string;
  kind: NotificationKind;
  /** 0–11 — month of letter issue / generation */
  monthIndex: number;
  year: number;
  /** Unique id for filtering, e.g. NTF-20261206-A3F9 */
  notificationId: string;
  /** Month names follow UI locale (default ES). */
  locale?: PathLocale;
};

/** File base: `{tipo} - {Mes} {Año} - {id}` (folder already identifies the tenant). */
export function buildNotificationFileBase(
  input: NotificationPathInput,
): string {
  const month = monthName(input.monthIndex, input.locale ?? "es");
  const slug = NOTIFICATION_KIND_FILE_SLUG[input.kind];
  const id = sanitizePathSegment(input.notificationId) || "NTF";
  return sanitizePathSegment(`${slug} - ${month} ${input.year} - ${id}`);
}

export function buildNotificationSavePath(input: NotificationPathInput): {
  root: string;
  notificationsRoot: string;
  tenantFolder: string;
  fileBase: string;
  fileName: string;
  fullPath: string;
} {
  const tenantFolder = sanitizePathSegment(input.tenantName) || "Inquilino";
  const fileBase = buildNotificationFileBase(input);
  const fileName = `${fileBase}.pdf`;
  const root = "Mis Documentos\\Habitare";
  const notificationsRoot = "Notificaciones";
  const fullPath = `${root}\\${notificationsRoot}\\${tenantFolder}\\${fileName}`;
  return {
    root,
    notificationsRoot,
    tenantFolder,
    fileBase,
    fileName,
    fullPath,
  };
}
