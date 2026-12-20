import React, { useMemo } from "react";
import * as THREE from "three";
import { seg } from "./state";
import { Arrow } from "./Cnc";

/* Üniversal masa tornası (mm): fener mili, üç ayaklı mandren, koruma kapağı, araba ve kalem tutucu, punta, mandren anahtarı, iş parçası.
   Ustanın videosundaki mini tornadan esinlenen genel model; marka/model ölçüsü değil.
   Eksen: x kızak boyunca (mandren yüzü x≈35, punta +x), y yukarı (kızak üstü 0), z operatöre doğru. */

export type TornaState = {
  guard: number; carX: number; jawR: number; keyIn: number; keyOut: number; keyRot: number; chuckRot: number;
  barIn: number; clamped: number; arrow: { on: number; dir: number }; warn: number; axis: number; camera: string;
};

// Video bittiğinde tezgâhın durumu: kapak açık, araba sağa alınmış (ustanın yaptığı ilk üç adım).
const initial = (): TornaState => ({
  guard: 1, carX: 330, jawR: 20, keyIn: 0, keyOut: 0, keyRot: 0, chuckRot: 0, barIn: 0, clamped: 0,
  arrow: { on: 0, dir: 1 }, warn: 0, axis: 0, camera: "match",
});

const SH = 140; // punta yüksekliği
const BAR_R = 15, OPEN_R = 32, TURN = 2 * Math.PI / 3;

const STEPS: Record<number, (s: TornaState, p: number) => void> = {
  4: (s, p) => { // anahtarla ayakları aç
    s.camera = "chuck";
    s.keyIn = seg(p, 0.06, 0.32);
    s.arrow = { on: seg(p, 0.36, 0.42) - seg(p, 0.84, 0.9), dir: 1 };
    const k = seg(p, 0.4, 0.86);
    s.keyRot += 2.2 * Math.PI * k; s.jawR = 20 + (OPEN_R - 20) * k;
  },
  5: (s, p) => { s.camera = "chuck_side"; s.barIn = seg(p, 0.06, 0.82); },
  6: (s, p) => { // sık; sonra mandreni çevirip öbür pinyondan da sık
    s.camera = "chuck";
    const k = seg(p, 0.06, 0.4);
    s.keyRot -= 2 * Math.PI * k; s.jawR = OPEN_R - (OPEN_R - BAR_R) * k;
    s.clamped = k > 0.99 ? 1 : 0;
    s.keyIn = 1 - 0.65 * (seg(p, 0.44, 0.52) - seg(p, 0.7, 0.78));
    s.chuckRot += TURN * seg(p, 0.53, 0.69);
    s.keyRot -= 0.5 * Math.PI * seg(p, 0.8, 0.94);
    s.arrow = { on: seg(p, 0.04, 0.08) - seg(p, 0.38, 0.42) + seg(p, 0.78, 0.81) - seg(p, 0.93, 0.96), dir: -1 };
  },
  7: (s, p) => { s.camera = "chuck"; s.warn = 1 - seg(p, 0.55, 0.65); s.keyOut = seg(p, 0.28, 0.72); },
  8: (s, p) => { s.camera = "chuck_wide"; s.chuckRot += 2 * Math.PI * seg(p, 0.15, 0.85); s.axis = seg(p, 0.05, 0.14) - seg(p, 0.88, 0.96); },
  9: (s, p) => { s.camera = "wide"; s.guard = 1 - seg(p, 0.15, 0.6); },
};
export const TORNA_STEPS = 9;

export const tornaState = (step: number, p: number): TornaState => {
  const s = initial();
  for (let k = 1; k < Math.min(step, TORNA_STEPS + 1); k++) {
    STEPS[k]?.(s, 1);
    s.arrow = { on: 0, dir: 1 }; s.warn = 0; s.axis = 0;
  }
  STEPS[step]?.(s, p);
  if (step > TORNA_STEPS) s.camera = "summary";
  return s;
};

// [konum, bakış, sağa kaydırma]. "match": ustanın videosunun son karesiyle aynı bakış; panel yokken kaydırma 0.
export const TORNA_CAMS: Record<string, [number[], number[], number?]> = {
  match: [[-430, 700, 380], [270, 30, -120], 0],
  title: [[-430, 700, 380], [270, 30, -120], 0],
  chuck: [[330, 470, 440], [40, 195, 0]],
  chuck_side: [[400, 390, 530], [90, 175, 0]],
  chuck_wide: [[420, 360, 560], [90, 120, 0]],
  wide: [[650, 560, 920], [170, 90, 0]],
  summary: [[-260, 520, 900], [260, 80, 0]],
};

/* ---------- model ---------- */
const std = (color: string, roughness = 0.6, metalness = 0) => new THREE.MeshStandardMaterial({ color, roughness, metalness });
const m = {
  cream: std("#EEEBE3", 0.55),
  creamDark: std("#D9D5CA", 0.6),
  dark: std("#2E3338", 0.6, 0.2),
  stand: std("#22262A", 0.7),
  tray: std("#2A2D31", 0.5, 0.3),
  teal: std("#20B3A4", 0.5),
  steel: std("#BFC4CA", 0.25, 0.85),
  steelDark: std("#80868D", 0.35, 0.8),
  chrome: std("#E3E6EA", 0.12, 1),
  black: std("#141516", 0.6),
  red: std("#D02A24", 0.4),
  green: std("#2FA84F", 0.4),
  yellow: std("#F2C21B", 0.5),
  lcd: std("#1B2A2E", 0.3),
  wall: std("#ECEAE4", 0.95),
};
const guardMat = new THREE.MeshStandardMaterial({ color: "#F2F0EA", roughness: 0.5, side: THREE.DoubleSide });
const warnMat = new THREE.MeshStandardMaterial({ color: "#E5484D", emissive: "#E5484D", transparent: true });
const axisMat = new THREE.MeshStandardMaterial({ color: "#0055CC", emissive: "#0055CC", emissiveIntensity: 0.6, transparent: true });

const Box: React.FC<{ x: [number, number]; y: [number, number]; z: [number, number]; mat: THREE.Material; shadow?: boolean }> = ({ x, y, z, mat, shadow = true }) => (
  <mesh material={mat} position={[(x[0] + x[1]) / 2, (y[0] + y[1]) / 2, (z[0] + z[1]) / 2]} castShadow={shadow} receiveShadow>
    <boxGeometry args={[x[1] - x[0], y[1] - y[0], z[1] - z[0]]} />
  </mesh>
);
// x eksenli silindir
const CylX: React.FC<{ r: number; x0: number; x1: number; mat: THREE.Material; y?: number; z?: number; r2?: number; seg?: number }> = ({ r, r2, x0, x1, mat, y = 0, z = 0, seg = 48 }) => (
  <mesh material={mat} position={[(x0 + x1) / 2, y, z]} rotation={[0, 0, -Math.PI / 2]} castShadow receiveShadow>
    <cylinderGeometry args={[r2 ?? r, r, x1 - x0, seg]} />
  </mesh>
);
// yz düzleminde el çarkı
const Wheel: React.FC<{ r: number; pos: [number, number, number]; axis: "x" | "z" }> = ({ r, pos, axis }) => (
  <group position={pos} rotation={axis === "x" ? [0, Math.PI / 2, 0] : [0, 0, 0]}>
    <mesh material={m.black} castShadow><torusGeometry args={[r, 4, 10, 40]} /></mesh>
    {[0, 1, 2].map((i) => (
      <mesh key={i} material={m.steelDark} rotation={[0, 0, i * 2 * Math.PI / 3]} position={[Math.cos(i * 2 * Math.PI / 3 + Math.PI / 2) * r / 2, Math.sin(i * 2 * Math.PI / 3 + Math.PI / 2) * r / 2, 0]}>
        <boxGeometry args={[4, r, 4]} />
      </mesh>
    ))}
    <mesh material={m.steelDark} rotation={[Math.PI / 2, 0, 0]}><cylinderGeometry args={[9, 9, 14, 20]} /></mesh>
    <mesh material={m.black} position={[0, -r, 16]} rotation={[Math.PI / 2, 0, 0]}><cylinderGeometry args={[4.5, 4.5, 30, 12]} /></mesh>
  </group>
);

const JAWS = [Math.PI / 2 + Math.PI / 3, Math.PI / 2 + Math.PI, Math.PI / 2 - Math.PI / 3]; // pinyonlar arası: üstte pinyon, altta ayak
const PINIONS = [Math.PI / 2, Math.PI / 2 + TURN, Math.PI / 2 + 2 * TURN];
const FACE = 35;

const Chuck: React.FC<{ jawR: number; rot: number }> = ({ jawR, rot }) => (
  <group position={[0, SH, 0]} rotation={[rot, 0, 0]}>
    <CylX r={56} x0={-40} x1={-18} mat={m.steelDark} />
    <CylX r={50} r2={47} x0={-18} x1={FACE} mat={m.steel} seg={64} />
    <mesh material={m.black} position={[FACE + 0.6, 0, 0]} rotation={[0, Math.PI / 2, 0]}><circleGeometry args={[13, 32]} /></mesh>
    {JAWS.map((a, i) => (
      <group key={i} rotation={[a - Math.PI / 2, 0, 0]}>
        {/* ayak yuvası */}
        <mesh material={m.black} position={[FACE + 0.4, 31, 0]}><boxGeometry args={[1, 38, 16]} /></mesh>
        {/* basamaklı ayak: içeride yüksek, dışarıda alçak basamak */}
        <mesh material={m.steelDark} position={[FACE + 13, jawR + 8, 0]} castShadow><boxGeometry args={[26, 16, 14]} /></mesh>
        <mesh material={m.steelDark} position={[FACE + 7, jawR + 24, 0]} castShadow><boxGeometry args={[14, 16, 14]} /></mesh>
        {[0, 1, 2, 3].map((k) => (
          <mesh key={k} material={m.black} position={[FACE + 26.2, jawR + 2 + k * 3.6, 0]}><boxGeometry args={[0.6, 1, 14.2]} /></mesh>
        ))}
      </group>
    ))}
    {PINIONS.map((a, i) => (
      <group key={i} rotation={[a - Math.PI / 2, 0, 0]}>
        <mesh material={m.black} position={[10, 47.6, 0]}><boxGeometry args={[11, 2, 11]} /></mesh>
      </group>
    ))}
  </group>
);

const Key: React.FC<{ s: TornaState }> = ({ s }) => {
  if (s.keyIn < 0.01 || s.keyOut >= 0.999) return null;
  const top = SH + 50;
  const lift = 90 * (1 - s.keyIn);
  const out = s.keyOut;
  const pos: [number, number, number] = [10 - 260 * seg(out, 0.3, 1), top - 14 + lift + 140 * seg(out, 0, 0.45) + 60 * seg(out, 0.45, 1), 320 * seg(out, 0.3, 1)];
  return (
    <group position={pos} rotation={[0, s.keyRot, 0]}>
      <mesh material={m.steelDark} position={[0, 45, 0]} castShadow><boxGeometry args={[9, 90, 9]} /></mesh>
      <mesh material={m.steel} position={[0, 92, 0]} rotation={[0, 0, Math.PI / 2]} castShadow><cylinderGeometry args={[6, 6, 130, 16]} /></mesh>
      {[-1, 1].map((d) => (
        <mesh key={d} material={m.black} position={[d * 50, 92, 0]} rotation={[0, 0, Math.PI / 2]} castShadow><cylinderGeometry args={[8.5, 8.5, 34, 16]} /></mesh>
      ))}
    </group>
  );
};

export const TornaModel: React.FC<{ s: TornaState; frame: number }> = ({ s, frame }) => {
  const guard = useMemo(() => {
    const g = new THREE.CylinderGeometry(96, 96, 120, 48, 1, true, 0, Math.PI);
    g.rotateZ(Math.PI / 2);
    return g;
  }, []);
  warnMat.opacity = s.warn;
  warnMat.emissiveIntensity = 0.4 + 0.6 * (0.5 + 0.5 * Math.sin(frame / 4));
  axisMat.opacity = s.axis * 0.85;

  const BAR_X0 = 15, BAR_L = 130;
  const k1 = seg(s.barIn, 0, 0.55), k2 = seg(s.barIn, 0.55, 1);
  const barPos: [number, number, number] = [BAR_X0 + 170 * (1 - k1) + 120 * k1 * (1 - k2) - 0 * k2, SH + 70 * (1 - k1), 240 * (1 - k1)];

  return (
    <group>
      {/* zemin gölgesi için alan, arka duvar, sehpa */}
      <mesh material={m.wall} position={[0, -400, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow><planeGeometry args={[4000, 4000]} /></mesh>
      <Box x={[-360, 800]} y={[-400, -112]} z={[-175, 175]} mat={m.stand} />
      <Box x={[-360, 800]} y={[-124, -112]} z={[175, 182]} mat={m.teal} />
      {/* talaş tavası ve arka siper */}
      <Box x={[-350, 800]} y={[-112, -100]} z={[-200, 205]} mat={m.tray} />
      <Box x={[-350, 800]} y={[-100, -82]} z={[198, 205]} mat={m.tray} />
      <Box x={[-350, 800]} y={[-100, 360]} z={[-205, -195]} mat={m.cream} />
      {/* kızak ve yataklar */}
      <Box x={[-330, 730]} y={[-92, -12]} z={[-95, 95]} mat={m.dark} />
      <Box x={[-45, 730]} y={[-12, 0]} z={[52, 90]} mat={m.steel} />
      <Box x={[-45, 730]} y={[-12, 0]} z={[-90, -52]} mat={m.steel} />
      <CylX r={9} x0={-330} x1={730} y={-52} z={110} mat={m.steelDark} seg={20} />
      <CylX r={7} x0={-330} x1={730} y={-78} z={110} mat={m.steel} seg={16} />
      {/* fener mili gövdesi */}
      <Box x={[-330, -45]} y={[-92, 205]} z={[-135, 140]} mat={m.cream} />
      <Box x={[-345, -330]} y={[-92, 190]} z={[-128, 132]} mat={m.creamDark} />
      <Box x={[-150, -60]} y={[150, 185]} z={[140, 142]} mat={m.lcd} shadow={false} />
      <mesh material={m.black} position={[-120, 90, 150]} rotation={[Math.PI / 2, 0, 0]} castShadow><cylinderGeometry args={[20, 22, 18, 32]} /></mesh>
      <mesh material={m.black} position={[-240, 40, 148]} rotation={[Math.PI / 2, 0, 0]}><cylinderGeometry args={[14, 14, 14, 24]} /></mesh>
      {/* üstte acil durdurma ve aç/kapa kutusu */}
      <mesh material={m.yellow} position={[-295, 212, -70]} castShadow><cylinderGeometry args={[22, 22, 14, 32]} /></mesh>
      <mesh material={m.red} position={[-295, 230, -70]} castShadow><cylinderGeometry args={[17, 14, 16, 32]} /></mesh>
      <Box x={[-255, -165]} y={[205, 218]} z={[-25, 40]} mat={m.yellow} />
      <Box x={[-247, -215]} y={[218, 224]} z={[-13, 28]} mat={m.red} />
      <Box x={[-207, -173]} y={[218, 224]} z={[-13, 28]} mat={m.green} />
      <Box x={[-300, -80]} y={[205, 206]} z={[50, 120]} mat={m.creamDark} shadow={false} />
      {/* mil burnu ve mandren */}
      <CylX r={42} x0={-45} x1={-40} y={SH} mat={m.steelDark} />
      <Chuck jawR={s.jawR} rot={s.chuckRot} />
      {/* koruma kapağı: arka kenardan menteşeli */}
      <group position={[20, SH, -98]} rotation={[-1.75 * s.guard, 0, 0]}>
        <group position={[0, 0, 98]}>
          <mesh geometry={guard} material={guardMat} castShadow />
          {[-60, 60].map((x) => (
            <mesh key={x} material={guardMat} position={[x, 0, 0]} rotation={[0, Math.PI / 2, 0]}><circleGeometry args={[96, 40, 0, Math.PI]} /></mesh>
          ))}
        </group>
      </group>
      {/* iş parçası */}
      {s.barIn > 0 && (
        <group position={barPos} rotation={[s.clamped ? s.chuckRot : 0, 0, 0]}>
          <group position={[0, s.barIn < 1 ? 0 : 0, 0]}>
            <CylX r={BAR_R} x0={0} x1={BAR_L} y={0} mat={m.chrome} seg={40} />
            <mesh material={m.steel} position={[BAR_L + 0.5, 0, 0]} rotation={[0, Math.PI / 2, 0]}><circleGeometry args={[BAR_R - 1.5, 32]} /></mesh>
          </group>
        </group>
      )}
      <Key s={s} />
      <group position={[10, 0, 0]}>
        <Arrow on={s.arrow.on} dir={s.arrow.dir} y={SH + 110} frame={frame} />
        {s.warn > 0.01 && (
          <mesh material={warnMat} position={[0, SH + 70, 0]} rotation={[Math.PI / 2, 0, 0]}><torusGeometry args={[22, 3, 10, 40]} /></mesh>
        )}
      </group>
      {s.axis > 0.01 && <CylX r={1.6} x0={-80} x1={300} y={SH} mat={axisMat} seg={8} />}
      {/* araba: eyer, apron, çapraz kızak, üst kızak, kalem tutucu */}
      <group position={[s.carX, 0, 0]}>
        <Box x={[-80, 80]} y={[0, 22]} z={[-100, 100]} mat={m.teal} />
        <Box x={[-80, 80]} y={[-115, 0]} z={[100, 122]} mat={m.teal} />
        <Wheel r={42} pos={[-30, -55, 128]} axis="z" />
        <Box x={[-55, 55]} y={[22, 48]} z={[-85, 100]} mat={m.steel} />
        <mesh material={m.steel} position={[0, 53, 10]} castShadow><cylinderGeometry args={[50, 50, 10, 48]} /></mesh>
        <Box x={[-42, 42]} y={[58, 85]} z={[-45, 65]} mat={m.steel} />
        <Box x={[-30, 30]} y={[85, 136]} z={[-10, 50]} mat={m.steelDark} />
        <mesh material={m.black} position={[0, 172, 20]} castShadow><cylinderGeometry args={[5, 5, 70, 12]} /></mesh>
        <Box x={[-6, 6]} y={[134, 146]} z={[-40, 0]} mat={m.steel} />
        <Wheel r={30} pos={[0, 35, 145]} axis="z" />
      </group>
      {/* punta */}
      <group>
        <Box x={[640, 765]} y={[0, 95]} z={[-70, 70]} mat={m.cream} />
        <CylX r={40} x0={620} x1={765} y={SH} mat={m.cream} />
        <CylX r={18} x0={575} x1={620} y={SH} mat={m.steel} />
        <CylX r={14} r2={2} x0={545} x1={575} y={SH} mat={m.steel} />
        <Wheel r={42} pos={[790, SH, 0]} axis="x" />
        <mesh material={m.black} position={[700, SH + 70, 0]} castShadow><cylinderGeometry args={[5, 5, 60, 12]} /></mesh>
      </group>
    </group>
  );
};
