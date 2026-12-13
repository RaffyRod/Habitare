import fs from "fs";
import path from "path";

const MAX_BYTES = 15 * 1024 * 1024;
const MAX_NAME_LENGTH = 200;
const ALLOWED_MIME_TYPES = new Set([
  "application/pdf",
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/heic",
  "image/heif",
]);

/**
 * Strips path separators and limits filename length so it is safe for all
 * host filesystems.
 */
export function sanitizeFileName(name: string): string {
  const stripped = name.replace(/[/\\:*?"<>|]/g, "_").replace(/\s+/g, "_");
  if (stripped.length <= MAX_NAME_LENGTH) return stripped;
  const ext = path.extname(stripped);
  const base = stripped.slice(0, MAX_NAME_LENGTH - ext.length);
  return base + ext;
}

/**
 * Persistent file store for tenant document files (expediente).
 * Files are written under {rootDir}/{tenantId}/{docId}__{safeFileName}.
 */
export class ExpedienteFileStore {
  constructor(private readonly rootDir: string) {}

  /** Ensures the root directory exists (creates recursively if needed). */
  ensureRoot(): void {
    fs.mkdirSync(this.rootDir, { recursive: true });
  }

  /**
   * Writes a decoded file buffer to disk and returns the posix-style
   * relative path suitable for DB storage.
   */
  write(
    tenantId: string,
    docId: string,
    fileName: string,
    data: Buffer,
  ): string {
    const safeFileName = sanitizeFileName(fileName);
    const tenantDir = path.join(this.rootDir, tenantId);
    fs.mkdirSync(tenantDir, { recursive: true });
    const diskName = `${docId}__${safeFileName}`;
    const fullPath = path.join(tenantDir, diskName);
    fs.writeFileSync(fullPath, data);
    return `${tenantId}/${diskName}`;
  }

  /**
   * Resolves a stored relative path under rootDir; rejects `..` / absolute escapes.
   */
  private resolveSafe(relativePath: string): string | null {
    const normalized = relativePath.replace(/\\/g, "/").trim();
    if (
      !normalized ||
      normalized.startsWith("/") ||
      path.isAbsolute(normalized)
    ) {
      return null;
    }
    const parts = normalized.split("/").filter(Boolean);
    if (parts.some((p) => p === "." || p === "..")) {
      return null;
    }
    const fullPath = path.resolve(this.rootDir, ...parts);
    const root = path.resolve(this.rootDir);
    if (fullPath !== root && !fullPath.startsWith(root + path.sep)) {
      return null;
    }
    return fullPath;
  }

  /**
   * Reads a file by its relative path and returns the buffer, or null if
   * the file does not exist.
   */
  read(relativePath: string): Buffer | null {
    const fullPath = this.resolveSafe(relativePath);
    if (!fullPath || !fs.existsSync(fullPath)) return null;
    return fs.readFileSync(fullPath);
  }

  /** Deletes a file by its relative path. Returns true when the file existed. */
  delete(relativePath: string): boolean {
    const fullPath = this.resolveSafe(relativePath);
    if (!fullPath || !fs.existsSync(fullPath)) return false;
    fs.unlinkSync(fullPath);
    return true;
  }

  /**
   * Writes raw bytes at an existing relative path (backup restore).
   * Creates parent directories as needed. Rejects oversize payloads.
   */
  writeAtRelativePath(relativePath: string, data: Buffer): boolean {
    if (data.length > MAX_BYTES) return false;
    const fullPath = this.resolveSafe(relativePath);
    if (!fullPath) return false;
    fs.mkdirSync(path.dirname(fullPath), { recursive: true });
    fs.writeFileSync(fullPath, data);
    return true;
  }

  /** Wipe all files under the store root (used before restoring a backup). */
  clearAll(): void {
    if (!fs.existsSync(this.rootDir)) {
      fs.mkdirSync(this.rootDir, { recursive: true });
      return;
    }
    fs.rmSync(this.rootDir, { recursive: true, force: true });
    fs.mkdirSync(this.rootDir, { recursive: true });
  }

  /** Maximum allowed decoded file size in bytes (15 MB). */
  static get maxBytes(): number {
    return MAX_BYTES;
  }

  /** Set of allowed MIME types for uploaded documents. */
  static get allowedMimeTypes(): ReadonlySet<string> {
    return ALLOWED_MIME_TYPES;
  }
}
