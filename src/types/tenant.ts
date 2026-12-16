import type { RentRecurrence } from "../lib/rentRecurrence";

export type TenantDto = {
  id: string;
  section: string;
  apartment: string;
  fullName: string;
  phone: string | null;
  email: string | null;
  rentAmount: number;
  paymentDay: number;
  rentRecurrence: RentRecurrence;
  billingMonth: number | null;
  rentStartsOn: string | null;
  /** Latest rent-rate effectiveFrom (or occupancy). Next adjust must be after this. */
  latestRentEffectiveFrom?: string | null;
  contractExpiresOn: string | null;
  isActive: boolean;
  inactiveFrom: string | null;
  createdAt: string;
  updatedAt: string;
};
