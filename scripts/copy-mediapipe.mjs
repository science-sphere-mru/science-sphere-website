// Copies the background-removal engine (MediaPipe, Apache-2.0) from the installed
// package into public/mediapipe/, so the dashboard's photo tool loads it from this
// site instead of a third-party server. Runs by itself before `npm run dev` and
// `npm run build`; the copied files aren't kept in git.
import { cpSync, existsSync, mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const from = join(root, "node_modules/@mediapipe/tasks-vision/wasm");
const to = join(root, "public/mediapipe/wasm");
if (!existsSync(from)) {
  console.warn("copy-mediapipe: @mediapipe/tasks-vision isn't installed; run npm install");
  process.exit(0);
}
mkdirSync(to, { recursive: true });
cpSync(from, to, { recursive: true });
console.log("copy-mediapipe: copied the photo tool's engine to public/mediapipe/wasm");
