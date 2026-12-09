import { describe, expect, it } from "vitest";
import {
  aptNetCents,
  assertMoneyIdentity,
  buildAptMoney,
  buildStructureMoney,
  collectedRentCents,
  fromCents,
  structureEgresosCents,
  structureNetCents,
  toCents,
} from "./gananciasMath.js";

describe("gananciasMath", () => {
  it("rounds to cents without float drift", () => {
    expect(toCents(10.005)).toBe(1001);
    expect(toCents(27.7)).toBe(2770);
    expect(fromCents(2770)).toBe(27.7);
  });

  it("keeps structure identity income − egresos = net", () => {
    const parts = {
      incomeCents: toCents(248_000),
      maintAptsCents: toCents(27_700),
      maintAreasCents: toCents(18_400),
      legalCents: toCents(26_700),
    };
    const egresos = structureEgresosCents(parts);
    const net = structureNetCents(parts);
    expect(egresos).toBe(toCents(72_800));
    expect(net).toBe(toCents(175_200));
    assertMoneyIdentity(parts.incomeCents, egresos, net, "estructura");
    const money = buildStructureMoney(parts);
    expect(money.egresos).toBe(72_800);
    expect(money.net).toBe(175_200);
    expect(money.gain).toBe(175_200);
    expect(money.faltante).toBe(0);
  });

  it("keeps apartment identity income − legales − mant = net", () => {
    const parts = {
      incomeCents: toCents(10_000),
      maintCents: toCents(0),
      legalCents: toCents(8_500),
    };
    expect(aptNetCents(parts)).toBe(toCents(1_500));
    const money = buildAptMoney(parts);
    expect(money.net).toBe(1_500);
    expect(money.egresos).toBe(8_500);
    expect(money.gain).toBe(1_500);
    expect(money.faltante).toBe(0);
  });

  it("splits loss into faltante without negative gain", () => {
    const money = buildStructureMoney({
      incomeCents: toCents(10_000),
      maintAptsCents: toCents(20_000),
      maintAreasCents: toCents(5_000),
      legalCents: toCents(3_000),
    });
    expect(money.net).toBe(-18_000);
    expect(money.gain).toBe(0);
    expect(money.faltante).toBe(18_000);
  });

  it("throws when identity is broken", () => {
    expect(() => assertMoneyIdentity(100, 40, 50, "test")).toThrow(
      /Invariante de ganancias rota/,
    );
  });

  it("counts only real collected rent", () => {
    expect(
      collectedRentCents({
        type: "alquiler",
        status: "pagado",
        amount: 10_000,
      }),
    ).toBe(toCents(10_000));
    expect(
      collectedRentCents({
        type: "alquiler",
        status: "parcial",
        amount: 10_000,
        details: { cobro: { partialAmount: 4_500 } },
      }),
    ).toBe(toCents(4_500));
    expect(
      collectedRentCents({
        type: "alquiler",
        status: "parcial",
        amount: 10_000,
      }),
    ).toBe(0);
    expect(
      collectedRentCents({
        type: "alquiler",
        status: "pendiente",
        amount: 10_000,
      }),
    ).toBe(0);
    expect(
      collectedRentCents({
        type: "alquiler",
        status: "anulado",
        amount: 11_000,
      }),
    ).toBe(0);
    expect(
      collectedRentCents({
        type: "deposito",
        status: "pagado",
        amount: 10_000,
      }),
    ).toBe(0);
  });

  it("sums many floaty lines without net drift", () => {
    const lines = [10.1, 20.2, 30.3, 0.4, 5.55, 1.11];
    const incomeCents = lines.reduce((s, n) => s + toCents(n), 0);
    const maint = toCents(12.34);
    const areas = toCents(3.21);
    const legal = toCents(4.56);
    const parts = {
      incomeCents,
      maintAptsCents: maint,
      maintAreasCents: areas,
      legalCents: legal,
    };
    const money = buildStructureMoney(parts);
    expect(toCents(money.income - money.egresos)).toBe(toCents(money.net));
  });
});
