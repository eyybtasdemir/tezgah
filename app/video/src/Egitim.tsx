import React from "react";
import {
  AbsoluteFill, Audio, Loop, OffthreadVideo, Sequence, Series, interpolate, spring, staticFile, useCurrentFrame, useVideoConfig,
} from "remotion";
import { loadFont } from "@remotion/google-fonts/AtkinsonHyperlegibleNext";
import { Anim, Device, DeviceDef } from "./Device";

// Az gören okurlar için tasarlanmış yazı tipi; Türkçe karakterler latin-ext'te.
const { fontFamily } = loadFont("normal", { weights: ["400", "600", "700", "800"], subsets: ["latin", "latin-ext"] });

type Word = { w: string; s: number; e: number };
type UI = Record<string, string>;
type Base = { frames: number; audio: string; words: Word[] };
type TitleScene = Base & { type: "title"; task: string; machine: string; count: number; tools: string[] };
type StepScene = Base & {
  type: "step"; id: number; headline: string; caution: string | null; caution_level: "safety" | "critical" | null;
  tools: string[]; clip: string; clip_start: number; clip_end: number; anim: Anim;
};
type SummaryScene = Base & { type: "summary"; steps: string[] };
export type ScenePlan = {
  lang: string; fps: number; lead: number; ui: UI; total_frames: number; device: DeviceDef; task: string; machine: string;
  approved_by: string | null; scenes: (TitleScene | StepScene | SummaryScene)[];
};

// Sahada parlak ışıkta okunurluk için açık tema; renk tek başına anlam taşımaz, her uyarının ikonu ve etiketi var.
export const C = {
  bg: "#F4F1EA", card: "#FFFFFF", ink: "#1C2228", muted: "#5D6873", line: "#DDD7CB",
  accent: "#1F5FAE", safety: "#FFD23F", safetyInk: "#1C2228", criticalBg: "#E7EEF8", ok: "#2E7D4F",
};

// Sabit ızgara (1280x720): göz her adımda aynı yere bakar.
const G = { pad: 32, top: 64, mainW: 768, mainH: 470, colX: 832, subY: 556 };

const useAppear = (delay = 0) => {
  const f = useCurrentFrame();
  const { fps } = useVideoConfig();
  return spring({ frame: f - delay, fps, config: { damping: 200 }, durationInFrames: 18 });
};

const Fade: React.FC<{ delay?: number; children: React.ReactNode; style?: React.CSSProperties }> = ({ delay = 0, children, style }) => {
  const p = useAppear(delay);
  return <div style={{ opacity: p, transform: `translateY(${(1 - p) * 8}px)`, ...style }}>{children}</div>;
};

/* ---------- ikonlar (ISO 7010 benzeri, kodla çizili) ---------- */
const WarnIcon: React.FC<{ size?: number }> = ({ size = 34 }) => (
  <svg width={size} height={size} viewBox="0 0 40 36"><path d="M20 2 L38 34 H2 Z" fill={C.safety} stroke={C.ink} strokeWidth={3} strokeLinejoin="round" />
    <rect x={18.2} y={12} width={3.6} height={12} rx={1.5} fill={C.ink} /><circle cx={20} cy={28.5} r={2.2} fill={C.ink} /></svg>
);
const InfoIcon: React.FC<{ size?: number }> = ({ size = 32 }) => (
  <svg width={size} height={size} viewBox="0 0 36 36"><circle cx={18} cy={18} r={16} fill={C.accent} />
    <rect x={16.2} y={8} width={3.6} height={12} rx={1.5} fill="#fff" /><circle cx={18} cy={25.5} r={2.2} fill="#fff" /></svg>
);
const ToolIcon: React.FC = () => (
  <svg width={22} height={22} viewBox="0 0 24 24" fill="none" stroke={C.muted} strokeWidth={2} strokeLinecap="round">
    <path d="M14 7 L20 1 M17 4 L20 7 M14 7 L4 17 L4 20 L7 20 L17 10 Z" /></svg>
);
const HardHat: React.FC = () => (
  <svg width={44} height={44} viewBox="0 0 44 44"><circle cx={22} cy={22} r={21} fill="#F2E3C6" stroke={C.line} />
    <path d="M10 27 Q10 14 22 14 Q34 14 34 27 Z" fill="#F2A900" /><rect x={8} y={26} width={28} height={4} rx={2} fill="#D48F00" />
    <rect x={20.5} y={11} width={3} height={8} rx={1.5} fill="#D48F00" /></svg>
);
const Check: React.FC<{ size?: number; color?: string }> = ({ size = 22, color = C.ok }) => (
  <svg width={size} height={size} viewBox="0 0 24 24"><circle cx={12} cy={12} r={11} fill={color} />
    <path d="M6.5 12.5 L10.5 16 L17.5 8.5" fill="none" stroke="#fff" strokeWidth={2.6} strokeLinecap="round" strokeLinejoin="round" /></svg>
);

/* ---------- sabit parçalar ---------- */
const TopBar: React.FC<{ plan: ScenePlan; current: number }> = ({ plan, current }) => {
  const total = plan.scenes.filter((s) => s.type === "step").length;
  return (
    <div style={{ position: "absolute", left: G.pad, right: G.pad, top: 0, height: G.top, display: "flex", alignItems: "center", justifyContent: "space-between" }}>
      <div style={{ fontSize: 19, color: C.muted }}><b style={{ color: C.ink }}>{plan.machine}</b> · {plan.task}</div>
      <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
        <div style={{ fontSize: 19, color: C.ink, fontWeight: 700, minWidth: 110, textAlign: "right" }}>
          {current > 0 && current <= total ? `${plan.ui.step} ${current} / ${total}` : ""}
        </div>
        <div style={{ display: "flex", gap: 4 }}>
          {Array.from({ length: total }, (_, i) => (
            <div key={i} style={{ width: 18, height: 8, borderRadius: 4, background: i + 1 < current ? C.ok : i + 1 === current ? C.accent : C.line }} />
          ))}
        </div>
      </div>
    </div>
  );
};

const MainBox: React.FC<{ children: React.ReactNode; label?: string; dark?: boolean }> = ({ children, label, dark }) => (
  <div style={{ position: "absolute", left: G.pad, top: G.top, width: G.mainW, height: G.mainH, borderRadius: 16, overflow: "hidden",
    background: dark ? "#111" : C.card, border: `1px solid ${C.line}` }}>
    {children}
    {label && <div style={{ position: "absolute", left: 14, top: 12, fontSize: 15, color: dark ? "#fff" : C.muted,
      background: dark ? "rgba(0,0,0,0.55)" : C.bg, padding: "3px 10px", borderRadius: 6 }}>{label}</div>}
  </div>
);

const Column: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <div style={{ position: "absolute", left: G.colX, right: G.pad, top: G.top, height: G.mainH, display: "flex", flexDirection: "column" }}>{children}</div>
);

// Altyazı: ustanın sesiyle kelime kelime senkron; gürültülü sahada ses duyulmasa da anlaşılır.
const chunk = (words: Word[]) => {
  const out: Word[][] = [];
  let cur: Word[] = [];
  for (const w of words) {
    cur.push(w);
    const len = cur.map((x) => x.w).join(" ").length;
    if ((/[.,;:!?]$/.test(w.w) && len > 28) || len > 62) { out.push(cur); cur = []; }
  }
  if (cur.length) out.push(cur);
  return out;
};

const Subtitle: React.FC<{ words: Word[]; lead: number; ui: UI }> = ({ words, lead, ui }) => {
  const f = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = f / fps - lead;
  const chunks = chunk(words);
  let idx = chunks.findIndex((c, i) => t < (chunks[i + 1]?.[0].s ?? Infinity) - 0.12);
  if (idx < 0) idx = chunks.length - 1;
  const c = chunks[idx] ?? [];
  const show = t > (chunks[0]?.[0].s ?? 0) - 0.3;
  return (
    <div style={{ position: "absolute", left: G.pad, right: G.pad, top: G.subY, height: 132, display: "flex", alignItems: "center", gap: 18,
      background: C.card, border: `1px solid ${C.line}`, borderRadius: 16, padding: "0 26px" }}>
      <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 2, width: 60 }}>
        <HardHat /><div style={{ fontSize: 14, color: C.muted, fontWeight: 700 }}>{ui.speaker}</div>
      </div>
      <div style={{ fontSize: 31, lineHeight: 1.3, color: C.ink, opacity: show ? 1 : 0 }}>
        {c.map((w, i) => <span key={i} style={{ color: t >= w.s - 0.05 ? C.ink : "#9AA3AB" }}>{w.w}{" "}</span>)}
      </div>
    </div>
  );
};

const Clip: React.FC<{ s: StepScene }> = ({ s }) => {
  const { fps } = useVideoConfig();
  return (
    <Loop durationInFrames={Math.max(1, (s.clip_end - s.clip_start) * fps)}>
      <OffthreadVideo src={staticFile(s.clip)} startFrom={s.clip_start * fps} muted style={{ width: "100%", height: "100%", objectFit: "cover" }} />
    </Loop>
  );
};

const Caution: React.FC<{ text: string; level: "safety" | "critical"; ui: UI }> = ({ text, level, ui }) => {
  const safety = level === "safety";
  return (
    <Fade delay={10} style={{ marginTop: 18, display: "flex", gap: 14, alignItems: "flex-start", padding: "14px 16px", borderRadius: 12,
      background: safety ? C.safety : C.criticalBg, border: `2px solid ${safety ? C.ink : C.accent}` }}>
      <div style={{ flexShrink: 0, marginTop: 2 }}>{safety ? <WarnIcon /> : <InfoIcon />}</div>
      <div>
        <div style={{ fontSize: 15, fontWeight: 800, color: safety ? C.safetyInk : C.accent, letterSpacing: 0.5 }}>{safety ? ui.safety_label : ui.critical_label}</div>
        <div style={{ fontSize: 23, fontWeight: 600, color: C.ink, lineHeight: 1.25 }}>{text}</div>
      </div>
    </Fade>
  );
};

const Tools: React.FC<{ tools: string[]; ui: UI }> = ({ tools, ui }) => (
  <Fade delay={14} style={{ marginTop: 16, display: "flex", alignItems: "center", gap: 8, fontSize: 18, color: C.muted }}>
    <ToolIcon /> {tools.length ? <b style={{ color: C.ink }}>{tools.join(", ")}</b> : ui.no_tools}
  </Fade>
);

/* ---------- sahneler ---------- */
const Narrated: React.FC<{ s: Base; plan: ScenePlan; current: number; children: React.ReactNode }> = ({ s, plan, current, children }) => (
  <AbsoluteFill style={{ background: C.bg }}>
    <Sequence from={Math.round(plan.lead * plan.fps)}><Audio src={staticFile(s.audio)} /></Sequence>
    <TopBar plan={plan} current={current} />
    {children}
    <Subtitle words={s.words} lead={plan.lead} ui={plan.ui} />
  </AbsoluteFill>
);

const Title: React.FC<{ s: TitleScene; plan: ScenePlan }> = ({ s, plan }) => {
  const f = useCurrentFrame();
  return (
    <Narrated s={s} plan={plan} current={0}>
      <MainBox label={plan.device.views.bottom.label}>
        <Device device={plan.device} anim={{ id: 0, view: "bottom", motion: "none", focus: [], sequence: false }} p={f / s.frames} />
      </MainBox>
      <Column>
        <Fade><div style={{ fontSize: 20, color: C.accent, fontWeight: 700 }}>{s.machine}</div></Fade>
        <Fade delay={4}><div style={{ fontSize: 44, fontWeight: 800, color: C.ink, lineHeight: 1.1, marginTop: 8 }}>{s.task}</div></Fade>
        <Fade delay={8}><div style={{ fontSize: 21, color: C.muted, marginTop: 16 }}>{s.count} {plan.ui.steps} · ~{Math.round(plan.total_frames / plan.fps / 60)} dk</div></Fade>
        <Tools tools={s.tools} ui={plan.ui} />
        {plan.approved_by && (
          <Fade delay={18} style={{ marginTop: "auto", display: "flex", gap: 10, alignItems: "center", fontSize: 18, color: C.muted }}>
            <Check /> {plan.ui.approved}: <b style={{ color: C.ink }}>{plan.approved_by}</b>
          </Fade>
        )}
      </Column>
    </Narrated>
  );
};

const Step: React.FC<{ s: StepScene; plan: ScenePlan }> = ({ s, plan }) => {
  const f = useCurrentFrame();
  const schematic = s.anim.view !== "real";
  const p = Math.min(1, f / (s.frames * 0.88));
  const viewLabel = !schematic ? plan.ui.real
    : s.anim.motion === "lift_cover" && p > 0.75 ? plan.device.views.inside.label
    : plan.device.views[s.anim.view].label;
  return (
    <Narrated s={s} plan={plan} current={s.id}>
      <MainBox label={viewLabel} dark={!schematic}>
        {schematic ? <Device device={plan.device} anim={s.anim} p={p} /> : <Clip s={s} />}
      </MainBox>
      <Column>
        <Fade style={{ display: "flex", alignItems: "center", gap: 12 }}>
          <div style={{ width: 46, height: 46, borderRadius: 23, background: C.accent, color: "#fff", fontSize: 24, fontWeight: 800,
            display: "flex", alignItems: "center", justifyContent: "center" }}>{s.id}</div>
          <div style={{ fontSize: 18, color: C.muted, fontWeight: 600 }}>{plan.ui.step} {s.id}</div>
        </Fade>
        <Fade delay={4}><div style={{ fontSize: 34, fontWeight: 800, color: C.ink, lineHeight: 1.15, marginTop: 14 }}>{s.headline}</div></Fade>
        {s.caution && s.caution_level && <Caution text={s.caution} level={s.caution_level} ui={plan.ui} />}
        <Tools tools={s.tools} ui={plan.ui} />
        {schematic && (
          <Fade delay={18} style={{ marginTop: "auto", position: "relative", height: 200, borderRadius: 12, overflow: "hidden", background: "#111" }}>
            <Clip s={s} />
            <div style={{ position: "absolute", left: 10, top: 8, fontSize: 14, color: "#fff", background: "rgba(0,0,0,0.55)", padding: "2px 8px", borderRadius: 5 }}>{plan.ui.real}</div>
          </Fade>
        )}
      </Column>
    </Narrated>
  );
};

const Summary: React.FC<{ s: SummaryScene; plan: ScenePlan }> = ({ s, plan }) => {
  const f = useCurrentFrame();
  return (
    <Narrated s={s} plan={plan} current={s.steps.length + 1}>
      <MainBox>
        <div style={{ padding: "26px 30px", columnCount: 2, columnGap: 28 }}>
          {s.steps.map((t, i) => {
            const on = interpolate(f, [8 + i * 4, 16 + i * 4], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
            return (
              <div key={i} style={{ display: "flex", gap: 10, alignItems: "flex-start", marginBottom: 14, breakInside: "avoid", opacity: 0.35 + on * 0.65 }}>
                <div style={{ flexShrink: 0 }}><Check size={22} color={on > 0.5 ? C.ok : C.line} /></div>
                <div style={{ fontSize: 19, color: C.ink, lineHeight: 1.25 }}><b>{i + 1}.</b> {t}</div>
              </div>
            );
          })}
        </div>
      </MainBox>
      <Column>
        <Fade delay={10}><Check size={64} /></Fade>
        <Fade delay={14}><div style={{ fontSize: 40, fontWeight: 800, color: C.ink, marginTop: 16 }}>{plan.ui.done}</div></Fade>
        <Fade delay={18}><div style={{ fontSize: 21, color: C.muted, marginTop: 10 }}>{plan.task}</div></Fade>
      </Column>
    </Narrated>
  );
};

export const Egitim: React.FC<ScenePlan> = (plan) => (
  <AbsoluteFill style={{ fontFamily, background: C.bg }}>
    <Series>
      {plan.scenes.map((s, i) => (
        <Series.Sequence key={i} durationInFrames={s.frames}>
          {s.type === "title" ? <Title s={s} plan={plan} /> : s.type === "step" ? <Step s={s} plan={plan} /> : <Summary s={s} plan={plan} />}
        </Series.Sequence>
      ))}
    </Series>
  </AbsoluteFill>
);
