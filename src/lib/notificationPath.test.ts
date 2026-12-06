import { describe, expect, it } from "vitest";
import {
  buildNotificationFileBase,
  buildNotificationSavePath,
} from "./notificationPath";

describe("buildNotificationSavePath", () => {
  it("builds path with tipo aumento and issue month/year", () => {
    const path = buildNotificationSavePath({
      tenantName: "Frank Encarnacion Pérez",
      kind: "aumento",
      monthIndex: 11,
      year: 2026,
    });

    expect(path.tenantFolder).toBe("Frank Encarnacion Pérez");
    expect(path.fileBase).toBe(
      "Frank Encarnacion Pérez - aumento - Diciembre 2026",
    );
    expect(path.fullPath).toBe(
      "Mis Documentos\\Habitare\\Notificaciones\\Frank Encarnacion Pérez\\Frank Encarnacion Pérez - aumento - Diciembre 2026.pdf",
    );
  });

  it("uses desalojo slug in file name", () => {
    expect(
      buildNotificationFileBase({
        tenantName: "Karla Noely Mateo Herrera",
        kind: "desalojo",
        monthIndex: 0,
        year: 2027,
      }),
    ).toBe("Karla Noely Mateo Herrera - desalojo - Enero 2027");
  });
});
