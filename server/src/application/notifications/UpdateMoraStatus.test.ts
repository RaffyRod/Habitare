import { describe, expect, it } from "vitest";
import {
  ConflictError,
  ForbiddenError,
  ValidationError,
} from "../../domain/errors.js";
import type {
  CreateNotificationInput,
  Notification,
  NotificationRepository,
  UpdateNotificationInput,
  UpdateNotificationStatusInput,
} from "../../domain/notification.js";
import type { PasswordHasher } from "../../domain/security.js";
import type { UserRepository, UserWithSecrets } from "../../domain/user.js";
import type { AuditLogRepository } from "../../domain/audit.js";
import { UpdateMoraStatus } from "./UpdateMoraStatus.js";

class MemoryNotifications implements NotificationRepository {
  rows: Notification[] = [];
  async findById(id: string) {
    return this.rows.find((r) => r.id === id) ?? null;
  }
  async findByNumber() {
    return null;
  }
  async findActiveByTenantKindPeriod() {
    return null;
  }
  async create(input: CreateNotificationInput): Promise<Notification> {
    const row: Notification = {
      id: "n1",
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
  async updateStatus(id: string, input: UpdateNotificationStatusInput) {
    const row = this.rows.find((r) => r.id === id);
    if (!row) return null;
    if (row.status !== input.expectedStatus) return null;
    row.status = input.status;
    row.statusChangedByUserId = input.statusChangedByUserId;
    row.statusChangedByUsername = input.statusChangedByUsername;
    row.statusChangedAt = input.statusChangedAt;
    row.statusReason = input.statusReason;
    row.updatedAt = new Date();
    return row;
  }
  async list() {
    return [...this.rows];
  }
}

class MemoryUsers implements UserRepository {
  constructor(private readonly user: UserWithSecrets) {}
  async findByUsername(username: string) {
    return username === this.user.username ? this.user : null;
  }
  async findById(id: string) {
    return id === this.user.id ? this.user : null;
  }
  async findByIdWithSecrets(id: string) {
    return id === this.user.id ? this.user : null;
  }
  async list() {
    return [this.user];
  }
  async create(): Promise<UserWithSecrets> {
    throw new Error("not used");
  }
  async updateProfile() {
    return null;
  }
  async count() {
    return 1;
  }
}

class MemoryPasswords implements PasswordHasher {
  async hash(v: string) {
    return `hash:${v}`;
  }
  async verify(hash: string, plain: string) {
    return hash === `hash:${plain}`;
  }
}

class MemoryAudit implements AuditLogRepository {
  rows: unknown[] = [];
  async create(input: unknown) {
    this.rows.push(input);
    return {
      id: "a1",
      ...(input as object),
      createdAt: new Date(),
    } as never;
  }
  async list() {
    return [];
  }
}

describe("UpdateMoraStatus", () => {
  const admin: UserWithSecrets = {
    id: "u1",
    username: "admin",
    displayName: "Admin",
    email: null,
    role: "admin",
    passwordHash: "hash:admin123",
    isActive: true,
    permissions: [],
    createdAt: new Date(),
    updatedAt: new Date(),
  };

  async function setup(status: Notification["status"] = "emitida") {
    const notifications = new MemoryNotifications();
    await notifications.create({
      number: "NTF-20261209-AAAA",
      tenantId: "t1",
      kind: "mora",
      issueDate: "2026-12-09",
      periodYear: 2026,
      periodMonth: 11,
      effectiveDate: "2026-12-09",
      status,
    });
    notifications.rows[0]!.id = "n1";
    const useCase = new UpdateMoraStatus(
      notifications,
      new MemoryUsers(admin),
      new MemoryPasswords(),
      new MemoryAudit(),
    );
    return { notifications, useCase };
  }

  it("marks emitida as cobrada without password", async () => {
    const { useCase, notifications } = await setup("emitida");
    const row = await useCase.execute({
      notificationId: "n1",
      status: "cobrada",
      actorRole: "operator",
      actorUserId: "u1",
      actorUsername: "admin",
    });
    expect(row.status).toBe("cobrada");
    expect(notifications.rows[0]?.statusChangedByUsername).toBe("admin");
  });

  it("requires password to desestimar", async () => {
    const { useCase } = await setup("emitida");
    await expect(
      useCase.execute({
        notificationId: "n1",
        status: "desestimada",
        actorRole: "admin",
        actorUserId: "u1",
        actorUsername: "admin",
      }),
    ).rejects.toBeInstanceOf(ValidationError);
  });

  it("requires reason to desestimar", async () => {
    const { useCase } = await setup("emitida");
    await expect(
      useCase.execute({
        notificationId: "n1",
        status: "desestimada",
        adminPassword: "admin123",
        reason: "ab",
        actorRole: "admin",
        actorUserId: "u1",
        actorUsername: "admin",
      }),
    ).rejects.toBeInstanceOf(ValidationError);
  });

  it("desestima with admin password and reason", async () => {
    const { useCase, notifications } = await setup("emitida");
    const row = await useCase.execute({
      notificationId: "n1",
      status: "desestimada",
      adminPassword: "admin123",
      reason: "Acuerdo verbal con el inquilino",
      actorRole: "admin",
      actorUserId: "u1",
      actorUsername: "admin",
    });
    expect(row.status).toBe("desestimada");
    expect(row.statusReason).toBe("Acuerdo verbal con el inquilino");
    expect(notifications.rows[0]?.statusReason).toBe(
      "Acuerdo verbal con el inquilino",
    );
  });

  it("clears reason when re-emitting desestimada", async () => {
    const { useCase, notifications } = await setup("desestimada");
    notifications.rows[0]!.statusReason = "Motivo viejo";
    const row = await useCase.execute({
      notificationId: "n1",
      status: "emitida",
      adminPassword: "admin123",
      actorRole: "admin",
      actorUserId: "u1",
      actorUsername: "admin",
    });
    expect(row.status).toBe("emitida");
    expect(row.statusReason).toBeNull();
  });

  it("forbids operator from emitting desestimada", async () => {
    const { useCase } = await setup("desestimada");
    await expect(
      useCase.execute({
        notificationId: "n1",
        status: "emitida",
        adminPassword: "admin123",
        actorRole: "operator",
        actorUserId: "u1",
        actorUsername: "admin",
      }),
    ).rejects.toBeInstanceOf(ForbiddenError);
  });

  it("reopens cobrada to emitida with admin password", async () => {
    const { useCase } = await setup("cobrada");
    const row = await useCase.execute({
      notificationId: "n1",
      status: "emitida",
      adminPassword: "admin123",
      actorRole: "admin",
      actorUserId: "u1",
      actorUsername: "admin",
    });
    expect(row.status).toBe("emitida");
  });

  it("rejects stale status transitions (optimistic lock)", async () => {
    const { useCase, notifications } = await setup("emitida");
    const baseUpdate = notifications.updateStatus.bind(notifications);
    notifications.updateStatus = async (id, input) => {
      const row = notifications.rows.find((r) => r.id === id);
      if (row) row.status = "desestimada";
      return baseUpdate(id, input);
    };
    await expect(
      useCase.execute({
        notificationId: "n1",
        status: "cobrada",
        actorRole: "operator",
        actorUserId: "u1",
        actorUsername: "admin",
      }),
    ).rejects.toBeInstanceOf(ConflictError);
  });
});
