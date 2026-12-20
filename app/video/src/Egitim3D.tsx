import React from "react";
import { AbsoluteFill, Audio, Freeze, Loop, OffthreadVideo, Sequence, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { ThreeCanvas } from "@remotion/three";
import { useThree } from "@react-three/fiber";
import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { loadFont } from "@remotion/google-fonts/AtkinsonHyperlegibleNext";
import { Laptop } from "./three/Laptop";
import { deviceState, ease, clamp } from "./three/state";
import { CncHead, cncState, CNC_CAMS } from "./three/Cnc";
import { TornaModel, tornaState, TORNA_CAMS } from "./three/Torna";

import { loadFont as loadArabic } from "@remotion/google-fonts/NotoSansArabic";

const { fontFamily } = loadFont("normal", { weights: ["400", "600", "700", "800"], subsets: ["latin", "latin-ext"] });
const arabic = loadArabic("normal", { weights: ["400", "600", "700", "800"], subsets: ["arabic", "latin"] }).fontFamily;

// Ekrandaki sabit yazılar. Çeviriler elle yazıldı; eğitim metniyle birlikte mühendis onayına girer.
const UI = {
  tr: { step: "Adım", safety: "GÜVENLİK", caution: "DİKKAT", ustaVideo: "Ustanın videosu", source: "Bu adımın kaynağı", done: "Bitti sayılır",
    ifWrong: "Ters giderse:", chipUsta: "Usta", chipImg: "Görüntü", chipRule: "Firma kuralı · onay bekliyor", real: "Ustanın videosu · gerçek çekim",
    noVideo: "Bu adım ustanın videosunda yok. Firma prosedüründen yazıldı; mühendis onayı gerekir.",
    dark1: "Başlığın altı videoda karanlık", dark2: "Uç bağlama 3B animasyonla gösteriliyor",
    count: (n: number) => `${n} adım · her adımda kaynak ve kontrol listesi`,
    legend: ["ustanın kendi sözü, videodaki zamanıyla", "videoda görülen, usta söylemiyor", "ustadan değil; mühendis onaylamadan yayına girmez"],
    finished: "İşlem tamam", approvedBy: "Onaylayan:", pending: "mühendis onayı bekliyor" },
  en: { step: "Step", safety: "SAFETY", caution: "CAUTION", ustaVideo: "Expert's video", source: "Source of this step", done: "Done when",
    ifWrong: "If it goes wrong:", chipUsta: "Expert", chipImg: "Video", chipRule: "Company rule · awaiting approval", real: "Expert's video · real footage",
    noVideo: "This step isn't in the expert's video. It was written from company procedure and needs engineer approval.",
    dark1: "The area under the head is dark in the video", dark2: "Tool mounting is shown in 3D animation",
    count: (n: number) => `${n} steps · a source and checklist for every step`,
    legend: ["the expert's own words, with the video time", "seen in the video, not said by the expert", "not from the expert; not published until an engineer approves"],
    finished: "Done", approvedBy: "Approved by:", pending: "awaiting engineer approval" },
  ar: { step: "الخطوة", safety: "السلامة", caution: "انتبه", ustaVideo: "فيديو الخبير", source: "مصدر هذه الخطوة", done: "تُعدّ منتهية عندما",
    ifWrong: "إذا حدث خطأ:", chipUsta: "الخبير", chipImg: "الصورة", chipRule: "قاعدة الشركة · بانتظار الموافقة", real: "فيديو الخبير · تصوير حقيقي",
    noVideo: "هذه الخطوة ليست في فيديو الخبير. كُتبت من إجراءات الشركة وتحتاج إلى موافقة المهندس.",
    dark1: "المنطقة أسفل الرأس مظلمة في الفيديو", dark2: "تركيب الأداة معروض برسوم ثلاثية الأبعاد",
    count: (n: number) => `${n} خطوات · لكل خطوة مصدر وقائمة تحقق`,
    legend: ["كلام الخبير نفسه، مع توقيته في الفيديو", "ظاهر في الفيديو، ولم يقله الخبير", "ليس من الخبير؛ لا يُنشر قبل موافقة المهندس"],
    finished: "اكتملت العملية", approvedBy: "وافق عليه:", pending: "بانتظار موافقة المهندس" },
};
// shortcut: dil, Egitim3D her karede çocuklarından önce render olduğu için modül değişkeninde; ikinci bir dil aynı anda render edilirse context'e taşı.
let L = UI.tr, FONT = fontFamily, DIR: "ltr" | "rtl" = "ltr";

type Word = { w: string; s: number; e: number };
type Claim = { text: string; source: "usta" | "goruntu" | "kural"; t?: string };
type Chapter = { id: number; from: number; headline: string; caution: string | null; caution_level: "safety" | "critical" | null };
type Base = { frames: number; audio: string; words: Word[] };
type Scene =
  | { type: "clip"; frames: number; clip: string; clip_start?: number; clip_end: number; dark_from: number; words: Word[]; audio: null;
      seamless?: boolean; task?: string; machine?: string; chapters?: Chapter[] }
  | (Base & { type: "title"; task: string; machine: string; count: number })
  | (Base & { type: "step"; id: number; headline: string; caution: string | null; caution_level: "safety" | "critical" | null;
      claims: Claim[]; done: string[]; if_wrong: string; clip: string | null; clip_start: number; clip_end: number; panel_in?: boolean })
  | (Base & { type: "summary"; steps: string[] });
export type Plan3D = { model?: "laptop" | "cnc" | "torna"; step_count?: number; lang?: "tr" | "en" | "ar"; fps: number; lead: number; task: string; machine: string; approved_by: string | null; scenes: Scene[]; total_frames: number };

const C = {
  ink: "#1F1E1D", muted: "#6B6A65", line: "#E6E3D9", card: "rgba(255,255,255,0.94)",
  safety: "#FFD23F", info: "#0055CC", infoBg: "#E9F2FF", ok: "#216E4E", okBg: "#DCFFF1", rule: "#7F5F01", ruleBg: "#FFF7D6",
  usta: "#1F1E1D", ustaBg: "#EFEDE6",
};
const PANEL = { x: 1392, w: 488, top: 40 };

// Global kareden sahne ve sahne içi ilerleme
const locate = (plan: Plan3D, f: number) => {
  let acc = 0;
  for (let i = 0; i < plan.scenes.length; i++) {
    const sc = plan.scenes[i];
    if (f < acc + sc.frames || i === plan.scenes.length - 1) return { i, local: f - acc, from: acc };
    acc += sc.frames;
  }
  return { i: 0, local: 0, from: 0 };
};
// Hareket sesle birlikte ilerler; son 1,8 sn "bitti sayılır" için sabit kalır.
const stepProgress = (sc: Scene, local: number, fps: number, lead: number) =>
  clamp((local - lead * fps) / Math.max(1, sc.frames - (lead + 1.8) * fps));

const stepOf = (sc: Scene) => (sc.type === "title" || sc.type === "clip" ? 0 : sc.type === "step" ? sc.id : 14);

const CAMS: Record<string, [number[], number[]]> = {
  title: [[300, 330, 560], [-380, 30, 40]],
  left34: [[-430, 300, 430], [-40, 10, 0]],
  closed: [[0, 440, 540], [0, 0, 10]],
  bottom: [[0, 560, 400], [0, 0, 0]],
  screen: [[0, 330, 560], [0, 150, -60]],
  inside_wide: [[0, 520, 370], [0, 0, 0]],
  inside: [[30, 300, 250], [15, -5, 15]],
  module: [[0, 225, 285], [0, 100, 140]],
  right34: [[460, 300, 400], [60, 10, -20]],
  summary: [[-300, 330, 520], [220, 10, 0]],
};

// Model kaydı: her model kendi durum fonksiyonu, kamera noktaları ve 3B bileşeniyle gelir.
const MODELS = {
  laptop: { state: deviceState as (st: number, p: number) => { camera: string }, cams: () => CAMS, View: Laptop as unknown as React.FC<{ s: any; frame: number }> },
  torna: { state: tornaState as (st: number, p: number) => { camera: string }, cams: () => TORNA_CAMS, View: TornaModel as unknown as React.FC<{ s: any; frame: number }> },
  cnc: { state: cncState as (st: number, p: number) => { camera: string }, cams: () => CNC_CAMS, View: CncHead as unknown as React.FC<{ s: any; frame: number }> },
};
const modelOf = (plan: Plan3D) => MODELS[plan.model ?? "laptop"];

// Kamera: son ~1,3 sn'deki hedeflerin ortalaması; ani geçiş yerine yumuşak kayma, yine de her kare bağımsız.
const cameraAt = (plan: Plan3D, f: number, fps: number) => {
  const pos = new THREE.Vector3(), look = new THREE.Vector3();
  const N = 20;
  let wsum = 0, sh = 0;
  for (let k = 0; k < N; k++) {
    const g = Math.max(0, f - k * 2);
    const { i, local } = locate(plan, g);
    const sc = plan.scenes[i];
    const M = modelOf(plan), cams = M.cams();
    const st = M.state(stepOf(sc), stepProgress(sc, local, fps, plan.lead));
    const [p, l, s] = (cams as Record<string, [number[], number[], number?]>)[st.camera] ?? cams.title;
    const w = 1 - k / N;
    pos.add(new THREE.Vector3(...p).multiplyScalar(w)); look.add(new THREE.Vector3(...l).multiplyScalar(w)); sh += (s ?? 0.16) * w; wsum += w;
  }
  pos.divideScalar(wsum); look.divideScalar(wsum); sh /= wsum;
  // cihaz sağ panelin altında kalmasın: kamerayı sağa kaydır, cihaz kadrajın sol tarafına düşsün
  const dir = look.clone().sub(pos);
  const right = dir.clone().cross(new THREE.Vector3(0, 1, 0)).normalize();
  const shift = right.multiplyScalar(dir.length() * sh);
  pos.add(shift); look.add(shift);
  // başlık ve özette yavaş dönüş
  const { i } = locate(plan, f);
  const t = plan.scenes[i].type;
  if (t === "title" || t === "summary") pos.applyAxisAngle(new THREE.Vector3(0, 1, 0), Math.sin(f / 140) * 0.25);
  return { pos, look };
};

const CameraRig: React.FC<{ plan: Plan3D }> = ({ plan }) => {
  const f = useCurrentFrame();
  const { fps } = useVideoConfig();
  const camera = useThree((s) => s.camera);
  const { pos, look } = cameraAt(plan, f, fps);
  camera.position.copy(pos);
  camera.lookAt(look);
  return null;
};

// Metal yüzeyler yansıtacak bir ortam olmadan kararır; atölye benzeri yumuşak bir ortam ışığı (dizüstü sahnesi eskisi gibi kalır).
const Env: React.FC = () => {
  const gl = useThree((s) => s.gl), scene = useThree((s) => s.scene);
  React.useMemo(() => {
    const pm = new THREE.PMREMGenerator(gl);
    scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environmentIntensity = 0.55;
  }, [gl, scene]);
  return null;
};

const World: React.FC<{ plan: Plan3D }> = ({ plan }) => {
  const f = useCurrentFrame();
  const { fps } = useVideoConfig();
  const { i, local } = locate(plan, f);
  const sc = plan.scenes[i];
  const M = modelOf(plan);
  const st = M.state(stepOf(sc), stepProgress(sc, local, fps, plan.lead));
  return (
    <>
      <CameraRig plan={plan} />
      <color attach="background" args={["#F1EEE6"]} />
      {/* sis yalnız dizüstü sahnesinde; tezgâhlarda kamera daha uzakta duruyor */}
      {plan.model && plan.model !== "laptop" ? null : <fog attach="fog" args={["#F1EEE6", 900, 2200]} />}
      <hemisphereLight args={["#ffffff", "#C9C2B4", 0.9]} />
      <directionalLight position={[-250, 600, 300]} intensity={2.2} castShadow
        shadow-mapSize-width={2048} shadow-mapSize-height={2048}
        shadow-camera-left={-450} shadow-camera-right={450} shadow-camera-top={450} shadow-camera-bottom={-450}
        shadow-camera-near={10} shadow-camera-far={1500} shadow-bias={-0.0004} />
      <directionalLight position={[300, 250, -200]} intensity={0.6} />
      {plan.model && plan.model !== "laptop" ? <Env /> : null}
      <M.View s={st} frame={f} />
    </>
  );
};

/* ---------- 2B katman ---------- */
const chunk = (words: Word[]) => {
  const out: Word[][] = [];
  let cur: Word[] = [];
  for (const w of words) {
    cur.push(w);
    const len = cur.map((x) => x.w).join(" ").length;
    if ((/[.,;:!?]$/.test(w.w) && len > 30) || len > 70) { out.push(cur); cur = []; }
  }
  if (cur.length) out.push(cur);
  return out;
};

const Subtitle: React.FC<{ words: Word[]; lead: number; right: number }> = ({ words, lead, right }) => {
  const f = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = f / fps - lead;
  const chunks = chunk(words);
  let idx = chunks.findIndex((c, i) => t < (chunks[i + 1]?.[0].s ?? Infinity) - 0.12);
  if (idx < 0) idx = chunks.length - 1;
  const c = chunks[idx] ?? [];
  if (t < (chunks[0]?.[0].s ?? 0) - 0.3 || t > (words[words.length - 1]?.e ?? 0) + 1.5) return null;
  return (
    <div style={{ position: "absolute", left: 40, right, bottom: 40, display: "flex", justifyContent: "center" }}>
      <div style={{ background: "rgba(31,30,29,0.86)", color: "#fff", borderRadius: 12, padding: "14px 26px", fontSize: 38, lineHeight: 1.3, maxWidth: 1240 }}>
        {c.map((w, i) => <span key={i} style={{ opacity: t >= w.s - 0.05 ? 1 : 0.45 }}>{w.w}{" "}</span>)}
      </div>
    </div>
  );
};

const fadeIn = (f: number, at: number, dur = 12) => ease((f - at) / dur);

const SourceChip: React.FC<{ c: Claim }> = ({ c }) => {
  const m = c.source === "usta" ? { bg: C.ustaBg, fg: C.usta, t: `${L.chipUsta} · ${c.t}` }
    : c.source === "goruntu" ? { bg: C.infoBg, fg: C.info, t: `${L.chipImg} · ${c.t}` }
    : { bg: C.ruleBg, fg: C.rule, t: L.chipRule };
  return <span style={{ background: m.bg, color: m.fg, fontSize: 17, fontWeight: 700, padding: "3px 9px", borderRadius: 4, whiteSpace: "nowrap" }}>{m.t}</span>;
};

const Label: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <div style={{ fontSize: 19, fontWeight: 700, color: C.muted, marginBottom: 8 }}>{children}</div>
);

// İlerleme çubuğu ve adım başlığı: ustanın videosu üstünde de 3B adımlarda da aynı; geçişte ekran düzeni değişmez.
const StepHeader: React.FC<{ id: number; total: number; headline: string; caution: string | null; level: "safety" | "critical" | null; at: number }> = ({ id, total, headline, caution, level, at }) => {
  const f = useCurrentFrame() - at;
  return (
    <>
      <div style={{ position: "absolute", left: 40, top: 40, width: PANEL.x - 80, display: "flex", gap: 6 }}>
        {[...Array(total)].map((_, k) => (
          <div key={k} style={{ flex: 1, height: 6, borderRadius: 3, background: k + 1 < id ? C.ink : k + 1 === id ? "#8A8780" : "rgba(31,30,29,0.15)" }} />
        ))}
      </div>
      <div style={{ position: "absolute", left: 24, top: 62, maxWidth: 1040, opacity: fadeIn(f, 0), background: "rgba(241,238,230,0.9)", borderRadius: 10, padding: "8px 16px 16px" }}>
        <div style={{ fontSize: 26, fontWeight: 700, color: C.muted }}>{L.step} {id} / {total}</div>
        <div style={{ fontSize: 58, fontWeight: 800, lineHeight: 1.1, marginTop: 4, textShadow: "0 1px 0 rgba(255,255,255,.6)" }}>{headline}</div>
        {caution ? (
          <div style={{ display: "inline-flex", alignItems: "center", gap: 12, marginTop: 16, fontSize: 28, fontWeight: 700, padding: "10px 18px", borderRadius: 8,
            background: level === "safety" ? C.safety : C.infoBg, color: level === "safety" ? C.ink : C.info, opacity: fadeIn(f, 10) }}>
            <span style={{ fontSize: 22, fontWeight: 800, letterSpacing: 0.5 }}>{level === "safety" ? L.safety : L.caution}</span>
            <span>{caution}</span>
          </div>
        ) : null}
      </div>
    </>
  );
};

const StepOverlay: React.FC<{ sc: Extract<Scene, { type: "step" }>; total: number; lead: number }> = ({ sc, total, lead }) => {
  const f = useCurrentFrame();
  const { fps } = useVideoConfig();
  const doneAt = sc.frames - 1.8 * fps - 0.6 * fps;
  const slide = sc.panel_in ? 1 - ease((f - 6) / 22) : 0;
  return (
    <AbsoluteFill style={{ fontFamily: FONT, direction: DIR, color: C.ink }}>
      <StepHeader id={sc.id} total={total} headline={sc.headline} caution={sc.caution} level={sc.caution_level} at={0} />
      {/* sağ panel */}
      <div style={{ position: "absolute", left: PANEL.x, top: PANEL.top, width: PANEL.w, bottom: 40, background: C.card, border: `1px solid ${C.line}`,
        borderRadius: 10, padding: 20, display: "flex", flexDirection: "column", gap: 18, fontSize: 21, lineHeight: 1.35,
        transform: `translateX(${slide * (PANEL.w + 60)}px)` }}>
        {sc.clip ? <div>
          <Label>{L.ustaVideo} · {Math.floor(sc.clip_start / 60)}:{String(sc.clip_start % 60).padStart(2, "0")}</Label>
          <div style={{ width: PANEL.w - 40, aspectRatio: "16/9", borderRadius: 6, overflow: "hidden", background: "#000" }}>
            <Loop layout="none" durationInFrames={(sc.clip_end - sc.clip_start) * fps}>
              <OffthreadVideo src={staticFile(sc.clip)} startFrom={sc.clip_start * fps} endAt={sc.clip_end * fps} muted
                style={{ width: "100%", height: "100%", objectFit: "cover" }} />
            </Loop>
          </div>
        </div> : <div style={{ padding: "12px 14px", background: C.ruleBg, color: C.rule, borderRadius: 6, fontSize: 20 }}>
          {L.noVideo}</div>}
        <div>
          <Label>{L.source}</Label>
          <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
            {sc.claims.map((c, k) => (
              <div key={k} style={{ opacity: fadeIn(f, 8 + k * 6) }}>
                <SourceChip c={c} />
                <div style={{ marginTop: 3 }}>{c.text}</div>
              </div>
            ))}
          </div>
        </div>
        <div style={{ marginTop: "auto" }}>
          <Label>{L.done}</Label>
          {sc.done.map((d, k) => {
            const on = fadeIn(f, doneAt + k * 8, 8);
            return (
              <div key={k} style={{ display: "flex", gap: 10, alignItems: "center", marginBottom: 6 }}>
                <span style={{ width: 26, height: 26, borderRadius: 5, display: "inline-flex", alignItems: "center", justifyContent: "center",
                  border: `2px solid ${on > 0.5 ? C.ok : "#BDB9AE"}`, background: on > 0.5 ? C.ok : "transparent", color: "#fff", fontSize: 18, fontWeight: 800 }}>
                  {on > 0.5 ? "✓" : ""}</span>
                <span>{d}</span>
              </div>
            );
          })}
          <div style={{ marginTop: 12, padding: "10px 12px", background: "#FFECEB", color: "#AE2E24", borderRadius: 6, fontSize: 19 }}>
            <b>{L.ifWrong}</b> {sc.if_wrong}
          </div>
        </div>
      </div>
      <Subtitle words={sc.words} lead={lead} right={1920 - PANEL.x + 24} />
    </AbsoluteFill>
  );
};

// Ustanın kendi videosu tam ekran, kendi sesiyle. Görüntünün karanlık kaldığı yerde 3B animasyona geçileceği söylenir.
const ClipScene: React.FC<{ sc: Extract<Scene, { type: "clip" }>; total: number }> = ({ sc, total }) => {
  const f = useCurrentFrame();
  const { fps } = useVideoConfig();
  const dark = ease((f / fps - sc.dark_from) / 0.6);
  // kesintisiz geçişte yalnız görüntü, aynı açıdaki 3B sahneye karışır; yazılar yerinde kalır
  // Kesintisiz geçiş: elin hareketi hayalet bırakmasın diye son kare dondurulur, donmuş kare 3B sahneye karışır.
  const HOLD = 20;
  const out = sc.seamless ? ease((f - (sc.frames - HOLD)) / HOLD) : ease((f - (sc.frames - 12)) / 12);
  const video = <OffthreadVideo src={staticFile(sc.clip)} startFrom={Math.round((sc.clip_start ?? 0) * fps)} endAt={Math.round(sc.clip_end * fps)}
    style={{ width: "100%", height: "100%", objectFit: "cover", opacity: sc.seamless ? 1 - out : 1 }} />;
  const chapters = sc.chapters ?? [];
  const ch = [...chapters].reverse().find((c) => f / fps >= c.from);
  const lower = fadeIn(f, 8, 15) * (1 - fadeIn(f, 4.6 * fps, 15));
  return (
    <AbsoluteFill style={{ fontFamily: FONT, direction: DIR, opacity: sc.seamless ? 1 : 1 - out }}>
      {sc.seamless && f >= sc.frames - HOLD ? <Freeze frame={sc.frames - HOLD}>{video}</Freeze> : video}
      {sc.seamless ? null : (
        <div style={{ position: "absolute", left: 40, top: 40, background: "rgba(31,30,29,0.82)", color: "#fff", fontSize: 26, fontWeight: 700, padding: "8px 16px", borderRadius: 8 }}>
          {L.real}</div>)}
      {sc.seamless && lower > 0 ? (
        <div style={{ position: "absolute", left: 24, top: 62, opacity: lower, background: "rgba(241,238,230,0.94)", borderRadius: 10, padding: "14px 24px",
          color: C.ink, borderLeft: `8px solid ${C.safety}`, transform: `translateY(${(1 - lower) * 12}px)` }}>
          <div style={{ fontSize: 26, fontWeight: 700, color: C.muted }}>{sc.machine}</div>
          <div style={{ fontSize: 54, fontWeight: 800, lineHeight: 1.1 }}>{sc.task}</div>
        </div>) : null}
      {ch ? <StepHeader id={ch.id} total={total} headline={ch.headline} caution={ch.caution} level={ch.caution_level} at={Math.round(ch.from * fps)} /> : null}
      <AbsoluteFill style={{ background: `rgba(10,10,10,${0.55 * dark})` }} />
      {dark > 0 ? (
        <div style={{ position: "absolute", left: 0, right: 0, top: 380, display: "flex", justifyContent: "center", opacity: dark }}>
          <div style={{ background: C.safety, color: C.ink, borderRadius: 12, padding: "22px 36px", fontSize: 44, fontWeight: 800, textAlign: "center", lineHeight: 1.25 }}>
            {L.dark1}<div style={{ fontSize: 32, fontWeight: 600 }}>{L.dark2}</div></div>
        </div>) : null}
      <Subtitle words={sc.words} lead={0} right={40} />
    </AbsoluteFill>
  );
};

const TitleOverlay: React.FC<{ sc: Extract<Scene, { type: "title" }>; lead: number }> = ({ sc, lead }) => {
  const f = useCurrentFrame();
  return (
    <AbsoluteFill style={{ fontFamily: FONT, direction: DIR, color: C.ink }}>
      <div style={{ position: "absolute", left: 90, top: 150, width: 900, opacity: fadeIn(f, 0, 20) }}>
        <div style={{ fontSize: 30, fontWeight: 700, color: C.muted }}>{sc.machine}</div>
        <div style={{ fontSize: 96, fontWeight: 800, lineHeight: 1.02, marginTop: 8, maxWidth: 900 }}>{sc.task}</div>
        <div style={{ fontSize: 30, marginTop: 24, color: C.muted }}>{L.count(sc.count)}</div>
        <div style={{ display: "flex", flexDirection: "column", gap: 10, marginTop: 30, fontSize: 24 }}>
          {(["usta", "goruntu", "kural"] as const).map((source, k) => [source, L.legend[k]] as const)
            .map(([source, d], k) => (
              <div key={k} style={{ display: "flex", gap: 12, alignItems: "center", opacity: fadeIn(f, 20 + k * 8) }}>
                <SourceChip c={{ source, t: "0:51", text: "" }} /><span style={{ color: C.muted }}>{d}</span>
              </div>))}
        </div>
      </div>
      <Subtitle words={sc.words} lead={lead} right={40} />
    </AbsoluteFill>
  );
};

const SummaryOverlay: React.FC<{ sc: Extract<Scene, { type: "summary" }>; lead: number; approved: string | null }> = ({ sc, lead, approved }) => {
  const f = useCurrentFrame();
  return (
    <AbsoluteFill style={{ fontFamily: FONT, direction: DIR, color: C.ink }}>
      <div style={{ position: "absolute", left: 1100, top: 60, width: 760, background: C.card, border: `1px solid ${C.line}`, borderRadius: 10, padding: "24px 28px" }}>
        <div style={{ fontSize: 40, fontWeight: 800, marginBottom: 12 }}>{L.finished}</div>
        {sc.steps.map((s, k) => (
          <div key={k} style={{ display: "flex", gap: 12, fontSize: 25, padding: "5px 0", opacity: fadeIn(f, k * 4, 8) }}>
            <span style={{ color: C.ok, fontWeight: 800, width: 26 }}>✓</span><span style={{ color: C.muted, width: 32 }}>{k + 1}</span><span>{s}</span>
          </div>
        ))}
        <div style={{ marginTop: 14, fontSize: 21, color: C.muted }}>{L.approvedBy} {approved ?? L.pending}</div>
      </div>
      <Subtitle words={sc.words} lead={lead} right={880} />
    </AbsoluteFill>
  );
};

export const Egitim3D: React.FC<Plan3D> = (plan) => {
  const { width, height } = useVideoConfig();
  const total = plan.step_count ?? plan.scenes.filter((s) => s.type === "step").length;
  L = UI[plan.lang ?? "tr"]; FONT = plan.lang === "ar" ? arabic : fontFamily; DIR = plan.lang === "ar" ? "rtl" : "ltr";
  let from = 0;
  return (
    <AbsoluteFill style={{ background: "#F1EEE6" }}>
      <ThreeCanvas width={width} height={height} shadows camera={{ fov: 38, near: 1, far: 5000, position: [300, 270, 420] }}
        gl={{ antialias: true }}>
        <World plan={plan} />
      </ThreeCanvas>
      {plan.scenes.map((sc, k) => {
        const start = from;
        from += sc.frames;
        return (
          <Sequence key={k} from={start} durationInFrames={sc.frames}>
            {sc.audio ? <Sequence from={Math.round(plan.lead * plan.fps)}><Audio src={staticFile(sc.audio)} /></Sequence> : null}
            {sc.type === "clip" ? <ClipScene sc={sc} total={total} /> : sc.type === "title" ? <TitleOverlay sc={sc} lead={plan.lead} />
              : sc.type === "step" ? <StepOverlay sc={sc} total={total} lead={plan.lead} />
              : <SummaryOverlay sc={sc} lead={plan.lead} approved={plan.approved_by} />}
          </Sequence>
        );
      })}
    </AbsoluteFill>
  );
};
