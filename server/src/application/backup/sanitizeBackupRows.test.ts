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
        {
          id: "p1",
          userId: "u1",
          permission: "tenants.view",
          grantedByUserId: "missing",
        },
        {
          id: "p2",
          userId: "gone",
          permission: "tenants.view",
          grantedByUserId: null,
        },
        {
          id: "p3",
          userId: "u1",
          permission: "not.a.real.key",
          grantedByUserId: null,
        },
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
        {
          id: "n3",
          tenantId: "t1",
          createdByUserId: "u1",
          statusChangedByUserId: "missing",
        },
      ],
      legalExpenses: [
        { id: "l1", tenantId: "t1", createdByUserId: "missing" },
        { id: "l2", tenantId: "gone", createdByUserId: "u1" },
      ],
      employees: [{ id: "e1", createdByUserId: "u1" }],
      employeeVacations: [
        { id: "v1", employeeId: "e1" },
        { id: "v2", employeeId: "gone" },
      ],
      maintenanceReports: [
        { id: "mr1", tenantId: "gone", createdByUserId: "missing" },
      ],
      maintenanceIssueEvents: [
        { id: "e1", maintenanceId: "mr1", actorUserId: "missing" },
        { id: "e2", maintenanceId: "gone", actorUserId: "u1" },
        { id: "e3", reportId: "mr1", actorUserId: "u1" },
      ],
      auditLogs: [{ id: "a1", actorUserId: "missing" }],
      appSettings: [{ id: "s1" }],
      gananciasPeriods: [{ id: "gp1" }],
      gananciasPeriodApts: [
        { id: "ga1", periodId: "gp1" },
        { id: "ga2", periodId: "gone" },
      ],
      tenantRentRates: [
        { id: "rr1", tenantId: "t1", createdByUserId: "missing" },
        { id: "rr2", tenantId: "gone", createdByUserId: "u1" },
      ],
      emailDispatches: [
        { id: "ed1", tenantId: "t1" },
        { id: "ed2", tenantId: "gone" },
      ],
      tenantDocuments: [
        {
          id: "td1",
          tenantId: "t1",
          mimeType: "application/pdf",
          createdByUserId: "missing",
        },
        {
          id: "td2",
          tenantId: "gone",
          mimeType: "application/pdf",
          createdByUserId: "u1",
        },
        {
          id: "td3",
          tenantId: "t1",
          mimeType: "text/html",
          createdByUserId: "u1",
        },
      ],
    });

    expect(result.userPermissions).toEqual([
      {
        id: "p1",
        userId: "u1",
        permission: "tenants.view",
        grantedByUserId: null,
      },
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
      {
        id: "n3",
        tenantId: "t1",
        createdByUserId: "u1",
        statusChangedByUserId: null,
      },
    ]);
    expect(result.legalExpenses).toEqual([
      { id: "l1", tenantId: "t1", createdByUserId: null },
    ]);
    expect(result.employeeVacations).toEqual([{ id: "v1", employeeId: "e1" }]);
    expect(result.maintenanceReports).toEqual([
      { id: "mr1", tenantId: null, createdByUserId: null },
    ]);
    expect(result.maintenanceIssueEvents).toEqual([
      { id: "e1", maintenanceId: "mr1", actorUserId: null },
      { id: "e3", maintenanceId: "mr1", actorUserId: "u1" },
    ]);
    expect(result.auditLogs).toEqual([{ id: "a1", actorUserId: null }]);
    expect(result.gananciasPeriodApts).toEqual([
      { id: "ga1", periodId: "gp1" },
    ]);
    expect(result.tenantRentRates).toEqual([
      { id: "rr1", tenantId: "t1", createdByUserId: null },
    ]);
    expect(result.emailDispatches).toEqual([{ id: "ed1", tenantId: "t1" }]);
    expect(result.tenantDocuments).toEqual([
      {
        id: "td1",
        tenantId: "t1",
        mimeType: "application/pdf",
        createdByUserId: null,
      },
    ]);
  });
});
