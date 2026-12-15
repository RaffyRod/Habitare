import { describe, expect, it } from "vitest";
import {
  ConflictError,
  NotFoundError,
  ValidationError,
} from "../../domain/errors.js";
import type {
  CreateNotificationInput,
  Notification,
  NotificationRepository,
  UpdateNotificationInput,
} from "../../domain/notification.js";
import type {
  CreateTenantInput,
  DeactivateTenantInput,
  Tenant,
  TenantRepository,
} from "../../domain/tenant.js";
import { CreateNotification } from "./CreateNotification.js";

const tenant: Tenant = {
  id: "t1",
  section: "A",
  apartment: "1A",
  fullName: "Frank Encarnacion Pérez",
  phone: null,
  email: null,
  rentAmount: 10_000,
  paymentDay: 5,
  rentRecurrence: "monthly",
  billingMonth: null,
  rentStartsOn: null,
  contractExpiresOn: null,
  isActive: true,
  inactiveFrom: null,
  createdAt: new Date(),
  updatedAt: new Date(),
};

class MemoryNotifications implements NotificationRepository {
  readonly rows: Notification[] = [];
  async findById(id: string) {
    return this.rows.find((r) => r.id === id) ?? null;
  }
  async findByNumber(number: string) {
    return (
      this.rows.find((r) => r.number.toUpperCase() === number.toUpperCase()) ??
      null
    );
  }
  async findActiveByTenantKindPeriod(
    tenantId: string,
    kind: Notification["kind"],
    periodYear: number,
    periodMonth: number,
  ) {
    return (
      this.rows.find(
        (r) =>
          r.tenantId === tenantId &&
          r.kind === kind &&
          r.periodYear === periodYear &&
          r.periodMonth === periodMonth &&
          r.status !== "anulada",
      ) ?? null
    );
  }
  async create(input: CreateNotificationInput) {
    const row: Notification = {
      id: crypto.randomUUID(),
      number: input.number,
      tenantId: input.tenantId,
      kind: input.kind,
      issueDate: input.issueDate,
      periodYear: input.periodYear,
      periodMonth: input.periodMonth,
      currentRentAmount: input.currentRentAmount ?? null,
      newRentAmount: input.newRentAmount ?? null,
      percent: input.percent ?? null,
      effectiveDate: input.effectiveDate,
      contractDate: input.contractDate ?? null,
      letterCity: input.letterCity ?? null,
      subject: input.subject ?? null,
      bodyText: input.bodyText ?? null,
      chargeAmount: input.chargeAmount ?? null,
      status: input.status ?? "emitida",
      filePath: input.filePath ?? null,
      statusChangedByUserId: null,
      statusChangedByUsername: null,
      statusChangedAt: null,
      statusReason: null,
      createdByUserId: input.createdByUserId ?? null,
      createdAt: new Date(),
      updatedAt: new Date(),
    };
    this.rows.push(row);
    return row;
  }
  async update(_id: string, _input: UpdateNotificationInput) {
    return null;
  }
  async updateStatus() {
    return null;
  }
  async list() {
    return [...this.rows];
  }
}

class MemoryTenants implements TenantRepository {
  constructor(private readonly rows: Tenant[]) {}
  async list() {
    return [...this.rows];
  }
  async findById(id: string) {
    return this.rows.find((t) => t.id === id) ?? null;
  }
  async findBySectionApartment() {
    return null;
  }
  async create(_input: CreateTenantInput): Promise<Tenant> {
    throw new Error("not used");
  }
  async update() {
    return null;
  }
  async deactivate(_id: string, _input: DeactivateTenantInput) {
    return null;
  }
  async reactivate(_id: string) {
    return null;
  }
}

describe("CreateNotification", () => {
  function setup() {
    const notifications = new MemoryNotifications();
    const useCase = new CreateNotification(
      new MemoryTenants([tenant]),
      notifications,
    );
    return { notifications, useCase };
  }

  it("persists aumento notification with normalized number", async () => {
    const { notifications, useCase } = setup();
    const row = await useCase.execute({
      number: "ntf-20260315-ab12",
      tenantId: tenant.id,
      kind: "aumento",
      issueDate: "2026-03-15",
      currentRentAmount: 10_000,
      newRentAmount: 11_000,
      percent: 10,
      effectiveDate: "2026-04-01",
      createdByUserId: "u-admin",
    });

    expect(row.number).toBe("NTF-20260315-AB12");
    expect(row.periodYear).toBe(2026);
    expect(row.periodMonth).toBe(3);
    expect(row.status).toBe("emitida");
    expect(notifications.rows).toHaveLength(1);
  });

  it("rejects invalid notification id format", async () => {
    const { useCase } = setup();
    await expect(
      useCase.execute({
        number: "BAD-ID",
        tenantId: tenant.id,
        kind: "desalojo",
        issueDate: "2026-03-15",
        effectiveDate: "2026-04-01",
      }),
    ).rejects.toBeInstanceOf(ValidationError);
  });

  it("rejects period years far in the future", async () => {
    const { useCase } = setup();
    await expect(
      useCase.execute({
        number: "NTF-20261215-FFFF",
        tenantId: tenant.id,
        kind: "mora",
        issueDate: "2026-12-15",
        periodYear: 2099,
        periodMonth: 12,
        effectiveDate: "2026-12-15",
        currentRentAmount: 10_000,
        percent: 5,
      }),
    ).rejects.toBeInstanceOf(ValidationError);
  });

  it("rejects missing tenant", async () => {
    const { useCase } = setup();
    await expect(
      useCase.execute({
        number: "NTF-20260315-FFFF",
        tenantId: "missing",
        kind: "aumento",
        issueDate: "2026-03-15",
        effectiveDate: "2026-04-01",
      }),
    ).rejects.toBeInstanceOf(NotFoundError);
  });

  it("rejects duplicate notification number", async () => {
    const { useCase } = setup();
    const payload = {
      number: "NTF-20260315-AAAA",
      tenantId: tenant.id,
      kind: "aumento" as const,
      issueDate: "2026-03-15",
      effectiveDate: "2026-04-01",
    };
    await useCase.execute(payload);
    await expect(useCase.execute(payload)).rejects.toBeInstanceOf(
      ConflictError,
    );
  });

  it("rejects second active mora for same tenant and period", async () => {
    const { useCase } = setup();
    await useCase.execute({
      number: "NTF-20261209-AAAA",
      tenantId: tenant.id,
      kind: "mora",
      issueDate: "2026-12-09",
      periodYear: 2026,
      periodMonth: 11,
      effectiveDate: "2026-12-09",
    });
    await expect(
      useCase.execute({
        number: "NTF-20261209-BBBB",
        tenantId: tenant.id,
        kind: "mora",
        issueDate: "2026-12-09",
        periodYear: 2026,
        periodMonth: 11,
        effectiveDate: "2026-12-09",
      }),
    ).rejects.toBeInstanceOf(ConflictError);
  });

  it("persists personalizada with subject/body/charge", async () => {
    const { notifications, useCase } = setup();
    const row = await useCase.execute({
      number: "NTF-20261211-C001",
      tenantId: tenant.id,
      kind: "personalizada",
      issueDate: "2026-12-11",
      effectiveDate: "2026-12-11",
      subject: "Cobro por daño",
      bodyText: "Se constató daño en la puerta.",
      chargeAmount: 4500,
    });
    expect(row.kind).toBe("personalizada");
    expect(row.subject).toBe("Cobro por daño");
    expect(row.bodyText).toBe("Se constató daño en la puerta.");
    expect(row.chargeAmount).toBe(4500);
    expect(row.currentRentAmount).toBeNull();
    expect(notifications.rows).toHaveLength(1);
  });

  it("allows multiple personalizada for same tenant and period", async () => {
    const { useCase } = setup();
    await useCase.execute({
      number: "NTF-20261211-C001",
      tenantId: tenant.id,
      kind: "personalizada",
      issueDate: "2026-12-11",
      effectiveDate: "2026-12-11",
      subject: "Aviso 1",
      bodyText: "Cuerpo 1",
    });
    const second = await useCase.execute({
      number: "NTF-20261211-C002",
      tenantId: tenant.id,
      kind: "personalizada",
      issueDate: "2026-12-11",
      effectiveDate: "2026-12-11",
      subject: "Aviso 2",
      bodyText: "Cuerpo 2",
      chargeAmount: 100,
    });
    expect(second.number).toBe("NTF-20261211-C002");
  });

  it("rejects personalizada without subject or body", async () => {
    const { useCase } = setup();
    await expect(
      useCase.execute({
        number: "NTF-20261211-C003",
        tenantId: tenant.id,
        kind: "personalizada",
        issueDate: "2026-12-11",
        effectiveDate: "2026-12-11",
        subject: "   ",
        bodyText: "ok",
      }),
    ).rejects.toBeInstanceOf(ValidationError);
    await expect(
      useCase.execute({
        number: "NTF-20261211-C004",
        tenantId: tenant.id,
        kind: "personalizada",
        issueDate: "2026-12-11",
        effectiveDate: "2026-12-11",
        subject: "ok",
        bodyText: "",
      }),
    ).rejects.toBeInstanceOf(ValidationError);
  });

  it("strips NUL bytes from personalizada subject/body instead of 500", async () => {
    const { useCase } = setup();
    const row = await useCase.execute({
      number: "NTF-20261211-C005",
      tenantId: tenant.id,
      kind: "personalizada",
      issueDate: "2026-12-11",
      effectiveDate: "2026-12-11",
      subject: "Cobro\u0000 llave",
      bodyText: "Línea 1\u0000\nLínea 2",
      chargeAmount: 0,
    });
    expect(row.subject).toBe("Cobro llave");
    expect(row.bodyText).toBe("Línea 1\nLínea 2");
  });
});
