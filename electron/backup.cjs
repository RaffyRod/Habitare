const fs = require("fs");
const path = require("path");

/**
 * OS-localized Documents path → Habitare
 * (Documents / Mis documentos / etc. depending on Windows language).
 * @param {string} documentsPath
 */
function habitareDirectory(documentsPath) {
  return path.join(documentsPath, "Habitare");
}

/**
 * OS-localized Documents path → Habitare\backups
 * @param {string} documentsPath
 */
function backupsDirectory(documentsPath) {
  return path.join(habitareDirectory(documentsPath), "backups");
}

/**
 * Create Habitare + backups folders under the user's Documents folder.
 * @param {string} documentsPath
 */
function ensureBackupsDirectory(documentsPath) {
  const dir = backupsDirectory(documentsPath);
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
 * Persist backup JSON under the real Documents / Mis documentos folder.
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

module.exports = {
  habitareDirectory,
  backupsDirectory,
  ensureBackupsDirectory,
  backupFileName,
  writeBackupFile,
};
