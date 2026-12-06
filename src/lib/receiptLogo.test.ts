import { describe, expect, it } from "vitest";
import { normalizeImageDataUrl, sniffImageMime } from "./receiptLogo";

describe("sniffImageMime", () => {
  it("detects jpeg magic bytes", () => {
    expect(sniffImageMime(new Uint8Array([0xff, 0xd8, 0xff, 0xe0]))).toBe(
      "image/jpeg",
    );
  });

  it("detects png magic bytes", () => {
    expect(
      sniffImageMime(new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])),
    ).toBe("image/png");
  });
});

describe("normalizeImageDataUrl", () => {
  it("rewrites wrong png mime when payload is jpeg", () => {
    const jpegBytes = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10]);
    const b64 = btoa(String.fromCharCode(...jpegBytes));
    const fixed = normalizeImageDataUrl(`data:image/png;base64,${b64}`);
    expect(fixed.startsWith("data:image/jpeg;base64,")).toBe(true);
  });
});
