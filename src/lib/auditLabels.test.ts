import { describe, expect, it } from "vitest";
import {
  AUDIT_ENTITY_FILTERS,
  auditActionGroup,
  auditActionGroupLabel,
  auditActionLabel,
  auditEntityLabel,
} from "./auditLabels";

describe("auditLabels", () => {
  it("groups deactivate with delete", () => {
    expect(auditActionGroup("deactivate")).toBe("delete");
    expect(auditActionGroup("delete")).toBe("delete");
    expect(auditActionGroupLabel("delete")).toBe("Eliminar");
  });

  it("maps create/update/login labels in Spanish", () => {
    expect(auditActionLabel("create")).toBe("Crear");
    expect(auditActionLabel("update")).toBe("Editar");
    expect(auditActionLabel("login")).toBe("Inicio de sesión");
    expect(auditActionGroupLabel("create")).toBe("Crear");
  });

  it("labels legal_expense entity for ganancias-related audit", () => {
    expect(auditEntityLabel("legal_expense")).toBe("Gasto legal");
    expect(AUDIT_ENTITY_FILTERS.map((f) => f.value)).toContain("legal_expense");
  });
});
