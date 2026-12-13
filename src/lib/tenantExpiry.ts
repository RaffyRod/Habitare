export type ExpiryFilter = "30" | "90" | "overdue" | "all";
export type TenantStatusFilter = "all" | "active" | "inactive";

type ExpiryTenant = {
  isActive?: boolean;
  contractExpiresOn?: string | null;
};

/**
 * Whole calendar days from local today to YYYY-MM-DD contract end.
 * Used by dashboard “Contratos por vencer” and Inquilinos Vence filter.
 */
export function daysUntilContractExpiry(
  isoDate: string,
  now = new Date(),
): number {
  const [y, m, d] = isoDate.split("-").map(Number);
  if (!y || !m || !d) return Number.NaN;
  const end = Date.UTC(y, m - 1, d);
  const start = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());
  return Math.round((end - start) / 86_400_000);
}

/** Whether a contract date belongs in the Vence window. */
export function tenantMatchesExpiryFilter(
  contractExpiresOn: string | null | undefined,
  filter: ExpiryFilter,
  now = new Date(),
): boolean {
  if (filter === "all") return true;
  if (!contractExpiresOn) return false;
  const days = daysUntilContractExpiry(contractExpiresOn, now);
  if (!Number.isFinite(days)) return false;
  if (filter === "30") return days >= 0 && days <= 30;
  if (filter === "90") return days >= 0 && days <= 90;
  return days < 0;
}

function matchesStatus(
  tenant: ExpiryTenant,
  statusFilter: TenantStatusFilter,
): boolean {
  if (statusFilter === "active" && tenant.isActive === false) return false;
  if (statusFilter === "inactive" && tenant.isActive !== false) return false;
  return true;
}

/**
 * ≤30 from the dashboard card sticks only when at least one tenant matches.
 * Other Vence values are left alone (manual empty views stay empty).
 */
export function resolveExpiryFilterForTenants(
  requested: ExpiryFilter,
  tenants: ExpiryTenant[],
  options?: {
    statusFilter?: TenantStatusFilter;
    now?: Date;
  },
): ExpiryFilter {
  if (requested !== "30") return requested;
  const statusFilter = options?.statusFilter ?? "active";
  const now = options?.now ?? new Date();
  const hasMatch = tenants.some(
    (t) =>
      matchesStatus(t, statusFilter) &&
      tenantMatchesExpiryFilter(t.contractExpiresOn, "30", now),
  );
  return hasMatch ? "30" : "all";
}
