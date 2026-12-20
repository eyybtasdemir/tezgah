import * as THREE from "three";

// Ekran, klavye ve etiket görselleri kodla çizilir (CanvasTexture); harici görsel yok.
const make = (w: number, h: number, draw: (g: CanvasRenderingContext2D) => void) => {
  const c = document.createElement("canvas");
  c.width = w; c.height = h;
  draw(c.getContext("2d")!);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
};
const F = "Segoe UI, Arial, sans-serif";

export const biosTexture = (confirm: boolean) => make(1600, 900, (g) => {
  g.fillStyle = "#E9ECF2"; g.fillRect(0, 0, 1600, 900);
  g.fillStyle = "#2B4C8C"; g.fillRect(0, 0, 1600, 70);
  g.fillStyle = "#fff"; g.font = `600 34px ${F}`; g.fillText("ThinkPad Setup", 640, 47);
  const tabs = ["Main", "Config", "Date/Time", "Security", "Startup", "Restart"];
  tabs.forEach((t, i) => {
    const x = 40 + i * 190;
    if (t === "Config") { g.fillStyle = "#fff"; g.fillRect(x - 12, 78, 170, 48); }
    g.fillStyle = t === "Config" ? "#2B4C8C" : "#33415C"; g.font = `600 30px ${F}`; g.fillText(t, x, 113);
  });
  g.fillStyle = "#2B4C8C"; g.font = `600 30px ${F}`; g.fillText("Config  ›  Power", 60, 190);
  const items = ["Intel SpeedStep Technology", "Adaptive Thermal Management", "CPU Power Management",
    "Power On with AC Attach", "8254 Timer Clock Gating", "Disable Built-in Battery"];
  items.forEach((t, i) => {
    const y = 250 + i * 70;
    const sel = i === items.length - 1;
    if (sel) { g.fillStyle = "#2B4C8C"; g.fillRect(50, y - 42, 900, 60); }
    g.fillStyle = sel ? "#fff" : "#1E2A44"; g.font = `${sel ? 700 : 400} 32px ${F}`; g.fillText(t, 70, y);
  });
  g.strokeStyle = "#9AA6BE"; g.lineWidth = 2; g.strokeRect(1010, 160, 540, 640);
  g.fillStyle = "#33415C"; g.font = `400 26px ${F}`;
  ["Temporarily disable battery", "for servicing the system.", "", "The system will be turned", "off automatically.", "", "Connect AC adapter to", "re-enable the battery."]
    .forEach((t, i) => g.fillText(t, 1035, 210 + i * 40));
  if (confirm) {
    g.fillStyle = "rgba(20,30,50,.35)"; g.fillRect(0, 0, 1600, 900);
    g.fillStyle = "#fff"; g.fillRect(380, 300, 840, 300);
    g.strokeStyle = "#2B4C8C"; g.lineWidth = 6; g.strokeRect(380, 300, 840, 300);
    g.fillStyle = "#1E2A44"; g.font = `600 36px ${F}`; g.fillText("Disable built-in battery?", 430, 380);
    g.font = `400 28px ${F}`; g.fillText("The system will be turned off.", 430, 430);
    g.fillStyle = "#2B4C8C"; g.fillRect(640, 490, 140, 60);
    g.fillStyle = "#fff"; g.font = `700 30px ${F}`; g.fillText("Yes", 682, 530);
    g.fillStyle = "#1E2A44"; g.font = `400 30px ${F}`; g.fillText("No", 860, 530);
  }
});

export const taskManagerTexture = () => make(1600, 900, (g) => {
  g.fillStyle = "#F3F3F3"; g.fillRect(0, 0, 1600, 900);
  g.fillStyle = "#fff"; g.fillRect(0, 0, 1600, 64);
  g.fillStyle = "#1F1F1F"; g.font = `600 28px ${F}`; g.fillText("Görev Yöneticisi  ·  Performans", 30, 42);
  const side = [["CPU", "%4  2,10 GHz"], ["Bellek", "6,1/63,9 GB (%10)"], ["Disk 0 (C:)", "SSD  %0"], ["Wi-Fi", "Gönd: 0  Alma: 0 Kb/sn"]];
  side.forEach(([a, b], i) => {
    const y = 100 + i * 120;
    if (i === 1) { g.fillStyle = "#E3E8F5"; g.fillRect(16, y - 8, 420, 104); g.fillStyle = "#5B3FD0"; g.fillRect(16, y - 8, 6, 104); }
    g.fillStyle = "#1F1F1F"; g.font = `600 28px ${F}`; g.fillText(a, 44, y + 34);
    g.fillStyle = "#555"; g.font = `400 22px ${F}`; g.fillText(b, 44, y + 70);
  });
  g.fillStyle = "#1F1F1F"; g.font = `600 54px ${F}`; g.fillText("Bellek", 480, 130);
  g.font = `600 54px ${F}`; g.textAlign = "right"; g.fillText("64,0 GB", 1560, 130); g.textAlign = "left";
  g.strokeStyle = "#7A5AF8"; g.lineWidth = 3; g.strokeRect(480, 170, 1080, 420);
  g.fillStyle = "rgba(122,90,248,.15)"; g.fillRect(480, 530, 1080, 60);
  g.strokeStyle = "rgba(122,90,248,.3)"; g.lineWidth = 1;
  for (let x = 480; x < 1560; x += 108) { g.beginPath(); g.moveTo(x, 170); g.lineTo(x, 590); g.stroke(); }
  g.fillStyle = "#555"; g.font = `400 26px ${F}`;
  [["Kullanımda", "6,1 GB"], ["Kullanılabilir", "57,8 GB"], ["Hız", "2400 MT/sn"], ["Kullanılan yuva", "2 / 2"]]
    .forEach(([a, b], i) => { const x = 480 + (i % 2) * 540, y = 660 + Math.floor(i / 2) * 110;
      g.fillStyle = "#555"; g.font = `400 26px ${F}`; g.fillText(a, x, y);
      g.fillStyle = "#1F1F1F"; g.font = `600 40px ${F}`; g.fillText(b, x, y + 50); });
});

export const bootTexture = () => make(800, 450, (g) => {
  g.fillStyle = "#050505"; g.fillRect(0, 0, 800, 450);
  g.strokeStyle = "#cfcfcf"; g.lineWidth = 6;
  g.beginPath(); g.arc(400, 300, 22, 0, Math.PI * 1.5); g.stroke();
});

export const keyboardTexture = () => make(1400, 560, (g) => {
  g.fillStyle = "#1B1C1F"; g.fillRect(0, 0, 1400, 560);
  const rows = [15, 14, 14, 13, 12];
  rows.forEach((n, r) => {
    const kw = (1360 - (n - 1) * 10) / n;
    for (let i = 0; i < n; i++) {
      g.fillStyle = "#2C2E33"; g.fillRect(20 + i * (kw + 10), 20 + r * 76, kw, 66);
    }
  });
  g.fillStyle = "#2C2E33"; g.fillRect(380, 400, 640, 66);
  g.fillStyle = "#D2202F"; g.beginPath(); g.arc(700, 250, 14, 0, Math.PI * 2); g.fill();
});

export const labelTexture = () => make(1120, 360, (g) => {
  g.fillStyle = "#F4F4F2"; g.fillRect(0, 0, 1120, 360);
  g.fillStyle = "#111"; g.font = `800 64px ${F}`; g.fillText("TEAMGROUP", 40, 90);
  g.font = `600 52px ${F}`; g.fillText("32GB DDR4 3200", 40, 175);
  g.font = `500 46px Consolas, monospace`; g.fillText("TTCCD432G3200HC22", 40, 255);
  for (let i = 0; i < 70; i++) { g.fillRect(40 + i * 14, 285, i % 3 ? 4 : 8, 50); }
});
