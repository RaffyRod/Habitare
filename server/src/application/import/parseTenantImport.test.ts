import { describe, expect, it } from "vitest";
import * as XLSX from "xlsx";
import {
  excelSerialToIsoDate,
  parseTenantImportFile,
} from "./parseTenantImport.js";

describe("parseTenantImportFile", () => {
  it("parses Habitare Excel columns and Excel serial dates", () => {
    const sheet = XLSX.utils.json_to_sheet([
      {
        Seccion: "B",
        Apt: "4B",
        Nombre: "Karla Noely Mateo Herrera",
        "Nuevo alquiler": 11000,
        "Actual Alquiler": 9000,
        Vencimiento: 46719,
        "Numero de Telefono": 8494068359,
      },
    ]);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, sheet, "Inquilinos");
    const buffer = XLSX.write(wb, {
      type: "buffer",
      bookType: "xlsx",
    }) as Buffer;

    const rows = parseTenantImportFile(buffer, "Base-de-Datos.xlsx", 5);
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({
      section: "B",
      apartment: "4B",
      fullName: "Karla Noely Mateo Herrera",
      rentAmount: 11000,
      paymentDay: 5,
      phone: "8494068359",
      contractExpiresOn: excelSerialToIsoDate(46719),
    });
  });

  it("parses JSON tenant arrays", () => {
    const payload = JSON.stringify({
      tenants: [
        {
          section: "A",
          apartment: "1A",
          fullName: "Ana Pérez",
          rentAmount: 8000,
          paymentDay: 10,
          phone: "8095551212",
        },
      ],
    });
    const rows = parseTenantImportFile(
      Buffer.from(payload, "utf8"),
      "tenants.json",
    );
    expect(rows[0]).toMatchObject({
      section: "A",
      apartment: "1A",
      fullName: "Ana Pérez",
      rentAmount: 8000,
      paymentDay: 10,
    });
  });

  it("rejects zero or negative rent amounts", () => {
    const payload = JSON.stringify({
      tenants: [
        {
          section: "A",
          apartment: "1A",
          fullName: "Ana Pérez",
          rentAmount: 0,
          paymentDay: 10,
        },
      ],
    });
    expect(() =>
      parseTenantImportFile(Buffer.from(payload, "utf8"), "tenants.json"),
    ).toThrow(/alquiler/i);
  });
});
