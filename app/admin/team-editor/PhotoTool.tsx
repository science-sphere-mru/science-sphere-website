"use client";

import { useEffect, useRef, useState } from "react";
import { savePhotos } from "./actions";
import styles from "../admin.module.css";

// Every Team photo is this size, with the face in the same place, so all faces
// match (the same frame as the original photos on the site).
const W = 560;
const H = 513;
// In every original photo the eyes are 105px apart, with the point between them
// here (measured with the same face finder). New photos are fitted to match.
const EYES = { x: 279.5, y: 265.5, distance: 105 };
// the guide oval for the face (forehead to chin), from the original photos
const FACE = { cx: 281, top: 169, height: 279 };
const MODELS = "https://storage.googleapis.com/mediapipe-models";
const CUT_MODEL = `${MODELS}/image_segmenter/selfie_multiclass_256x256/float32/latest/selfie_multiclass_256x256.tflite`;
const FACE_MODEL = `${MODELS}/face_detector/blaze_face_short_range/float16/latest/blaze_face_short_range.tflite`;

type Step = "choose" | "working" | "align" | "saving";
type Fit = { scale: number; x: number; y: number };

/** The photo, no wider or taller than this, so phones don't run out of memory. */
async function loadPhoto(file: File) {
  const bitmap = await createImageBitmap(file);
  const k = Math.min(1, 1400 / Math.max(bitmap.width, bitmap.height));
  const c = document.createElement("canvas");
  c.width = Math.round(bitmap.width * k);
  c.height = Math.round(bitmap.height * k);
  c.getContext("2d")!.drawImage(bitmap, 0, 0, c.width, c.height);
  bitmap.close();
  return c;
}

/** Already cut out? (a PNG with a lot of see-through pixels) */
function isCutOut(c: HTMLCanvasElement) {
  const d = c.getContext("2d")!.getImageData(0, 0, c.width, c.height).data;
  let clear = 0;
  for (let i = 3; i < d.length; i += 4 * 16) if (d[i] < 200) clear++;
  return clear / (d.length / (4 * 16)) > 0.05;
}

/**
 * Removes the background in the browser (MediaPipe's portrait model): the photo
 * never leaves this device. Also finds the face, for lining it up.
 */
async function vision() {
  const tasks = await import("@mediapipe/tasks-vision");
  return { tasks, files: await tasks.FilesetResolver.forVisionTasks("/mediapipe/wasm") };
}

/** Where the eyes are (the face finder's two eye points), on a white background so cut-outs work too. */
async function findEyes(photo: HTMLCanvasElement) {
  const { tasks, files } = await vision();
  const finder = await tasks.FaceDetector.createFromOptions(files, {
    baseOptions: { modelAssetPath: FACE_MODEL, delegate: "CPU" },
    runningMode: "IMAGE",
  });
  const flat = document.createElement("canvas");
  flat.width = photo.width;
  flat.height = photo.height;
  const g = flat.getContext("2d")!;
  g.fillStyle = "#fff";
  g.fillRect(0, 0, flat.width, flat.height);
  g.drawImage(photo, 0, 0);
  const found = finder.detect(flat).detections[0]?.keypoints;
  finder.close();
  if (!found || found.length < 2) return null;
  return {
    right: { x: found[0].x * photo.width, y: found[0].y * photo.height },
    left: { x: found[1].x * photo.width, y: found[1].y * photo.height },
  };
}

async function cutOut(photo: HTMLCanvasElement) {
  const { tasks, files } = await vision();
  const segmenter = await tasks.ImageSegmenter.createFromOptions(files, {
    baseOptions: { modelAssetPath: CUT_MODEL, delegate: "CPU" },
    runningMode: "IMAGE",
    outputConfidenceMasks: true,
    outputCategoryMask: false,
  });
  const result = segmenter.segment(photo);
  const masks = result.confidenceMasks!;
  const bg = masks[0].getAsFloat32Array(); // 0 = background
  const face = masks[3].getAsFloat32Array(); // 3 = face skin
  const mw = masks[0].width;
  const mh = masks[0].height;
  masks.forEach((m) => m.close());
  segmenter.close();

  // the see-through mask, at the model's size, then smoothly stretched over the photo
  const mask = document.createElement("canvas");
  mask.width = mw;
  mask.height = mh;
  const mctx = mask.getContext("2d")!;
  const md = mctx.createImageData(mw, mh);
  let fx0 = mw, fx1 = 0, fy0 = mh, fy1 = 0;
  for (let i = 0; i < bg.length; i++) {
    md.data[i * 4 + 3] = Math.max(0, Math.min(1, (1 - bg[i] - 0.15) / 0.7)) * 255;
    if (face[i] > 0.5) {
      const x = i % mw, y = (i / mw) | 0;
      fx0 = Math.min(fx0, x); fx1 = Math.max(fx1, x); fy0 = Math.min(fy0, y); fy1 = Math.max(fy1, y);
    }
  }
  mctx.putImageData(md, 0, 0);
  const out = document.createElement("canvas");
  out.width = photo.width;
  out.height = photo.height;
  const g = out.getContext("2d")!;
  g.imageSmoothingQuality = "high";
  g.drawImage(mask, 0, 0, out.width, out.height);
  g.globalCompositeOperation = "source-in";
  g.drawImage(photo, 0, 0);
  const sx = photo.width / mw, sy = photo.height / mh;
  const faceBox = fx1 > fx0 ? { x0: fx0 * sx, x1: fx1 * sx, y0: fy0 * sy, y1: fy1 * sy } : null;
  return { cut: out, faceBox };
}

type Eyes = Awaited<ReturnType<typeof findEyes>>;

/**
 * A starting fit: the eyes exactly where the original photos have theirs; if no
 * eyes were found, the face skin in the oval; failing that, the whole person.
 */
function startingFit(cut: HTMLCanvasElement, eyes: Eyes, faceBox: { x0: number; x1: number; y0: number; y1: number } | null): Fit {
  if (eyes) {
    const distance = Math.hypot(eyes.left.x - eyes.right.x, eyes.left.y - eyes.right.y);
    if (distance > 4) {
      const scale = EYES.distance / distance;
      const mx = (eyes.left.x + eyes.right.x) / 2, my = (eyes.left.y + eyes.right.y) / 2;
      return { scale, x: EYES.x - mx * scale, y: EYES.y - my * scale };
    }
  }
  if (faceBox) {
    const scale = FACE.height / (faceBox.y1 - faceBox.y0);
    return { scale, x: FACE.cx - ((faceBox.x0 + faceBox.x1) / 2) * scale, y: FACE.top - faceBox.y0 * scale };
  }
  const scale = (H * 0.92) / cut.height;
  return { scale, x: (W - cut.width * scale) / 2, y: H - cut.height * scale };
}

/** The colour picture in the Team frame. */
function render(cut: HTMLCanvasElement, fit: Fit) {
  const c = document.createElement("canvas");
  c.width = W;
  c.height = H;
  const g = c.getContext("2d")!;
  g.imageSmoothingQuality = "high";
  g.drawImage(cut, fit.x, fit.y, cut.width * fit.scale, cut.height * fit.scale);
  return c;
}

/**
 * The ID card's black and white: grey, then stretched so the photo's own darkest
 * tones go nearly black and its brightest go white (how the original cards were made).
 */
function blackAndWhite(colour: HTMLCanvasElement) {
  const c = document.createElement("canvas");
  c.width = W;
  c.height = H;
  const g = c.getContext("2d")!;
  g.drawImage(colour, 0, 0);
  const img = g.getImageData(0, 0, W, H);
  const d = img.data;
  const lumas: number[] = [];
  for (let i = 0; i < d.length; i += 4) if (d[i + 3] > 200) lumas.push(0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2]);
  lumas.sort((a, b) => a - b);
  const lo = lumas[Math.floor(lumas.length * 0.01)] ?? 0;
  const hi = lumas[Math.floor(lumas.length * 0.94)] ?? 255;
  const k = 255 / Math.max(1, hi - lo);
  for (let i = 0; i < d.length; i += 4) {
    const v = Math.max(0, Math.min(255, (0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2] - lo) * k));
    d[i] = d[i + 1] = d[i + 2] = v;
  }
  g.putImageData(img, 0, 0);
  return c;
}

/** WebP where the browser can make it (smaller), otherwise PNG (Safari on older iPhones). */
function toFile(c: HTMLCanvasElement, name: string) {
  return new Promise<File>((resolve) =>
    c.toBlob(
      (b) => {
        const type = b?.type === "image/webp" ? "image/webp" : "image/png";
        resolve(new File([b!], `${name}.${type === "image/webp" ? "webp" : "png"}`, { type }));
      },
      "image/webp",
      0.9,
    ),
  );
}

export default function PhotoTool({ id }: { id: string }) {
  const [step, setStep] = useState<Step>("choose");
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const [cut, setCut] = useState<HTMLCanvasElement | null>(null);
  const [fit, setFit] = useState<Fit>({ scale: 1, x: 0, y: 0 });
  const [baseScale, setBaseScale] = useState(1);
  const stageRef = useRef<HTMLCanvasElement>(null);
  const colourRef = useRef<HTMLCanvasElement>(null);
  const bwRef = useRef<HTMLCanvasElement>(null);
  const drag = useRef<{ x: number; y: number } | null>(null);

  // redraw the stage and the two results whenever the fit changes
  useEffect(() => {
    if (!cut || step !== "align") return;
    const colour = render(cut, fit);
    const bw = blackAndWhite(colour);
    for (const [ref, src] of [[stageRef, colour], [colourRef, colour], [bwRef, bw]] as const) {
      const g = ref.current?.getContext("2d");
      if (g) {
        g.clearRect(0, 0, W, H);
        g.drawImage(src, 0, 0);
      }
    }
  }, [cut, fit, step]);

  const choose = async (file: File | undefined) => {
    if (!file) return;
    setMessage(null);
    if (!file.type.startsWith("image/")) {
      setMessage({ ok: false, text: "That isn't a photo. Choose a JPG or PNG." });
      return;
    }
    setStep("working");
    try {
      const photo = await loadPhoto(file);
      const done = isCutOut(photo) ? { cut: photo, faceBox: null } : await cutOut(photo);
      const eyes = await findEyes(photo).catch(() => null);
      const start = startingFit(done.cut, eyes, done.faceBox);
      setCut(done.cut);
      setFit(start);
      setBaseScale(start.scale);
      setStep("align");
    } catch (err) {
      console.error(err);
      setStep("choose");
      setMessage({ ok: false, text: "That photo couldn't be read. Try another, or a JPG or PNG." });
    }
  };

  // dragging moves the photo; the slider zooms around the middle of the face
  const toFrame = (dx: number) => (stageRef.current ? (dx * W) / stageRef.current.getBoundingClientRect().width : dx);
  const zoomTo = (scale: number) =>
    setFit((f) => {
      const cx = FACE.cx, cy = FACE.top + FACE.height / 2;
      const k = scale / f.scale;
      return { scale, x: cx - (cx - f.x) * k, y: cy - (cy - f.y) * k };
    });

  const clear = () => {
    for (const ref of [stageRef, colourRef, bwRef]) ref.current?.getContext("2d")?.clearRect(0, 0, W, H);
    setCut(null);
    setStep("choose");
  };

  const save = async () => {
    if (!cut) return;
    setStep("saving");
    const colour = render(cut, fit);
    const form = new FormData();
    form.set("id", id);
    form.set("bust", await toFile(colour, "bust"));
    form.set("card", await toFile(blackAndWhite(colour), "card"));
    form.set("aspect", String(W / H));
    const res = await savePhotos(form);
    setMessage({ ok: res.ok, text: res.message });
    if (res.ok) clear();
    else setStep("align");
  };

  return (
    <div className={styles.panel} style={{ marginTop: 28 }}>
      <p className="label">photo</p>
      <div className={styles.photoSteps}>
        <div className={styles.photoStep}>
          <p className="label">1 {"//"} upload</p>
          <h3>Choose a photo</h3>
          <label className={styles.drop}>
            <input type="file" accept="image/*" onChange={(e) => choose(e.target.files?.[0])} disabled={step === "working" || step === "saving"} />
            {step === "working" ? "Removing the background… (the first time takes a few seconds)" : "Tap to choose a photo"}
          </label>
          <p className={styles.note} style={{ marginTop: 10 }}>For the cleanest cut-out:</p>
          <ul className={styles.guideList}>
            <li>A plain, light wall behind you</li>
            <li>Face the camera, head and shoulders in the frame</li>
            <li>Even light on your face, no strong shadows</li>
            <li>No sunglasses; a phone camera is fine</li>
          </ul>
          <p className={styles.note} style={{ marginTop: 8 }}>The photo is cut out on this device; it&apos;s only uploaded when you press Use this photo.</p>
        </div>

        <div className={styles.photoStep}>
          <p className="label">2 {"//"} line it up</p>
          <h3>Fit your face in the oval, eyes on the line</h3>
          <div className={styles.stage}>
            <canvas
              ref={stageRef}
              width={W}
              height={H}
              onPointerDown={(e) => {
                (e.target as HTMLElement).setPointerCapture(e.pointerId);
                drag.current = { x: e.clientX, y: e.clientY };
              }}
              onPointerMove={(e) => {
                if (!drag.current) return;
                const dx = toFrame(e.clientX - drag.current.x), dy = toFrame(e.clientY - drag.current.y);
                drag.current = { x: e.clientX, y: e.clientY };
                setFit((f) => ({ ...f, x: f.x + dx, y: f.y + dy }));
              }}
              onPointerUp={() => (drag.current = null)}
              onPointerCancel={() => (drag.current = null)}
              aria-label="Your photo. Drag to move it."
            />
            <svg viewBox={`0 0 ${W} ${H}`} className={styles.guide} aria-hidden="true">
              <ellipse cx={FACE.cx} cy={FACE.top + FACE.height / 2} rx={118} ry={FACE.height / 2 + 6} />
              {/* where the eyes go */}
              <path d={`M ${EYES.x - 80} ${EYES.y} H ${EYES.x - 30} M ${EYES.x + 30} ${EYES.y} H ${EYES.x + 80}`} />
              <path d={`M 40 ${H - 2} C 90 ${H - 75}, 190 ${H - 80}, 220 ${H - 95} M ${W - 40} ${H - 2} C ${W - 90} ${H - 75}, ${W - 190} ${H - 80}, ${W - 220} ${H - 95}`} />
            </svg>
            {!cut && <span className={styles.stageEmpty}>Your photo appears here</span>}
          </div>
          <label className={styles.zoom}>
            <span aria-hidden="true">−</span>
            <input
              type="range"
              min={0.4}
              max={2.5}
              step={0.01}
              value={fit.scale / baseScale}
              onChange={(e) => zoomTo(Number(e.target.value) * baseScale)}
              disabled={!cut}
              aria-label="Zoom"
            />
            <span aria-hidden="true">+</span>
          </label>
          <p className={styles.note}>Drag to move, slide to zoom. The oval is the same for everyone, so all faces match in size.</p>
        </div>

        <div className={styles.photoStep}>
          <p className="label">3 {"//"} done, automatically</p>
          <h3>Team page and ID card versions</h3>
          <div className={styles.photoPair}>
            <canvas ref={colourRef} width={W} height={H} aria-label="Colour version, for the Team page" />
            <canvas ref={bwRef} width={W} height={H} aria-label="Black and white version, for the ID card" />
          </div>
          <p className={styles.note} style={{ marginTop: 8 }}>Colour for the Team page, black and white for the ID card.</p>
          <div className={styles.actions} style={{ marginTop: 10 }}>
            <button type="button" className={styles.button} onClick={save} disabled={step !== "align"}>
              {step === "saving" ? "Saving…" : "Use this photo"}
            </button>
            <button
              type="button"
              className={`${styles.button} ${styles.ghost}`}
              onClick={clear}
              disabled={!cut}
            >
              Try another
            </button>
          </div>
        </div>
      </div>
      {message && (
        <p className={`${styles.message} ${message.ok ? styles.ok : styles.error}`} role="status">
          {message.text}
        </p>
      )}
      <p className={styles.note} style={{ marginTop: 12 }}>
        Background not coming out cleanly? Upload a photo that&apos;s already cut out (a PNG with a see-through background,
        e.g. from Canva&apos;s background remover) and it skips straight to step 2.
      </p>
    </div>
  );
}
