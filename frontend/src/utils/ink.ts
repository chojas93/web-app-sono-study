// Shared freehand-ink helpers for sketches and handwritten notes (paths in a fixed coordinate space).
import type { Stroke } from "@/src/store/sketches";

// Ink colours are fixed (the paper is always white), so they don't follow the app theme.
export const INKS = ["#1A1918", "#D64545", "#2F6FDE", "#2E9E5B", "#E8A317"];
export const SIZES = [4, 9, 18];
export const ERASER_R: Record<number, number> = { 4: 22, 9: 40, 18: 70 }; // eraser radius (sketch units) per size

// The points a stroke was drawn from: toPath writes "M p0 Q p1 mid Q p2 mid … L pn", so only the M point, each Q's
// first pair and the final L point are real (the midpoints are derived). Gaps are filled so none is wider than `step`.
export const strokePoints = (d: string, step: number) => {
  const raw: number[][] = [];
  for (const [, cmd, args] of d.matchAll(/([MQLl])([^MQLl]*)/g)) {
    const n = (args.match(/-?\d+(?:\.\d+)?/g) ?? []).map(Number);
    if (cmd === "M" || cmd === "Q" || cmd === "L") raw.push([n[0], n[1]]);
  }
  const out: number[][] = [];
  raw.forEach((p, i) => {
    const q = raw[i - 1];
    if (q) {
      const k = Math.floor(Math.hypot(p[0] - q[0], p[1] - q[1]) / step);
      for (let j = 1; j < k; j++)
        out.push([
          q[0] + ((p[0] - q[0]) * j) / k,
          q[1] + ((p[1] - q[1]) * j) / k,
        ]);
    }
    out.push(p);
  });
  return out;
};

// Erase only the part of each stroke under the eraser: strokes are split into the pieces that remain.
export const eraseAt = (strokes: Stroke[], x: number, y: number, r: number) => {
  let changed = false;
  const next = strokes.flatMap((s) => {
    const pts = strokePoints(s.d, r / 3);
    const hit = (p: number[]) =>
      Math.hypot(p[0] - x, p[1] - y) <= r + s.width / 2;
    if (!pts.some(hit)) return [s];
    changed = true;
    const pieces: number[][][] = [[]];
    pts.forEach((p) =>
      hit(p)
        ? pieces[pieces.length - 1].length && pieces.push([])
        : pieces[pieces.length - 1].push(p),
    );
    return pieces
      .filter((pc) => pc.length > 1)
      .map((pc) => ({ ...s, d: toPath(pc) }));
  });
  return changed ? next : strokes;
};

export const ring = (x: number, y: number, r: number) =>
  `M${x - r} ${y} a${r} ${r} 0 1 0 ${2 * r} 0 a${r} ${r} 0 1 0 ${-2 * r} 0`;

// Coordinates keep one decimal so fine handwriting isn't snapped to a coarse grid.
const f = (v: number) => String(Math.round(v * 10) / 10);
export const toPath = (pts: number[][]) => {
  if (pts.length === 1) return `M${f(pts[0][0])} ${f(pts[0][1])} l0.1 0`;
  let d = `M${f(pts[0][0])} ${f(pts[0][1])}`;
  for (let i = 1; i < pts.length - 1; i++) {
    const mx = (pts[i][0] + pts[i + 1][0]) / 2;
    const my = (pts[i][1] + pts[i + 1][1]) / 2;
    d += ` Q${f(pts[i][0])} ${f(pts[i][1])} ${f(mx)} ${f(my)}`;
  }
  const l = pts[pts.length - 1];
  return d + ` L${f(l[0])} ${f(l[1])}`;
};
