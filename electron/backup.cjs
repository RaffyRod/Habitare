const fs = require("fs");
const path = require("path");

/** Max PDFs kept in each tenant/month folder. */
const MAX_RECEIPT_PDFS_PER_MONTH = 5;

/**
 * OS-localized Documents path → Habitare
 * @param {string} documentsPath
 */
function habitareDirectory(documentsPath) {
  return path.join(documentsPath, "Habitare");
}

/**
 * @param {string} documentsPath
 */
function backupsDirectory(documentsPath) {
  return path.join(habitareDirectory(documentsPath), "backups");
}

/**
 * Full uninstall / restore snapshots (AppData + PDFs).
 * @param {string} documentsPath
 */
function dbBackupsDirectory(documentsPath) {
  return path.join(habitareDirectory(documentsPath), "DB Backups");
}

/**
 * @param {string} documentsPath
 */
function ensureBackupsDirectory(documentsPath) {
  const dir = backupsDirectory(documentsPath);
  fs.mkdirSync(dir, { recursive: true });
  return dir;
}

/**
 * @param {string} documentsPath
 */
function ensureDbBackupsDirectory(documentsPath) {
  const dir = dbBackupsDirectory(documentsPath);
  fs.mkdirSync(dir, { recursive: true });
  return dir;
}

/**
 * @param {Date} [now]
 */
function backupFileName(now = new Date()) {
  const iso = now.toISOString().replace(/[:.]/g, "-");
  return `habitare-backup-${iso}.json`;
}

/**
 * @param {string} documentsPath
 * @param {string} content
 * @param {string} [fileName]
 */
function writeBackupFile(documentsPath, content, fileName = backupFileName()) {
  const dir = ensureBackupsDirectory(documentsPath);
  const filePath = path.join(dir, fileName);
  fs.writeFileSync(filePath, content, "utf8");
  return {
    ok: true,
    documentsPath,
    backupsDir: dir,
    filePath,
    fileName,
    bytes: Buffer.byteLength(content, "utf8"),
  };
}

/**
 * Parse trailing sequence from `Name - Mes - 01.pdf`.
 * @param {string} fileName
 * @returns {number | null}
 */
function parsePdfSequence(fileName) {
  const match = String(fileName).match(/ - (\d+)\.pdf$/i);
  if (!match) return null;
  const n = Number(match[1]);
  return Number.isFinite(n) && n > 0 ? n : null;
}

/**
 * Next sequence in a tenant/month folder (01, 02, … 06…).
 * @param {string} dir
 */
function nextPdfSequence(dir) {
  if (!fs.existsSync(dir)) return 1;
  let max = 0;
  for (const name of fs.readdirSync(dir)) {
    if (!name.toLowerCase().endsWith(".pdf")) continue;
    const n = parsePdfSequence(name);
    if (n != null && n > max) max = n;
  }
  return max + 1;
}

/**
 * Keep only the `max` highest sequence PDFs in that month folder.
 * @param {string} dir
 * @param {number} max
 */
function pruneMonthPdfsBySequence(dir, max = MAX_RECEIPT_PDFS_PER_MONTH) {
  if (!fs.existsSync(dir)) return;
  const files = fs
    .readdirSync(dir)
    .filter((name) => name.toLowerCase().endsWith(".pdf"))
    .map((name) => ({
      name,
      full: path.join(dir, name),
      seq: parsePdfSequence(name) ?? 0,
    }))
    .sort((a, b) => a.seq - b.seq);

  const extras = files.length - max;
  if (extras <= 0) return;

  for (let i = 0; i < extras; i += 1) {
    try {
      fs.unlinkSync(files[i].full);
    } catch {
      /* ignore locked files */
    }
  }
}

/**
 * Documents\Habitare\Notificaciones\{Inquilino}\{tipo} - {Mes} {Año} - {id}.pdf
 * @param {string} documentsPath
 * @param {{ tenantFolder: string, fileBase: string }} relative
 * @param {Buffer} pdf
 */
function writeNotificationPdf(documentsPath, relative, pdf) {
  const tenantFolder = String(relative?.tenantFolder ?? "").trim();
  const fileBase = String(relative?.fileBase ?? "").trim();
  if (!tenantFolder || !fileBase) {
    throw new Error("Ruta de notificación incompleta");
  }
  if (
    tenantFolder.includes("..") ||
    fileBase.includes("..") ||
    /[/\\]/.test(tenantFolder) ||
    /[/\\]/.test(fileBase)
  ) {
    throw new Error("Ruta de notificación inválida");
  }

  const dir = path.join(
    habitareDirectory(documentsPath),
    "Notificaciones",
    tenantFolder,
  );
  fs.mkdirSync(dir, { recursive: true });

  const fileName = `${fileBase}.pdf`;
  const filePath = path.join(dir, fileName);
  fs.writeFileSync(filePath, pdf);

  return {
    ok: true,
    documentsPath,
    habitareDir: habitareDirectory(documentsPath),
    filePath,
    fileName,
    bytes: pdf.length,
  };
}

/**
 * Documents\Habitare\{Inquilino}\{Mes Año}\{mensualidad|deposito}\{Inquilino} - {Mes} - 01.pdf
 * Max 5 PDFs per tenant/month/type (al 06 borra el 01).
 * @param {string} documentsPath
 * @param {{ tenantFolder: string, monthFolder: string, typeFolder?: string, fileBase: string }} relative
 * @param {Buffer} pdf
 */
function writeReceiptPdf(documentsPath, relative, pdf) {
  const tenantFolder = String(relative?.tenantFolder ?? "").trim();
  const monthFolder = String(relative?.monthFolder ?? "").trim();
  const typeFolderRaw = String(relative?.typeFolder ?? "mensualidad").trim();
  const typeFolder = typeFolderRaw === "deposito" ? "deposito" : "mensualidad";
  const fileBase = String(relative?.fileBase ?? "").trim();
  if (!tenantFolder || !monthFolder || !fileBase) {
    throw new Error("Ruta de recibo incompleta");
  }
  if (
    tenantFolder.includes("..") ||
    monthFolder.includes("..") ||
    fileBase.includes("..") ||
    /[/\\]/.test(tenantFolder) ||
    /[/\\]/.test(monthFolder) ||
    /[/\\]/.test(fileBase)
  ) {
    throw new Error("Ruta de recibo inválida");
  }

  const dir = path.join(
    habitareDirectory(documentsPath),
    tenantFolder,
    monthFolder,
    typeFolder,
  );
  fs.mkdirSync(dir, { recursive: true });

  const sequence = nextPdfSequence(dir);
  const seqLabel = String(sequence).padStart(2, "0");
  const fileName = `${fileBase} - ${seqLabel}.pdf`;
  const filePath = path.join(dir, fileName);
  fs.writeFileSync(filePath, pdf);
  pruneMonthPdfsBySequence(dir, MAX_RECEIPT_PDFS_PER_MONTH);

  return {
    ok: true,
    documentsPath,
    habitareDir: habitareDirectory(documentsPath),
    filePath,
    fileName,
    sequence,
    bytes: pdf.length,
  };
}

/**
 * @param {string} documentsPath
 */
function ensureHabitareDirectory(documentsPath) {
  const dir = habitareDirectory(documentsPath);
  fs.mkdirSync(dir, { recursive: true });
  ensureBackupsDirectory(documentsPath);
  ensureDbBackupsDirectory(documentsPath);
  return dir;
}

module.exports = {
  habitareDirectory,
  backupsDirectory,
  dbBackupsDirectory,
  ensureBackupsDirectory,
  ensureDbBackupsDirectory,
  ensureHabitareDirectory,
  backupFileName,
  writeBackupFile,
  writeReceiptPdf,
  writeNotificationPdf,
  nextPdfSequence,
  parsePdfSequence,
  pruneMonthPdfsBySequence,
  MAX_RECEIPT_PDFS_PER_MONTH,
};
