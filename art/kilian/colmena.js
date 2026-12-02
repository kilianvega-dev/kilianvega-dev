import { fit, clamp, seg, ease, bump, cycle, TAU, WHITE, hex, mix } from "../../core/index.js";
import { shadow, twinkle } from "../pickups/_lib.js";

export const meta = {
  name: "Colmena",
  desc: "Five terminal cells in a honeycomb; one types, one lights up honey when it needs you, a bee flies in, the cell turns into a green check and the bee buzzes off.",
  tags: ["hive", "honeycomb", "terminal", "bee", "loop"],
  size: [112, 104],
  origin: [56, 96],
  duration: 4,
  loop: true,
  fps: 30,
  bg: "ground",
  options: {
    honey: ["#2a1600", "#6b3d05", "#c27a12", "#f5a524", "#ffd27a", "#fff3d6"],
    wax: ["#1f1914", "#3a2c1c", "#5a4128"],
    term: ["#100e0d", "#2b2622", "#a8a29e", "#e7e5e4"],
    ok: ["#0b3a1c", "#1f9a4a", "#5cf08a", "#d6ffe2"],
    seed: 7,
  },
};

const D = meta.duration, INK = hex("#07060e");
const R = 13; // radio de cada celda hexagonal (punta arriba)
const W = Math.sqrt(3) * R; // ancho de una celda
const CELLS = [
  { x: -W / 2 - 0.5, y: -54 },
  { x: W / 2 + 0.5, y: -54, typing: true },
  { x: -W - 1, y: -33 },
  { x: 0, y: -33, waiting: true },
  { x: W + 1, y: -33 },
];
// la celda que espera: se enciende, llega la abeja, se vuelve check
const WAIT_ON = 0.9, BEE_IN = 1.5, LAND = 2.35, DONE = 2.55, BEE_OUT = 3.0, BEE_GONE = 3.75;

const hexPts = (x, y, r) => Array.from({ length: 6 }, (_, i) => {
  const a = -Math.PI / 2 + (i * TAU) / 6;
  return [Math.round(x + Math.cos(a) * r), Math.round(y + Math.sin(a) * r)];
});

function cell(p, c, o, rim, k) {
  const T = fit(o.term, 4);
  if (k > 0) p.glow(c.x, c.y, R * 2.2, rim, 0.18 + 0.35 * k);
  p.poly(hexPts(c.x, c.y + 1, R + 1), INK); // sombra
  p.poly(hexPts(c.x, c.y, R + 1), rim);
  p.poly(hexPts(c.x, c.y, R - 1), T[0]);
}

// la abeja: cuerpo a rayas miel/tinta y alas que aletean
function bee(p, x, y, t, H) {
  const X = Math.round(x), Y = Math.round(y);
  const up = Math.floor(t * 30) % 2 === 0;
  p.ellipse(X, Y + 1, 3, 2, INK, 0.35);
  for (const [dx, c] of [[-2, H[3]], [-1, INK], [0, H[4]], [1, INK], [2, H[3]]]) {
    p.px(X + dx, Y, c);
    p.px(X + dx, Y - 1, c);
  }
  p.px(X + 3, Y - 1, INK); // aguijón/cabeza
  const wy = up ? Y - 3 : Y - 2;
  p.px(X - 1, wy, WHITE);
  p.px(X, wy, WHITE);
  p.px(X + 1, wy - (up ? 1 : 0), mix(WHITE, H[5], 0.4));
}

// recorrido de la abeja: entra desde la izquierda en ocho, se posa sobre la celda y sale por la derecha
function beeAt(t, target) {
  if (t < BEE_IN || t > BEE_GONE) return null;
  if (t < LAND) {
    const u = ease.inOutSine(seg(t, BEE_IN, LAND));
    const x = -44 + (target.x + 44) * u + Math.sin(u * TAU) * 6;
    const y = -74 + (target.y - 4 + 74) * u - Math.sin(u * Math.PI) * 10;
    return [x, y];
  }
  if (t < BEE_OUT) return [target.x + Math.sin(t * 18) * 0.6, target.y - 4];
  const u = ease.inSine(seg(t, BEE_OUT, BEE_GONE));
  return [target.x + (44 - target.x) * u, target.y - 4 - Math.sin(u * Math.PI) * 18 - u * 30];
}

export function drawBack(p, t, o) {
  const H = fit(o.honey, 6);
  // motas de polen que suben despacio
  cycle(t, D, 5, o.seed, 2.4, (age, life, r) => {
    const x = r.range(-50, 50) + Math.sin(age * 2 + r.range(0, TAU)) * 2, y = -6 - age * r.range(8, 14);
    p.dot(Math.round(x), Math.round(y), H[3], 0.6 * Math.sin((age / life) * Math.PI));
  });
  shadow(p, 0, 34, 0.55);
}

export function draw(p, t, o) {
  const H = fit(o.honey, 6), X = fit(o.wax, 3), T = fit(o.term, 4), OK = fit(o.ok, 4);
  const blink = Math.floor((t / D) * 8) % 2 === 0;

  for (const c of CELLS) {
    const waitK = c.waiting ? seg(t, WAIT_ON, WAIT_ON + 0.25) * (1 - seg(t, DONE, DONE + 0.2)) : 0;
    const doneK = c.waiting ? bump(t, DONE, DONE + 0.9) : 0;
    const breathe = waitK * (0.6 + 0.4 * Math.sin(t * 7));
    const rim = doneK > 0 ? mix(X[1], OK[2], doneK) : waitK > 0 ? mix(X[1], H[3], waitK) : X[1];
    cell(p, c, o, rim, c.waiting ? Math.max(breathe, doneK * 0.8) : 0);

    const lx = Math.round(c.x - 6), ly = Math.round(c.y - 4);
    if (doneK > 0.15) {
      // check verde
      const cx = Math.round(c.x), cy = Math.round(c.y);
      for (const [dx, dy] of [[-4, 0], [-3, 1], [-2, 2], [-1, 1], [0, 0], [1, -1], [2, -2], [3, -3]]) {
        p.px(cx + dx, cy + dy + 1, INK);
        p.px(cx + dx, cy + dy, dx < -1 ? OK[2] : OK[3]);
      }
    } else if (waitK > 0) {
      // "?" miel: la sesión te está preguntando algo
      p.text("?", Math.round(c.x), Math.round(c.y - 4), H[4], { align: "center", outline: INK });
    } else {
      // prompt con cursor
      p.px(lx, ly + 4, T[2]);
      p.px(lx + 1, ly + 4, T[2]);
      if (c.typing) {
        // líneas que se escriben solas
        const n = Math.floor(((t * 1.6) % 1) * 8);
        for (let i = 0; i < Math.min(n, 7); i++) p.px(lx + 3 + i, ly + 4, T[3]);
        for (let i = 0; i < 5; i++) p.px(lx + i, ly + 1, T[1]);
        p.dot(Math.round(c.x + 7), Math.round(c.y - 7), H[3], 0.5 + 0.5 * Math.sin(t * 9));
      } else if (blink) {
        p.rect(lx + 3, ly + 2, 2, 3, H[3]);
      }
    }
  }

  const target = CELLS.find((c) => c.waiting);
  const b = beeAt(t, target);
  if (b) bee(p, b[0], b[1], t, H);
  if (t > DONE && t < DONE + 0.6) twinkle(p, Math.round(target.x + 10), Math.round(target.y - 10), Math.round(4 * bump(t, DONE, DONE + 0.6)), OK[1], OK[2]);
}
