// HTML to PDF with headless Chrome (Playwright). One browser is shared and closed when idle;
// at most two PDFs render at once so exports cannot starve the API.
import { type Browser, chromium } from "playwright-core";

const MAX_PARALLEL = 2;
const IDLE_MS = 5 * 60_000;

let browser: Promise<Browser> | null = null;
let idle: NodeJS.Timeout | undefined;
let active = 0;
const waiting: (() => void)[] = [];

export class PdfUnavailable extends Error {}

function getBrowser() {
  browser ??= chromium
    .launch(
      // Production: PDF_CHROME_PATH points at an installed Chromium; locally Google Chrome is used.
      {
        ...(process.env.PDF_CHROME_PATH
          ? { executablePath: process.env.PDF_CHROME_PATH }
          : { channel: "chrome" }),
        // Playwright would otherwise catch these signals and keep the API alive on restart.
        handleSIGINT: false,
        handleSIGTERM: false,
        handleSIGHUP: false,
      },
    )
    .then((b) => {
      // Chrome crashed or was closed: start a new one on the next export.
      b.on("disconnected", () => {
        browser = null;
      });
      return b;
    })
    .catch((error) => {
      browser = null;
      throw new PdfUnavailable(`Chrome could not start: ${error.message}`);
    });
  return browser;
}

async function acquire() {
  if (active >= MAX_PARALLEL) await new Promise<void>((resolve) => waiting.push(resolve));
  active += 1;
  clearTimeout(idle);
}

function release() {
  active -= 1;
  waiting.shift()?.();
  if (!active)
    idle = setTimeout(() => {
      const b = browser;
      browser = null;
      b?.then((x) => x.close()).catch(() => {});
    }, IDLE_MS);
}

/** Renders a full HTML document to an A4 PDF with page numbers in the footer. */
export async function htmlToPdf(html: string, footerLeft: string): Promise<Buffer> {
  await acquire();
  try {
    const page = await (await getBrowser()).newPage().catch(async () => {
      browser = null; // Closed between exports: one fresh browser, then give up.
      return (await getBrowser()).newPage();
    });
    try {
      await page.setContent(html, { waitUntil: "load", timeout: 60_000 });
      return await page.pdf({
        format: "A4",
        printBackground: true,
        margin: { top: "14mm", bottom: "16mm", left: "14mm", right: "14mm" },
        displayHeaderFooter: true,
        headerTemplate: "<span></span>",
        footerTemplate: `<div style="width:100%;padding:0 14mm;font:8px Helvetica,Arial,sans-serif;color:#8a8a99;display:flex;justify-content:space-between">
          <span>${footerLeft}</span><span>Halaman <span class="pageNumber"></span> dari <span class="totalPages"></span></span></div>`,
      });
    } finally {
      await page.close();
    }
  } finally {
    release();
  }
}
