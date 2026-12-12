/** How often rent is charged for this tenant. */
export type RentRecurrence = "monthly" | "annual";

export type Tenant = {
  id: string;
  section: string;
  apartment: string;
  fullName: string;
  phone: string | null;
  email: string | null;
  rentAmount: number;
  paymentDay: number;
  /** monthly (default) or annual. */
  rentRecurrence: RentRecurrence;
  /** Calendar month (1–12) for annual charge; null when monthly. */
  billingMonth: number | null;
  /** ISO date (YYYY-MM-DD) when rent starts counting. */
  rentStartsOn: string | null;
  contractExpiresOn: string | null;
  isActive: boolean;
  /** ISO date (YYYY-MM-DD) from which receipts and counting stop. */
  inactiveFrom: string | null;
  createdAt: Date;
  updatedAt: Date;
};

export type CreateTenantInput = {
  section: string;
  apartment: string;
  fullName: string;
  phone?: string | null;
  email?: string | null;
  rentAmount: number;
  paymentDay: number;
  rentRecurrence?: RentRecurrence;
  billingMonth?: number | null;
  rentStartsOn?: string | null;
  contractExpiresOn?: string | null;
};

export type DeactivateTenantInput = {
  inactiveFrom: string;
};

export interface TenantRepository {
  list(): Promise<Tenant[]>;
  findById(id: string): Promise<Tenant | null>;
  findBySectionApartment(
    section: string,
    apartment: string,
  ): Promise<Tenant | null>;
  create(input: CreateTenantInput): Promise<Tenant>;
  update(id: string, input: Partial<CreateTenantInput>): Promise<Tenant | null>;
  deactivate(id: string, input: DeactivateTenantInput): Promise<Tenant | null>;
  reactivate(id: string): Promise<Tenant | null>;
}
