import type { Tenant, TenantRepository } from "../../domain/tenant.js";

export class ListTenants {
  constructor(private readonly tenants: TenantRepository) {}

  execute(): Promise<Tenant[]> {
    return this.tenants.list();
  }
}
