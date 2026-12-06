export type NotificationKind = "aumento" | "desalojo";

export const NOTIFICATION_KIND_LABEL: Record<NotificationKind, string> = {
  aumento: "Aumento de alquiler",
  desalojo: "Petición de desalojo",
};

export const NOTIFICATION_KIND_FILE_SLUG: Record<NotificationKind, string> = {
  aumento: "aumento",
  desalojo: "desalojo",
};

export function isNotificationKind(value: string): value is NotificationKind {
  return value === "aumento" || value === "desalojo";
}
