import { describe, expect, it } from "vitest";
import { isValidEmail } from "./email";

describe("isValidEmail", () => {
  it("accepts common providers and country TLDs", () => {
    expect(isValidEmail("admin@moretareyes.com")).toBe(true);
    expect(isValidEmail("user.name+tag@gmail.com")).toBe(true);
    expect(isValidEmail("info@empresa.net")).toBe(true);
    expect(isValidEmail("contacto@residencial.do")).toBe(true);
    expect(isValidEmail("a@b.co.uk")).toBe(true);
  });

  it("rejects missing TLD, spaces, and malformed values", () => {
    expect(isValidEmail("")).toBe(false);
    expect(isValidEmail("   ")).toBe(false);
    expect(isValidEmail("sin-arroba.com")).toBe(false);
    expect(isValidEmail("a@b")).toBe(false);
    expect(isValidEmail("a@b.c")).toBe(false);
    expect(isValidEmail("user@domain.")).toBe(false);
    expect(isValidEmail("user @domain.com")).toBe(false);
    expect(isValidEmail("@domain.com")).toBe(false);
  });
});
