export type MaintenanceScope = "apartment" | "area" | "tenant";
export type MaintenancePeriodKind = "week" | "month" | "year";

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
  createdByUserId: string | null;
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
  createdByUserId?: string | null;
};

export type ListMaintenanceFilter = {
  scope?: MaintenanceScope;
  tenantId?: string;
  periodYear?: number;
  periodMonth?: number;
  periodWeek?: number;
  periodKind?: MaintenancePeriodKind;
  limit?: number;
};

/** Port — maintenance reports and costs. */
export interface MaintenanceRepository {
  create(input: CreateMaintenanceReportInput): Promise<MaintenanceReport>;
  list(filter?: ListMaintenanceFilter): Promise<MaintenanceReport[]>;
  findById(id: string): Promise<MaintenanceReport | null>;
  delete(id: string): Promise<boolean>;
}
