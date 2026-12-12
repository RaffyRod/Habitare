export type NotificationKind =
  "aumento" | "desalojo" | "mora" | "personalizada";

export type NotificationStatus =
  "emitida" | "anulada" | "cobrada" | "desestimada";

export const NOTIFICATION_KIND_LABEL: Record<NotificationKind, string> = {
  aumento: "Aumento de alquiler",
  desalojo: "Petición de desalojo",
  mora: "Atraso de pago (mora)",
  personalizada: "Personalizada",
};

export const NOTIFICATION_KIND_FILE_SLUG: Record<NotificationKind, string> = {
  aumento: "aumento",
  desalojo: "desalojo",
  mora: "mora",
  personalizada: "personalizada",
};

export const MORA_STATUS_LABEL: Record<
  Extract<NotificationStatus, "emitida" | "cobrada" | "desestimada">,
  string
> = {
  emitida: "Emitida",
  cobrada: "Cobrada",
  desestimada: "Desestimada",
};

export function isNotificationKind(value: string): value is NotificationKind {
  return (
    value === "aumento" ||
    value === "desalojo" ||
    value === "mora" ||
    value === "personalizada"
  );
}

/**
 * Unique filterable id, e.g. NTF-20261206-A3F9.
 */
export function createNotificationId(now = new Date()): string {
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  const bytes = new Uint8Array(2);
  crypto.getRandomValues(bytes);
  const rand = Array.from(bytes, (b) => b.toString(16).padStart(2, "0"))
    .join("")
    .toUpperCase();
  return `NTF-${y}${m}${d}-${rand}`;
}
