// Copies two browser tools from the installed packages into public/, so the
// dashboard loads them from this site instead of a third-party server:
//   public/mediapipe/wasm   the photo tool's background remover (MediaPipe, Apache-2.0)
//   public/pdfjs            the PDF reader that turns an issue's PDF into pages (pdf.js, Apache-2.0)
// Runs by itself before `npm run dev` and `npm run build`; the copies aren't kept in git.
import { cpSync, existsSync, mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const copies = [
  ["node_modules/@mediapipe/tasks-vision/wasm", "public/mediapipe/wasm"],
  ["node_modules/pdfjs-dist/legacy/build/pdf.worker.min.mjs", "public/pdfjs/pdf.worker.min.mjs"],
];
for (const [from, to] of copies) {
  if (!existsSync(join(root, from))) {
    console.warn(`copy-vendor: ${from} is missing; run npm install`);
    continue;
  }
  mkdirSync(dirname(join(root, to)), { recursive: true });
  cpSync(join(root, from), join(root, to), { recursive: true });
}
console.log("copy-vendor: copied the photo tool's and PDF tool's files into public/");
