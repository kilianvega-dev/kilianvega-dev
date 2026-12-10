import { fit, clamp, seg, ease, bump, TAU, WHITE, hex, mix } from "../../core/index.js";
import { shadow, twinkle } from "../pickups/_lib.js";

export const meta = {
  name: "codejudge",
  desc: "Three pages of AI code; a pytest scanline sweeps them, a gavel strikes and each page gets a verdict: check, cross on the failing line, check.",
  tags: ["kilian", "code", "tests", "ai", "gavel", "loop"],
  size: [112, 104],
  origin: [56, 96],
  duration: 4,
  loop: true,
  fps: 30,
  bg: "ground",
  options: {
    palette: ["#0c0a1c", "#1c1838", "#2e2a58", "#4a4688", "#7a76bc", "#b8b4e8", "#eceaff"],
    scan: ["#04222a", "#0a5868", "#14a0b4", "#48e0f0", "#c0f8ff"],
    ok: ["#0b3a1c", "#1f9a4a", "#5cf08a", "#d6ffe2"],
    bad: ["#3a0810", "#a01426", "#ff4a5a", "#ffd0d4"],
    wood: ["#2a1606", "#5e3410", "#9a5a1e", "#d89040", "#ffd08a"],
    seed: 7,
  },
};

const D = meta.duration, INK = hex("#07060e");
const PAGES = [-34, 0, 34]; // page centers
const TOP = -40, H = 30, W = 24; // page box
const LINES = [[3, 14], [5, 12], [5, 16], [3, 9], [7, 10], [5, 15], [3, 6]]; // indent, width
const FAIL = 1, FAIL_LINE = 4; // the middle page fails on this line
const SCAN0 = 0.35, SCAN1 = 1.85, STRIKE = 2.2, VERDICT = [2.35, 2.5, 2.65], FADE = 3.55;
const out = (t) => 1 - seg(t, FADE, D - 0.05); // everything verdict-related fades before the loop

// gavel angle: raised, slams down, small rebound, rests, then lifts back up for the loop
function gavel(t, up) {
  if (t < STRIKE) return up * (1 - ease.inCubic(seg(t, STRIKE - 0.35, STRIKE)));
  if (t < STRIKE + 0.25) return 0.18 * bump(t, STRIKE, STRIKE + 0.25);
  return up * ease.inOutSine(seg(t, STRIKE + 0.8, STRIKE + 1.5));
}

function page(p, cx, C, S, lit, bad, t) {
  const x0 = cx - W / 2;
  p.rect(x0 - 1, TOP - 1, W + 2, H + 2, INK);
  p.rect(x0, TOP, W, H, C[1]);
  p.rect(x0, TOP, W, 3, C[2]);
  for (let d = 0; d < 3; d++) p.px(x0 + 2 + d * 2, TOP + 1, [bad ? C[4] : C[4], C[3], C[3]][d]);
  LINES.forEach(([ind, w], i) => {
    const y = TOP + 6 + i * 3.4, on = lit > i, isFail = bad && i === FAIL_LINE;
    const c = isFail && on ? mix(C[3], hex("#ff4a5a"), bad) : on ? C[5] : C[3];
    p.rect(x0 + ind, Math.round(y), Math.min(w, W - ind - 2), 1, c);
    if (isFail && bad > 0.2) p.glow(cx, y, 10, hex("#ff4a5a"), 0.35 * bad);
  });
  void S; void t;
}

// a stamp is a stroke path drawn three times: ink outline, color, a lighter core
function stamp(p, x, y, segs, R, k) {
  if (k <= 0) return;
  const s = ease.outBack(clamp(k)) * 1.0, P = segs.map((q) => q.map(([dx, dy]) => [x + dx * s, y + dy * s]));
  p.glow(x, y, 12 * s, R[2], 0.5 * k);
  for (const [[x0, y0], [x1, y1]] of P) p.beam(x0, y0, x1, y1, 5, INK, k);
  for (const [[x0, y0], [x1, y1]] of P) p.beam(x0, y0, x1, y1, 3, R[2], k);
  for (const [[x0, y0], [x1, y1]] of P) p.beam(x0, y0 - 0.5, x1, y1 - 0.5, 1, R[3], k);
}
const CHECK = [[[-5, 0], [-2, 3]], [[-2, 3], [5, -4]]];
const CROSS = [[[-4, -4], [4, 4]], [[-4, 4], [4, -4]]];

export function drawBack(p, t, o) {
  const C = fit(o.palette, 7);
  // a desk line and soft shadows under each page
  p.rect(-54, -6, 108, 1, C[2]);
  for (const cx of PAGES) shadow(p, cx, 13, 0.8);
  // faint terminal dots drifting up behind the pages
  for (let i = 0; i < 7; i++) {
    const ph = (t / D + i / 7) % 1, x = -48 + ((i * 37) % 96), y = -4 - ph * 70;
    p.dot(x, Math.round(y), C[3], 0.7 * Math.sin(ph * Math.PI));
  }
}

export function draw(p, t, o) {
  const C = fit(o.palette, 7), S = fit(o.scan, 5), OK = fit(o.ok, 4), BAD = fit(o.bad, 4), WD = fit(o.wood, 5);
  const f = out(t), sx = -46 + 92 * ease.inOutSine(seg(t, SCAN0, SCAN1)), scanning = t > SCAN0 && t < SCAN1;

  PAGES.forEach((cx, i) => {
    // lines light up as the scanline passes over the page
    const lit = f > 0 ? Math.floor(clamp((sx - (cx - W / 2)) / W) * LINES.length + (t > SCAN1 ? 9 : 0)) * (f > 0.5 ? 1 : 0) : 0;
    const bad = i === FAIL ? seg(t, VERDICT[i], VERDICT[i] + 0.2) * f : 0;
    page(p, cx, C, S, lit, bad, t);
  });

  // the test scanline: a bright vertical bar with a trail
  if (scanning) {
    p.glowLine(sx, TOP - 4, sx, TOP + H + 3, 4, S[3], 0.45);
    p.line(Math.round(sx), TOP - 4, Math.round(sx), TOP + H + 3, S[4]);
    for (let k = 1; k < 6; k++) p.line(Math.round(sx) - k, TOP - 3, Math.round(sx) - k, TOP + H + 2, S[2], 0.35 - k * 0.06);
  }
  p.text("PYTEST", 0, -54, scanning ? S[4] : C[4], { font: "mini", align: "center", outline: INK });

  // the gavel: raised up right, swings down onto a sound block, small bounce
  const up = 1.05, a = gavel(t, up);
  // pivot height is chosen so that, level, the head's lower face rests exactly on the block's top (y = BT)
  const BT = -47, HL = 4, PX = 52, PY = BT - HL - 1, L = 22, ang = Math.PI + a;
  const hx = PX + Math.cos(ang) * L, hy = PY + Math.sin(ang) * L, nx = -Math.sin(ang), ny = Math.cos(ang);
  const hit = bump(t, STRIKE, STRIKE + 0.3), sink = t > STRIKE && t < STRIKE + 0.12 ? 1 : 0;
  // handle, then the head: an outlined barrel with darker rings at both faces and a collar where the handle enters
  p.beam(PX, PY, hx, hy, 3.2, INK);
  p.beam(PX, PY, hx, hy, 1.8, WD[2]);
  p.beam(hx - nx * (HL + 1), hy - ny * (HL + 1), hx + nx * (HL + 1), hy + ny * (HL + 1), 6.4, INK);
  p.beam(hx - nx * HL, hy - ny * HL, hx + nx * HL, hy + ny * HL, 4.6, WD[3]);
  for (const e of [-HL + 0.5, HL - 0.5]) p.beam(hx + nx * e - ny * 2.3, hy + ny * e + nx * 2.3, hx + nx * e + ny * 2.3, hy + ny * e - nx * 2.3, 1, WD[1]);
  p.beam(hx - nx * 1, hy - ny * 1, hx + nx * 1, hy + ny * 1, 5, WD[2]);
  p.beam(hx - nx * (HL - 1) - ny * 1.2, hy - ny * (HL - 1) + nx * 1.2, hx + nx * (HL - 1) - ny * 1.2, hy + ny * (HL - 1) + nx * 1.2, 1, WD[4]);
  // the sound block, drawn after the head so the contact line is crisp; it dips a pixel on impact
  const by = BT + sink;
  p.rect(21, by - 1, 18, 5 - sink, INK);
  p.rect(22, by, 16, 3 - sink, WD[1]);
  p.rect(22, by, 16, 1, WD[3]);
  p.rect(24, by + 3 - sink, 12, 1, WD[0]);
  if (hit > 0) {
    // dust puffs out sideways along the block's top, never through it
    p.glow(hx, BT, 12 * hit, WD[4], 0.5 * hit);
    for (const side of [-1, 1])
      for (let k = 0; k < 3; k++) {
        const r = 6 + k * 2.5 + 8 * (1 - hit);
        p.px(Math.round(hx + side * r), Math.round(BT - 1 - k * (1 - hit) * 2), k === 0 ? WHITE : WD[4]);
      }
  }

  // verdicts pop in one by one, then fade before the loop restarts
  PAGES.forEach((cx, i) => {
    const k = seg(t, VERDICT[i], VERDICT[i] + 0.25) * f;
    const x = cx + 6, y = TOP + H - 6;
    stamp(p, x, y, i === FAIL ? CROSS : CHECK, i === FAIL ? BAD : OK, k);
    if (k > 0.9 && i !== FAIL) twinkle(p, x + 7, y - 6, Math.round(3 * k), OK[1], OK[2]);
  });
  void TAU;
}
