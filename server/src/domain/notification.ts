export type Notification = {
  id: string;
  number: string;
  tenantId: string;
  kind: "aumento" | "desalojo";
  issueDate: string;
  periodYear: number;
  periodMonth: number;
  currentRentAmount: number | null;
  newRentAmount: number | null;
  percent: number | null;
  effectiveDate: string;
  contractDate: string | null;
  letterCity: string | null;
  status: "emitida" | "anulada";
  filePath: string | null;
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
  status: Notification["status"];
};

export interface NotificationRepository {
  findById(id: string): Promise<Notification | null>;
  findByNumber(number: string): Promise<Notification | null>;
  create(input: CreateNotificationInput): Promise<Notification>;
  update(
    id: string,
    input: UpdateNotificationInput,
  ): Promise<Notification | null>;
  list(): Promise<Notification[]>;
}
