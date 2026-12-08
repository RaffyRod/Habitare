export type MaintenanceScope =
  "apartment" | "area" | "tenant" | "infrastructure";
export type MaintenancePeriodKind = "week" | "month" | "year";
export type MaintenanceStatus = "todo" | "in_progress" | "done" | "archived";
export type MaintenanceCategory =
  | "plomeria"
  | "electricidad"
  | "pintura"
  | "limpieza"
  | "seguridad"
  | "estructura"
  | "general"
  | "otro";

export type MaintenanceReport = {
  id: string;
  title: string;
  description: string | null;
  cost: number;
  scope: MaintenanceScope;
  section: string | null;
  apartment: string | null;
  areaName: string | null;
  tenantId: string | null;
  periodKind: MaintenancePeriodKind;
  periodYear: number;
  periodMonth: number | null;
  periodWeek: number | null;
  performedOn: string;
  status: MaintenanceStatus;
  category: MaintenanceCategory;
  boardOrder: number;
  createdByUserId: string | null;
  createdByUsername: string | null;
  createdAt: Date;
  updatedAt: Date;
};

export type CreateMaintenanceReportInput = {
  title: string;
  description?: string | null;
  cost: number;
  scope: MaintenanceScope;
  section?: string | null;
  apartment?: string | null;
  areaName?: string | null;
  tenantId?: string | null;
  periodKind: MaintenancePeriodKind;
  periodYear: number;
  periodMonth?: number | null;
  periodWeek?: number | null;
  performedOn: string;
  status?: MaintenanceStatus;
  category?: MaintenanceCategory;
  boardOrder?: number;
  createdByUserId?: string | null;
};

export type UpdateMaintenanceReportInput = {
  status?: MaintenanceStatus;
  category?: MaintenanceCategory;
  boardOrder?: number;
  title?: string;
  description?: string | null;
  cost?: number;
};

export type ListMaintenanceFilter = {
  scope?: MaintenanceScope;
  tenantId?: string;
  periodYear?: number;
  periodMonth?: number;
  periodWeek?: number;
  periodKind?: MaintenancePeriodKind;
  status?: MaintenanceStatus;
  category?: MaintenanceCategory;
  limit?: number;
};

export type MaintenanceIssueEventType =
  "created" | "status_changed" | "category_changed" | "updated" | "note";

export type MaintenanceIssueEvent = {
  id: string;
  maintenanceId: string;
  eventType: MaintenanceIssueEventType;
  summary: string;
  fromValue: string | null;
  toValue: string | null;
  actorUserId: string | null;
  actorUsername: string | null;
  createdAt: Date;
};

export type CreateMaintenanceIssueEventInput = {
  maintenanceId: string;
  eventType: MaintenanceIssueEventType;
  summary: string;
  fromValue?: string | null;
  toValue?: string | null;
  actorUserId?: string | null;
  actorUsername?: string | null;
};

/** Port — maintenance reports and costs. */
export interface MaintenanceRepository {
  create(input: CreateMaintenanceReportInput): Promise<MaintenanceReport>;
  list(filter?: ListMaintenanceFilter): Promise<MaintenanceReport[]>;
  findById(id: string): Promise<MaintenanceReport | null>;
  update(
    id: string,
    input: UpdateMaintenanceReportInput,
  ): Promise<MaintenanceReport | null>;
  delete(id: string): Promise<boolean>;
  addEvent(
    input: CreateMaintenanceIssueEventInput,
  ): Promise<MaintenanceIssueEvent>;
  listEvents(maintenanceId: string): Promise<MaintenanceIssueEvent[]>;
}
