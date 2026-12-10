import { describe, expect, it } from "vitest";
import {
  buildReceiptFileBase,
  buildReceiptSavePath,
  formatReceiptPdfSequence,
  isHistoricPeriod,
  monthName,
  monthNameEs,
  receiptTypeFolder,
  sanitizePathSegment,
} from "./receiptPath";

describe("sanitizePathSegment", () => {
  it("removes illegal Windows characters", () => {
    expect(sanitizePathSegment('Frank<>:"/\\|?*')).toBe("Frank");
  });

  it("collapses whitespace", () => {
    expect(sanitizePathSegment("  Frank   Pérez  ")).toBe("Frank Pérez");
  });
});

describe("formatReceiptPdfSequence", () => {
  it("pads to two digits", () => {
    expect(formatReceiptPdfSequence(1)).toBe("01");
    expect(formatReceiptPdfSequence(6)).toBe("06");
  });
});

describe("receiptTypeFolder", () => {
  it("maps deposit and defaults to mensualidad", () => {
    expect(receiptTypeFolder("deposito")).toBe("deposito");
    expect(receiptTypeFolder("mensualidad")).toBe("mensualidad");
    expect(receiptTypeFolder(undefined)).toBe("mensualidad");
  });
});

describe("buildReceiptSavePath", () => {
  it("builds Habitare\\tenant\\month\\mensualidad with sequence file", () => {
    const path = buildReceiptSavePath({
      tenantName: "Frank Encarnacion Pérez",
      monthIndex: 11,
      year: 2026,
      sequence: 1,
    });

    expect(path.tenantFolder).toBe("Frank Encarnacion Pérez");
    expect(path.monthFolder).toBe("Diciembre 2026");
    expect(path.typeFolder).toBe("mensualidad");
    expect(path.fileBase).toBe("Frank Encarnacion Pérez - Diciembre");
    expect(path.fileName).toBe("Frank Encarnacion Pérez - Diciembre - 01.pdf");
    expect(path.fullPath).toBe(
      "Mis Documentos\\Habitare\\Frank Encarnacion Pérez\\Diciembre 2026\\mensualidad\\Frank Encarnacion Pérez - Diciembre - 01.pdf",
    );
  });

  it("builds deposito type folder when kind is deposito", () => {
    const path = buildReceiptSavePath({
      tenantName: "Frank Encarnacion Pérez",
      monthIndex: 11,
      year: 2026,
      sequence: 1,
      kind: "deposito",
    });

    expect(path.typeFolder).toBe("deposito");
    expect(path.fullPath).toBe(
      "Mis Documentos\\Habitare\\Frank Encarnacion Pérez\\Diciembre 2026\\deposito\\Frank Encarnacion Pérez - Diciembre - 01.pdf",
    );
  });

  it("builds file base without sequence", () => {
    expect(
      buildReceiptFileBase({
        tenantName: "Frank Encarnacion Pérez",
        monthIndex: 11,
      }),
    ).toBe("Frank Encarnacion Pérez - Diciembre");
  });

  it("rejects invalid month index via monthNameEs", () => {
    expect(() => monthNameEs(12)).toThrow(RangeError);
  });

  it("builds English month folder when locale is en", () => {
    const path = buildReceiptSavePath({
      tenantName: "Frank Encarnacion Pérez",
      monthIndex: 11,
      year: 2026,
      sequence: 1,
      locale: "en",
    });
    expect(path.monthFolder).toBe("December 2026");
    expect(path.fileName).toBe("Frank Encarnacion Pérez - December - 01.pdf");
    expect(monthName(11, "en")).toBe("December");
  });
});

describe("isHistoricPeriod", () => {
  it("detects past months relative to now", () => {
    const now = new Date(2026, 11, 5);
    expect(isHistoricPeriod(10, 2026, now)).toBe(true);
    expect(isHistoricPeriod(11, 2026, now)).toBe(false);
    expect(isHistoricPeriod(0, 2025, now)).toBe(true);
  });
});
