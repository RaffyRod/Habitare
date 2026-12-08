import { describe, expect, it } from "vitest";
import { translate } from "../i18n/messages";
import {
  AUDIT_ENTITY_KEYS,
  auditActionGroup,
  auditActionGroupLabel,
  auditActionGroupMessageKey,
  auditActionLabel,
  auditActionMessageKey,
  auditEntityLabel,
  auditEntityMessageKey,
} from "./auditLabels";

describe("auditLabels", () => {
  it("groups deactivate with delete", () => {
    expect(auditActionGroup("deactivate")).toBe("delete");
    expect(auditActionGroup("delete")).toBe("delete");
    expect(translate("es", auditActionGroupMessageKey("delete"))).toBe(
      "Eliminar",
    );
    expect(translate("en", auditActionGroupMessageKey("delete"))).toBe(
      "Delete",
    );
  });

  it("maps create/update/login labels in both locales", () => {
    expect(translate("es", auditActionMessageKey("create"))).toBe("Crear");
    expect(translate("en", auditActionMessageKey("create"))).toBe("Create");
    expect(translate("es", auditActionMessageKey("login"))).toBe(
      "Inicio de sesión",
    );
    expect(translate("en", auditActionMessageKey("login"))).toBe("Sign in");
    expect(auditActionLabel("update", "en")).toBe("Edit");
    expect(auditActionGroupLabel("create", "es")).toBe("Crear");
  });

  it("labels legal_expense entity in both locales", () => {
    const key = auditEntityMessageKey("legal_expense");
    expect(key).toBe("audit.entity.legal_expense");
    expect(translate("es", key!)).toBe("Gasto legal");
    expect(translate("en", key!)).toBe("Legal expense");
    expect(auditEntityLabel("legal_expense", "en")).toBe("Legal expense");
    expect(AUDIT_ENTITY_KEYS).toContain("legal_expense");
  });
});
