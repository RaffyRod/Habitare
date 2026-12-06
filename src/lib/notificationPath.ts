import {
  NOTIFICATION_KIND_FILE_SLUG,
  type NotificationKind,
} from "./notificationTypes";
import { monthNameEs, sanitizePathSegment } from "./receiptPath";

/**
 * Documents\Habitare\Notificaciones\{Inquilino}\{Inquilino} - {tipo} - {Mes} {Año}.pdf
 * Mes/Año = fecha de emisión de la carta.
 */
export type NotificationPathInput = {
  tenantName: string;
  kind: NotificationKind;
  /** 0–11 — month of letter issue / generation */
  monthIndex: number;
  year: number;
};

/** File base: `{Inquilino} - {tipo} - {Mes} {Año}` */
export function buildNotificationFileBase(input: NotificationPathInput): string {
  const name = sanitizePathSegment(input.tenantName) || "Inquilino";
  const month = monthNameEs(input.monthIndex);
  const slug = NOTIFICATION_KIND_FILE_SLUG[input.kind];
  return sanitizePathSegment(`${name} - ${slug} - ${month} ${input.year}`);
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
