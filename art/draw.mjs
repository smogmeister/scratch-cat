/**
 * Draws everything around the cat, the way he is drawn: many tapered marks in a few close tones,
 * no outlines, light from the upper left. Seeded, so it always draws the same things.
 *
 *   node art/draw.mjs    writes public/art/*.svg
 */
import { mkdirSync, writeFileSync } from "node:fs";

const OUT = new URL("../public/art/", import.meta.url);
const TAU = Math.PI * 2;

/* Dark to light. */
const CORAL = ["#7d2f35", "#9c4145", "#bd5655", "#d66d69", "#e58680", "#f0a59c", "#f8c6bb"];
const SKIN = ["#8d4c38", "#b56f54", "#d3906f", "#e6ad8b", "#f2c6a6", "#fadcc4"];
const GLOVE = ["#8a5512", "#ae7019", "#cf8f26", "#e3a836", "#f0bc45", "#f8d273", "#fce5a4"];
const OAK = ["#7d4f1c", "#a06b2b", "#bd8640", "#cd9650", "#d9a35f", "#e0ae6c", "#e8bd80", "#f3d3a2"];
const KRAFT = ["#4a382c", "#6f5746", "#94785f", "#b1937a", "#c8ad93", "#dcc5ae", "#eddfcd"];
const SISAL = ["#75633f", "#97825a", "#b8a276", "#d0bc92", "#e2d2ab", "#f0e5c8", "#fbf4e0"];
const MILK = ["#9a8b7d", "#bdb0a2", "#d2c8bd", "#e7e0d6", "#f5f0e8", "#fffdf8"];
const MOSS = ["#3a4a35", "#506348", "#6b7f60", "#879a79", "#a5b595", "#c5d0b5"];
const EYE = ["#5d672a", "#7b8c3c", "#9db04f", "#bfd36a", "#d5e391", "#eaf2c0"];
const SEA = ["#16353c", "#23505a", "#34707c", "#5a97a3", "#8dbcc4", "#c3dde1"];
const INK = ["#120d0c", "#231916", "#31221c", "#432f27", "#573d32"];
const PLUM = ["#3d1d36", "#5a2d4f", "#79426a", "#985c87", "#b67ea5", "#d3a7c5", "#ead0e1"];
const NIGHT = ["#141a35", "#1c2546", "#2a3764", "#3d4f88", "#5b70ab", "#8799c9", "#bac6e4"];

const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const lerp = (a, b, t) => a + (b - a) * t;
const n = (v) => String(Math.round(v * 10) / 10);
const pick = (ramp, v) => ramp[clamp(Math.floor(v), 0, ramp.length - 1)];

function seeded(seed) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/* ---------- marks ---------- */

/** A tuft: wide where it leaves (x, y), a point at the far end. */
function blade(x, y, a, len, w, bend = 0) {
  const [dx, dy] = [Math.cos(a), Math.sin(a)];
  const [nx, ny] = [-dy * w, dx * w];
  const [tx, ty] = [Math.cos(a + bend) * len, Math.sin(a + bend) * len];
  const [cx, cy] = [dx * len * 0.45, dy * len * 0.45];
  return `M${n(x + nx)} ${n(y + ny)}q${n(cx - nx * 0.1)} ${n(cy - ny * 0.1)} ${n(tx - nx)} ${n(ty - ny)}q${n(cx - tx - nx * 0.9)} ${n(cy - ty - ny * 0.9)} ${n(-tx - nx)} ${n(-ty - ny)}z`;
}

/** A strand: pointed at both ends, centred on (x, y). */
function strand(x, y, a, len, w, bend = 0) {
  const [dx, dy] = [Math.cos(a), Math.sin(a)];
  const [hx, hy] = [(dx * len) / 2, (dy * len) / 2];
  const [nx, ny] = [-dy, dx];
  const out = w * 2 + bend;
  const back = -w * 2 + bend;
  return `M${n(x - hx)} ${n(y - hy)}q${n(hx + nx * out)} ${n(hy + ny * out)} ${n(hx * 2)} ${n(hy * 2)}q${n(-hx + nx * back)} ${n(-hy + ny * back)} ${n(-hx * 2)} ${n(-hy * 2)}z`;
}

/** Collects marks and writes one path per run of the same tone. */
function sheet() {
  const parts = [];
  return {
    parts,
    raw: (s) => parts.push(s),
    fill: (d, color, more = "") => parts.push(`<path fill="${color}" d="${d}"${more}/>`),
    line: (d, color, w, more = "") => parts.push(`<path fill="none" stroke="${color}" stroke-width="${n(w)}" stroke-linejoin="round" d="${d}"${more || ' stroke-linecap="round"'}/>`),
    /** marks: [colour, path data][], all of one depth. */
    marks(list) {
      const tones = new Map();
      for (const [c, d] of list) tones.set(c, (tones.get(c) ?? "") + d);
      for (const [c, d] of tones) parts.push(`<path fill="${c}" d="${d}"/>`);
    },
    group(open, draw) {
      parts.push(`<g ${open}>`);
      draw();
      parts.push("</g>");
    },
  };
}

/** A smooth closed shape through points, with a test for what falls inside it. */
function blob(points, tension = 0.5) {
  const P = (i) => points[(i + points.length) % points.length];
  let d = `M${n(points[0][0])} ${n(points[0][1])}`;
  const poly = [];
  points.forEach((_, i) => {
    const [a, b, c, e] = [P(i - 1), P(i), P(i + 1), P(i + 2)];
    const k = tension / 3 * 2;
    const c1 = [b[0] + ((c[0] - a[0]) * k) / 2, b[1] + ((c[1] - a[1]) * k) / 2];
    const c2 = [c[0] - ((e[0] - b[0]) * k) / 2, c[1] - ((e[1] - b[1]) * k) / 2];
    d += `C${n(c1[0])} ${n(c1[1])} ${n(c2[0])} ${n(c2[1])} ${n(c[0])} ${n(c[1])}`;
    for (let s = 0; s < 8; s++) {
      const t = s / 8;
      const u = 1 - t;
      poly.push([0, 1].map((j) => u ** 3 * b[j] + 3 * u * u * t * c1[j] + 3 * u * t * t * c2[j] + t ** 3 * c[j]));
    }
  });
  const inside = (x, y) => {
    let hit = false;
    for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
      const [[xi, yi], [xj, yj]] = [poly[i], poly[j]];
      if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) hit = !hit;
    }
    return hit;
  };
  return { d: `${d}z`, inside, poly };
}

function save(name, w, h, seed, draw) {
  const s = sheet();
  draw(s, seeded(seed));
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}">${s.parts.join("")}</svg>\n`;
  writeFileSync(new URL(`${name}.svg`, OUT), svg);
  console.log(name.padEnd(14), `${Math.round(svg.length / 1024)} KB`);
}

/* ---------- wool ---------- */

/** Two-ply yarn along points [x, y, light 0..1, squeeze 0..1]. */
function yarn(s, r, pts, ramp, width) {
  const d = pts.map((p, i) => `${i ? "L" : "M"}${n(p[0])} ${n(p[1])}`).join("");
  s.line(d, ramp[1], width * 1.1);
  const list = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const [x, y, light] = pts[i];
    const [x2, y2] = pts[i + 1];
    const len = Math.hypot(x2 - x, y2 - y);
    if (len < 0.8) continue;
    const a = Math.atan2(y2 - y, x2 - x);
    list.push([pick(ramp, 1 + light * (ramp.length - 1.6) + (r() - 0.5) * 1.5), strand((x + x2) / 2, (y + y2) / 2, a + 0.42, len * 1.7, width * 0.3)]);
  }
  s.marks(list);
}

function woolBall(s, r) {
  const [cx, cy, R] = [110, 147, 87];
  const L = [-0.5, -0.66, 0.56];
  s.fill(`M${cx - R} ${cy}a${R} ${R} 0 1 0 ${R * 2} 0a${R} ${R} 0 1 0 ${-R * 2} 0z`, CORAL[1]);
  const wraps = [
    { axis: [0.25, 0.95, 0.2], from: -0.99, to: 0.99 },
    { axis: [0.86, 0.36, 0.36], from: -0.62, to: 0.1 },
    { axis: [-0.62, 0.62, 0.48], from: -0.3, to: 0.36 },
    { axis: [0.3, -0.42, 0.86], from: 0.42, to: 0.83 },
  ];
  for (const { axis, from, to } of wraps) {
    const m = Math.hypot(...axis);
    const A = axis.map((v) => v / m);
    const up = Math.abs(A[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0];
    const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
    let U = cross(A, up);
    const um = Math.hypot(...U);
    U = U.map((v) => v / um);
    const V = cross(A, U);
    for (let t = from; t <= to; t += 0.094) {
      const q = Math.sqrt(1 - t * t);
      const steps = Math.max(8, Math.round((q * R * TAU) / 11));
      let run = [];
      const flush = () => {
        if (run.length > 1) yarn(s, r, run, CORAL, 8.6);
        run = [];
      };
      // Starts at the back, so no run is cut in the middle of his view.
      const back = Math.atan2(-V[2], -U[2]);
      for (let i = 0; i <= steps; i++) {
        const f = back + (i / steps) * TAU;
        const wob = t + Math.sin(f * 3 + t * 9) * 0.012;
        const p = [0, 1, 2].map((j) => A[j] * wob + q * (U[j] * Math.cos(f) + V[j] * Math.sin(f)));
        if (p[2] < -0.04) { flush(); continue; }
        const light = clamp((p[0] * L[0] + p[1] * L[1] + p[2] * L[2] + 0.25) / 1.15);
        run.push([cx + p[0] * R, cy + p[1] * R, light]);
      }
      flush();
    }
  }
  const under = [];
  for (let i = 0; i <= 14; i++) {
    const a = lerp(0.62, 2.5, i / 14);
    under.push([cx + Math.cos(a) * (R - 5), cy + Math.sin(a) * (R - 5), 0.12]);
  }
  yarn(s, r, under, CORAL, 9);
  // the end he has already pulled loose
  const tail = [];
  for (let i = 0; i <= 11; i++) {
    const t = i / 11;
    tail.push([lerp(166, 232, t), 210 + Math.sin(t * 2.6) * 24 - t * 4, 0.62 - t * 0.1]);
  }
  yarn(s, r, tail, CORAL, 8);
  // fuzz
  const fuzz = [];
  for (let i = 0; i < 46; i++) {
    const a = r() * TAU;
    fuzz.push([pick(CORAL, 2.5 + (Math.cos(a + 2.2) + 1) * 1.6 + r()), strand(cx + Math.cos(a) * R, cy + Math.sin(a) * R, a + (r() - 0.5) * 2, 8 + r() * 8, 0.45, (r() - 0.5) * 6)]);
  }
  s.marks(fuzz);
}

/* ---------- the hand: a fingerless glove, so the nails can grow ---------- */

/** Rows of knitted stitches inside a shape. `at` maps grid to paper, `light` returns 0..1. */
function knit(s, r, { inside, rows, cols, at, light, size = 1, ramp = GLOVE }) {
  const list = [];
  for (let j = 0; j < rows; j++)
    for (let i = 0; i < cols; i++) {
      const [x, y, k = 1, lean = 0] = at(i, j);
      if (!inside(x, y)) continue;
      const v = 1 + light(x, y) * (ramp.length - 2);
      const [L, W] = [14 * size * k, 2.9 * size * k];
      list.push([pick(ramp, v + r() * 0.9), strand(x - 3.1 * size * k, y, Math.PI / 2 - 0.42 + lean, L, W)]);
      list.push([pick(ramp, v - 0.7 + r() * 0.9), strand(x + 3.1 * size * k, y, Math.PI / 2 + 0.42 + lean, L, W)]);
    }
  s.marks(list);
}

/** One finger, pointing up from (30, 176). `polish` gives it long painted nails. */
function finger(s, r, polish) {
  const skin = blob([[30, 14], [43, 20], [48, 38], [47, 62], [49, 80], [47, 104], [50, 128], [50, 176], [10, 176], [10, 128], [13, 104], [11, 80], [13, 62], [12, 38], [17, 20]]);
  s.fill(skin.d, SKIN[3]);
  const marks = [];
  for (let i = 0; i < 70; i++) {
    const [x, y] = [10 + r() * 40, 18 + r() * 108];
    const len = 22 + r() * 14;
    if (!skin.inside(x - 2, y - len / 2) || !skin.inside(x + 2, y - len / 2) || !skin.inside(x, y + len / 2)) continue;
    const across = (x - 10) / 40;
    marks.push([pick(SKIN, across > 0.72 ? 2 : across < 0.34 ? 4 : 3), strand(x, y, Math.PI / 2 + (r() - 0.5) * 0.06, len, 1.8 + r())]);
  }
  s.marks(marks);
  // creases over the two joints
  s.marks([[80, 15], [85, 11], [57, 10]].map(([y, w]) => [SKIN[2], strand(29, y, 0, w, 0.7, 3)]));
  if (polish) {
    s.fill("M19 42C18 26 21 2 30-4c9 6 12 30 11 46-4 6-18 6-22 0z", CORAL[2]);
    s.fill("M21 38c-1-14 2-32 8-39-1 13-2 27-3 40-2 1-4 0-5-1z", CORAL[4]);
    s.fill("M37 41c2-12 1-27-3-37 6 9 8 25 7 38-1 1-3 0-4-1z", CORAL[1]);
  } else {
    s.fill("M19.500 40c-1-14 1-22 10.500-22s12 8 11 22c-4 5-17 5-21.500 0z", SKIN[5]);
    s.fill("M36 42c2-8 1-17-3-22 6 2 9 9 8 20-1 1-3 2-5 2z", SKIN[4]);
    s.fill("M22 39c4-4 12-4 16 0-4 4-12 4-16 0z", "#fff4e8");
  }
  s.line("M19 41c5 5 18 5 22 0", SKIN[2], 1.8);
  // the glove, and the shade under its edge
  s.fill("M9 122c10-5 32-5 42 0v-6c-12-5-30-5-42 0z", SKIN[1], ' opacity=".55"');
  const tube = blob([[8, 124], [30, 119], [52, 124], [54, 150], [54, 182], [6, 182], [6, 150]], 0.4);
  s.fill(tube.d, GLOVE[1]);
  knit(s, r, { inside: (x) => x > 5 && x < 55, rows: 5, cols: 5, at: (i, j) => [10 + i * 10, 137 + j * 10, 0.9], light: (x) => 0.92 - ((x - 6) / 48) ** 2 * 0.75 });
  const rib = [];
  for (let i = 0; i < 9; i++) rib.push([pick(GLOVE, 5.4 - (i / 8) ** 2 * 4 + r() * 0.6), strand(9.5 + i * 5.1, 125 - Math.sin((i / 8) * Math.PI) * 3, Math.PI / 2, 14, 1.9)]);
  s.marks(rib);
}

function palm(s, r) {
  // thumb, tucked behind
  s.group('transform="translate(76 256) rotate(-34) scale(1.12 .84) translate(-30 -150)"', () => finger(s, r, false));
  const back = blob([[61, 206], [64, 181], [83, 167], [102, 172], [122, 158], [142, 166], [161, 163], [179, 176], [196, 182], [211, 194], [213, 214], [206, 250], [192, 284], [189, 306], [92, 306], [89, 284], [70, 254], [60, 230]]);
  s.fill(back.d, GLOVE[1]);
  const knuckles = [[83, 188], [122, 179], [161, 184], [196, 200]];
  knit(s, r, {
    inside: (x, y) => back.inside(x - 3, y - 4) && back.inside(x + 3, y + 4),
    rows: 15, cols: 17,
    at: (i, j) => {
      const y = 168 + j * 10;
      const k = lerp(1, 0.7, clamp((y - 212) / 80));
      return [138 + (i - 8) * 11.4 * k, y + Math.sin(i * 0.8) * 1.5, lerp(1, 0.86, 1 - k), (i - 8) * 0.012];
    },
    light: (x, y) => {
      const ridge = Math.max(...knuckles.map(([kx, ky]) => 1 - Math.hypot((x - kx + 6) / 17, (y - ky + 4) / 30)));
      return clamp(0.66 - ((x - 62) / 150) ** 2 * 0.36 - (y - 180) / 700 + Math.max(0, ridge) * 0.5, 0.12);
    },
  });
  // valleys between the knuckles
  s.marks([[102, 186, 1.5], [141, 182, 1.55], [178, 192, 1.7]].map(([x, y, a]) => [GLOVE[0], strand(x, y, a, 48, 2.3, -3)]));
  // cuff
  const cuff = blob([[88, 294], [139, 300], [193, 294], [199, 326], [198, 358], [139, 368], [82, 358], [82, 326]], 0.45);
  s.fill(cuff.d, GLOVE[0]);
  const ribs = [];
  for (let i = 0; i < 11; i++) {
    const t = i / 10;
    const x = lerp(88, 192, t);
    const sag = Math.sin(t * Math.PI) * 8;
    for (let j = 0; j < 6; j++) {
      const y = 300 + j * 11.4 + sag * (0.5 + j * 0.1);
      const v = 5.6 - Math.abs(t - 0.24) * 5.4 + r() * 1 - (j === 0 ? 1.2 : 0);
      ribs.push([pick(GLOVE, v), strand(x + (t - 0.5) * j * 1.6, y, Math.PI / 2 + 0.24, 19, 3.7)]);
    }
  }
  s.marks(ribs);
  const hem = [];
  for (let i = 0; i < 15; i++) {
    const t = i / 14;
    hem.push([pick(GLOVE, 5.6 - Math.abs(t - 0.24) * 5 + r()), strand(lerp(87, 194, t), 364 + Math.sin(t * Math.PI) * 8, 0.35 - t * 0.3, 14, 3.4)]);
  }
  s.marks(hem);
}

function brush(s, r) {
  const [cx, cy] = [138, 78];
  const head = blob([[138, 14], [186, 20], [208, 50], [206, 96], [180, 126], [138, 134], [96, 126], [70, 96], [68, 50], [90, 20]], 0.5);
  // a row of bristles showing all round the wood
  const ring = [];
  head.poly.forEach(([x, y], i) => {
    const a = Math.atan2(y - cy, x - cx);
    for (let k = 0; k < 2; k++) ring.push([pick(MILK, 2 + (i % 2) * 1.6 + r() * 1.4), blade(x - Math.cos(a) * 6, y - Math.sin(a) * 6, a + (r() - 0.5) * 0.12, 17 + r() * 2, 2.1)]);
  });
  s.marks(ring);
  // what came off him
  const fur = [];
  for (let i = 0; i < 130; i++) {
    const t = r();
    const [x, y] = [lerp(168, 214, t), lerp(18, 74, t * t)];
    fur.push([pick(r() < 0.14 ? MILK : INK, 1 + r() * 4), blade(x + r() * 8, y - r() * 8, -0.7 + (r() - 0.5) * 2.2, 16 + r() * 20, 2.3, (r() - 0.5) * 1.8)]);
  }
  s.marks(fur);
  s.fill(blob([[112, 122], [164, 122], [153, 150], [152, 240], [156, 330], [138, 344], [120, 330], [124, 240], [123, 150]], 0.45).d, OAK[2]);
  s.fill("M128 128c6 14 6 30 5 60h-6c0-30-1-46-5-60z", OAK[6]);
  s.fill(head.d, OAK[3]);
  const grain = [];
  for (let i = 0; i < 260; i++) {
    const [x, y] = [68 + r() * 140, 14 + r() * 120];
    const lean = ((x - cx) / 70) * ((y - cy) / 60) * -0.6;
    const len = 30 + r() * 26;
    if (!head.inside(x - 2, y - len / 2) || !head.inside(x + 2, y + len / 2)) continue;
    grain.push([pick(OAK, 6.6 - ((x - 68) / 140) * 3 - ((y - 14) / 120) * 1.4 + r() * 0.9), strand(x, y, Math.PI / 2 + lean, len, 1.1 + r() * 1.3)]);
  }
  s.marks(grain);
  s.line("M79 60C84 36 98 27 128 23", OAK[7], 3.2);
  s.line("M199 92c-6 18-22 29-48 34", OAK[1], 3.2);
}

/* ---------- toys: 240 square, each standing on the bottom edge ---------- */

/** Straight strands filling a shape: corrugation, grain, pile. */
function hatch(s, r, shape, ramp, count, { a = Math.PI / 2, len = 40, w = 1.6, tone }) {
  const xs = shape.poly.map((p) => p[0]);
  const ys = shape.poly.map((p) => p[1]);
  const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  const list = [];
  for (let i = 0; i < count; i++) {
    const [x, y] = [lerp(x0, x1, r()), lerp(y0, y1, r())];
    const l = len * (0.6 + r() * 0.8);
    const [hx, hy] = [(Math.cos(a) * l) / 2, (Math.sin(a) * l) / 2];
    if (!shape.inside(x - hx, y - hy) || !shape.inside(x + hx, y + hy)) continue;
    list.push([pick(ramp, tone((x - x0) / (x1 - x0), (y - y0) / (y1 - y0)) + (r() - 0.5) * 1.3), strand(x, y, a, l, w * (0.6 + r() * 0.8))]);
  }
  s.marks(list);
}

/** A flat-sided shape with the same test as a blob. */
const facet = (...points) => blob(points, 0);

function wand(s, r) {
  const [ax, ay, bx, by] = [40, 237, 150, 20];
  const a = Math.atan2(by - ay, bx - ax);
  s.line(`M${ax} ${ay}L${bx} ${by}`, OAK[1], 9);
  const list = [];
  for (let i = 0; i < 80; i++) {
    const t = r();
    const off = (r() - 0.5) * 5;
    list.push([pick(OAK, 5.2 - off * 0.9 + r()), strand(lerp(ax, bx, t) + Math.sin(a) * -off, lerp(ay, by, t) + Math.cos(a) * off, a, 26 + r() * 20, 0.9)]);
  }
  s.marks(list);
  // a wool grip, wound round
  for (let i = 0; i < 9; i++) {
    const t = 0.07 + i * 0.031;
    const [x, y] = [lerp(ax, bx, t), lerp(ay, by, t)];
    yarn(s, r, [0, 1, 2, 3].map((k) => [x + (k - 1.5) * 4.6, y + (k - 1.5) * 1.9, 0.9 - k * 0.24]), CORAL, 7);
  }
  s.line(`M${bx - 4} ${by + 8}l7 3.500`, CORAL[3], 4);
}

function feathers(s, r) {
  s.line("M150 20c20-10 34 6 32 44", CORAL[4], 3);
  const [ox, oy] = [182, 66];
  const plume = (ramp, lean, length, curl, fat) => {
    const spine = (t) => {
      const a = Math.PI / 2 + lean + curl * t;
      return [ox + Math.cos(a) * length * t, oy + Math.sin(a) * length * t, a + curl * t];
    };
    const list = [];
    for (let i = 0; i < 44; i++) {
      const t = 0.1 + (i / 44) * 0.9;
      const [x, y, a] = spine(t);
      const reach = fat * (0.35 + Math.sin(Math.min(1, t * 1.15) * Math.PI) * 0.8) * (0.85 + r() * 0.3);
      for (const side of [-1, 1])
        list.push([t < 0.24 ? pick(MILK, 2.5 + r() * 3) : pick(ramp, 3.3 + side * 0.9 + (r() - 0.5) * 2 - t * 0.6), blade(x, y, a + side * lerp(0.95, 0.35, t), reach, 2.9, -side * 0.35)]);
    }
    s.marks(list);
    const pts = [0, 0.33, 0.66, 0.96].map(spine);
    s.line(`M${pts.map((p) => `${n(p[0])} ${n(p[1])}`).join("L")}`, ramp[1], 1.8);
  };
  plume(SEA, 0.34, 116, 0.22, 30);
  plume(EYE, -0.3, 108, -0.14, 28);
  plume(CORAL, 0.02, 134, 0.06, 33);
  // a small brass bell
  s.fill("M173 64a9 9 0 1 0 18 0a9 9 0 1 0-18 0z", GLOVE[2]);
  s.fill("M175 62a7 7 0 0 1 11-4.500c-4 .5-8 3-9 8z", GLOVE[6]);
  s.line("M178 68h8", GLOVE[0], 1.8);
}

function box(s, r) {
  const face = (shape, base, tone, count, a) => {
    s.fill(shape.d, KRAFT[base]);
    hatch(s, r, shape, KRAFT, count, { a, len: 34, w: 1.3, tone });
  };
  // back flap, dark inside, then the paper it came packed in
  face(facet([66, 104], [222, 100], [212, 58], [80, 62]), 3, (x, y) => 3 + y * -0.5, 170, 1.62);
  s.fill(facet([18, 114], [66, 102], [224, 98], [172, 116]).d, KRAFT[0]);
  const paper = [];
  for (let i = 0; i < 120; i++) {
    const x = lerp(44, 198, r());
    const up = -Math.PI / 2 + ((x - 118) / 80) * 0.9 + (r() - 0.5) * 1.1;
    paper.push([pick(MILK, 1.4 + r() * 4.4), blade(x, 112 - r() * 6, up, 16 + r() * 26, 2.2, (r() - 0.5) * 1.6)]);
  }
  s.marks(paper);
  face(facet([170, 114], [226, 98], [226, 236], [170, 239]), 2, (x) => 2.3 - x * 0.7, 230, Math.PI / 2);
  face(facet([16, 112], [172, 114], [172, 239], [18, 239]), 4, (x, y) => 4.7 - x * 0.8 - y * 0.7, 420, Math.PI / 2);
  // shade under the front flap, then the flaps
  s.fill(facet([17, 126], [172, 130], [172, 152], [150, 160], [26, 162], [18, 150]).d, KRAFT[2], ' opacity=".6"');
  face(facet([14, 110], [172, 113], [160, 148], [22, 152]), 5, (x, y) => 5.8 - y * 0.9 - x * 0.5, 190, 1.52);
  face(facet([172, 114], [226, 98], [239, 126], [190, 146]), 3, (x, y) => 3.6 - y, 80, 1.1);
  face(facet([14, 110], [66, 102], [40, 70], [1, 84]), 4, (x, y) => 4 + y * 0.6, 60, 0.9);
  // the corrugated edge of the front flap
  let edge = "M22 151";
  for (let x = 22; x < 158; x += 6) edge += `q1.500-4 3-.1t3-.1`;
  s.line(edge, KRAFT[2], 1.3);
  // he has been here
  const claws = [];
  for (const [x, y] of [[52, 176], [66, 170], [80, 174]]) {
    claws.push([KRAFT[6], blade(x + 2.5, y, 1.25, 44, 2.2, 0.15)], [KRAFT[1], blade(x, y, 1.25, 46, 2.2, 0.15)]);
  }
  for (const c of claws) s.marks([c]);
}

function pile(s, r, shape, ramp, count, tone, { len = 13, w = 2.4, lean = 0 } = {}) {
  const xs = shape.poly.map((p) => p[0]);
  const ys = shape.poly.map((p) => p[1]);
  const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  s.fill(shape.d, ramp[1]);
  const tufts = [];
  for (let i = 0; i < count; i++) {
    const [x, y] = [lerp(x0, x1, r()), lerp(y0, y1, r())];
    if (!shape.inside(x, y)) continue;
    const u = (x - x0) / (x1 - x0);
    const v = (y - y0) / (y1 - y0);
    tufts.push([y, pick(ramp, tone(u, v) + (r() - 0.5) * 1.8), blade(x, y - 3, Math.PI / 2 + (0.5 - u) * lean + (r() - 0.5) * 0.9, len * (0.7 + r() * 0.6), w, (r() - 0.5) * 0.8)]);
  }
  // shingled in bands from the bottom up, like his coat
  tufts.sort((a, b) => b[0] - a[0]);
  const band = Math.ceil(tufts.length / 9);
  for (let i = 0; i < tufts.length; i += band) s.marks(tufts.slice(i, i + band).map(([, c, d]) => [c, d]));
}

function post(s, r) {
  s.fill("M89 24h62v194h-62z", SISAL[1]);
  for (let i = 0; i < 21; i++) {
    const y = 30 + i * 9.1;
    const run = [];
    for (let k = 0; k <= 9; k++) {
      const t = k / 9;
      run.push([lerp(88, 152, t), y + Math.sin(t * Math.PI) * 5 - t * 5, 0.98 - Math.abs(t - 0.26) * 1.15]);
    }
    yarn(s, r, run, SISAL, 9);
  }
  // his favourite height
  const fray = [];
  for (let i = 0; i < 95; i++) {
    const t = r();
    const y = 84 + (r() + r()) * 34;
    const out = (t - 0.5) * 2;
    fray.push([pick(SISAL, 5.6 - t * 3.4 + r() * 1.2), blade(lerp(92, 150, t), y, Math.PI / 2 - out * 1.3 + (r() - 0.5) * 1.2, 12 + r() * 16, 1.3, (r() - 0.5) * 1.2)]);
  }
  s.marks(fray);
  pile(s, r, blob([[60, 10], [120, 6], [180, 10], [188, 22], [180, 33], [120, 36], [60, 33], [52, 22]], 0.4), MOSS, 420, (u, v) => 5 - u * 1.8 - v * 2.6, { len: 10 });
  pile(s, r, blob([[40, 216], [120, 211], [200, 216], [211, 226], [208, 233], [120, 233], [32, 233], [29, 226]], 0.4), MOSS, 520, (u, v) => 5.2 - u * 1.8 - v * 2.8, { len: 9 });
}

function blanket(s, r) {
  /** One soft fold: a smooth body with a short nap, light on its shoulder and dark where it tucks under. */
  const fold = (points, count, tone, ramp = MILK) => {
    const f = blob(points, 0.5);
    s.fill(f.d, ramp[2]);
    hatch(s, r, f, ramp, count, { a: 0.03, len: 15, w: 1.9, tone });
    const fuzz = f.poly.map(([x, y]) => {
      const a = Math.atan2(y - 170, (x - 120) * 0.4);
      return [pick(ramp, y < 150 ? 5 : 2 + r() * 2.4), blade(x - Math.cos(a) * 2, y - Math.sin(a) * 2, a + (r() - 0.5) * 1.6, 3.5 + r() * 2.5, 2.4)];
    });
    s.marks(fuzz);
  };
  const nap = (u, v) => 5.9 - v * v * 4.6 - Math.max(0, u - 0.55) * 2.2;
  fold([[24, 204], [120, 200], [210, 203], [228, 219], [212, 236], [120, 237], [24, 236], [6, 219]], 620, (u, v) => nap(u, v) - 0.7);
  s.line("M16 204C60 207 180 206 220 204", MILK[0], 2.6);
  fold([[28, 170], [120, 167], [206, 169], [224, 186], [208, 203], [120, 205], [26, 203], [10, 187]], 620, (u, v) => nap(u, v) - 0.3);
  s.line("M20 171C60 175 180 173 214 171", MILK[0], 2.6);
  // the top one still has the dent he slept in
  fold([[30, 132], [62, 130], [104, 142], [146, 141], [184, 128], [208, 134], [220, 152], [204, 170], [120, 173], [28, 171], [12, 152]], 720, nap);
  hatch(s, r, blob([[58, 138], [104, 147], [146, 146], [178, 138], [146, 156], [96, 156]], 0.5), MILK, 150, { a: 0.05, len: 13, w: 1.7, tone: () => 2.6 });

  // the end that hangs over the front, with its stripes and tassels
  s.fill(blob([[152, 134], [186, 132], [214, 138], [217, 176], [215, 216], [184, 218], [152, 216], [150, 176]], 0.3).d, MILK[0], ' opacity=".7"');
  const flap = blob([[140, 139], [160, 133], [186, 128], [206, 133], [209, 168], [207, 208], [174, 211], [141, 208], [138, 170]], 0.35);
  s.fill(flap.d, MILK[4]);
  hatch(s, r, flap, MILK, 620, { a: Math.PI / 2, len: 13, w: 1.7, tone: (u, v) => 5.8 - u * 1.7 - v * 0.7 });
  for (const [y, h] of [[158, 15], [180, 5], [190, 5]]) {
    s.line(`M142 ${y + h / 2}h63`, CORAL[3], h + 3, ' stroke-linecap="butt"');
    const stripe = [];
    for (let i = 0; i < h * 9; i++) {
      const u = r();
      stripe.push([pick(CORAL, 4.8 - u * 2 + (r() - 0.5) * 1.6), strand(lerp(141, 205, u), y + r() * h, Math.PI / 2 + (r() - 0.5) * 0.3, 8, 1.7)]);
    }
    s.marks(stripe);
  }
  const fringe = [];
  for (let x = 144; x <= 205; x += 7.4)
    for (let k = -2; k <= 2; k++) fringe.push([pick(MILK, 5 - ((x - 140) / 68) * 1.6 - Math.abs(k) * 0.6 + r()), blade(x + k * 0.7, 207, Math.PI / 2 + k * 0.08 + (r() - 0.5) * 0.1, 21 + r() * 5, 1.6)]);
  s.marks(fringe);
  // proof
  const hairs = [];
  for (let i = 0; i < 15; i++) hairs.push([pick(INK, 1 + r() * 3), strand(lerp(40, 126, r()), lerp(138, 166, r()), (r() - 0.5) * 2.4, 12 + r() * 9, 0.5, (r() - 0.5) * 9)]);
  s.marks(hairs);
}

/** A glass bulb hanging from (x, y). `lit` is only the light in it, laid over the glass. */
function bulb(s, x, y, k, lit) {
  const at = `transform="translate(${n(x)} ${n(y)}) scale(${k})"`;
  s.group(at, () => {
    if (!lit) {
      s.fill("M-6-3h12l1.500 14h-15z", OAK[0]);
      s.line("M-6 2.500h12M-6.500 6.500h13", OAK[2], 1.4);
      s.fill("M-7 10C-20 17-23 28-19 39c4 10 11 14 19 14s15-4 19-14c4-11 1-22-12-29z", GLOVE[1]);
      s.fill("M-7 11C-18 18-21 28-17 38c3 9 10 12 17 12 5 0 10-2 13-7-12 3-22-2-24-13C-13 22-11 16-7 11z", GLOVE[3]);
    } else {
      s.fill("M-7 10C-20 17-23 28-19 39c4 10 11 14 19 14s15-4 19-14c4-11 1-22-12-29z", GLOVE[3]);
      s.fill("M-7 11C-18 18-21 28-17 38c3 9 10 13 16 13 9-1 15-8 16-17 1-10-3-18-9-23z", GLOVE[5]);
      s.fill("M-6 14c-8 6-10 14-7 22 3 6 8 9 13 8 7-1 11-7 11-14 0-7-3-12-7-16z", "#fff3cf");
    }
    s.line("M-3 11c-1 8-5 12-3 17s5-6 6-6 3 9 5 6-1-9-2-17", lit ? "#ffffff" : GLOVE[5], 1.6);
    s.line("M-13 23c-2 5-2 9-1 13", "#fffdf8", 2.6);
  });
}

function cord(s, r, pts) {
  yarn(s, r, pts, SEA.slice(0, 5), 5);
}

const swag = (x0, x1, y, drop, steps) => Array.from({ length: steps + 1 }, (_, i) => {
  const t = i / steps;
  return [lerp(x0, x1, t), y + 4 * drop * t * (1 - t), 0.35 + (i % 2) * 0.1];
});

function lights(s, r) {
  yarn(s, r, swag(-6, 246, 4, 62, 26), GLOVE.slice(0, 5), 5.5);
  for (const lit of [false, true]) for (const x of [46, 120, 194]) {
    const t = (x + 6) / 252;
    bulb(s, x, 6 + 4 * 62 * t * (1 - t), 1.5, lit);
  }
}

const SWAGS = 3;
const BULBS = Array.from({ length: SWAGS * 5 }, (_, i) => {
  const t = ((i % 5) + 0.5) / 5;
  return [Math.floor(i / 5) * 400 + t * 400, 8 + 4 * 32 * t * (1 - t)];
});
function garland(s, r) {
  for (let i = 0; i < SWAGS; i++) cord(s, r, swag(i * 400, (i + 1) * 400, 6, 32, 38));
  for (const [x, y] of BULBS) bulb(s, x, y, 0.86, false);
}

/** Every third bulb, lit. Three of these fade in and out over the garland. */
const glow = (k) => (s) => BULBS.forEach(([x, y], i) => i % 3 === k && bulb(s, x, y, 0.86, true));

/** Oak, seen along the grain. Wraps left to right. Kept close in tone, because words sit on it. */
function oak(s, r) {
  const [W, H] = [1200, 160];
  s.fill(`M0 0h${W}v${H}h${-W}z`, OAK[4]);
  const knots = [[250, 104], [880, 46]];
  const list = [];
  for (let i = 0; i < 260; i++) {
    const [x, y] = [r() * W, r() * H];
    const len = 90 + r() * 240;
    let bend = (r() - 0.5) * 3;
    for (const [kx, ky] of knots) {
      const [dx, dy] = [(x - kx) / 120, (y - ky) / 26];
      bend += Math.sign(dy || 1) * 30 * Math.exp(-dx * dx - dy * dy);
    }
    const roll = r();
    const tone = roll < 0.4 ? "#d59d58" : roll < 0.52 ? "#cf9650" : roll < 0.9 ? "#dda968" : "#e2b073";
    for (const wrap of [-W, 0, W]) if (x + wrap + len / 2 > 0 && x + wrap - len / 2 < W) list.push([tone, strand(x + wrap, y, 0, len, 0.7 + r() * 1.1, bend)]);
  }
  s.marks(list);
}

/* ---------- the moon he naps under ---------- */

function moon(s, r) {
  // A disc with a bite taken out of it. The tips are where the two circles cross.
  const [x1, y1, R1, x2, y2, R2] = [112, 126, 104, 152, 100, 84];
  const gap = Math.hypot(x2 - x1, y2 - y1);
  const [ux, uy] = [(x2 - x1) / gap, (y2 - y1) / gap];
  const along = (R1 ** 2 - R2 ** 2 + gap ** 2) / (2 * gap);
  const off = Math.sqrt(R1 ** 2 - along ** 2);
  const tip = (side) => `${n(x1 + ux * along + uy * off * side)} ${n(y1 + uy * along - ux * off * side)}`;
  const shape = {
    d: `M${tip(1)}A${R1} ${R1} 0 1 0 ${tip(-1)}A${R2} ${R2} 0 1 1 ${tip(1)}z`,
    inside: (x, y) => Math.hypot(x - x1, y - y1) < R1 && Math.hypot(x - x2, y - y2) > R2,
    poly: [[x1 - R1, y1 - R1], [x1 + R1, y1 + R1]],
  };
  s.fill(shape.d, GLOVE[4]);
  hatch(s, r, shape, GLOVE, 900, { a: 1.05, len: 26, w: 1.9, tone: (u, v) => 6.6 - u * 1.5 - v * 2.2 });
  for (const [x, y, R] of [[42, 104, 8], [62, 172, 12], [34, 142, 5]]) {
    s.fill(`M${x - R} ${y}a${R} ${R} 0 1 0 ${R * 2} 0a${R} ${R} 0 1 0 ${-R * 2} 0z`, GLOVE[3]);
    s.fill(`M${x - R + 3} ${y + 2}a${R - 2} ${R - 2} 0 1 0 ${R * 2 - 4} 0a${R - 2} ${R - 2} 0 1 0 ${4 - R * 2} 0z`, GLOVE[4]);
  }
}

/* ---------- the ribbons he wins ---------- */

const disc = (s, x, y, R, color) => s.fill(`M${n(x - R)} ${n(y)}a${R} ${R} 0 1 0 ${R * 2} 0a${R} ${R} 0 1 0 ${-R * 2} 0z`, color);
const paw = (s, color) => {
  s.fill(blob([[80, 73], [93, 81], [97, 93], [88, 99], [80, 95], [72, 99], [63, 93], [67, 81]]).d, color);
  for (const [x, y, R] of [[58, 75, 6.4], [71, 61, 7.4], [89, 61, 7.4], [102, 75, 6.4]]) disc(s, x, y, R, color);
};

/** Ramps for the outer and inner pleats, how many there are and how far each one points, the tails, the button, and what is on it. */
const RIBBONS = {
  scratch: { outer: CORAL, mark: (s) => { for (const x of [62, 80, 98]) s.marks([[CORAL[1], blade(x + 7, 50 + Math.abs(x - 80) * 0.25, 1.82, 54, 4.6, 0.16)]]); } },
  name: {
    outer: SEA, folds: 14, peak: 9,
    mark: (s) => {
      s.line("M80 57a7 7 0 1 0 .1 0z", GLOVE[1], 4);
      disc(s, 80, 84, 20, GLOVE[1]);
      disc(s, 79, 83, 18.5, GLOVE[4]);
      s.line("M70 79h18M73 88h12", GLOVE[0], 4);
    },
  },
  mittens: { outer: INK, inner: MILK, folds: 16, button: INK[2], mark: (s) => paw(s, MILK[5]) },
  biscuits: {
    outer: KRAFT, folds: 22, peak: 3,
    mark: (s) => {
      for (let i = 0; i < 12; i++) disc(s, 80 + Math.cos((i / 12) * TAU) * 23, 76 + Math.sin((i / 12) * TAU) * 23, 5.5, OAK[2]);
      disc(s, 80, 76, 24, OAK[2]);
      disc(s, 79, 75, 22, OAK[5]);
      for (const [x, y] of [[71, 67], [88, 67], [71, 84], [88, 84], [80, 75.5]]) disc(s, x, y, 3, OAK[1]);
    },
  },
  toy: {
    outer: MOSS, folds: 12, peak: 14,
    mark: (s) => {
      disc(s, 80, 76, 25, CORAL[1]);
      disc(s, 78.5, 74.5, 23, CORAL[3]);
      s.line("M59 68C70 60 88 60 100 70M57 78C70 70 90 72 102 82M62 90C72 82 88 84 96 92", CORAL[5], 3);
      s.line("M70 54C66 68 68 86 76 98", CORAL[1], 3);
    },
  },
  million: { outer: GLOVE, folds: 12, peak: 18, tails: 3, mark: (s) => s.line("M61 95V58L80 82L99 58V95", GLOVE[0], 9) },
  trained: {
    outer: EYE, folds: 18,
    mark: (s) => {
      s.line("M69 80L65 60M77 78L76 53M86 78L89 55M94 82L100 64M70 90L57 80", SKIN[2], 8);
      s.fill(blob([[66, 80], [80, 74], [98, 80], [96, 98], [82, 104], [69, 99]]).d, GLOVE[3]);
      s.line("M69 97C76 102 88 102 95 97", GLOVE[1], 4);
    },
  },
  spoiled: {
    outer: PLUM, folds: 14, peak: 12,
    mark: (s) => {
      s.fill("M54 62L67 74L80 53L93 74L106 62L101 96H59z", GLOVE[3]);
      s.fill("M54 62L67 74L80 53V96H59z", GLOVE[4]);
      s.fill("M59 90h42l-1 8H60z", GLOVE[1]);
      for (const [x, y] of [[54, 61], [80, 52], [106, 61]]) disc(s, x, y, 4.5, CORAL[3]);
    },
  },
  nap: {
    outer: NIGHT, folds: 16, button: NIGHT[1],
    mark: (s) => {
      s.fill("M88 51a27 27 0 1 0 17 37a22 22 0 0 1-17-37z", GLOVE[5]);
      for (const [x, y, R] of [[97, 63, 3], [106, 74, 2]]) disc(s, x, y, R, GLOVE[6]);
    },
  },
  nine: { outer: CORAL, inner: GLOVE, folds: 20, peak: 10, tails: 3, mark: (s) => s.line("M94 68a14 14 0 1 0-28 0a14 14 0 1 0 28 0C94 84 88 95 73 100", INK[1], 9) },
};

function ribbon(s, r, { outer, inner = outer, folds = 18, peak = 5, tails = 2, button = MILK[4], mark }) {
  const [cx, cy] = [80, 76];
  // Tails with notched ends, the ones to the right in shade.
  for (const [side, tone] of tails === 3 ? [[1, 2], [-1, 3], [0, 3]] : [[1, 2], [-1, 3]])
    s.group(`transform="translate(${cx + side * (tails === 3 ? 27 : 17)} ${cy + 30}) rotate(${side * (tails === 3 ? -24 : -15)})"`, () => {
      s.fill("M-19 0h38v66l-19-15-19 15z", outer[tone]);
      s.marks(Array.from({ length: 16 }, () => [pick(outer, tone - 0.6 + r() * 2), strand(-15 + r() * 30, 25 + r() * 5, Math.PI / 2, 36 + r() * 10, 1 + r())]));
    });
  // Two rings of pleats, each fold lit on one side. The points stay inside the paper.
  for (const [ramp, R, count, tip, lift] of [[outer, 79 - peak, folds, peak, 0], [inner, 58, 16, 5, 1]]) {
    disc(s, cx, cy, R - 5, ramp[lift]);
    const list = [];
    for (let i = 0; i < count; i++) {
      const a = (i / count) * TAU;
      const half = Math.PI / count;
      const light = 2.2 + lift * 0.8 + Math.cos(a + 2.3) * 1.5;
      const at = (t, d) => `${n(cx + Math.cos(t) * d)} ${n(cy + Math.sin(t) * d)}`;
      list.push([pick(ramp, light + 0.8), `M${cx} ${cy}L${at(a - half, R - 4)}Q${at(a - half * 0.5, R + tip)} ${at(a + half * 0.3, R + (tip - 5) * 0.6)}z`]);
      list.push([pick(ramp, light - 0.6), `M${cx} ${cy}L${at(a + half * 0.3, R + (tip - 5) * 0.6)}Q${at(a + half * 0.8, R + 1)} ${at(a + half, R - 4)}z`]);
    }
    s.marks(list);
  }
  // The button in the middle.
  disc(s, cx + 2, cy + 3, 43, inner[0]);
  disc(s, cx, cy, 42, GLOVE[4]);
  disc(s, cx, cy, 37, button);
  mark(s);
}

/* ---------- */

mkdirSync(OUT, { recursive: true });
save("palm", 280, 380, 5, palm);
save("finger", 60, 184, 9, (s, r) => finger(s, r, false));
save("finger-nails", 60, 184, 9, (s, r) => finger(s, r, true));
save("brush", 280, 380, 11, brush);
save("wool", 240, 240, 3, woolBall);
save("wand", 240, 240, 4, wand);
save("feathers", 240, 240, 6, feathers);
save("box", 240, 240, 8, box);
save("post", 240, 240, 12, post);
save("blanket", 240, 240, 14, blanket);
save("lights", 240, 240, 15, lights);
save("garland", 1200, 96, 16, garland);
for (const k of [0, 1, 2]) save(`glow-${k}`, 1200, 96, 17, glow(k));
save("oak", 1200, 160, 21, oak);
save("moon", 240, 240, 22, moon);
for (const [id, look] of Object.entries(RIBBONS)) save(`ribbon-${id}`, 160, 176, 23, (s, r) => ribbon(s, r, look));
