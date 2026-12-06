/**
 * Headless check: HTML receipt → printToPDF → valid %PDF bytes.
 * Run: pnpm exec electron electron/validate-print-pdf.cjs
 */
const { app, BrowserWindow } = require("electron");
const fs = require("fs");
const os = require("os");
const path = require("path");

const sampleHtml = `<!DOCTYPE html>
<html lang="es"><head><meta charset="utf-8" />
<style>
  @page { size: 8.5in 11in; margin: 0.45in; }
  body { font-family: "Segoe UI", sans-serif; margin: 0; }
  h1 { color: #0b3d2e; }
</style></head>
<body>
  <h1>Recibo de pago de alquiler</h1>
  <p>No. VAL-001 · Fecha: 02/12/2026</p>
  <p>Inquilino: Frank Encarnacion Pérez · Apt 1A</p>
  <p>Total: RD$ 10,000.00</p>
</body></html>`;

app.whenReady().then(async () => {
  const htmlPath = path.join(
    os.tmpdir(),
    `habitare-validate-${Date.now()}.html`,
  );
  const pdfPath = path.join(os.tmpdir(), `habitare-validate-${Date.now()}.pdf`);
  fs.writeFileSync(htmlPath, sampleHtml, "utf8");

  const win = new BrowserWindow({
    width: 900,
    height: 1200,
    show: false,
    webPreferences: { contextIsolation: true, nodeIntegration: false },
  });

  try {
    await win.loadFile(htmlPath);
    const pdf = await win.webContents.printToPDF({
      printBackground: true,
      preferCSSPageSize: true,
      pageSize: "Letter",
    });
    fs.writeFileSync(pdfPath, pdf);

    const header = pdf.subarray(0, 4).toString();
    const ok = header === "%PDF" && pdf.length > 500;
    console.log(
      JSON.stringify({
        ok,
        header,
        bytes: pdf.length,
        pdfPath,
      }),
    );
    if (!ok) {
      app.exit(1);
      return;
    }
    app.exit(0);
  } catch (error) {
    console.error(error);
    app.exit(1);
  } finally {
    if (!win.isDestroyed()) win.destroy();
    try {
      fs.unlinkSync(htmlPath);
    } catch {
      /* ignore */
    }
  }
});
