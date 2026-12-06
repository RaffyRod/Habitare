export type TenantDto = {
  id: string;
  section: string;
  apartment: string;
  fullName: string;
  phone: string | null;
  rentAmount: number;
  paymentDay: number;
  contractExpiresOn: string | null;
  isActive: boolean;
  inactiveFrom: string | null;
  createdAt: string;
  updatedAt: string;
};
