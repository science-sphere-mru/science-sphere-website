"use client";

import type { Box, Hotspot } from "@/lib/issues";

// Every page image is this wide (the same as the existing issues' pages).
export const PAGE_WIDTH = 1500;

export type ReadPage = { blob: Blob; ext: "webp" | "jpg" };
export type Found = { links: number; qr: number; jumps: number };

/** WebP where the browser can make it, otherwise JPEG (Safari on some iPhones). */
function encode(canvas: HTMLCanvasElement): Promise<ReadPage> {
  return new Promise((resolve) =>
    canvas.toBlob(
      (webp) => {
        if (webp && webp.type === "image/webp") return resolve({ blob: webp, ext: "webp" });
        canvas.toBlob((jpg) => resolve({ blob: jpg!, ext: "jpg" }), "image/jpeg", 0.86);
      },
      "image/webp",
      0.86,
    ),
  );
}

const pct = (v: number) => Math.round(v * 1000) / 10;
const overlap = (a: Box, b: Box) => {
  const w = Math.max(0, Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x));
  const h = Math.max(0, Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y));
  return (w * h) / Math.min(a.w * a.h, b.w * b.h);
};
const site = (href: string) => href.replace(/^https?:\/\//, "").split("/")[0];

/**
 * QR codes on a page, read and turned into links. Finds one, paints over it,
 * and looks again, so several on one page are all found.
 */
async function readQrCodes(canvas: HTMLCanvasElement, page: number, existing: Hotspot[]): Promise<Hotspot[]> {
  const jsQR = (await import("jsqr")).default;
  // a smaller copy is quicker and still reads printed codes well
  const k = Math.min(1, 1000 / canvas.width);
  const c = document.createElement("canvas");
  c.width = Math.round(canvas.width * k);
  c.height = Math.round(canvas.height * k);
  const g = c.getContext("2d", { willReadFrequently: true })!;
  g.drawImage(canvas, 0, 0, c.width, c.height);
  const found: Hotspot[] = [];
  for (let tries = 0; tries < 8; tries++) {
    const img = g.getImageData(0, 0, c.width, c.height);
    const code = jsQR(img.data, c.width, c.height, { inversionAttempts: "attemptBoth" });
    if (!code) break;
    const l = code.location;
    const xs = [l.topLeftCorner.x, l.topRightCorner.x, l.bottomLeftCorner.x, l.bottomRightCorner.x];
    const ys = [l.topLeftCorner.y, l.topRightCorner.y, l.bottomLeftCorner.y, l.bottomRightCorner.y];
    const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
    // paint it out so the next look finds the next code
    g.fillStyle = "#fff";
    g.fillRect(x0 - 4, y0 - 4, x1 - x0 + 8, y1 - y0 + 8);
    const href = code.data.trim();
    if (!/^https?:\/\//i.test(href)) continue;
    const box = { x: pct(x0 / c.width), y: pct(y0 / c.height), w: pct((x1 - x0) / c.width), h: pct((y1 - y0) / c.height) };
    // a QR code that's already a link in the PDF doesn't need a second box
    if (existing.some((h) => h.page === page && overlap(h.box, box) > 0.5)) continue;
    found.push({ kind: "link", page, href, label: `Open link: ${site(href)}`, box });
  }
  return found;
}

/**
 * Reads a PDF in the browser: every page drawn as an image (PAGE_WIDTH wide),
 * its web links and links to other pages, and its QR codes. Nothing is uploaded here.
 */
export async function readPdf(file: File, onPage: (done: number, total: number) => void) {
  const pdfjs = await import("pdfjs-dist/legacy/build/pdf.mjs");
  pdfjs.GlobalWorkerOptions.workerSrc = "/pdfjs/pdf.worker.min.mjs";
  const task = pdfjs.getDocument({ data: new Uint8Array(await file.arrayBuffer()) });
  const doc = await task.promise;
  const pages: ReadPage[] = [];
  const hotspots: Hotspot[] = [];
  const found: Found = { links: 0, qr: 0, jumps: 0 };

  for (let n = 1; n <= doc.numPages; n++) {
    const page = await doc.getPage(n);
    const base = page.getViewport({ scale: 1 });
    const viewport = page.getViewport({ scale: PAGE_WIDTH / base.width });
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(viewport.width);
    canvas.height = Math.round(viewport.height);
    await page.render({ canvas, viewport }).promise;

    // the PDF's own links
    for (const a of await page.getAnnotations()) {
      if (a.subtype !== "Link" || !a.rect) continue;
      const [x1, y1] = viewport.convertToViewportPoint(a.rect[0], a.rect[1]);
      const [x2, y2] = viewport.convertToViewportPoint(a.rect[2], a.rect[3]);
      const box = {
        x: pct(Math.min(x1, x2) / canvas.width),
        y: pct(Math.min(y1, y2) / canvas.height),
        w: pct(Math.abs(x2 - x1) / canvas.width),
        h: pct(Math.abs(y2 - y1) / canvas.height),
      };
      if (box.w <= 0 || box.h <= 0) continue;
      if (a.url && /^(https?:\/\/|mailto:)/i.test(a.url)) {
        hotspots.push({ kind: "link", page: n, href: a.url, label: a.url.startsWith("mailto:") ? `Email ${a.url.slice(7)}` : `Open link: ${site(a.url)}`, box });
        found.links++;
      } else if (a.dest) {
        try {
          const dest = typeof a.dest === "string" ? await doc.getDestination(a.dest) : a.dest;
          const to = dest ? (await doc.getPageIndex(dest[0])) + 1 : 0;
          if (to >= 1 && to <= doc.numPages && to !== n) {
            hotspots.push({ kind: "page", page: n, to, label: `Go to page ${to}`, box });
            found.jumps++;
          }
        } catch {
          // a link to somewhere the PDF can't say: leave it for drawing by hand
        }
      }
    }

    const qr = await readQrCodes(canvas, n, hotspots);
    hotspots.push(...qr);
    found.qr += qr.length;

    pages.push(await encode(canvas));
    canvas.width = canvas.height = 0; // let the browser free the memory
    page.cleanup();
    onPage(n, doc.numPages);
  }
  await task.destroy();
  return { pages, hotspots, found };
}

/** Page images (when not using a PDF): each one resized to PAGE_WIDTH, with its QR codes read. */
export async function readImages(files: File[], onPage: (done: number, total: number) => void) {
  const pages: ReadPage[] = [];
  const hotspots: Hotspot[] = [];
  for (const [i, file] of files.entries()) {
    const bitmap = await createImageBitmap(file);
    const canvas = document.createElement("canvas");
    canvas.width = PAGE_WIDTH;
    canvas.height = Math.round((bitmap.height / bitmap.width) * PAGE_WIDTH);
    const g = canvas.getContext("2d")!;
    g.imageSmoothingQuality = "high";
    g.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    bitmap.close();
    hotspots.push(...(await readQrCodes(canvas, i + 1, hotspots)));
    pages.push(await encode(canvas));
    canvas.width = canvas.height = 0;
    onPage(i + 1, files.length);
  }
  return { pages, hotspots, found: { links: 0, qr: hotspots.length, jumps: 0 } as Found };
}

/** A cover image, 600 wide (the size of the existing covers). */
export async function readCover(file: File) {
  const bitmap = await createImageBitmap(file);
  const canvas = document.createElement("canvas");
  canvas.width = 600;
  canvas.height = Math.round((bitmap.height / bitmap.width) * 600);
  canvas.getContext("2d")!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  return encode(canvas);
}
