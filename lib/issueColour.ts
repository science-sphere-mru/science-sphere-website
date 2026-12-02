// Issue colours for the dashboard: a few from the site's palettes to pick from
// (any other colour works too), and the darker folder tab worked out from it.

export const ISSUE_SWATCHES = [
  { name: "Lime", hex: "#e6f9af" },
  { name: "Olive", hex: "#aab026" },
  { name: "Sky", hex: "#62c4da" },
  { name: "Ink", hex: "#0b0c0e" },
  { name: "Coral", hex: "#fa855a" },
  { name: "Peach", hex: "#ffde96" },
  { name: "Orchid", hex: "#e58ef6" },
  { name: "Pink", hex: "#ff6b9a" },
  { name: "Navy", hex: "#1b4079" },
];

/** The folder tab: the same hue, deep and a little muted, dark enough for light text (like the existing tabs). */
export function tabFor(hex: string) {
  const n = parseInt(hex.slice(1), 16);
  const [r, g, b] = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => v / 255);
  const max = Math.max(r, g, b), min = Math.min(r, g, b);
  let h = 0;
  const d = max - min;
  if (d) {
    if (max === r) h = ((g - b) / d) % 6;
    else if (max === g) h = (b - r) / d + 2;
    else h = (r - g) / d + 4;
    h *= 60;
    if (h < 0) h += 360;
  }
  // greys and near-black stay grey; colours keep their hue, muted a little
  const s = d > 0.08 ? Math.min(0.65, Math.max(0.3, d / (1 - Math.abs(max + min - 1)))) : 0;
  const l = 0.2;
  // back to a colour
  const c = (1 - Math.abs(2 * l - 1)) * s;
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
  const m = l - c / 2;
  const [r1, g1, b1] = h < 60 ? [c, x, 0] : h < 120 ? [x, c, 0] : h < 180 ? [0, c, x] : h < 240 ? [0, x, c] : h < 300 ? [x, 0, c] : [c, 0, x];
  return "#" + [r1, g1, b1].map((v) => Math.round((v + m) * 255).toString(16).padStart(2, "0")).join("");
}
