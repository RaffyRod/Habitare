import { describe, expect, it } from "vitest";
import {
  buildReceiptSavePath,
  isHistoricPeriod,
  monthNameEs,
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

describe("buildReceiptSavePath", () => {
  it("builds Documents Habitare hierarchy", () => {
    const path = buildReceiptSavePath({
      tenantName: "Frank Encarnacion Pérez",
      monthIndex: 10,
      year: 2026,
    });

    expect(path.monthFolder).toBe("Noviembre 2026");
    expect(path.tenantFolder).toBe("Frank Encarnacion Pérez - Noviembre");
    expect(path.fileName).toBe(
      "Frank Encarnacion Pérez - Noviembre - 2026.pdf",
    );
    expect(path.fullPath).toBe(
      "Mis Documentos\\Habitare\\Noviembre 2026\\Frank Encarnacion Pérez - Noviembre\\Frank Encarnacion Pérez - Noviembre - 2026.pdf",
    );
  });

  it("rejects invalid month index via monthNameEs", () => {
    expect(() => monthNameEs(12)).toThrow(RangeError);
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
