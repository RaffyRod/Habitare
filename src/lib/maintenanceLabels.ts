export type MaintenanceStatus =
  | "todo"
  | "in_progress"
  | "done"
  | "archived";
export type MaintenanceCategory =
  | "plomeria"
  | "electricidad"
  | "pintura"
  | "limpieza"
  | "seguridad"
  | "estructura"
  | "general"
  | "otro";

export const STATUS_COLUMNS: {
  id: Exclude<MaintenanceStatus, "archived">;
  label: string;
}[] = [
  { id: "todo", label: "Por hacer" },
  { id: "in_progress", label: "En progreso" },
  { id: "done", label: "Finalizado" },
];

export const CATEGORY_OPTIONS: {
  id: MaintenanceCategory;
  label: string;
}[] = [
  { id: "plomeria", label: "Plomería" },
  { id: "electricidad", label: "Electricidad" },
  { id: "pintura", label: "Pintura" },
  { id: "limpieza", label: "Limpieza" },
  { id: "seguridad", label: "Seguridad" },
  { id: "estructura", label: "Estructura" },
  { id: "general", label: "General" },
  { id: "otro", label: "Otro" },
];

export function statusLabel(status: MaintenanceStatus): string {
  if (status === "archived") return "Archivado";
  return STATUS_COLUMNS.find((c) => c.id === status)?.label ?? status;
}

export function categoryLabel(category: MaintenanceCategory): string {
  return CATEGORY_OPTIONS.find((c) => c.id === category)?.label ?? category;
}
