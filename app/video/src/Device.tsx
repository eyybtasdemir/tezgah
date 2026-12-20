import React from "react";
import { Easing, interpolate } from "remotion";

// Cihaz kütüphanesindeki şemayı (library/devices/*.json) çizer ve adımın hareketini oynatır.
// Çizim tamamen koddan: aynı JSON her zaman aynı görüntüyü verir.

type Part = { id: string; kind: string; label?: string; x: number; y: number; w: number; h: number };
type Hot = { x: number; y: number; label: string };
type View = { label: string; parts: Part[]; hotspots: Record<string, Hot>; edge_path?: number[][][] };
export type DeviceDef = { device: string; aspect: number; views: Record<string, View> };
export type Anim = { id: number; view: "bottom" | "inside" | "real"; motion: string; focus: string[]; sequence: boolean };

const W = 1000;
// Teknik çizim paleti: açık zemin, koyu çizgi; hareket turuncu, sıra numarası mavi, tamamlanan yeşil.
const INK = "#2B3238", ORANGE = "#E8590C", BLUE = "#1F5FAE", GREEN = "#2E7D4F";
const clamp = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;
const seg = (p: number, a: number, b: number) => interpolate(p, [a, b], [0, 1], { ...clamp, easing: Easing.inOut(Easing.cubic) });

const PartShape: React.FC<{ part: Part; H: number; dx?: number; dy?: number; opacity?: number }> = ({ part, H, dx = 0, dy = 0, opacity = 1 }) => {
  const x = part.x * W + dx, y = part.y * H + dy, w = part.w * W, h = part.h * H;
  const fill: Record<string, [string, string]> = {
    cover: ["#ECE8DF", INK], bay: ["#D9D3C6", INK], battery: ["#FFFFFF", INK], latch: ["#8C949B", INK],
    foot: ["#C9C2B4", "#C9C2B4"], board: ["#E3ECE5", "#6E8F7A"], dark: ["#D9D3C6", INK], fan: ["#FFFFFF", INK],
    ssd: ["#F1F3F5", INK], ram_slot: ["#FFFFFF", INK],
  };
  const [f, s] = fill[part.kind] ?? ["#333", "#555"];
  if (part.kind === "vent") {
    const n = Math.floor(w / 11);
    return <g opacity={opacity}>{Array.from({ length: n }, (_, i) => <rect key={i} x={x + i * 11} y={y} width={4} height={h} rx={2} fill="#9AA1A7" />)}</g>;
  }
  if (part.kind === "foot") return <ellipse cx={x + w / 2} cy={y + h / 2} rx={w / 2} ry={h / 2} fill={f} opacity={opacity} />;
  return (
    <g opacity={opacity}>
      <rect x={x} y={y} width={w} height={h} rx={part.kind === "cover" ? 22 : 8} fill={f} stroke={s} strokeWidth={part.kind === "cover" ? 3.5 : 2.5} strokeDasharray={part.kind === "ram_slot" ? "8 6" : undefined} />
      {part.kind === "fan" && <circle cx={x + w / 2} cy={y + h / 2} r={Math.min(w, h) * 0.38} fill="none" stroke={INK} strokeWidth={3} />}
      {part.label && (
        <text x={x + w / 2} y={y + h / 2 + 8} textAnchor="middle" fontSize={24} fontWeight={600}
          fill={INK}>{part.label}</text>
      )}
    </g>
  );
};

const Screw: React.FC<{ x: number; y: number; angle?: number; state?: "idle" | "active" | "done"; ccw?: boolean; n?: number }> = ({ x, y, angle = 0, state = "idle", ccw, n }) => (
  <g>
    {state === "active" && (
      <g>
        <circle cx={x} cy={y} r={34} fill="none" stroke={ORANGE} strokeWidth={4} strokeDasharray="150 64" transform={`rotate(${angle} ${x} ${y})`} />
        <path d={ccw ? `M ${x - 34} ${y} l -10 -14 l 20 0 z` : `M ${x + 34} ${y} l -10 -14 l 20 0 z`} fill={ORANGE} transform={`rotate(${angle} ${x} ${y})`} />
      </g>
    )}
    <circle cx={x} cy={y} r={14} fill={state === "done" ? GREEN : "#FFFFFF"} stroke={INK} strokeWidth={2.5} />
    <g transform={`rotate(${angle} ${x} ${y})`} stroke={state === "done" ? "#fff" : INK} strokeWidth={3}>
      <line x1={x - 8} y1={y} x2={x + 8} y2={y} /><line x1={x} y1={y - 8} x2={x} y2={y + 8} />
    </g>
    {n !== undefined && state !== "idle" && (
      <g><circle cx={x + 26} cy={y - 26} r={15} fill={BLUE} /><text x={x + 26} y={y - 20} textAnchor="middle" fontSize={18} fontWeight={800} fill="#fff">{n}</text></g>
    )}
  </g>
);

const Pulse: React.FC<{ x: number; y: number; t: number; color?: string }> = ({ x, y, t, color = ORANGE }) => {
  const k = (t * 2) % 1;
  return <circle cx={x} cy={y} r={18 + k * 30} fill="none" stroke={color} strokeWidth={5} opacity={1 - k} />;
};

const Arrow: React.FC<{ x1: number; y1: number; x2: number; y2: number; color?: string; opacity?: number }> = ({ x1, y1, x2, y2, color = ORANGE, opacity = 1 }) => {
  const a = Math.atan2(y2 - y1, x2 - x1), L = 18;
  const p1 = [x2 - L * Math.cos(a - 0.5), y2 - L * Math.sin(a - 0.5)], p2 = [x2 - L * Math.cos(a + 0.5), y2 - L * Math.sin(a + 0.5)];
  return (
    <g opacity={opacity}>
      <line x1={x1} y1={y1} x2={x2} y2={y2} stroke={color} strokeWidth={6} strokeLinecap="round" />
      <path d={`M ${x2} ${y2} L ${p1[0]} ${p1[1]} L ${p2[0]} ${p2[1]} z`} fill={color} />
    </g>
  );
};

// RAM modülü: yeşil kart, altın temas kenarı yuva tarafında (üst kenar)
const Module: React.FC<{ part: Part; H: number; dy?: number; rot?: number; opacity?: number }> = ({ part, H, dy = 0, rot = 0, opacity = 1 }) => {
  const x = part.x * W + 6, y = part.y * H + 4 + dy, w = part.w * W - 12, h = part.h * H - 8;
  return (
    <g opacity={opacity} transform={`rotate(${rot} ${x + w / 2} ${y})`}>
      <rect x={x} y={y} width={w} height={h} rx={4} fill="#2E7D4F" stroke={INK} strokeWidth={2} />
      <rect x={x + 6} y={y} width={w - 12} height={7} fill="#D9A520" />
      {[0.15, 0.4, 0.65].map((k) => <rect key={k} x={x + w * k} y={y + h * 0.3} width={w * 0.18} height={h * 0.45} fill="#1E4F33" />)}
    </g>
  );
};

const ViewLayer: React.FC<{ view: View; H: number; name: string; opacity: number; anim: Anim; p: number }> = ({ view, H, name, opacity, anim, p }) => {
  const active = anim.view === name;
  const focus = active ? anim.focus : [];
  const n = Math.max(1, focus.length);
  const win = (i: number) => (anim.sequence ? seg(p, 0.06 + (i * 0.84) / n, 0.06 + ((i + 1) * 0.84) / n) : seg(p, 0.08, 0.85));
  const hot = (id: string) => view.hotspots[id];
  const parts = view.parts;
  const screws = Object.entries(view.hotspots).filter(([k]) => k.startsWith("vida_"));
  const slots = parts.filter((q) => q.kind === "ram_slot");
  const m = active ? anim.motion : "none";

  // Batarya kaydırma
  const battery = parts.find((q) => q.kind === "battery" && focus.includes(q.id));
  let batDy = 0, latchDx = 0;
  if (m === "slide_out") { latchDx = 14 * seg(p, 0.08, 0.3); batDy = -0.14 * H * seg(p, 0.35, 0.8); }
  if (m === "slide_in") { batDy = -0.14 * H * (1 - seg(p, 0.1, 0.55)); latchDx = 14 * (1 - seg(p, 0.6, 0.8)); }

  return (
    <g opacity={opacity}>
      {parts.map((part) => {
        if (part.kind === "latch") {
          const dir = part.x < 0.5 ? -1 : 1;
          return <PartShape key={part.id} part={part} H={H} dx={dir * latchDx} />;
        }
        if (battery && part.id === battery.id) return null;
        return <PartShape key={part.id} part={part} H={H} />;
      })}
      {battery && (
        <g>
          <PartShape part={battery} H={H} dy={batDy} opacity={1 - Math.abs(batDy) / (0.14 * H) * 0.6} />
          {(m === "slide_out" || m === "slide_in") && (
            <Arrow x1={battery.x * W + battery.w * W + 40} y1={battery.y * H + (m === "slide_out" ? 60 : -140)}
              x2={battery.x * W + battery.w * W + 40} y2={battery.y * H + (m === "slide_out" ? -140 : 60)} opacity={seg(p, 0.3, 0.4)} />
          )}
        </g>
      )}
      {/* mandal vurgusu */}
      {(m === "slide_out" || m === "slide_in") && focus.filter((f) => f.startsWith("mandal")).map((f) => {
        const h = hot(f);
        return h ? <Pulse key={f} x={h.x * W} y={h.y * H} t={p * 3} /> : null;
      })}

      {/* RAM modülleri */}
      {slots.map((slot) => {
        const i = focus.indexOf(slot.id);
        if (m === "remove_module" && i >= 0) {
          const t = win(i);
          const clip = seg(t, 0, 0.35), out = seg(t, 0.35, 1);
          const y = slot.y * H + (slot.h * H) / 2;
          return (
            <g key={slot.id}>
              <Module part={slot} H={H} dy={out * 0.2 * H} rot={-6 * clip} opacity={1 - out} />
              {t > 0 && t < 1 && <>
                <Arrow x1={slot.x * W + 10} y1={y} x2={slot.x * W - 50} y2={y} opacity={1 - out} />
                <Arrow x1={(slot.x + slot.w) * W - 10} y1={y} x2={(slot.x + slot.w) * W + 50} y2={y} opacity={1 - out} />
              </>}
            </g>
          );
        }
        if (m === "insert_module" && i >= 0) {
          const t = win(i);
          const slide = seg(t, 0, 0.55), press = seg(t, 0.55, 0.85);
          const x = (slot.x + slot.w / 2) * W, y = slot.y * H;
          return (
            <g key={slot.id}>
              <Module part={slot} H={H} dy={(1 - slide) * 0.22 * H} rot={-12 * (1 - press)} opacity={t > 0 ? 1 : 0} />
              {t > 0.55 && t < 0.95 && <Arrow x1={x} y1={y - 90} x2={x} y2={y - 12} />}
              {t >= 0.85 && <text x={x} y={y - 24} textAnchor="middle" fontSize={34} fontWeight={800} fill={GREEN} opacity={seg(t, 0.85, 0.92)}>TIK</text>}
            </g>
          );
        }
        if (m === "insert_module") return null; // takılmamış yuva boş görünür
        return <Module key={slot.id} part={slot} H={H} />;
      })}

      {/* vidalar her zaman görünür, hareket varsa sırayla döner */}
      {screws.map(([id, h]) => {
        const i = focus.indexOf(id);
        if ((m === "unscrew" || m === "screw") && i >= 0) {
          const t = win(i);
          const state = t <= 0 ? "idle" : t >= 1 ? "done" : "active";
          return <Screw key={id} x={h.x * W} y={h.y * H} angle={(m === "unscrew" ? -1 : 1) * 720 * t} state={state} ccw={m === "unscrew"} n={i + 1} />;
        }
        return <Screw key={id} x={h.x * W} y={h.y * H} />;
      })}

      {/* kenar boyunca klips çözme sırası */}
      {(m === "edge_trace" || m === "lift_cover") && view.edge_path && view.edge_path.map((line, i) => {
        const span = m === "lift_cover" ? 0.55 : 0.85;
        const t = seg(p, 0.05 + (i * span) / view.edge_path!.length, 0.05 + ((i + 1) * span) / view.edge_path!.length);
        if (t <= 0) return null;
        const [[x1, y1], [x2, y2]] = line;
        const ex = x1 + (x2 - x1) * t, ey = y1 + (y2 - y1) * t;
        return (
          <g key={i}>
            <Arrow x1={x1 * W} y1={y1 * H} x2={ex * W} y2={ey * H} />
            <circle cx={x1 * W} cy={y1 * H} r={16} fill={BLUE} />
            <text x={x1 * W} y={y1 * H + 6} textAnchor="middle" fontSize={18} fontWeight={800} fill="#fff">{i + 1}</text>
          </g>
        );
      })}

      {/* kenarlara bastırma */}
      {m === "press_edges" && Array.from({ length: 20 }, (_, i) => {
        const t = seg(p, 0.08 + i * 0.035, 0.14 + i * 0.035);
        if (t <= 0) return null;
        const per = (i / 20) * 2 * (W + H);
        const [x, y, ix, iy] = per < W ? [per, 0, 0, 1] : per < W + H ? [W, per - W, -1, 0] : per < 2 * W + H ? [2 * W + H - per, H, 0, -1] : [0, 2 * (W + H) - per, 1, 0];
        return <Arrow key={i} x1={x - ix * 60} y1={y - iy * 60} x2={x - ix * 8} y2={y - iy * 8} opacity={1 - seg(t, 0.6, 1) * 0.6} color={GREEN} />;
      })}

      {/* diğer odak noktaları: nabız */}
      {m === "none" && focus.map((f) => { const h = hot(f); return h ? <Pulse key={f} x={h.x * W} y={h.y * H} t={p * 3} /> : null; })}
    </g>
  );
};

export const Device: React.FC<{ device: DeviceDef; anim: Anim; p: number }> = ({ device, anim, p }) => {
  const H = W / device.aspect;
  // kapak açma/kapama iki görünüm arasında geçiş yapar
  let bottom = anim.view === "bottom" ? 1 : 0;
  let inside = anim.view === "inside" ? 1 : 0;
  let lift = 0;
  if (anim.motion === "lift_cover") { lift = seg(p, 0.6, 0.9); bottom = 1 - lift; inside = lift; }
  if (anim.motion === "place_cover") { const t = seg(p, 0.15, 0.6); bottom = t; inside = 1 - t; }
  return (
    <svg viewBox={`-60 -110 ${W + 120} ${H + 170}`} style={{ width: "100%", height: "100%", fontFamily: "inherit" }}>
      {inside > 0 && <ViewLayer view={device.views.inside} H={H} name="inside" opacity={inside} anim={anim} p={p} />}
      {bottom > 0 && (
        <g transform={`translate(0 ${-lift * 40})`}>
          <ViewLayer view={device.views.bottom} H={H} name="bottom" opacity={bottom} anim={anim} p={p} />
        </g>
      )}
    </svg>
  );
};
