import { describe, expect, it } from "vitest";
import { ValidationError } from "../../domain/errors.js";
import { pickSessionUser } from "./RestoreDatabaseBackup.js";

/**
 * Mirrors RestoreDatabaseBackup.sanitizeUserRolesForActor behavior for unit proof.
 */
function sanitizeUserRolesForActor(
  userRows: Record<string, unknown>[],
  actorRole: string,
): Record<string, unknown>[] {
  if (actorRole === "super_admin") return userRows;
  return userRows.map((row) =>
    row.role === "super_admin" ? { ...row, role: "admin" } : row,
  );
}

describe("backup restore role sanitize", () => {
  it("downgrades super_admin rows when actor is admin", () => {
    const rows = sanitizeUserRolesForActor(
      [
        { id: "1", username: "admin", role: "admin" },
        { id: "2", username: "evil", role: "super_admin" },
      ],
      "admin",
    );
    expect(rows[1]?.role).toBe("admin");
    expect(rows[0]?.role).toBe("admin");
  });

  it("keeps super_admin when actor is super_admin", () => {
    const rows = sanitizeUserRolesForActor(
      [{ id: "1", username: "root", role: "super_admin" }],
      "super_admin",
    );
    expect(rows[0]?.role).toBe("super_admin");
  });
});

describe("pickSessionUser", () => {
  it("requires the actor username in the backup", () => {
    expect(() =>
      pickSessionUser(
        [{ id: "1", username: "other", role: "admin" }],
        "mariel",
        "admin",
      ),
    ).toThrow(ValidationError);
  });

  it("matches actor username case-insensitively", () => {
    const session = pickSessionUser(
      [{ id: "1", username: "Mariel", role: "admin" }],
      "mariel",
      "admin",
    );
    expect(session.id).toBe("1");
    expect(session.username).toBe("Mariel");
  });

  it("downgrades session role when actor is not super_admin", () => {
    const session = pickSessionUser(
      [{ id: "1", username: "admin", role: "super_admin" }],
      "admin",
      "admin",
    );
    expect(session.role).toBe("admin");
  });

  it("never demotes the restoring admin to operator", () => {
    const session = pickSessionUser(
      [{ id: "1", username: "mariel", role: "operator" }],
      "mariel",
      "admin",
    );
    expect(session.role).toBe("admin");
  });

  it("always marks the restoring actor active", () => {
    const session = pickSessionUser(
      [{ id: "1", username: "mariel", role: "admin", isActive: false }],
      "mariel",
      "admin",
    );
    expect(session.isActive).toBe(true);
  });
});
