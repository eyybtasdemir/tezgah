// Cihazın her an'daki durumu: adım numarası ve adım içindeki ilerleme (0-1) ile belirlenir.
// Biten adımlar p=1 ile uygulanır; böylece her kare bağımsız hesaplanır (render paralel çalışabilir).

export type Screen = "off" | "bios" | "bios_confirm" | "boot" | "tm";
export type DevState = {
  bottomUp: number; arc: number; lid: number; plug: number; latch: number; batt: number;
  screws: number[]; activeScrew: number; cover: number; coverLift: number;
  old: number[]; neu: number[]; screen: Screen; led: number; ring: { on: number; t: number; path: "open" | "close" | null };
  camera: string;
};

export const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const ease = (x: number) => { const t = clamp(x); return t * t * (3 - 2 * t); };
export const seg = (p: number, a: number, b: number) => ease((p - a) / (b - a));
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

const initial = (): DevState => ({
  bottomUp: 0, arc: 0, lid: 0, plug: 1, latch: 0, batt: 0, screws: [0, 0, 0, 0, 0, 0], activeScrew: -1,
  cover: 0, coverLift: 0, old: [0, 0], neu: [0, 0], screen: "off", led: 0, ring: { on: 0, t: 0, path: null },
  camera: "title",
});

const flip = (s: DevState, from: number, to: number, t: number) => {
  s.bottomUp = lerp(from, to, t);
  s.arc = Math.sin(Math.PI * t);
};

// Vidaları sırayla döndür: a..b aralığında 6 vida.
const screwRun = (s: DevState, p: number, a: number, b: number, from: number, to: number) => {
  const w = (b - a) / 6;
  for (let i = 0; i < 6; i++) {
    const t = seg(p, a + i * w, a + (i + 0.85) * w);
    s.screws[i] = lerp(from, to, t);
    if (p >= a + i * w && p < a + (i + 1) * w) s.activeScrew = i;
  }
};

const STEPS: Record<number, (s: DevState, p: number) => void> = {
  1: (s, p) => { s.camera = "left34"; s.plug = 1 - seg(p, 0.2, 0.5); },
  2: (s, p) => {
    s.camera = p < 0.3 ? "left34" : "bottom";
    flip(s, 0, 1, seg(p, 0.05, 0.35));
    s.latch = seg(p, 0.4, 0.55); s.batt = seg(p, 0.55, 0.85);
  },
  3: (s, p) => {
    s.camera = p < 0.25 ? "bottom" : "screen";
    flip(s, 1, 0, seg(p, 0.02, 0.22));
    s.lid = seg(p, 0.22, 0.36) - seg(p, 0.9, 1);
    s.screen = p < 0.36 ? "off" : p < 0.42 ? "boot" : p < 0.62 ? "bios" : p < 0.78 ? "bios_confirm" : "off";
  },
  4: (s, p) => { s.camera = "bottom"; flip(s, 0, 1, seg(p, 0.02, 0.2)); screwRun(s, p, 0.22, 0.92, 0, 1); },
  5: (s, p) => {
    s.camera = p < 0.75 ? "bottom" : "inside_wide";
    s.ring = { on: seg(p, 0.06, 0.1) - seg(p, 0.6, 0.64), t: seg(p, 0.08, 0.6), path: "open" };
    s.coverLift = seg(p, 0.08, 0.6);
    s.cover = seg(p, 0.62, 0.95);
  },
  6: (s, p) => { s.camera = "inside"; s.old = [seg(p, 0.08, 0.5), seg(p, 0.5, 0.92)]; },
  7: (s, p) => { s.camera = "module"; s.neu = [lerp(0, 1, seg(p, 0.05, 0.3)), 0]; },
  8: (s, p) => { s.camera = "inside"; s.neu = [lerp(1, 2, seg(p, 0.05, 0.5)), lerp(0, 2, seg(p, 0.5, 0.95))]; },
  9: (s, p) => {
    s.camera = p < 0.35 ? "inside_wide" : "bottom";
    s.cover = 1 - seg(p, 0.03, 0.35);
    s.coverLift = 1 - seg(p, 0.4, 0.95);
    s.ring = { on: seg(p, 0.36, 0.4) - seg(p, 0.95, 0.99), t: seg(p, 0.38, 0.95), path: "close" };
  },
  10: (s, p) => { s.camera = "bottom"; screwRun(s, p, 0.15, 0.9, 1, 0); },
  11: (s, p) => {
    s.camera = p < 0.45 ? "bottom" : "right34";
    s.batt = 1 - seg(p, 0.05, 0.3); s.latch = 1 - seg(p, 0.32, 0.42);
    s.plug = seg(p, 0.5, 0.7);
    s.led = p > 0.72 ? (Math.floor(p * 40) % 2 ? 1 : 0.2) : 0;
  },
  12: (s, p) => {
    s.camera = p < 0.3 ? "right34" : "screen";
    flip(s, 1, 0, seg(p, 0.02, 0.24));
    s.lid = seg(p, 0.24, 0.38);
    s.screen = p < 0.38 ? "off" : p < 0.48 ? "boot" : "tm";
  },
  13: (s, p) => { s.camera = "closed"; s.lid = 1 - seg(p, 0.05, 0.25); s.screen = p < 0.08 ? "tm" : "off"; },
};

// step: 0 = başlık, 1..13 adımlar, 14 = özet
export const deviceState = (step: number, p: number): DevState => {
  const s = initial();
  for (let k = 1; k < Math.min(step, 14); k++) {
    STEPS[k](s, 1);
    s.activeScrew = -1; s.ring = { on: 0, t: 0, path: null }; s.arc = 0;
  }
  if (STEPS[step]) STEPS[step](s, p);
  if (step === 0) s.camera = "title";
  if (step >= 14) { s.camera = "summary"; s.lid = 0; s.screen = "off"; }
  return s;
};
