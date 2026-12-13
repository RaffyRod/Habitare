export type NotificationKind =
  "aumento" | "desalojo" | "mora" | "personalizada";

export type NotificationStatus =
  "emitida" | "anulada" | "cobrada" | "desestimada";

export type Notification = {
  id: string;
  number: string;
  tenantId: string;
  kind: NotificationKind;
  issueDate: string;
  periodYear: number;
  periodMonth: number;
  currentRentAmount: number | null;
  newRentAmount: number | null;
  percent: number | null;
  effectiveDate: string;
  contractDate: string | null;
  letterCity: string | null;
  subject: string | null;
  bodyText: string | null;
  chargeAmount: number | null;
  status: NotificationStatus;
  filePath: string | null;
  statusChangedByUserId: string | null;
  statusChangedByUsername: string | null;
  statusChangedAt: Date | null;
  statusReason: string | null;
  createdByUserId: string | null;
  createdAt: Date;
  updatedAt: Date;
};

export type CreateNotificationInput = {
  number: string;
  tenantId: string;
  kind: Notification["kind"];
  issueDate: string;
  periodYear: number;
  periodMonth: number;
  currentRentAmount?: number | null;
  newRentAmount?: number | null;
  percent?: number | null;
  effectiveDate: string;
  contractDate?: string | null;
  letterCity?: string | null;
  subject?: string | null;
  bodyText?: string | null;
  chargeAmount?: number | null;
  status?: Notification["status"];
  filePath?: string | null;
  createdByUserId?: string | null;
};

export type UpdateNotificationInput = {
  kind: Notification["kind"];
  issueDate: string;
  periodYear: number;
  periodMonth: number;
  currentRentAmount: number | null;
  newRentAmount: number | null;
  percent: number | null;
  effectiveDate: string;
  contractDate: string | null;
  letterCity: string | null;
  subject: string | null;
  bodyText: string | null;
  chargeAmount: number | null;
  status: Notification["status"];
  statusChangedByUserId?: string | null;
  statusChangedByUsername?: string | null;
  statusChangedAt?: Date | null;
  statusReason?: string | null;
};

export type UpdateNotificationStatusInput = {
  status: Notification["status"];
  /** Optimistic lock: row must still be in this status. */
  expectedStatus: Notification["status"];
  statusChangedByUserId: string | null;
  statusChangedByUsername: string | null;
  statusChangedAt: Date;
  /** Set on dismiss; cleared when returning to emitida. */
  statusReason: string | null;
};

export interface NotificationRepository {
  findById(id: string): Promise<Notification | null>;
  findByNumber(number: string): Promise<Notification | null>;
  findActiveByTenantKindPeriod(
    tenantId: string,
    kind: NotificationKind,
    periodYear: number,
    periodMonth: number,
  ): Promise<Notification | null>;
  create(input: CreateNotificationInput): Promise<Notification>;
  update(
    id: string,
    input: UpdateNotificationInput,
  ): Promise<Notification | null>;
  updateStatus(
    id: string,
    input: UpdateNotificationStatusInput,
  ): Promise<Notification | null>;
  list(): Promise<Notification[]>;
}
