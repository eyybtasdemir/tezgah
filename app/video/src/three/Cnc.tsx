import React, { useMemo } from "react";
import * as THREE from "three";
import { seg } from "./state";

/* CNC freze başlığı (mm): iş mili, ER pens somunu, pens, uç, fırçalı toz başlığı, iki anahtar, tabla ve takım boyu sensörü.
   Ustanın videosundaki tezgâhtan esinlenen genel bir model; marka/model ölçüsü değil. Eksen: y yukarı, mil x=0,z=0. */

export type CncState = {
  headY: number; spin: number; lamp: number; nutRot: number; nutDrop: number; nutOut: number;
  oldOut: number; newIn: number; w1: number; w2: number; w2rot: number; arrow: { on: number; dir: number };
  brush: number; clean: number; mark: number; touch: number; camera: string;
};

const initial = (): CncState => ({
  headY: 0, spin: 0, lamp: 1, nutRot: 0, nutDrop: 0, nutOut: 0, oldOut: 0, newIn: 0, w1: 0, w2: 0, w2rot: 0,
  arrow: { on: 0, dir: -1 }, brush: 1, clean: 0, mark: 0, touch: 0, camera: "title",
});

// Döndürme yönü: rotation.y > 0 üstten bakınca saat yönünün tersi. Alttan (somuna) bakınca gevşetme saat yönünün tersi = üstten saat yönü = negatif.
const TURN = 0.9, UNSCREW = 4 * Math.PI, NUT_TRAVEL = 14, TOUCH_DROP = 100;

const STEPS: Record<number, (s: CncState, p: number) => void> = {
  1: (s, p) => {
    s.camera = "wide";
    const k = Math.min(p / 0.4, 1);
    s.spin += 30 * (1 - (1 - k) * (1 - k)); // yavaşlayıp durur
    s.lamp = p < 0.4 ? 1 : 0;
  },
  2: (s, p) => {
    s.camera = "under"; s.lamp = 0;
    s.brush = 1 - 0.78 * seg(p, 0, 0.12);
    s.w1 = seg(p, 0.08, 0.28); s.w2 = seg(p, 0.22, 0.42);
    s.arrow = { on: seg(p, 0.42, 0.48) - seg(p, 0.85, 0.92), dir: -1 };
    const r = -TURN * seg(p, 0.48, 0.82);
    s.w2rot = r; s.nutRot += r;
  },
  3: (s, p) => {
    s.camera = "under";
    s.w1 = 1 - seg(p, 0, 0.15); s.w2 = 1 - seg(p, 0.05, 0.2);
    const k = seg(p, 0.18, 0.45);
    s.nutRot -= k * UNSCREW; s.nutDrop = NUT_TRAVEL * k;
    s.nutOut = seg(p, 0.45, 0.6);
    s.oldOut = seg(p, 0.55, 0.82);
    s.clean = Math.sin(Math.PI * seg(p, 0.82, 1));
  },
  4: (s, p) => { s.camera = "collet"; s.w2rot = 0; s.newIn = seg(p, 0.1, 0.6); s.mark = seg(p, 0.6, 0.7); },
  5: (s, p) => {
    s.camera = "under";
    s.mark = 1 - seg(p, 0, 0.1);
    s.nutOut = 1 - seg(p, 0.05, 0.22);
    const k = seg(p, 0.22, 0.45);
    s.nutDrop = NUT_TRAVEL * (1 - k); s.nutRot += k * UNSCREW;
    const out = 1 - seg(p, 0.88, 1);
    s.w1 = seg(p, 0.45, 0.58) * out; s.w2 = seg(p, 0.5, 0.62) * out;
    s.arrow = { on: seg(p, 0.6, 0.65) - seg(p, 0.84, 0.9), dir: 1 };
    const r = 0.6 * seg(p, 0.65, 0.82);
    s.w2rot = r; s.nutRot += r;
  },
  6: (s, p) => {
    s.camera = "wide_low";
    s.brush = 0.22 + 0.78 * seg(p, 0, 0.12);
    s.headY = -TOUCH_DROP * (seg(p, 0.2, 0.55) - seg(p, 0.78, 1));
    s.touch = seg(p, 0.55, 0.6) - seg(p, 0.72, 0.78);
  },
};
export const CNC_STEPS = 6;

export const cncState = (step: number, p: number): CncState => {
  const s = initial();
  if (step === 0) { s.spin = p * 80; return s; }
  s.spin = 80;
  for (let k = 1; k < Math.min(step, CNC_STEPS + 1); k++) {
    STEPS[k](s, 1);
    s.arrow = { on: 0, dir: -1 }; s.clean = 0; s.touch = 0;
  }
  if (STEPS[step]) STEPS[step](s, p);
  if (step > CNC_STEPS) s.camera = "summary";
  return s;
};

export const CNC_CAMS: Record<string, [number[], number[], number?]> = {
  title: [[760, 360, 900], [-470, 210, 0]],
  wide: [[470, 170, 640], [0, 195, 0]],
  under: [[150, 92, 250], [0, 196, 0]],
  collet: [[120, 128, 190], [0, 172, 0]],
  wide_low: [[430, 190, 560], [0, 140, 0]],
  summary: [[-560, 300, 760], [200, 200, 0]],
};

/* ---------- model ---------- */
const m = {
  white: new THREE.MeshStandardMaterial({ color: "#EDEBE6", roughness: 0.6 }),
  dark: new THREE.MeshStandardMaterial({ color: "#2B2E33", roughness: 0.55, metalness: 0.3 }),
  black: new THREE.MeshStandardMaterial({ color: "#121314", roughness: 0.9 }),
  steel: new THREE.MeshStandardMaterial({ color: "#B9BEC4", roughness: 0.28, metalness: 0.85 }),
  steelDark: new THREE.MeshStandardMaterial({ color: "#7D838A", roughness: 0.35, metalness: 0.8 }),
  carbide: new THREE.MeshStandardMaterial({ color: "#5B6068", roughness: 0.3, metalness: 0.7 }),
  tin: new THREE.MeshStandardMaterial({ color: "#D2A63C", roughness: 0.3, metalness: 0.8 }),
  wood: new THREE.MeshStandardMaterial({ color: "#A87D52", roughness: 0.85 }),
  orange: new THREE.MeshStandardMaterial({ color: "#F07A1A", roughness: 0.5 }),
  blue: new THREE.MeshStandardMaterial({ color: "#1F7FC4", roughness: 0.5 }),
  yellow: new THREE.MeshStandardMaterial({ color: "#F6C31C", roughness: 0.6 }),
  red: new THREE.MeshStandardMaterial({ color: "#C8322A", roughness: 0.5 }),
  gripBlue: new THREE.MeshStandardMaterial({ color: "#2F5FA8", roughness: 0.7 }),
  gripRed: new THREE.MeshStandardMaterial({ color: "#B8352B", roughness: 0.7 }),
};
const brushMat = new THREE.MeshStandardMaterial({ color: "#16171A", roughness: 1, transparent: true });
const arrowMat = new THREE.MeshStandardMaterial({ color: "#0055CC", emissive: "#0055CC", emissiveIntensity: 0.5, transparent: true });
const markMat = new THREE.MeshStandardMaterial({ color: "#D93025", emissive: "#D93025", emissiveIntensity: 0.6, transparent: true });
const colletMat = new THREE.MeshStandardMaterial({ color: "#C9A65A", roughness: 0.3, metalness: 0.85, emissive: "#3BA3FF" });
const sensorTop = new THREE.MeshStandardMaterial({ color: "#C9CDD2", roughness: 0.3, metalness: 0.7, emissive: "#22C55E" });
const lampMat = new THREE.MeshStandardMaterial({ emissiveIntensity: 1.2 });

// Ölçüler (mm)
const NOSE = { y0: 212, y1: 250, r: 20, flat: 15 }; // anahtar düzlükleri z=±15
const NUT = { y0: 192, y1: 212, r: 17.5 };
const COLLET_Y = 186;
const TIP = 140, FLUTE = 24, SHANK_TOP = 215, BIT_R = 3;

const extrudeXZ = (shape: THREE.Shape, depth: number) => {
  const g = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: false, curveSegments: 32 });
  g.rotateX(-Math.PI / 2); // şekil xy -> dünya xz, kalınlık +y
  return g;
};

const Bit: React.FC<{ fluteMat: THREE.Material }> = ({ fluteMat }) => {
  const helix = useMemo(() => [0, Math.PI].map((ph) => {
    const pts = [...Array(60)].map((_, i) => {
      const t = i / 59, a = ph + t * Math.PI * 3;
      return new THREE.Vector3(Math.cos(a) * BIT_R * 0.86, TIP + 1 + t * (FLUTE - 2), Math.sin(a) * BIT_R * 0.86);
    });
    return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 80, 0.9, 6, false);
  }), []);
  return (
    <group>
      <mesh material={m.steel} position={[0, (TIP + FLUTE + SHANK_TOP) / 2, 0]} castShadow>
        <cylinderGeometry args={[BIT_R, BIT_R, SHANK_TOP - TIP - FLUTE, 24]} />
      </mesh>
      <mesh material={fluteMat} position={[0, TIP + FLUTE / 2, 0]} castShadow>
        <cylinderGeometry args={[BIT_R * 0.78, BIT_R * 0.7, FLUTE, 20]} />
      </mesh>
      {helix.map((g, i) => <mesh key={i} geometry={g} material={fluteMat} castShadow />)}
    </group>
  );
};

export const Arrow: React.FC<{ on: number; dir: number; y: number; frame: number }> = ({ on, dir, y, frame }) => {
  const R = 44, ARC = 1.25 * Math.PI;
  const cone = useMemo(() => {
    const p = new THREE.Vector3(R * Math.cos(ARC), 0, -R * Math.sin(ARC));
    const t = new THREE.Vector3(-Math.sin(ARC), 0, -Math.cos(ARC)).normalize();
    return { p, q: new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), t) };
  }, []);
  if (on <= 0.01) return null;
  arrowMat.opacity = on;
  return (
    <group position={[0, y, 0]} scale={[1, 1, dir]}>
      <group rotation={[0, (frame * 0.035) % (2 * Math.PI), 0]}>
        <mesh material={arrowMat} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[R, 2.4, 8, 64, ARC]} />
        </mesh>
        <mesh material={arrowMat} position={cone.p} quaternion={cone.q}>
          <coneGeometry args={[6, 14, 16]} />
        </mesh>
      </group>
    </group>
  );
};

export const CncHead: React.FC<{ s: CncState; frame: number }> = ({ s, frame }) => {
  const geo = useMemo(() => {
    // Düzlüklü mil burnu
    const a = Math.asin(NOSE.flat / NOSE.r);
    const nose = new THREE.Shape();
    nose.absarc(0, 0, NOSE.r, a, Math.PI - a, false);
    nose.absarc(0, 0, NOSE.r, Math.PI + a, 2 * Math.PI - a, false);
    nose.closePath();
    // Mil anahtarı (ağzı -x'e bakar, sap +x)
    const w1 = new THREE.Shape([[-38, 15], [24, 15], [24, -15], [-38, -15], [-38, -30], [0, -38], [40, -18], [200, -12], [208, 0], [200, 12], [40, 18], [0, 38], [-38, 30]]
      .map(([x, y]) => new THREE.Vector2(x, y)));
    // Pens somunu anahtarı: somunu saran C halka, ağzı -x, sap +x
    const ring = new THREE.Shape();
    ring.absarc(0, 0, 32, -Math.PI * 5 / 6, Math.PI * 5 / 6, false);
    ring.absarc(0, 0, NUT.r + 0.8, Math.PI * 5 / 6, -Math.PI * 5 / 6, true);
    ring.closePath();
    return { nose: extrudeXZ(nose, NOSE.y1 - NOSE.y0), w1: extrudeXZ(w1, 5), ring: extrudeXZ(ring, 6) };
  }, []);

  brushMat.opacity = s.brush;
  brushMat.depthWrite = s.brush > 0.9;
  colletMat.emissiveIntensity = s.clean * 0.8;
  sensorTop.emissiveIntensity = s.touch * 1.4;
  lampMat.color.set(s.lamp ? "#22C55E" : "#E5484D");
  lampMat.emissive.set(s.lamp ? "#22C55E" : "#E5484D");
  markMat.opacity = s.mark;

  const nutPos: [number, number, number] = [-130 * s.nutOut, -s.nutDrop - 55 * Math.sin(Math.PI / 2 * s.nutOut) * s.nutOut, 60 * s.nutOut];
  const oldDown = seg(s.oldOut, 0, 0.55), oldAway = seg(s.oldOut, 0.55, 1);
  const W2_YAW = -3 * Math.PI / 4;
  const w2dir = new THREE.Vector3(Math.cos(W2_YAW), 0, -Math.sin(W2_YAW));

  return (
    <group>
      {/* tabla: T kanallı ahşap çıtalar */}
      {[...Array(8)].map((_, i) => (
        <mesh key={i} material={m.wood} position={[0, -15, -430 + i * 120]} receiveShadow castShadow>
          <boxGeometry args={[1300, 30, 110]} />
        </mesh>
      ))}
      <mesh material={m.dark} position={[0, -60, 0]} receiveShadow><boxGeometry args={[1360, 60, 1000]} /></mesh>
      {/* takım boyu sensörü */}
      <group position={[0, 0, 0]}>
        <mesh material={m.dark} position={[0, 9, 0]} castShadow><cylinderGeometry args={[22, 24, 18, 32]} /></mesh>
        <mesh material={sensorTop} position={[0, 29, 0]} castShadow><cylinderGeometry args={[13, 13, 22, 32]} /></mesh>
      </group>
      {/* arka duvar ve köprü */}
      <mesh material={m.white} position={[0, 400, -520]} receiveShadow><boxGeometry args={[1500, 900, 20]} /></mesh>

      <group position={[0, s.headY, 0]}>
        <mesh material={m.dark} position={[0, 590, -200]} castShadow><boxGeometry args={[1400, 120, 150]} /></mesh>
        {/* Z taşıyıcı plaka ve mil kelepçesi */}
        <mesh material={m.white} position={[0, 420, -105]} castShadow receiveShadow><boxGeometry args={[190, 360, 30]} /></mesh>
        <mesh material={m.white} position={[0, 360, -65]} castShadow><boxGeometry args={[120, 110, 50]} /></mesh>
        <mesh material={m.yellow} position={[68, 330, -89]} rotation={[0, 0, 0]}><circleGeometry args={[14, 3]} /></mesh>
        <mesh material={lampMat} position={[-70, 520, -88]}><sphereGeometry args={[7, 16, 16]} /></mesh>
        {/* iş mili motoru */}
        <mesh material={m.dark} position={[0, 350, 0]} castShadow><cylinderGeometry args={[42, 42, 200, 48]} /></mesh>
        <mesh material={m.steelDark} position={[0, 455, 0]} castShadow><cylinderGeometry args={[30, 36, 12, 32]} /></mesh>
        {/* toz başlığı: üst çerçeve + fırça eteği */}
        <group position={[0, 0, -10]}>
          {[[0, 258, 70, 240, 26, 18], [0, 258, -90, 240, 26, 18], [111, 258, -10, 18, 26, 160], [-111, 258, -10, 18, 26, 160]].map(([x, y, z, w, h, d], i) => (
            <mesh key={i} material={m.black} position={[x, y, z]} castShadow><boxGeometry args={[w, h, d]} /></mesh>
          ))}
          {[[0, 210, 76, 236, 70, 6], [0, 210, -96, 236, 70, 6], [117, 210, -10, 6, 70, 172], [-117, 210, -10, 6, 70, 172]].map(([x, y, z, w, h, d], i) => (
            <mesh key={i} material={brushMat} position={[x, y, z]} castShadow={s.brush > 0.9}><boxGeometry args={[w, h, d]} /></mesh>
          ))}
        </group>
        {/* hava/soğutma hortumu ve turuncu meme */}
        <group position={[62, 250, 52]} rotation={[0.5, 0, 0.55]}>
          <mesh material={m.blue} position={[0, 30, 0]}><cylinderGeometry args={[3.5, 3.5, 60, 12]} /></mesh>
          <mesh material={m.orange} position={[0, -6, 0]}><cylinderGeometry args={[3, 5.5, 16, 12]} /></mesh>
        </group>

        {/* dönen kısım: mil burnu, pens, takılı uç */}
        <group rotation={[0, s.spin, 0]}>
          <mesh geometry={geo.nose} material={m.steel} position={[0, NOSE.y0, 0]} castShadow />
          <mesh material={colletMat} position={[0, (COLLET_Y + NUT.y0) / 2 + 3, 0]} castShadow>
            <cylinderGeometry args={[11, 9, NUT.y0 - COLLET_Y + 6, 24]} />
          </mesh>
          {[0, 1, 2, 3, 4, 5].map((i) => (
            <mesh key={i} material={m.black} position={[Math.cos(i * Math.PI / 3) * 10, COLLET_Y + 4, Math.sin(i * Math.PI / 3) * 10]}
              rotation={[0, -i * Math.PI / 3, 0]}><boxGeometry args={[1.6, 9, 0.8]} /></mesh>
          ))}
        </group>
        <mesh material={markMat} position={[0, COLLET_Y - 1, 0]} rotation={[Math.PI / 2, 0, 0]} visible={s.mark > 0.01}>
          <torusGeometry args={[12, 1.3, 8, 40]} />
        </mesh>
        {/* pens somunu */}
        <group position={nutPos} rotation={[0, s.spin + s.nutRot, 0]}>
          <mesh material={m.steel} position={[0, (NUT.y0 + NUT.y1) / 2, 0]} castShadow><cylinderGeometry args={[NUT.r, NUT.r - 1.5, NUT.y1 - NUT.y0, 40]} /></mesh>
          {[0, 1, 2, 3, 4, 5].map((i) => (
            <mesh key={i} material={m.black} position={[Math.cos(i * Math.PI / 3) * NUT.r, (NUT.y0 + NUT.y1) / 2 + 2, Math.sin(i * Math.PI / 3) * NUT.r]}
              rotation={[0, -i * Math.PI / 3, 0]}><boxGeometry args={[2.5, 8, 5]} /></mesh>
          ))}
        </group>
        {/* eski uç: düşer, sonra kenara çekilir */}
        {s.oldOut < 1 && (
          <group position={[140 * oldAway, -95 * oldDown - 20 * oldAway, 40 * oldAway]}>
            <group rotation={[0, s.spin, 0]}><Bit fluteMat={m.carbide} /></group>
          </group>
        )}
        {/* yeni uç: alttan yukarı girer */}
        {s.newIn > 0 && (
          <group position={[0, -95 * (1 - s.newIn), 0]}><Bit fluteMat={m.tin} /></group>
        )}
        {/* mil anahtarı (mavi sap) */}
        {s.w1 > 0.01 && (
          <group position={[270 * (1 - s.w1), (NOSE.y0 + NOSE.y1) / 2 - 2.5, 0]}>
            <mesh geometry={geo.w1} material={m.steel} castShadow />
            <mesh material={m.gripBlue} position={[160, 2.5, 0]} castShadow><boxGeometry args={[90, 9, 27]} /></mesh>
          </group>
        )}
        {/* pens somunu anahtarı (kırmızı sap) */}
        {s.w2 > 0.01 && (
          <group position={w2dir.clone().multiplyScalar(260 * (1 - s.w2)).add(new THREE.Vector3(0, (NUT.y0 + NUT.y1) / 2 - 3, 0))}
            rotation={[0, W2_YAW + s.w2rot, 0]}>
            <mesh geometry={geo.ring} material={m.steel} castShadow />
            <mesh material={m.steel} position={[110, 3, 0]} castShadow><boxGeometry args={[160, 6, 20]} /></mesh>
            <mesh material={m.gripRed} position={[160, 3, 0]} castShadow><boxGeometry args={[80, 10, 25]} /></mesh>
          </group>
        )}
        <Arrow on={s.arrow.on} dir={s.arrow.dir} y={COLLET_Y - 6} frame={frame} />
      </group>
    </group>
  );
};
