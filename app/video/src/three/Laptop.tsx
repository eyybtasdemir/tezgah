import React, { useMemo } from "react";
import * as THREE from "three";
import { DevState, seg } from "./state";
import { biosTexture, bootTexture, keyboardTexture, labelTexture, taskManagerTexture } from "./textures";

/* ThinkPad T480 parametrik modeli (mm). Yerel eksen: cihaz ters (alt kapak +y'ye bakıyor),
   menteşe -z, ön kenar +z. Yerleşim library/devices/lenovo_thinkpad_t480.json'daki
   ustanın videosundan ölçülen 0-1 koordinatlardan gelir. */
export const W = 338, D = 232;
const BASE = 18, LID = 6;
const u = (x: number) => (x - 0.5) * W;
const v = (y: number) => (y - 0.5) * D;

const SCREWS: [number, number][] = [[0.04, 0.11], [0.91, 0.04], [0.26, 0.41], [0.71, 0.29], [0.055, 0.965], [0.955, 0.89]];
const BAY = { x0: u(0.18), x1: u(0.77), z0: v(0), z1: v(0.26) };
// RAM yuvaları: soket çizgisi (modülün altın kenarı) ve modülün uzandığı yön +z.
export const SLOTS = [{ x: u(0.56), z: v(0.495) - 15 }, { x: u(0.53), z: v(0.655) - 15 }];
const PORT = { x: W / 2, z: v(0.3) };
// Batarya önce yuvadan kayar, sonra kalkıp masaya, cihazın arkasına konur (ters konumda yerel = dünya, yalnız y farkı).
const BATT_OUT_X = 290, BATT_OUT_Z = -60, BATT_TABLE_Y = 9;
const battPos = (b: number, rest: number): [number, number, number] => {
  const k = seg(b, 0.35, 1);
  return [BATT_OUT_X * k, Math.sin(Math.PI * k) * 45 + (BATT_TABLE_Y - rest) * k, -30 * seg(b, 0, 0.35) + (BATT_OUT_Z + 30 + 80) * k];
};

const mat = {
  shell: new THREE.MeshStandardMaterial({ color: "#45484E", roughness: 0.6, metalness: 0.05 }),
  shellDark: new THREE.MeshStandardMaterial({ color: "#131416", roughness: 0.85 }),
  rubber: new THREE.MeshStandardMaterial({ color: "#0E0E0F", roughness: 0.95 }),
  board: new THREE.MeshStandardMaterial({ color: "#1F3B2C", roughness: 0.7 }),
  pcb: new THREE.MeshStandardMaterial({ color: "#1C4A33", roughness: 0.55 }),
  chip: new THREE.MeshStandardMaterial({ color: "#151515", roughness: 0.5 }),
  gold: new THREE.MeshStandardMaterial({ color: "#D6A740", roughness: 0.3, metalness: 0.8 }),
  metal: new THREE.MeshStandardMaterial({ color: "#D5D9DE", roughness: 0.3, metalness: 0.6 }),
  copper: new THREE.MeshStandardMaterial({ color: "#B8733A", roughness: 0.35, metalness: 0.7 }),
  socket: new THREE.MeshStandardMaterial({ color: "#0F0F10", roughness: 0.6 }),
  battery: new THREE.MeshStandardMaterial({ color: "#2A2B2F", roughness: 0.7 }),
  sticker: new THREE.MeshStandardMaterial({ color: "#E8E6DF", roughness: 0.8 }),
  ring: new THREE.MeshStandardMaterial({ color: "#F08A24", emissive: "#F08A24", emissiveIntensity: 0.6, roughness: 0.4 }),
  table: new THREE.MeshStandardMaterial({ color: "#E7E2D7", roughness: 0.95 }),
  cable: new THREE.MeshStandardMaterial({ color: "#151515", roughness: 0.6 }),
};

// Yuvarlatılmış dikdörtgen plaka; isteğe bağlı arka kenar oyuğu (batarya yuvası). y: 0..t
const plate = (w: number, d: number, t: number, r: number, notch?: { x0: number; x1: number; z1: number }) => {
  const s = new THREE.Shape();
  const x0 = -w / 2, x1 = w / 2, y0 = -d / 2, y1 = d / 2; // şekil y'si = -z
  s.moveTo(x0 + r, y0);
  s.lineTo(x1 - r, y0); s.quadraticCurveTo(x1, y0, x1, y0 + r);
  s.lineTo(x1, y1 - r); s.quadraticCurveTo(x1, y1, x1 - r, y1);
  if (notch) {
    s.lineTo(notch.x1, y1); s.lineTo(notch.x1, -notch.z1); s.lineTo(notch.x0, -notch.z1); s.lineTo(notch.x0, y1);
  }
  s.lineTo(x0 + r, y1); s.quadraticCurveTo(x0, y1, x0, y1 - r);
  s.lineTo(x0, y0 + r); s.quadraticCurveTo(x0, y0, x0 + r, y0);
  const g = new THREE.ExtrudeGeometry(s, { depth: t, bevelEnabled: true, bevelThickness: 0.6, bevelSize: 0.6, bevelSegments: 2 });
  g.rotateX(-Math.PI / 2);
  return g;
};

const Box: React.FC<{ s: [number, number, number]; p: [number, number, number]; m: THREE.Material; r?: [number, number, number] }> =
  ({ s, p, m, r }) => (
    <mesh position={p} rotation={r} material={m} castShadow receiveShadow>
      <boxGeometry args={s} />
    </mesh>
  );

const Screw: React.FC<{ x: number; z: number; t: number; active: boolean }> = ({ x, z, t, active }) => (
  <group position={[x, 2.6 + t * 2.2, z]} rotation={[0, -t * Math.PI * 6, 0]}>
    <mesh material={mat.metal} castShadow><cylinderGeometry args={[2.6, 2.6, 1.2, 24]} /></mesh>
    <Box s={[3.6, 0.5, 0.7]} p={[0, 0.7, 0]} m={mat.shellDark} />
    <Box s={[0.7, 0.5, 3.6]} p={[0, 0.7, 0]} m={mat.shellDark} />
    {active ? <mesh position={[0, 1, 0]} rotation={[-Math.PI / 2, 0, 0]} material={mat.ring}><torusGeometry args={[6.5, 0.7, 10, 40]} /></mesh> : null}
  </group>
);

/* RAM modülü: orijin altın kenar çizgisi, modül +z yönünde 30 mm. */
const Module: React.FC<{ label: THREE.Texture }> = ({ label }) => (
  <group>
    <Box s={[67.6, 1, 30]} p={[0, 0, 15]} m={mat.pcb} />
    <Box s={[38, 1.05, 3]} p={[-14.5, 0, 1.6]} m={mat.gold} />
    <Box s={[26, 1.05, 3]} p={[20, 0, 1.6]} m={mat.gold} />
    {[-24, -8, 8, 24].map((x) => <Box key={x} s={[11, 1.2, 10]} p={[x, 1, 18]} m={mat.chip} />)}
    <mesh position={[0, 1.75, 18]} rotation={[-Math.PI / 2, 0, 0]}>
      <planeGeometry args={[56, 18]} /><meshStandardMaterial map={label} roughness={0.7} />
    </mesh>
  </group>
);

// Modülün yuvaya göre konumu: q 0..1 dışarıda açılı, 1..2 kayarak girer, 2..3 aşağı bastırılır.
// Eski modül için tersi kullanılır (old: 0 takılı -> 1 dışarıda).
const modulePose = (q: number) => {
  const tilt = q < 2 ? 25 : 25 * (1 - seg(q - 2, 0, 1));
  const out = q < 1 ? 40 : 40 * (1 - seg(q - 1, 0, 1));
  return { tilt: (tilt * Math.PI) / 180, out };
};

const SlotModule: React.FC<{ slot: number; q: number; label: THREE.Texture; float?: number; away: number }> =
  ({ slot, q, label, float = 0, away }) => {
    const S = SLOTS[slot];
    const { tilt, out } = modulePose(q);
    // açılı eksen boyunca dışarı kayma
    const dz = out * Math.cos(tilt), dy = out * Math.sin(tilt);
    const latchOpen = q > 2.55 && q < 2.9 ? 1 : 0;
    const inSlot = { p: new THREE.Vector3(S.x, 2.4 + dy, S.z + dz), r: -tilt };
    // yüzen konum (7. adım: etiket kameraya dönük) ve masa dışı konum
    const floatP = new THREE.Vector3(0, 100, 145), awayP = new THREE.Vector3(260, 60, 60);
    const p = inSlot.p.clone().lerp(floatP, float).lerp(awayP, away);
    const rx = inSlot.r * (1 - float) + 0.55 * float;
    return (
      <group>
        <group position={p} rotation={[rx, float * 0.2, 0]}><Module label={label} /></group>
        {/* soket kilitleri */}
        {[-1, 1].map((sgn) => (
          <Box key={sgn} s={[1.4, 3, 26]} p={[S.x + sgn * (35.5 + latchOpen * 2.5), 2.4, S.z + 15]} m={mat.metal} />
        ))}
      </group>
    );
  };

export const Laptop: React.FC<{ s: DevState; frame: number }> = ({ s, frame }) => {
  const tex = useMemo(() => ({
    bios: biosTexture(false), bios_confirm: biosTexture(true), boot: bootTexture(), tm: taskManagerTexture(),
    kb: keyboardTexture(), label: labelTexture(),
  }), []);
  const geo = useMemo(() => ({
    cover: plate(W, D, 1.6, 9, { x0: BAY.x0, x1: BAY.x1, z1: BAY.z1 }),
    base: plate(W, D, 8, 9),
    lid: plate(W, D, LID, 9),
  }), []);

  // Yere oturma: ters iken kapağın sırtı masada, düz iken alt yüz masada. Çevirmede yay çizerek kalkar.
  const rest = THREE.MathUtils.lerp(3.2, BASE + LID + 0.6, s.bottomUp) + s.arc * 140;
  const rotZ = Math.PI * (1 - s.bottomUp);
  const lidAngle = s.lid * THREE.MathUtils.degToRad(112);

  // Kapak: klips çözülürken hafif kalkar, sonra öne kayar ve yana alınır.
  const c = s.cover;
  const coverPos: [number, number, number] = [
    seg(c, 0.35, 1) * 430, s.coverLift * 2.5 + seg(c, 0, 0.35) * 0 + Math.sin(Math.PI * seg(c, 0.3, 1)) * 120 - seg(c, 0.95, 1) * 0,
    seg(c, 0, 0.3) * 10,
  ];
  const coverRot = seg(c, 0.35, 1) * 0.15;

  // dokunma halkası: açarken arka sağ köşeden öne, sonra sol taraf, sonra arka kenar; kapatırken tüm çevre ve arka kenar iki kez
  const ringPos = (() => {
    const pts: [number, number][] = s.ring.path === "open"
      ? [[W / 2 - 8, -D / 2 + 8], [W / 2 - 8, D / 2 - 8], [-W / 2 + 8, -D / 2 + 8], [-W / 2 + 8, D / 2 - 8], [-W / 2 + 8, -D / 2 + 8], [BAY.x0, -D / 2 + 70], [BAY.x1, -D / 2 + 70]]
      : [[-W / 2 + 8, D / 2 - 8], [W / 2 - 8, D / 2 - 8], [W / 2 - 8, -D / 2 + 8], [-W / 2 + 8, -D / 2 + 8], [-W / 2 + 8, D / 2 - 8], [-W / 2 + 8, -D / 2 + 8], [BAY.x0, -D / 2 + 70], [BAY.x1, -D / 2 + 70], [W / 2 - 8, -D / 2 + 8]];
    const n = pts.length - 1, f = Math.min(s.ring.t * n, n - 1e-6), i = Math.floor(f), k = f - i;
    return [pts[i][0] + (pts[i + 1][0] - pts[i][0]) * k, pts[i][1] + (pts[i + 1][1] - pts[i][1]) * k];
  })();
  const pulse = 1 + 0.15 * Math.sin(frame / 3);

  const oldQ = (o: number) => (o < 0.7 ? 3 - (o / 0.7) * 3 : 0); // 3 -> 0: bastırılmış -> dışarıda
  const oldAway = (o: number) => seg(o, 0.7, 1);
  const neuQ = (n: number, i: number) => (i === 0 ? (n < 1 ? 0 : 3 * seg(n - 1, 0, 1)) : 3 * seg(n - 1, 0, 1));
  const neuFloat = (n: number, i: number) => (i === 0 ? (n < 1 ? seg(n, 0, 1) : 1 - seg(n - 1, 0, 0.35)) : 0);
  const neuAway = (n: number, i: number) => (i === 0 ? (n <= 0 ? 1 : n < 1 ? 1 - seg(n, 0, 0.6) : 0) : n < 1 ? 1 : 1 - seg(n - 1, 0, 0.35));

  const screenTex = s.screen === "off" ? null : tex[s.screen];

  return (
    <group>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, 0]} material={mat.table} receiveShadow>
        <planeGeometry args={[4000, 4000]} />
      </mesh>

      {/* masadaki harici batarya: cihaz çevrilirken onunla dönmesin */}
      {s.batt >= 1 ? <group position={[BATT_OUT_X, BATT_TABLE_Y, BATT_OUT_Z + 80]}>
        <Box s={[BAY.x1 - BAY.x0 - 4, 10, BAY.z1 - BAY.z0 - 3]} p={[(BAY.x0 + BAY.x1) / 2, -4, (BAY.z0 + BAY.z1) / 2 - 1]} m={mat.battery} />
      </group> : null}
      <group position={[0, rest, 0]} rotation={[0, 0, rotZ]}>
        {/* gövde: y -BASE..-1.6, iç boşluk üstte */}
        <mesh geometry={geo.base} position={[0, -BASE, 0]} material={mat.shell} castShadow receiveShadow />
        {/* yan duvarlar: gövde bir tepsi, iç boşluk alt kapağın altında */}
        <Box s={[W - 6, 8.4, 3]} p={[0, -5.8, D / 2 - 1.5]} m={mat.shell} />
        <Box s={[W - 6, 8.4, 3]} p={[0, -5.8, -D / 2 + 1.5]} m={mat.shell} />
        <Box s={[3, 8.4, D - 6]} p={[W / 2 - 1.5, -5.8, 0]} m={mat.shell} />
        <Box s={[3, 8.4, D - 6]} p={[-W / 2 + 1.5, -5.8, 0]} m={mat.shell} />
        {/* iç: anakart ve parçalar (kapak kalkınca görünür) */}
        <group position={[0, -9.5, 0]}>
          <Box s={[W - 16, 0.6, D - 16]} p={[0, -0.1, 0]} m={mat.shellDark} />
          <Box s={[W * 0.88, 1, D * 0.62]} p={[u(0.5), -0.2, v(0.52)]} m={mat.board} />
          {/* fan ve ısı borusu */}
          <mesh position={[u(0.825), 0.5, v(0.43)]} material={mat.shellDark} castShadow><cylinderGeometry args={[30, 30, 2, 40]} /></mesh>
          <mesh position={[u(0.825), 1.6, v(0.43)]} rotation={[0, frame * 0.02, 0]} material={mat.metal}><cylinderGeometry args={[9, 9, 1, 20]} /></mesh>
          <Box s={[120, 1.6, 8]} p={[u(0.6), 0.9, v(0.36)]} m={mat.copper} />
          <Box s={[30, 1.8, 30]} p={[u(0.45), 0.9, v(0.33)]} m={mat.metal} />
          {/* SSD */}
          <Box s={[80, 1.4, 22]} p={[u(0.245), 0.6, v(0.8)]} m={mat.pcb} />
          <Box s={[56, 1.5, 16]} p={[u(0.255), 1.4, v(0.8)]} m={mat.sticker} />
          {/* dahili batarya */}
          <Box s={[W * 0.27, 5, D * 0.33]} p={[u(0.805), 2, v(0.765)]} m={mat.battery} />
          {/* RAM soketleri */}
          {SLOTS.map((S, i) => <Box key={i} s={[72, 3.2, 5]} p={[S.x, 1.6, S.z + 1]} m={mat.socket} />)}
          {/* harici batarya yuvası tabanı */}
          <Box s={[BAY.x1 - BAY.x0, 0.6, BAY.z1 - BAY.z0]} p={[(BAY.x0 + BAY.x1) / 2, -0.2, (BAY.z0 + BAY.z1) / 2]} m={mat.shellDark} />
        </group>
        {/* RAM modülleri (yuvaya göre konum) */}
        <group position={[0, -9.5, 0]}>
          {[0, 1].map((i) => s.old[i] < 1 && (
            <SlotModule key={`o${i}`} slot={i} q={oldQ(s.old[i])} away={oldAway(s.old[i])} label={tex.label} />
          ))}
          {[0, 1].map((i) => (s.neu[i] > 0 || i === 0 && s.neu[0] > 0) && (
            <SlotModule key={`n${i}`} slot={i} q={neuQ(s.neu[i], i)} float={neuFloat(s.neu[i], i)} away={neuAway(s.neu[i], i)} label={tex.label} />
          ))}
        </group>

        {/* alt kapak: y -1.6..0 */}
        <group position={[coverPos[0], -1.6 + coverPos[1], coverPos[2]]} rotation={[0, 0, coverRot]}>
          <mesh geometry={geo.cover} material={mat.shell} castShadow receiveShadow />
          {/* havalandırma ızgaraları */}
          {[[0.475, 0.395, 0.27], [0.485, 0.515, 0.27], [0.21, 0.745, 0.16], [0.5, 0.725, 0.28]].map(([x, z, w], i) => (
            <group key={i}>{[...Array(9)].map((_, k) => (
              <Box key={k} s={[w * W / 11, 0.4, 7]} p={[u(x) - w * W / 2 + (k + 0.5) * w * W / 9, 2.3, v(z)]} m={mat.shellDark} />
            ))}</group>
          ))}
          {[...Array(6)].map((_, k) => <Box key={k} s={[60, 0.4, 3.2]} p={[u(0.845), 2.3, v(0.35) + k * 7]} m={mat.shellDark} />)}
          {/* lastik ayaklar */}
          {[[0.09, 0.15], [0.875, 0.09], [0.12, 0.9], [0.915, 0.86]].map(([x, z], i) => (
            <Box key={i} s={[8, 1.6, 20]} p={[u(x), 2.8, v(z)]} m={mat.rubber} />
          ))}
          {/* etiket */}
          <Box s={[34, 0.3, 22]} p={[u(0.15), 2.3, v(0.42)]} m={mat.sticker} />
          {SCREWS.map(([x, z], i) => (
            <Screw key={i} x={u(x)} z={v(z)} t={s.screws[i]} active={s.activeScrew === i} />
          ))}
        </group>

        {/* harici batarya ve mandallar */}
        {s.batt < 1 ? <group position={battPos(s.batt, rest)}>
          <Box s={[BAY.x1 - BAY.x0 - 4, 10, BAY.z1 - BAY.z0 - 3]} p={[(BAY.x0 + BAY.x1) / 2, -4, (BAY.z0 + BAY.z1) / 2 - 1]} m={mat.battery} />
          <Box s={[BAY.x1 - BAY.x0 - 4, 1, 4]} p={[(BAY.x0 + BAY.x1) / 2, 1.2, BAY.z1 - 6]} m={mat.shellDark} />
        </group> : null}
        {[BAY.x0 - 10, BAY.x1 + 10].map((x, i) => (
          <Box key={i} s={[9, 1.2, 6]} p={[x + (i ? 1 : -1) * s.latch * 4, 0.6, BAY.z1 - 12]}
            m={s.latch > 0.5 ? mat.ring : mat.shellDark} />
        ))}

        {/* güç girişi, LED ve adaptör fişi (sol yan, ters iken +x) */}
        <Box s={[1, 5, 9]} p={[PORT.x + 0.4, -9, PORT.z]} m={mat.socket} />
        <mesh position={[PORT.x + 0.6, -9, PORT.z + 14]}>
          <boxGeometry args={[1, 2, 2]} />
          <meshStandardMaterial color="#F2A23A" emissive="#F2A23A" emissiveIntensity={s.led * 2.5} />
        </mesh>
        {s.plug > 0.001 ? <group position={[PORT.x + 6 + (1 - s.plug) * 260, -9, PORT.z]}>
          <Box s={[12, 7, 10]} p={[0, 0, 0]} m={mat.cable} />
          <mesh position={[100, 0, 0]} rotation={[0, 0, Math.PI / 2]} material={mat.cable}><cylinderGeometry args={[2.2, 2.2, 190, 12]} /></mesh>
        </group> : null}

        {/* ekran kapağı: menteşe -z, y=-BASE */}
        <group position={[0, -BASE, -D / 2]} rotation={[lidAngle, 0, 0]}>
          <mesh geometry={geo.lid} position={[0, -LID, D / 2]} material={mat.shell} castShadow receiveShadow />
          <mesh position={[0, 0.75, D / 2 + 6]} rotation={[-Math.PI / 2, 0, Math.PI]}>
            <planeGeometry args={[300, 170]} />
            {screenTex
              ? <meshBasicMaterial map={screenTex} toneMapped={false} />
              : <meshStandardMaterial color="#0B0C0E" roughness={0.25} metalness={0.2} />}
          </mesh>
        </group>
        {/* klavye (gövdenin kapak tarafı) */}
        <mesh position={[0, -BASE - 0.75, -10]} rotation={[Math.PI / 2, 0, Math.PI]}>
          <planeGeometry args={[290, 112]} />
          <meshStandardMaterial map={tex.kb} roughness={0.8} />
        </mesh>

        {/* dokunma halkası */}
        {s.ring.on > 0.01 ? (
          <group position={[ringPos[0], 4 + s.coverLift * 2.5, ringPos[1]]} scale={[pulse, 1, pulse]}>
            <mesh rotation={[-Math.PI / 2, 0, 0]} material={mat.ring}><torusGeometry args={[11, 1.6, 12, 48]} /></mesh>
            <mesh rotation={[-Math.PI / 2, 0, 0]}><circleGeometry args={[10, 32]} />
              <meshBasicMaterial color="#F08A24" transparent opacity={0.25 * s.ring.on} /></mesh>
          </group>
        ) : null}
      </group>
    </group>
  );
};
