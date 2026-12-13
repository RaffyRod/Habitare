import { describe, expect, it } from "vitest";
import {
  buildNotificationFileBase,
  buildNotificationSavePath,
} from "./notificationPath";
import { createNotificationId } from "./notificationTypes";

describe("buildNotificationSavePath", () => {
  it("builds path with tipo, issue month/year and unique id", () => {
    const path = buildNotificationSavePath({
      tenantName: "Frank Encarnacion Pérez",
      kind: "aumento",
      monthIndex: 11,
      year: 2026,
      notificationId: "NTF-20261206-A3F9",
    });

    expect(path.tenantFolder).toBe("Frank Encarnacion Pérez");
    expect(path.fileBase).toBe(
      "Frank Encarnacion Pérez - aumento - Diciembre 2026 - NTF-20261206-A3F9",
    );
    expect(path.fullPath).toBe(
      "Mis Documentos\\Habitare\\Notificaciones\\Frank Encarnacion Pérez\\Frank Encarnacion Pérez - aumento - Diciembre 2026 - NTF-20261206-A3F9.pdf",
    );
  });

  it("uses desalojo slug in file name", () => {
    expect(
      buildNotificationFileBase({
        tenantName: "Karla Noely Mateo Herrera",
        kind: "desalojo",
        monthIndex: 0,
        year: 2027,
        notificationId: "NTF-20270101-B1C2",
      }),
    ).toBe(
      "Karla Noely Mateo Herrera - desalojo - Enero 2027 - NTF-20270101-B1C2",
    );
  });

  it("uses English month when locale is en", () => {
    expect(
      buildNotificationFileBase({
        tenantName: "Frank Encarnacion Pérez",
        kind: "mora",
        monthIndex: 11,
        year: 2026,
        notificationId: "NTF-20261210-AAAA",
        locale: "en",
      }),
    ).toBe(
      "Frank Encarnacion Pérez - mora - December 2026 - NTF-20261210-AAAA",
    );
  });

  it("uses personalizada slug without putting kind in the id", () => {
    const path = buildNotificationSavePath({
      tenantName: "Frank Encarnacion Pérez",
      kind: "personalizada",
      monthIndex: 11,
      year: 2026,
      notificationId: "NTF-20261211-1EB7",
    });
    expect(path.fileBase).toBe(
      "Frank Encarnacion Pérez - personalizada - Diciembre 2026 - NTF-20261211-1EB7",
    );
    expect(path.fullPath).toContain(
      "Notificaciones\\Frank Encarnacion Pérez\\",
    );
    expect(path.fileName).not.toMatch(/PERSONALIZADA/);
  });
});

describe("createNotificationId", () => {
  it("returns NTF-YYYYMMDD-XXXX pattern", () => {
    const id = createNotificationId(new Date("2026-12-06T12:00:00"));
    expect(id).toMatch(/^NTF-20261206-[0-9A-F]{4}$/);
  });
});
