export type Receipt = {
  id: string;
  number: string;
  tenantId: string;
  type: "alquiler" | "mantenimiento" | "servicios" | "otro" | "deposito";
  issueDate: string;
  periodYear: number;
  periodMonth: number;
  amount: number;
  status: "pagado" | "parcial" | "pendiente" | "anulado";
  filePath: string | null;
  isHistoric: boolean;
  details: Record<string, unknown> | null;
  createdByUserId: string | null;
  createdAt: Date;
};

export type CreateReceiptInput = {
  number: string;
  tenantId: string;
  type: Receipt["type"];
  issueDate: string;
  periodYear: number;
  periodMonth: number;
  amount: number;
  status: Receipt["status"];
  filePath?: string | null;
  isHistoric?: boolean;
  details?: Record<string, unknown> | null;
  createdByUserId?: string | null;
};

export type UpdateReceiptInput = {
  type: Receipt["type"];
  issueDate: string;
  periodYear: number;
  periodMonth: number;
  amount: number;
  status: Receipt["status"];
  isHistoric: boolean;
  details?: Record<string, unknown> | null;
};

export type ReceiptPeriod = {
  year: number;
  month: number;
};

export interface ReceiptRepository {
  countByTenantId(tenantId: string): Promise<number>;
  findById(id: string): Promise<Receipt | null>;
  findByNumber(number: string): Promise<Receipt | null>;
  findByTenantAndNumber(
    tenantId: string,
    number: string,
  ): Promise<Receipt | null>;
  findByTenantPeriod(
    tenantId: string,
    periodYear: number,
    periodMonth: number,
    type: Receipt["type"],
  ): Promise<Receipt | null>;
  create(input: CreateReceiptInput): Promise<Receipt>;
  update(id: string, input: UpdateReceiptInput): Promise<Receipt | null>;
  list(): Promise<Receipt[]>;
  /** Distinct period year/month present in stored receipts (admin data). */
  listPeriods(): Promise<ReceiptPeriod[]>;
}
