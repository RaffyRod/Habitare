import type { Tenant, TenantRepository } from "../../domain/tenant.js";
import type { TenantRentRateRepository } from "../../domain/tenantRentRate.js";
import { isoDateOnly } from "../../domain/tenantRentRate.js";

export type TenantListItem = Tenant & {
  /** Max rate effectiveFrom (or occupancy start) — next adjust must be after this. */
  latestRentEffectiveFrom: string;
};

export class ListTenants {
  constructor(
    private readonly tenants: TenantRepository,
    private readonly rentRates?: TenantRentRateRepository | null,
  ) {}

  async execute(): Promise<TenantListItem[]> {
    const items = await this.tenants.list();
    if (!this.rentRates || items.length === 0) {
      return items.map((t) => ({
        ...t,
        latestRentEffectiveFrom: occupancyStartIso(t),
      }));
    }

    const rates = await this.rentRates.listByTenantIds(items.map((t) => t.id));
    const latestByTenant = new Map<string, string>();
    for (const rate of rates) {
      const from = isoDateOnly(rate.effectiveFrom);
      const prev = latestByTenant.get(rate.tenantId);
      if (!prev || from > prev) latestByTenant.set(rate.tenantId, from);
    }

    return items.map((t) => {
      const occupancy = occupancyStartIso(t);
      const latest = latestByTenant.get(t.id) ?? occupancy;
      return {
        ...t,
        latestRentEffectiveFrom: latest > occupancy ? latest : occupancy,
      };
    });
  }
}

function occupancyStartIso(tenant: Tenant): string {
  return isoDateOnly(
    tenant.rentStartsOn ?? tenant.createdAt.toISOString().slice(0, 10),
  );
}
