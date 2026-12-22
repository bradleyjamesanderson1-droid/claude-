const TAU = Math.PI * 2;
const r2 = (v) => Math.round(v * 100) / 100;

export const toPath = (pts) => 'M' + pts.map(([x, y]) => `${r2(x)} ${r2(y)}`).join('L') + 'Z';

// ---- Head -----------------------------------------------------------------

// |x/a|^n + |y/b|^n = 1
export function superellipse(a, b, n, count = 180) {
  const pts = [];
  for (let i = 0; i < count; i++) {
    const t = (i / count) * TAU;
    const c = Math.cos(t);
    const s = Math.sin(t);
    pts.push([a * Math.sign(c) * Math.abs(c) ** (2 / n), b * Math.sign(s) * Math.abs(s) ** (2 / n)]);
  }
  return pts;
}

// Half-width of the superellipse at height y.
export const halfWidthAt = (a, b, n, y) => a * Math.max(0, 1 - Math.abs(y / b) ** n) ** (1 / n);

// ---- Eye outlines ---------------------------------------------------------
// Every eye is a closed outline with the same number of points, so any eye can
// morph into any other by interpolating the points.

export const EYE_POINTS = 128;

function resample(pts, count = EYE_POINTS) {
  // Same winding for all shapes, starting from the point nearest the top.
  let area = 0;
  pts.forEach(([x, y], i) => {
    const [x2, y2] = pts[(i + 1) % pts.length];
    area += x * y2 - x2 * y;
  });
  const ring = area < 0 ? [...pts].reverse() : [...pts];
  let start = 0;
  ring.forEach(([x, y], i) => {
    if (y + Math.abs(x) * 0.5 < ring[start][1] + Math.abs(ring[start][0]) * 0.5) start = i;
  });
  const p = [...ring.slice(start), ...ring.slice(0, start)];
  p.push(p[0]);

  const at = [0];
  for (let i = 1; i < p.length; i++) at.push(at[i - 1] + Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]));
  const total = at[at.length - 1];
  const out = [];
  for (let k = 0, i = 1; k < count; k++) {
    const d = (k / count) * total;
    while (at[i] < d) i++;
    const f = (d - at[i - 1]) / (at[i] - at[i - 1] || 1);
    out.push([p[i - 1][0] + (p[i][0] - p[i - 1][0]) * f, p[i - 1][1] + (p[i][1] - p[i - 1][1]) * f]);
  }
  return out;
}

// Outline of a thick, round-capped line.
function thicken(line, width) {
  const r = width / 2;
  const left = [];
  const right = [];
  const normal = (i) => {
    const [x1, y1] = line[Math.max(i - 1, 0)];
    const [x2, y2] = line[Math.min(i + 1, line.length - 1)];
    const len = Math.hypot(x2 - x1, y2 - y1) || 1;
    return [-(y2 - y1) / len, (x2 - x1) / len];
  };
  line.forEach(([x, y], i) => {
    const [nx, ny] = normal(i);
    left.push([x + nx * r, y + ny * r]);
    right.push([x - nx * r, y - ny * r]);
  });
  const cap = ([x, y], [nx, ny], dir) =>
    Array.from({ length: 9 }, (_, i) => {
      const a = Math.atan2(ny, nx) + dir * Math.PI * ((i + 1) / 10);
      return [x + Math.cos(a) * r, y + Math.sin(a) * r];
    });
  const end = line.length - 1;
  return [...left, ...cap(line[end], normal(end), -1), ...right.reverse(), ...cap(line[0], normal(0).map((v) => -v), -1)];
}

const curve = (count, fn) => Array.from({ length: count + 1 }, (_, i) => fn(i / count));
const polyline = (pts) =>
  pts.slice(1).flatMap((b, i) => curve(8, (t) => [pts[i][0] + (b[0] - pts[i][0]) * t, pts[i][1] + (b[1] - pts[i][1]) * t]).slice(i ? 1 : 0));
const ellipse = (rx, ry) => curve(63, (t) => [Math.cos((t * 63 * TAU) / 64) * rx, Math.sin((t * 63 * TAU) / 64) * ry]);

const SHAPES = {
  oval: ({ rx = 13, ry = 18 }) => ellipse(rx, ry),
  // bend > 0 is an arch (happy), bend < 0 a cup (asleep), 0 a flat bar
  arc: ({ width = 36, bend = 16, weight = 9 }) =>
    thicken(curve(28, (t) => [(-Math.cos(t * Math.PI) * width) / 2, bend * (0.5 - Math.sin(t * Math.PI))]), weight),
  ring: ({ r = 18, weight = 8 }) =>
    thicken(curve(60, (t) => [Math.sin(t * TAU * 0.998) * r, -Math.cos(t * TAU * 0.998) * r]), weight),
  heart: ({ size = 21 }) =>
    curve(79, (u) => {
      const t = (u * 79 * TAU) / 80;
      const x = 16 * Math.sin(t) ** 3;
      const y = 13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t);
      return [(x / 16) * size, (-(y + 2.5) / 16) * size];
    }),
  star: ({ r = 24, inner = 0.48 }) =>
    curve(9, (t) => {
      const i = Math.round(t * 9);
      const a = (i * TAU) / 10 - TAU / 4;
      return [Math.cos(a) * r * (i % 2 ? inner : 1), Math.sin(a) * r * (i % 2 ? inner : 1) + 1.5];
    }),
  cross: ({ r = 19, weight = 9 }) => {
    const w = weight / 2;
    const plus = [[-w, -r], [w, -r], [w, -w], [r, -w], [r, w], [w, w], [w, r], [-w, r], [-w, w], [-r, w], [-r, -w], [-w, -w]];
    return plus.map(([x, y]) => [(x - y) * Math.SQRT1_2, (x + y) * Math.SQRT1_2]);
  },
  spiral: ({ r = 23, turns = 1.75, weight = 4 }) =>
    thicken(curve(90, (t) => [Math.cos(t * turns * TAU) * r * t, Math.sin(t * turns * TAU) * r * t]), weight),
  chevron: ({ width = 17, height = 34, weight = 9 }) =>
    thicken(polyline([[width / 2, -height / 2], [-width / 2, 0], [width / 2, height / 2]]), weight),
  tick: ({ weight = 9 }) => thicken(polyline([[-17, 1], [-5, 13], [18, -13]]), weight),
  // Oval with its top sliced off; tilt in degrees, positive slopes down to the right
  lidded: ({ rx = 17, ry = 18, cut = -4, tilt = 0 }) => {
    const m = Math.tan((tilt * Math.PI) / 180);
    return ellipse(rx, ry).map(([x, y]) => [x, Math.max(y, cut + x * m)]);
  },
};

// spec: { shape, ...shape options, x, y, scale, mirror }
export function eyeOutline({ shape, x = 0, y = 0, scale = 1, mirror = false, ...options }) {
  const k = mirror ? -1 : 1;
  return resample(SHAPES[shape](options).map(([px, py]) => [px * scale * k + x, py * scale + y]));
}

// ---- Colour ---------------------------------------------------------------

export const hexToRgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
export const rgb = (c) => `rgb(${c.map((v) => Math.round(Math.min(255, Math.max(0, v)))).join(' ')})`;
export const lerp = (a, b, t) => a + (b - a) * t;
export const mix = (a, b, t) => rgb(hexToRgb(a).map((v, i) => lerp(v, hexToRgb(b)[i], t)));
