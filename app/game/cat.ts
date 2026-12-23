import { gsap } from "gsap";
import { createFur, type Layer, type Tuft } from "./fur";

/**
 * The cat. Drawn on canvas so every tuft of fur can bend under your hand.
 * He lives in a 1000-unit-wide space; y = 800 is the top edge of the bench he sits behind.
 */

export type Zone = "ear-left" | "ear-right" | "forehead" | "cheek-left" | "cheek-right" | "chin" | "chest" | "paw-left" | "paw-right" | "body";

const BENCH = 800;
const TAU = Math.PI * 2;
const NOSE = { x: 491, y: 456 };
const EYE_L = { x: 414, y: 390 };
const EYE_R = { x: 584, y: 390 };

const INK = ["#0b0807", "#120d0c", "#1a1311", "#231916", "#31221c", "#432f27", "#573d32"];
const COOL = ["#1d2023", "#2b3034"];
const MILK = ["#fffdf8", "#f5f0e8", "#e7e0d6", "#d2c8bd"];
const PINK = "#e79b9c";

const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const smooth = (a: number, b: number, v: number) => {
  const t = clamp((v - a) / (b - a));
  return t * t * (3 - 2 * t);
};
const oval = (x: number, y: number, cx: number, cy: number, rx: number, ry: number) => Math.hypot((x - cx) / rx, (y - cy) / ry);

/** Seeded, so he is the same cat on every visit. */
function seeded(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/* ---------- his markings ---------- */

/** Blaze centre line: [y, x, half-width]. Off-centre and wider at the nose, like the real one. */
const BLAZE = [
  [268, 499, 8],
  [286, 500, 20],
  [330, 503, 27],
  [376, 501, 22],
  [412, 494, 27],
  [444, 483, 37],
  [490, 476, 36],
];

function inBlaze(x: number, y: number) {
  if (y < BLAZE[0][0] || y > BLAZE[BLAZE.length - 1][0]) return false;
  const i = BLAZE.findIndex((p) => p[0] >= y) || 1;
  const [a, b] = [BLAZE[i - 1], BLAZE[i]];
  const t = (y - a[0]) / (b[0] - a[0]);
  return Math.abs(x - lerp(a[1], b[1], t)) < lerp(a[2], b[2], t);
}

/** White patches around his mouth: left lip, right lip, chin. */
const MUZZLE = [
  [467, 502, 35, 22],
  [517, 508, 29, 20],
  [494, 541, 62, 30],
];

const onWhiteFace = (x: number, y: number) =>
  inBlaze(x, y) || MUZZLE.some(([cx, cy, rx, ry]) => oval(x, y, cx, cy, rx, ry) < 1);

/* ---------- growing the fur ---------- */

function grow(step: number, box: [number, number, number, number], plant: (x: number, y: number, r: () => number) => Tuft | null, r: () => number) {
  const tufts: Tuft[] = [];
  for (let y = box[1]; y < box[3]; y += step)
    for (let x = box[0]; x < box[2]; x += step) {
      const t = plant(x + (r() - 0.5) * step * 1.5, y + (r() - 0.5) * step * 1.5, r);
      if (t) tufts.push(t);
    }
  // Shingled: the furthest tufts are drawn first, so each row covers the roots of the next.
  return tufts.sort((a, b) => b.depth - a.depth);
}

const pick = (list: string[], v: number) => list[clamp(Math.floor(v), 0, list.length - 1)];

function growBody(r: () => number) {
  return grow(
    17,
    [130, 330, 900, 850],
    (x, y) => {
      const d = Math.min(oval(x, y, 512, 660, 322, 262), oval(x, y, 505, 540, 262, 190));
      if (d > 1) return null;
      const ax = (x - 505) / 300;
      const ay = (y - 520) / 260 + 0.45;
      const m = Math.hypot(ax, ay) || 1;
      const light = smooth(0.35, 1, d) * 2.6 + (y < 560 ? 0.8 : 0);
      return {
        x, y, dx: ax / m, dy: ay / m,
        len: 46 + r() * 34,
        w: 6 + r() * 5,
        color: pick(INK, 1.2 + light + r() * 2.2),
        depth: Math.hypot(x - 505, (y - 440) * 1.1),
      };
    },
    r,
  );
}

function growBib(r: () => number) {
  return grow(
    15,
    [350, 520, 650, 850],
    (x, y) => {
      const t = (y - 520) / 300;
      const half = lerp(112, 66, smooth(0.25, 1, t)) * (0.86 + 0.14 * Math.sin(y * 0.09));
      const off = (x - 497) / half;
      if (Math.abs(off) > 1) return null;
      const dx = off * 0.55;
      const m = Math.hypot(dx, 1);
      const shade = (y < 590 ? (590 - y) / 34 : 0) + Math.abs(off) * 1.1;
      return { x, y, dx: dx / m, dy: 1 / m, len: 48 + r() * 46, w: 5 + r() * 5, color: pick(MILK, shade + r() * 1.7), depth: y + Math.abs(off) * 30 };
    },
    r,
  );
}

function growHead(r: () => number) {
  return grow(
    9.5,
    [240, 210, 760, 600],
    (x, y) => {
      const d = Math.min(oval(x, y, 499, 392, 196, 158), oval(x, y, 498, 462, 214, 100));
      if (d > 1) return null;
      const vx = x - NOSE.x;
      const vy = y - NOSE.y;
      const dist = Math.hypot(vx, vy) || 1;
      let dx = vx / dist;
      let dy = vy / dist + (y > 400 ? 0.4 : 0);
      const m = Math.hypot(dx, dy) || 1;
      dx /= m;
      dy /= m;
      if (onWhiteFace(x, y)) return null;
      const eye = Math.min(Math.hypot(x - EYE_L.x, y - EYE_L.y), Math.hypot(x - EYE_R.x, y - EYE_R.y));
      const ruff = smooth(0.62, 1, d);
      const cheek = smooth(380, 470, y) * smooth(120, 200, Math.abs(x - 498));
      let color: string;
      if (eye < 54) color = INK[r() < 0.7 ? 0 : 1];
      else if (y < 330 && r() < 0.3) color = COOL[r() < 0.6 ? 0 : 1];
      else color = pick(INK, r() * 2.3 + cheek * 2.6 * r());
      return {
        x, y, dx, dy,
        len: 14 + r() * 8 + ruff * (y < 330 ? 5 : 14) + cheek * 42,
        w: 2.7 + r() * 1.5 + cheek * 3 + (y < 330 ? ruff * 3.5 : 0),
        color,
        depth: dist,
      };
    },
    r,
  );
}

/** The white of his face sits on top of the black, over a solid white base, so the blaze stays crisp. */
function growBlaze(r: () => number) {
  return grow(
    8,
    [420, 262, 570, 576],
    (x, y) => {
      if (!onWhiteFace(x, y)) return null;
      const vx = x - NOSE.x;
      const vy = y - NOSE.y;
      const m = Math.hypot(vx, vy) || 1;
      return { x, y, dx: vx / m, dy: vy / m, len: 12 + r() * 8 + smooth(545, 570, y) * 14, w: 2.4 + r() * 1.4, color: pick(MILK, r() * 1.7 + (y > 552 ? 0.9 : 0)), depth: m };
    },
    r,
  );
}

/** Tail tufts are stored along the spine: x = 0..1 along it, y = sideways offset. */
function growTail(r: () => number) {
  const tufts: Tuft[] = [];
  for (let i = 0; i < 330; i++) {
    const u = i / 330;
    const side = (r() - 0.5) * 2;
    const fat = lerp(26, 40, Math.sin(Math.min(1, u * 1.25) * Math.PI * 0.6)) * (u > 0.88 ? 0.75 : 1);
    tufts.push({ x: u, y: side * fat, dx: side * 0.75, dy: 0, len: 44 + r() * 30, w: 6 + r() * 4, color: pick(INK, 1 + Math.abs(side) * 2 + r() * 2.6), depth: 0 });
  }
  return tufts.reverse();
}

/* ---------- comb field: a coarse grid of springs the fur samples ---------- */

const CELL = 28;
const COLS = 38;
const ROWS = 34;

class Comb {
  d = new Float32Array(COLS * ROWS * 2);
  v = new Float32Array(COLS * ROWS * 2);
  awake = false;

  push(px: number, py: number, mx: number, my: number, part: number) {
    this.awake = true;
    const R = 120;
    for (let j = Math.max(0, Math.floor((py - R) / CELL)); j <= Math.min(ROWS - 1, Math.ceil((py + R) / CELL)); j++)
      for (let i = Math.max(0, Math.floor((px - R) / CELL)); i <= Math.min(COLS - 1, Math.ceil((px + R) / CELL)); i++) {
        const rx = i * CELL - px;
        const ry = j * CELL - py;
        const r = Math.hypot(rx, ry) || 1;
        const w = Math.exp(-(r * r) / 5200);
        const k = (j * COLS + i) * 2;
        this.d[k] = clamp(this.d[k] + (mx + (rx / r) * part) * w, -1.7, 1.7);
        this.d[k + 1] = clamp(this.d[k + 1] + (my + (ry / r) * part) * w, -1.7, 1.7);
      }
  }

  step(dt: number) {
    if (!this.awake) return;
    let energy = 0;
    for (let k = 0; k < this.d.length; k++) {
      this.v[k] += (-70 * this.d[k] - 9 * this.v[k]) * dt;
      this.d[k] += this.v[k] * dt;
      energy += Math.abs(this.d[k]) + Math.abs(this.v[k]);
    }
    if (energy < 0.05) {
      this.d.fill(0);
      this.v.fill(0);
      this.awake = false;
    }
  }
}

/* ---------- the cat ---------- */

interface Fluff { x: number; y: number; vx: number; vy: number; rot: number; spin: number; age: number; life: number; size: number; color: string }
interface Tally { x: number; y: number; age: number; text: string; drift: number }

export type Cat = ReturnType<typeof createCat>;

export function createCat(canvas: HTMLCanvasElement, bench: HTMLElement, calm: boolean) {
  const ctx = canvas.getContext("2d")!;
  const r = seeded(7);
  const fur = createFur(COLS, ROWS, [COLS * CELL, ROWS * CELL]);
  const tail = growTail(r);
  const coat = fur && { body: fur.plant(growBody(r)), bib: fur.plant(growBib(r)), head: fur.plant(growHead(r)), blaze: fur.plant(growBlaze(r)), tail: fur.plant(tail) };
  const comb = new Comb();
  const fluff: Fluff[] = [];
  const tallies: Tally[] = [];

  /** Everything GSAP is allowed to touch. One motion per number. */
  const rig = { rise: 0, squash: 0, blink: 0, earL: 0, earR: 0, chin: 0, pawL: 0, pawR: 0, tongue: 0, startle: 0, wag: 1, bob: 0 };
  /** Eased towards their targets every frame. */
  const ease = { x: 0, y: 0, rot: 0, lookX: 0, lookY: 0.1, lid: 0.6, pupil: 0.4, whisker: 0, purr: 0 };

  const state = { purr: 0, bliss: false, hand: null as null | { x: number; y: number }, touching: 0, glance: null as null | { x: number; y: number }, idleX: 0, idleY: 0 };

  let W = 0, H = 0, S = 1, OX = 0, OY = 0, face = 0, time = 0, font = "sans-serif";

  function resize() {
    const box = canvas.getBoundingClientRect();
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    W = box.width;
    H = box.height;
    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);
    fur?.resize(canvas.width, canvas.height);
    const floor = bench.offsetTop;
    face = bench.offsetHeight;
    S = Math.min(W / (W < 620 ? 940 : 1080), floor / 885);
    // The toys on the bench are sized in the cat's units too.
    canvas.parentElement?.style.setProperty("--s", `${S}px`);
    OX = W / 2 - 500 * S;
    OY = floor - BENCH * S;
    font = getComputedStyle(canvas).fontFamily;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  const toCat = (x: number, y: number) => ({ x: (x - OX) / S, y: (y - OY) / S });

  function zoneAt(x: number, y: number): Zone | null {
    const p = toCat(x, y);
    if (oval(p.x, p.y, 408, 812, 66, 46) < 1) return "paw-left";
    if (oval(p.x, p.y, 588, 812, 66, 46) < 1) return "paw-right";
    if (p.y > BENCH) return null;
    if (oval(p.x, p.y, 356, 250, 76, 100) < 1) return "ear-left";
    if (oval(p.x, p.y, 642, 250, 76, 100) < 1) return "ear-right";
    if (oval(p.x, p.y, 498, 410, 246, 178) < 1) {
      if (p.y > 492 && Math.abs(p.x - 496) < 92) return "chin";
      if (p.y < 372) return "forehead";
      return p.x < 498 ? "cheek-left" : "cheek-right";
    }
    if (oval(p.x, p.y, 497, 660, 130, 150) < 1) return "chest";
    if (oval(p.x, p.y, 512, 660, 356, 290) < 1) return "body";
    return null;
  }

  /* ----- drawing ----- */

  const tufts = (layer: Layer | undefined, sway: number) => layer && fur?.draw(ctx, layer, time, sway);

  /** One tapered tuft: leaves the skin along (dx,dy) and ends at the bent tip. */
  function blade(x: number, y: number, dx: number, dy: number, tx: number, ty: number, len: number, w: number) {
    const cx = x + dx * len * 0.45;
    const cy = y + dy * len * 0.45;
    const nx = -dy * w;
    const ny = dx * w;
    ctx.moveTo(x + nx, y + ny);
    ctx.quadraticCurveTo(cx + nx * 0.9, cy + ny * 0.9, x + tx, y + ty);
    ctx.quadraticCurveTo(cx - nx * 0.9, cy - ny * 0.9, x - nx, y - ny);
  }

  function drawTail() {
    const n = 14;
    const seg = 25;
    const pts: [number, number, number][] = [];
    let x = 742, y = 772, a = -0.5;
    const swing = 0.1 + state.purr * 0.12;
    for (let i = 0; i <= n; i++) {
      pts.push([x, y, a]);
      const t = i / n;
      a = lerp(-0.45, -1.75, smooth(0, 0.55, t)) + smooth(0.6, 1, t) * 1.5 + Math.sin(time * (1.1 + state.purr * 0.9) - t * 2.6) * swing * t * 2.4 * rig.wag;
      x += Math.cos(a) * seg;
      y += Math.sin(a) * seg;
    }
    ctx.lineCap = ctx.lineJoin = "round";
    ctx.strokeStyle = INK[1];
    ctx.lineWidth = 54;
    ctx.beginPath();
    pts.forEach((p, i) => (i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])));
    ctx.stroke();
    if (!coat) return;
    tail.forEach((f, k) => {
      const g = f.x * n;
      const i = Math.min(n - 1, g | 0);
      const px = lerp(pts[i][0], pts[i + 1][0], g - i);
      const py = lerp(pts[i][1], pts[i + 1][1], g - i);
      const pa = lerp(pts[i][2], pts[i + 1][2], g - i);
      fur!.replant(coat.tail, k, px - Math.sin(pa) * f.y, py + Math.cos(pa) * f.y, Math.cos(pa + f.dx), Math.sin(pa + f.dx));
    });
    fur!.commit(coat.tail);
    tufts(coat.tail, 0.03);
  }

  function drawEar(side: -1 | 1, turn: number) {
    ctx.save();
    ctx.translate(499 + side * 132, 306);
    ctx.scale(side, 1);
    ctx.rotate(0.1 + turn);
    ctx.beginPath();
    ctx.moveTo(-70, 26);
    ctx.quadraticCurveTo(-34, -70, 34, -134);
    ctx.quadraticCurveTo(47, -144, 52, -126);
    ctx.quadraticCurveTo(74, -40, 66, 52);
    ctx.closePath();
    ctx.fillStyle = INK[1];
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(-34, 24);
    ctx.quadraticCurveTo(-8, -58, 36, -106);
    ctx.quadraticCurveTo(56, -40, 48, 40);
    ctx.closePath();
    ctx.fillStyle = "#5b3f3a";
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(6, 24);
    ctx.quadraticCurveTo(18, -40, 38, -78);
    ctx.quadraticCurveTo(50, -30, 46, 40);
    ctx.closePath();
    ctx.fillStyle = "#7d5650";
    ctx.fill();
    // long pale hairs growing up out of the ear, and a dark fringe over its edge
    ctx.strokeStyle = "#cbbcae";
    ctx.lineCap = "round";
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    for (let i = 0; i < 8; i++) {
      ctx.moveTo(-26 + i * 5, 34 - i * 6);
      ctx.quadraticCurveTo(-8 + i * 4, -8 - i * 9, 14 + i * 3.4, -26 - i * 9 + (i % 3) * 10);
    }
    ctx.stroke();
    ctx.fillStyle = INK[2];
    ctx.beginPath();
    for (let i = 0; i < 9; i++) {
      const t = i / 9.4;
      blade(lerp(-58, 26, t), lerp(6, -118, t), -0.5, -0.86, -9, -17 - (i % 3) * 5, 20, 4);
      blade(lerp(68, 50, t), lerp(36, -112, t), 0.7, -0.7, 9, -14 - (i % 2) * 7, 18, 4);
    }
    ctx.fill();
    ctx.restore();
  }

  function drawEye(e: { x: number; y: number }, side: -1 | 1, iris: string, deep: string) {
    const open = clamp(ease.lid * (1 - rig.blink) + rig.startle * 0.25);
    const rx = 36;
    const top = lerp(13, -43, open);
    const bottom = lerp(13, 43, Math.min(1, open * 1.12));
    ctx.save();
    ctx.translate(e.x, e.y);
    ctx.rotate(side * -0.13);
    const upper = () => ctx.bezierCurveTo(-rx * 0.86, top, rx * 0.86, top, rx, 0);
    if (open > 0.04) {
      ctx.beginPath();
      ctx.moveTo(-rx, 0);
      upper();
      ctx.bezierCurveTo(rx * 0.8, bottom, -rx * 0.8, bottom, -rx, 0);
      ctx.closePath();
      ctx.strokeStyle = "#050303";
      ctx.lineWidth = 11;
      ctx.lineJoin = "round";
      ctx.stroke();
      ctx.save();
      ctx.clip();
      ctx.fillStyle = deep;
      ctx.fillRect(-50, -50, 100, 100);
      const lx = ease.lookX * 8;
      const ly = ease.lookY * 7;
      ctx.fillStyle = iris;
      ctx.beginPath();
      ctx.ellipse(lx * 0.8, ly * 0.8 + 4, 34, 33, 0, 0, TAU);
      ctx.fill();
      ctx.fillStyle = "rgba(255,255,220,.28)";
      ctx.beginPath();
      ctx.ellipse(lx * 0.8, ly * 0.8 + 13, 25, 18, 0, 0, TAU);
      ctx.fill();
      ctx.fillStyle = "#080605";
      ctx.beginPath();
      ctx.ellipse(lx, ly, lerp(5, 23, clamp(ease.pupil + rig.startle * 0.5)), 25, 0, 0, TAU);
      ctx.fill();
      ctx.fillStyle = "rgba(8,5,4,.35)";
      ctx.beginPath();
      ctx.moveTo(-rx - 6, -40);
      ctx.lineTo(-rx - 6, 0);
      ctx.bezierCurveTo(-rx * 0.86, top + 13, rx * 0.86, top + 13, rx + 6, 0);
      ctx.lineTo(rx + 6, -50);
      ctx.fill();
      ctx.fillStyle = "#fff";
      ctx.beginPath();
      ctx.arc(-11 + lx * 0.35, -11 + ly * 0.3, 7, 0, TAU);
      ctx.arc(11 + lx * 0.35, 11 + ly * 0.3, 3.2, 0, TAU);
      ctx.fill();
      ctx.restore();
    }
    // The lid line has to stay visible on black fur when his eyes are shut.
    ctx.strokeStyle = gsap.utils.interpolate("#a58c7c", "#4a3830", smooth(0, 0.4, open));
    ctx.lineWidth = lerp(5, 3, open);
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(-rx, 0);
    upper();
    ctx.stroke();
    ctx.restore();
  }

  function drawNoseAndMouth() {
    if (rig.tongue > 0.02) {
      ctx.fillStyle = "#ef8f93";
      ctx.beginPath();
      ctx.ellipse(494, 512 + rig.tongue * 5, 10, 11 * rig.tongue, 0, 0, TAU);
      ctx.fill();
    }
    const smile = state.purr * 4;
    ctx.strokeStyle = "#2a1c1a";
    ctx.lineCap = "round";
    ctx.lineWidth = 3.4;
    ctx.beginPath();
    ctx.moveTo(491, 484);
    ctx.lineTo(492, 500);
    ctx.quadraticCurveTo(483, 515, 461, 511 - smile);
    ctx.moveTo(492, 500);
    ctx.quadraticCurveTo(502, 517, 525, 513 - smile);
    ctx.stroke();

    const nose = () => {
      ctx.beginPath();
      ctx.moveTo(464, 460);
      ctx.quadraticCurveTo(466, 451, 478, 453);
      ctx.quadraticCurveTo(491, 457, 505, 453);
      ctx.quadraticCurveTo(518, 451, 519, 461);
      ctx.quadraticCurveTo(517, 474, 500, 483);
      ctx.quadraticCurveTo(491, 489, 483, 483);
      ctx.quadraticCurveTo(466, 474, 464, 460);
      ctx.closePath();
    };
    nose();
    ctx.fillStyle = "#1b1413";
    ctx.fill();
    ctx.strokeStyle = "#3d302c";
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.save();
    nose();
    ctx.clip();
    ctx.fillStyle = PINK;
    ctx.beginPath();
    ctx.moveTo(455, 445);
    ctx.lineTo(490, 445);
    ctx.quadraticCurveTo(483, 460, 489, 468);
    ctx.quadraticCurveTo(493, 478, 488, 492);
    ctx.lineTo(455, 492);
    ctx.fill();
    ctx.restore();
    ctx.fillStyle = "#6d2f33";
    ctx.beginPath();
    ctx.ellipse(475, 469, 5.5, 3.4, 0.5, 0, TAU);
    ctx.fill();
    ctx.fillStyle = "#000";
    ctx.beginPath();
    ctx.ellipse(508, 469, 5.5, 3.4, -0.5, 0, TAU);
    ctx.fill();
  }

  function drawWhiskers() {
    ctx.lineCap = "round";
    ctx.strokeStyle = "rgba(255,253,248,.94)";
    for (const side of [-1, 1] as const) {
      const lift = ease.whisker * side - state.purr * 14;
      for (let i = 0; i < 7; i++) {
        const t = i / 6;
        const x = 491 + side * (56 + (i % 3) * 11);
        const y = 474 + i * 6.5;
        const reach = 196 + Math.sin(i * 2.1) * 34;
        const drop = lerp(-26, 142, t);
        const flutter = Math.sin(time * 2 + i * 1.7) * 2.4;
        ctx.lineWidth = 2.6 - (i % 2) * 0.7;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.bezierCurveTo(x + side * reach * 0.35, y + drop * 0.1 - 16, x + side * reach * 0.75, y + drop * 0.42 - 12 + lift * 0.5, x + side * reach, y + drop + lift + flutter);
        ctx.stroke();
      }
      ctx.lineWidth = 1.9;
      for (let i = 0; i < 4; i++) {
        const x = 499 + side * (64 + i * 11);
        const y = 343 + (i % 2) * 6;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.quadraticCurveTo(x + side * (10 + i * 13), y - 62 - i * 3, x + side * (58 + i * 30), y - 66 + i * 14 + lift * 0.4);
        ctx.stroke();
      }
    }
  }

  /** His purr, carved into the bench: a flat groove that starts to ripple outward from his paws. */
  function drawPurrLine() {
    const y = OY + BENCH * S + face * 0.42;
    const half = W / 2 - 28;
    ctx.lineCap = ctx.lineJoin = "round";
    ctx.lineWidth = 3;
    ctx.strokeStyle = "rgba(94,56,18,.3)";
    ctx.beginPath();
    ctx.moveTo(28, y);
    ctx.lineTo(W - 28, y);
    ctx.stroke();
    const reach = half * ease.purr;
    if (reach < 6) return;
    const height = face * (state.bliss ? 0.16 : 0.1) * (0.4 + ease.purr * 0.6);
    ctx.lineWidth = 4;
    ctx.strokeStyle = "#5e3812";
    ctx.beginPath();
    for (let x = -reach; x <= reach; x += 3) {
      const fade = 1 - (x / reach) ** 2;
      const h = y + Math.sin(Math.hypot(x, 26) * 0.13 - (calm ? 0 : time * 17)) * height * fade;
      if (x === -reach) ctx.moveTo(W / 2 + x, h);
      else ctx.lineTo(W / 2 + x, h);
    }
    ctx.stroke();
  }

  function drawPaw(x: number, lift: number, side: -1 | 1) {
    ctx.save();
    ctx.translate(x, 806 - lift);
    const spread = 1 + clamp(-lift / 60, -0.06, 0.2);
    ctx.scale(spread, 1);
    ctx.beginPath();
    ctx.moveTo(-52, 10);
    ctx.bezierCurveTo(-60, -34, -36, -52, 0, -52);
    ctx.bezierCurveTo(36, -52, 60, -34, 52, 10);
    ctx.bezierCurveTo(50, 34, 30, 40, 0, 40);
    ctx.bezierCurveTo(-30, 40, -50, 34, -52, 10);
    ctx.fillStyle = MILK[0];
    ctx.fill();
    ctx.save();
    ctx.clip();
    ctx.fillStyle = MILK[2];
    ctx.beginPath();
    ctx.ellipse(side * 10, 48, 66, 22, 0, 0, TAU);
    ctx.fill();
    ctx.restore();
    ctx.strokeStyle = "#b9ada1";
    ctx.lineWidth = 3.4;
    ctx.lineCap = "round";
    ctx.beginPath();
    for (const t of [-20, 1, 22]) {
      ctx.moveTo(t, 37);
      ctx.quadraticCurveTo(t - 3, 24, t * 0.86, 13);
    }
    ctx.stroke();
    ctx.restore();
  }

  function draw() {
    ctx.clearRect(0, 0, W, H);
    drawPurrLine();
    ctx.save();
    ctx.translate(OX, OY);
    ctx.scale(S, S);

    const jitter = calm ? 0 : Math.sin(time * TAU * 23) * state.purr * 1.5;
    const breath = calm ? 0 : Math.sin(time * (1.7 + state.purr * 0.6));
    const under = rig.rise * 720;

    // Behind the bench: tail, body, bib, head
    ctx.save();
    ctx.beginPath();
    ctx.rect(-2000, -2000, 5000, BENCH + 2000);
    ctx.clip();
    ctx.translate(jitter, under);
    drawTail();

    ctx.save();
    ctx.translate(500, BENCH);
    ctx.scale(1 - breath * 0.004 + rig.squash * 0.012, 1 + breath * 0.012 - rig.squash * 0.02);
    ctx.translate(-500 + ease.x * 0.25, -BENCH);
    ctx.fillStyle = INK[2];
    ctx.beginPath();
    ctx.ellipse(512, 660, 312, 252, 0, 0, TAU);
    ctx.ellipse(505, 540, 250, 180, 0, 0, TAU);
    ctx.fill();
    tufts(coat?.body, 0.05);
    ctx.fillStyle = MILK[2];
    ctx.beginPath();
    ctx.ellipse(497, 640, 84, 150, 0, 0, TAU);
    ctx.fill();
    tufts(coat?.bib, 0.07);
    ctx.restore();

    ctx.save();
    ctx.translate(500 + ease.x, 575 + ease.y - breath * 3 - rig.chin * 16 + rig.bob + rig.squash * 7);
    ctx.rotate(ease.rot);
    ctx.scale(1 + rig.squash * 0.018, 1 - rig.squash * 0.026 + rig.chin * 0.02);
    ctx.translate(-500, -575);
    drawEar(-1, rig.earL + state.purr * 0.12);
    drawEar(1, rig.earR + state.purr * 0.12);
    ctx.fillStyle = INK[1];
    ctx.beginPath();
    ctx.ellipse(499, 392, 192, 154, 0, 0, TAU);
    ctx.ellipse(498, 462, 208, 94, 0, 0, TAU);
    ctx.fill();
    tufts(coat?.head, 0.03);
    ctx.fillStyle = MILK[0];
    ctx.beginPath();
    BLAZE.forEach(([y, x, w], i) => (i ? ctx.lineTo(x - w + 3, y) : ctx.moveTo(x - w + 3, y)));
    for (const [y, x, w] of BLAZE.toReversed()) ctx.lineTo(x + w - 3, y);
    ctx.fill();
    for (const [cx, cy, rx, ry] of MUZZLE) {
      ctx.beginPath();
      ctx.ellipse(cx, cy, rx - 2, ry - 2, 0, 0, TAU);
      ctx.fill();
    }
    tufts(coat?.blaze, 0.02);
    drawEye(EYE_L, -1, "#d8c653", "#8f8330");
    drawEye(EYE_R, 1, "#bfd36a", "#7b8c3c");
    ctx.translate(0, -rig.chin * 9);
    drawNoseAndMouth();
    drawWhiskers();
    ctx.restore();
    // Held against his chest as he rises, a paw moves with him behind the bench; lower than this it is over the edge.
    const held = (lift: number) => lift > 46;
    if (held(rig.pawL)) drawPaw(408, rig.pawL, -1);
    if (held(rig.pawR)) drawPaw(588, rig.pawR, 1);
    ctx.restore();

    ctx.save();
    ctx.translate(jitter * 0.6, 0);
    if (!held(rig.pawL)) drawPaw(408, rig.pawL, -1);
    if (!held(rig.pawR)) drawPaw(588, rig.pawR, 1);
    ctx.restore();

    for (const p of fluff) {
      const t = p.age / p.life;
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot);
      ctx.globalAlpha = 1 - smooth(0.65, 1, t);
      ctx.strokeStyle = p.color;
      ctx.lineCap = "round";
      ctx.lineWidth = 2;
      ctx.beginPath();
      // A wisp: a few hairs tangled in the middle, all curling the same way.
      for (let i = 0; i < 4; i++) {
        ctx.moveTo((i - 1.5) * 0.2 * p.size, (0.3 + (i % 2) * 0.16) * p.size);
        ctx.quadraticCurveTo(0, 0, (0.1 + i * 0.16) * p.size, -(0.72 - i * 0.1) * p.size);
      }
      ctx.stroke();
      ctx.restore();
    }
    ctx.restore();

    ctx.textAlign = "center";
    for (const p of tallies) {
      const t = p.age / 0.95;
      const pop = 1 + Math.max(0, 0.25 - t) * 1.2;
      ctx.globalAlpha = 1 - smooth(0.55, 1, t);
      ctx.font = `800 ${28 * pop}px ${font}`;
      ctx.lineJoin = "round";
      ctx.lineWidth = 6;
      ctx.strokeStyle = "#1a1311";
      ctx.fillStyle = "#fffdf8";
      const y = p.y - (1 - Math.pow(1 - t, 3)) * 84;
      ctx.strokeText(p.text, p.x + p.drift * t, y);
      ctx.fillText(p.text, p.x + p.drift * t, y);
    }
    ctx.globalAlpha = 1;
  }

  /** A collapsed pane has no pixels, and drawImage throws on an empty canvas. */
  const paint = () => {
    if (canvas.width && canvas.height) draw();
  };

  /* ----- being alive ----- */

  function update(dt: number) {
    time += dt;
    state.touching = Math.max(0, state.touching - dt);
    comb.step(dt);
    const chase = (key: keyof typeof ease, to: number, speed: number) => {
      ease[key] += (to - ease[key]) * (1 - Math.exp(-speed * dt));
    };
    const target = state.glance ?? state.hand;
    const p = target ? toCat(target.x, target.y) : null;
    const gx = p ? clamp((p.x - 499) / 330, -1, 1) : state.idleX;
    const gy = p ? clamp((p.y - 390) / 300, -1, 1) : state.idleY;
    const push = state.touching > 0 && !calm ? 1 : 0;
    const before = ease.rot;
    // Curious cats look; scratched cats push into the hand.
    chase("x", gx * (push ? 26 : 9), push ? 9 : 4);
    chase("y", gy * (push ? 12 : 4), push ? 9 : 4);
    chase("rot", gx * (push ? 0.13 : 0.045), push ? 8 : 3.5);
    chase("lookX", gx, 12);
    chase("lookY", gy, 12);
    chase("purr", state.purr, 7);
    chase("lid", state.bliss ? 0 : lerp(state.glance ? 1 : target ? 0.86 : 0.62, 0.05, smooth(0.25, 0.95, state.purr) * (0.55 + push * 0.45)), 6);
    chase("pupil", state.glance ? 1 : lerp(target ? 0.62 : 0.34, 0.2, state.purr), 5);
    chase("whisker", clamp((ease.rot - before) / Math.max(dt, 0.001), -1.2, 1.2) * -40, 9);

    for (let i = fluff.length - 1; i >= 0; i--) {
      const f = fluff[i];
      f.age += dt;
      if (f.age > f.life) { fluff.splice(i, 1); continue; }
      f.vx *= 1 - 2.2 * dt;
      f.vy = lerp(f.vy, 46, 1.9 * dt);
      f.x += (f.vx + Math.sin(f.age * 4 + f.spin * 9) * 34) * dt;
      f.y += f.vy * dt;
      f.rot += f.spin * dt;
    }
    for (let i = tallies.length - 1; i >= 0; i--) if ((tallies[i].age += dt) > 0.95) tallies.splice(i, 1);
  }

  const tick = (_: number, ms: number) => {
    const moving = comb.awake;
    update(Math.min(ms / 1000, 1 / 30));
    if (moving) fur?.comb(comb.d);
    paint();
  };

  const blink = (slow = false) => gsap.timeline().to(rig, { blink: 1, duration: slow ? 0.35 : 0.08, ease: "sine.out" }).to(rig, { blink: 0, duration: slow ? 0.6 : 0.14, ease: "sine.inOut" }, slow ? "+=0.4" : "+=0.03");
  const flick = (ear: "earL" | "earR", by = 0.32) => gsap.timeline().to(rig, { [ear]: by, duration: 0.07, overwrite: "auto" }).to(rig, { [ear]: 0, duration: 0.7, ease: "elastic.out(1,0.35)" });

  let fidget: gsap.core.Tween | undefined;
  function live() {
    fidget = gsap.delayedCall(1.4 + Math.random() * 2.6, () => {
      const roll = Math.random();
      if (roll < 0.55) blink(roll < 0.12);
      else if (roll < 0.75) flick(roll < 0.65 ? "earL" : "earR");
      else {
        state.idleX = (Math.random() - 0.5) * 1.5;
        state.idleY = (Math.random() - 0.4) * 0.6;
      }
      live();
    });
  }

  const knead = gsap.timeline({ paused: true, repeat: -1, defaults: { ease: "sine.inOut", duration: 0.34 } })
    .to(rig, { pawL: 30, bob: -5 }).to(rig, { pawL: -5, pawR: 30, bob: 3 }).to(rig, { pawR: -5, bob: 0 });

  // Resizing wipes the canvas after this frame's drawing is done, so he is drawn again or he would blink out.
  const observer = new ResizeObserver(() => {
    resize();
    paint();
  });
  observer.observe(canvas);
  resize();
  fur?.comb(comb.d);
  gsap.ticker.add(tick);
  live();

  /** Where a scratch lands when there is no pointer: the places he likes best. */
  const favourites = [[496, 545], [352, 268], [646, 268], [340, 450], [500, 310]];
  let turn = 0;

  return {
    zoneAt,

    spot() {
      const [x, y] = favourites[turn++ % favourites.length];
      return { x: OX + x * S, y: OY + y * S };
    },

    /** Pointer moved to stage pixels (x, y). Combs the fur along the way. */
    move(x: number, y: number, dx: number, dy: number, pressed: boolean) {
      state.hand = { x, y };
      const p = toCat(x, y);
      const f = (pressed ? 0.036 : 0.014) / S;
      comb.push(p.x, p.y, clamp(dx * f, -0.9, 0.9), clamp(dy * f, -0.9, 0.9), pressed ? 0.06 : 0);
    },

    leave() {
      state.hand = null;
    },

    /** One scratch lands at stage pixels (x, y). */
    scratch(x: number, y: number, text: string, big = false) {
      const zone = zoneAt(x, y);
      const p = toCat(x, y);
      state.touching = 0.45;
      comb.push(p.x, p.y, 0, 0, big ? 0.9 : 0.65);
      if (!calm) gsap.timeline({ overwrite: true }).to(rig, { squash: 1, duration: 0.06, ease: "power2.out" }).to(rig, { squash: 0, duration: 0.65, ease: "elastic.out(1,0.4)" });

      if (zone === "ear-left") flick("earL", 0.42);
      else if (zone === "ear-right") flick("earR", 0.42);
      else if (zone === "chin") gsap.timeline().to(rig, { chin: 1, duration: 0.22, ease: "power2.out", overwrite: "auto" }).to(rig, { chin: 0, duration: 0.7, ease: "power2.inOut" }, "+=0.35");
      else if ((zone === "paw-left" || zone === "paw-right") && !state.bliss) {
        // Nobody touches the mittens.
        const paw = zone === "paw-left" ? "pawL" : "pawR";
        gsap.timeline().to(rig, { [paw]: 44, startle: 1, duration: 0.12, ease: "power3.out", overwrite: "auto" }).to(rig, { [paw]: 0, duration: 0.5, ease: "bounce.out" }, "+=0.25").to(rig, { startle: 0, duration: 0.5 }, "<");
      }

      const white = zone === "chest" || zone?.startsWith("paw") || onWhiteFace(p.x, p.y);
      const count = calm ? 0 : big ? 2 : 1;
      for (let i = 0; i < count && fluff.length < 70; i++) {
        const a = -Math.PI / 2 + (Math.random() < 0.5 ? -1 : 1) * (0.35 + Math.random() * 1.0);
        // Fast enough to clear him: loose fur should drift past the wall, not settle on his chin.
        const v = 380 + Math.random() * 380;
        fluff.push({ x: p.x, y: p.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, rot: Math.random() * TAU, spin: (Math.random() - 0.5) * 3, age: 0, life: 1.6 + Math.random() * 1.4, size: 20 + Math.random() * 18, color: white ? MILK[i % 3] : INK[3 + (i % 3)] });
      }
      if (tallies.length > 16) tallies.shift();
      tallies.push({ x: x + (Math.random() - 0.5) * 70, y: y - 44 - Math.random() * 22, age: 0, text, drift: (Math.random() - 0.5) * 50 });
      return zone;
    },

    setPurr(level: number) {
      state.purr = level;
    },

    /** Full contentment: eyes shut, tongue out, kneading. */
    setBliss(on: boolean) {
      state.bliss = on;
      if (on) {
        if (!calm) knead.restart();
        gsap.to(rig, { tongue: 1, duration: 0.5, delay: 0.5, ease: "back.out(2)" });
      } else {
        knead.pause();
        gsap.to(rig, { pawL: 0, pawR: 0, bob: 0, duration: 0.35, ease: "power2.out" });
        gsap.to(rig, { tongue: 0, duration: 0.25 });
      }
    },

    /** Something interesting appeared at stage pixels (x, y). */
    glanceAt(x: number, y: number) {
      state.glance = { x, y };
      flick("earL", 0.2);
      flick("earR", 0.2);
      gsap.delayedCall(1.3, () => (state.glance = null));
    },

    /** Ears first, then the rest of him, then one mitten at a time. */
    enter() {
      if (calm) return;
      rig.rise = 1;
      rig.pawL = rig.pawR = 70;
      rig.blink = 1;
      gsap.timeline({ delay: 0.25 })
        .to(rig, { rise: 0.79, duration: 0.6, ease: "power3.out" })
        .add(() => { flick("earL"); }, "+=0.12")
        .add(() => { flick("earR"); }, "+=0.16")
        .to(rig, { rise: 0, duration: 0.85, ease: "back.out(1.25)" }, "+=0.2")
        .to(rig, { blink: 0, duration: 0.3 }, "-=0.3")
        .to(rig, { pawL: 0, duration: 0.32, ease: "bounce.out" }, "-=0.2")
        .to(rig, { pawR: 0, duration: 0.32, ease: "bounce.out" }, "-=0.18");
    },

    /** For tests: every GSAP-driven number, so we can check he settles. */
    rig,

    destroy() {
      observer.disconnect();
      gsap.ticker.remove(tick);
      fidget?.kill();
      knead.kill();
      gsap.killTweensOf(rig);
      fur?.destroy();
    },
  };
}
