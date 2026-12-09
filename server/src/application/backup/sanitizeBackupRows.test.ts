import { describe, expect, it } from "vitest";
import { sanitizeBackupRows } from "./sanitizeBackupRows.js";

describe("sanitizeBackupRows", () => {
  it("nulls orphan user FKs and drops rows with required missing FKs", () => {
    const result = sanitizeBackupRows({
      users: [{ id: "u1", username: "admin", role: "admin" }],
      units: [{ id: "unit1" }],
      tenants: [{ id: "t1" }],
      workGroups: [{ id: "g1" }],
      userPermissions: [
        { id: "p1", userId: "u1", grantedByUserId: "missing" },
        { id: "p2", userId: "gone", grantedByUserId: null },
      ],
      userWorkGroups: [
        {
          id: "m1",
          userId: "u1",
          workGroupId: "g1",
          assignedByUserId: "missing",
        },
        { id: "m2", userId: "u1", workGroupId: "gone", assignedByUserId: null },
      ],
      receipts: [
        { id: "r1", tenantId: "t1", createdByUserId: "missing" },
        { id: "r2", tenantId: "gone", createdByUserId: "u1" },
      ],
      notifications: [
        { id: "n1", tenantId: null, createdByUserId: "missing" },
        { id: "n2", tenantId: "gone", createdByUserId: "u1" },
      ],
      legalExpenses: [
        { id: "l1", tenantId: "t1", createdByUserId: "missing" },
        { id: "l2", tenantId: "gone", createdByUserId: "u1" },
      ],
      maintenanceReports: [
        { id: "mr1", tenantId: "gone", createdByUserId: "missing" },
      ],
      maintenanceIssueEvents: [
        { id: "e1", reportId: "mr1", actorUserId: "missing" },
        { id: "e2", reportId: "gone", actorUserId: "u1" },
      ],
      auditLogs: [{ id: "a1", actorUserId: "missing" }],
      appSettings: [{ id: "s1" }],
      gananciasPeriods: [{ id: "gp1" }],
      gananciasPeriodApts: [
        { id: "ga1", periodId: "gp1" },
        { id: "ga2", periodId: "gone" },
      ],
    });

    expect(result.userPermissions).toEqual([
      { id: "p1", userId: "u1", grantedByUserId: null },
    ]);
    expect(result.userWorkGroups).toEqual([
      {
        id: "m1",
        userId: "u1",
        workGroupId: "g1",
        assignedByUserId: null,
      },
    ]);
    expect(result.receipts).toEqual([
      { id: "r1", tenantId: "t1", createdByUserId: null },
    ]);
    expect(result.notifications).toEqual([
      { id: "n1", tenantId: null, createdByUserId: null },
    ]);
    expect(result.legalExpenses).toEqual([
      { id: "l1", tenantId: "t1", createdByUserId: null },
    ]);
    expect(result.maintenanceReports).toEqual([
      { id: "mr1", tenantId: null, createdByUserId: null },
    ]);
    expect(result.maintenanceIssueEvents).toEqual([
      { id: "e1", reportId: "mr1", actorUserId: null },
    ]);
    expect(result.auditLogs).toEqual([{ id: "a1", actorUserId: null }]);
    expect(result.gananciasPeriodApts).toEqual([
      { id: "ga1", periodId: "gp1" },
    ]);
  });
});
