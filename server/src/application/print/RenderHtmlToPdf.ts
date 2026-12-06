/**
 * Render self-contained HTML to a Letter PDF via Playwright Chromium.
 */
export async function renderHtmlToPdf(html: string): Promise<Buffer> {
  const { chromium } = await import("@playwright/test");
  const browser = await chromium.launch({
    headless: true,
  });
  try {
    const page = await browser.newPage();
    await page.setContent(html, { waitUntil: "networkidle" });
    // String form avoids DOM typings in the Node/server TS project.
    await page.evaluate(`() => Promise.all(
      Array.from(document.images || []).map((img) => {
        if (img.complete && img.naturalWidth > 0) return Promise.resolve();
        return new Promise((resolve) => {
          img.addEventListener("load", resolve, { once: true });
          img.addEventListener("error", resolve, { once: true });
        });
      })
    )`);
    const pdf = await page.pdf({
      format: "Letter",
      printBackground: true,
      preferCSSPageSize: true,
      margin: {
        top: "0.45in",
        right: "0.45in",
        bottom: "0.45in",
        left: "0.45in",
      },
    });
    return Buffer.from(pdf);
  } finally {
    await browser.close();
  }
}
