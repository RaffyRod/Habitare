import { loadStoredLogoDataUrl } from "./brandingStorage";

/**
 * Detect image MIME from magic bytes (logo.png is actually JPEG).
 */
export function sniffImageMime(bytes: Uint8Array): string | null {
  if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return "image/jpeg";
  }
  if (
    bytes.length >= 8 &&
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47
  ) {
    return "image/png";
  }
  if (
    bytes.length >= 6 &&
    bytes[0] === 0x47 &&
    bytes[1] === 0x49 &&
    bytes[2] === 0x46
  ) {
    return "image/gif";
  }
  if (
    bytes.length >= 12 &&
    bytes[0] === 0x52 &&
    bytes[1] === 0x49 &&
    bytes[2] === 0x46 &&
    bytes[3] === 0x46 &&
    bytes[8] === 0x57 &&
    bytes[9] === 0x45 &&
    bytes[10] === 0x42 &&
    bytes[11] === 0x50
  ) {
    return "image/webp";
  }
  return null;
}

function bytesToBase64(bytes: Uint8Array): string {
  let binary = "";
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(binary);
}

/**
 * Rebuild a data URL with MIME sniffed from content when the declared type is wrong.
 */
export function normalizeImageDataUrl(dataUrl: string): string {
  const match = /^data:([^;,]+)?(;base64)?,(.*)$/s.exec(dataUrl);
  if (!match) return dataUrl;
  const [, , isBase64, payload] = match;
  if (!isBase64 || payload == null) return dataUrl;
  const binary = atob(payload);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  const mime = sniffImageMime(bytes);
  if (!mime) return dataUrl;
  return `data:${mime};base64,${payload}`;
}

/**
 * Fetch any logo URL (vite asset or http) into a correct data URL for print.
 */
export async function fetchLogoAsDataUrl(src: string): Promise<string> {
  if (src.startsWith("data:image/")) {
    return normalizeImageDataUrl(src);
  }
  const absolute = new URL(src, window.location.href).href;
  const response = await fetch(absolute);
  if (!response.ok) {
    throw new Error("No se pudo cargar el logo del negocio");
  }
  const buffer = await response.arrayBuffer();
  const bytes = new Uint8Array(buffer);
  const mime =
    sniffImageMime(bytes) ??
    (response.headers.get("content-type")?.startsWith("image/")
      ? response.headers.get("content-type")!
      : "image/jpeg");
  return `data:${mime};base64,${bytesToBase64(bytes)}`;
}

/**
 * Resolve the logo used on receipts: Configuración override, else bundled default.
 */
export async function resolveReceiptLogoDataUrl(
  fallbackSrc: string,
): Promise<string> {
  const stored = loadStoredLogoDataUrl();
  if (stored) return normalizeImageDataUrl(stored);
  return fetchLogoAsDataUrl(fallbackSrc);
}
