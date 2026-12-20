// Tekniker ve onay mühendisi ekranları. Her ekran aynı iskelet: üst bar, solda büyük alan, sağda işlem sütunu.
const $app = document.getElementById("app");
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const fmt = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;
const sec = (mmss) => mmss.split(":").reduce((a, b) => a * 60 + +b, 0);
// shortcut: oturum tarayıcıda tutuluyor (şifresiz); gerçek kurulumda firma SSO'su veya sicil + PIN.
const store = { get: (k) => JSON.parse(localStorage.getItem(k) || "null"), set: (k, v) => localStorage.setItem(k, JSON.stringify(v)), del: (k) => localStorage.removeItem(k) };
const go = (h) => (location.hash = h);

async function api(path, body) {
  const r = await fetch(path, body ? { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) } : {});
  const d = await r.json();
  if (!r.ok) throw Object.assign(new Error(d.error || r.status), { data: d });
  return d;
}

const WARN = `<svg width="30" height="27" viewBox="0 0 40 36" aria-hidden="true"><path d="M20 2 L38 34 H2 Z" fill="#FFD23F" stroke="#1C2228" stroke-width="3" stroke-linejoin="round"/><rect x="18.2" y="12" width="3.6" height="12" rx="1.5" fill="#1C2228"/><circle cx="20" cy="28.5" r="2.2" fill="#1C2228"/></svg>`;
const INFO = `<svg width="28" height="28" viewBox="0 0 36 36" aria-hidden="true"><circle cx="18" cy="18" r="16" fill="#1F5FAE"/><rect x="16.2" y="8" width="3.6" height="12" rx="1.5" fill="#fff"/><circle cx="18" cy="25.5" r="2.2" fill="#fff"/></svg>`;
const CHECK = (size = 22, color = "#2E7D4F") => `<svg width="${size}" height="${size}" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="11" fill="${color}"/><path d="M6.5 12.5 L10.5 16 L17.5 8.5" fill="none" stroke="#fff" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
const CROSS = (size = 22) => `<svg width="${size}" height="${size}" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="11" fill="#B3261E"/><path d="M8 8 L16 16 M16 8 L8 16" stroke="#fff" stroke-width="2.6" stroke-linecap="round"/></svg>`;
const STATE = { onay: "Onaylandı", duzeltme: "Düzeltme istendi", bekliyor: "Bekliyor" };
const ICON = { onay: "✓", duzeltme: "!", bekliyor: "" };

const caution = (s) => !s.caution ? "" : `<div class="caution ${s.caution_level === "safety" ? "safety" : ""}">
  ${s.caution_level === "safety" ? WARN : INFO}
  <div><div class="t">${s.caution_level === "safety" ? "Güvenlik" : "Dikkat"}</div><div class="x">${esc(s.caution)}</div></div></div>`;
const tools = (s) => `<dl class="kv"><dt>Alet</dt><dd>${s.tools.length ? esc(s.tools.join(", ")) : "Gerekmez"}</dd></dl>`;

function page({ crumb, role, main, side, mainClass = "" }) {
  const user = role === "t" ? store.get("tekniker") : role === "m" ? store.get("muhendis") : null;
  $app.innerHTML = `
    <header class="top">
      <a class="brand" href="#/${role || ""}">Usta</a>
      <div class="crumb">${crumb}</div>
      <div class="who">${user ? `<span class="role">${role === "t" ? "Tekniker" : "Onay mühendisi"}</span><span>${esc(user.ad)}</span>
        <button class="btn" id="cikis">Çıkış</button>` : ""}</div>
    </header>
    <div class="body"><section class="main ${mainClass}">${main}</section><aside class="side">${side}</aside></div>`;
  const c = document.getElementById("cikis");
  if (c) c.onclick = () => { store.del(role === "t" ? "tekniker" : "muhendis"); go("#/"); };
}

function need(role) {
  if (store.get(role === "t" ? "tekniker" : "muhendis")) return true;
  go(`#/${role}/giris`);
  return false;
}

/* ---------------- ortak giriş ---------------- */
function home() {
  page({
    crumb: "Hoş geldiniz",
    main: `<div class="intro">
        <h1>Ustanın bildiği, herkesin elinde</h1>
        <p class="muted" style="max-width:34rem">Usta işi bir kez telefonla çeker. Sistem adımlara ayırır, seslendirir ve soruları hazırlar.
        Mühendis doğruluğunu onaylar, tekniker sahada izler.</p></div>`,
    side: `<div class="label">Kim olarak giriyorsunuz?</div>
      <a class="item" href="#/t"><div><h2>Teknikerim</h2><p class="muted">Eğitimi izle, bilgi kontrolünü çöz</p></div></a>
      <a class="item" href="#/m"><div><h2>Onay mühendisiyim</h2><p class="muted">Hazırlanan eğitimi kontrol et, yayınla</p></div></a>`,
  });
}

function login(role) {
  const t = role === "t";
  page({
    crumb: t ? "Tekniker girişi" : "Mühendis girişi", role,
    main: `<div class="intro">
      ${t ? `<h1>Eğitimlerinize ulaşın</h1><p class="muted" style="max-width:32rem">Firmanızın kodu ve sicil numaranızla girin.
        Makinenin üstündeki QR kodu okutursanız doğrudan o makinenin eğitimi açılır.</p>`
        : `<h1>Onay bekleyen eğitimler</h1><p class="muted" style="max-width:32rem">Onayınız olmadan hiçbir eğitim teknikere gitmez.
        Yazım, şık dağılımı ve biçim sistemce düzeltildi; siz yalnızca bilginin doğru ve güvenli olup olmadığına bakın.</p>`}
    </div>`,
    side: `<form class="card stack" id="f">
      <h2>${t ? "Giriş" : "Mühendis girişi"}</h2>
      ${t ? `<label>Firma kodu<input type="text" name="firma" value="ISO-DEMO" required autocomplete="organization"></label>
             <label>Sicil no<input type="text" name="sicil" required inputmode="numeric" autocomplete="username"></label>` : ""}
      <label>Ad soyad<input type="text" name="ad" required autocomplete="name"></label>
      ${t ? "" : `<label>Unvan<input type="text" name="unvan" value="Bakım mühendisi" required></label>`}
      <button class="btn primary big">Devam</button></form>`,
  });
  document.getElementById("f").onsubmit = (e) => {
    e.preventDefault();
    store.set(t ? "tekniker" : "muhendis", Object.fromEntries(new FormData(e.target)));
    go(`#/${role}`);
  };
}

// Kaynak etiketi: ustanın sözü, videoda görülen ya da ustadan gelmeyen firma kuralı.
const SRC = { usta: ["usta", "Usta"], goruntu: ["goruntu", "Görüntü"], kural: ["kural", "Firma kuralı"] };
const claim = (c) => `<li><span class="srcchip ${SRC[c.source][0]}">${SRC[c.source][1]}${c.t ? ` · ${esc(c.t)}` : ""}</span> ${esc(c.text)}</li>`;
const doneList = (s) => (s.done.length ? `<div><div class="label">Bitti sayılır</div><ul class="clean">${s.done.map((x) => `<li>${esc(x)}</li>`).join("")}</ul></div>` : "")
  + (s.if_wrong ? `<div class="flag">${WARN}<div><b>Ters giderse</b><p>${esc(s.if_wrong)}</p></div></div>` : "");

/* ---------------- tekniker ---------------- */
async function tList() {
  if (!need("t")) return;
  const u = store.get("tekniker");
  const list = (await api("/api/egitimler")).filter((e) => e.status === "yayında"); // taslaklar teknikere hiç görünmez
  page({
    crumb: "<b>Eğitimlerim</b>", role: "t",
    main: `<div class="label">Atanan eğitimler</div>
      ${list.map((e) => {
        const r = store.get(`sonuc_${e.case}`);
        return `<a class="item" href="#/t/izle/${e.case}"><img class="thumb" src="${e.thumb}" alt="">
          <div><h2>${esc(e.task)}</h2><p class="muted">${esc(e.surum)} · ${esc(e.machine)} · ${fmt(e.duration)} dk · Onaylayan: ${esc(e.approved_by)}</p></div>
          <span class="go">${r ? (r.gecti ? "Tamamlandı" : "Tekrar dene") : "İzle"}</span></a>`;
      }).join("") || `<div class="card muted">Size atanmış yayında eğitim yok.</div>`}`,
    side: `<div class="card"><div class="label">Hesap</div><h2>${esc(u.ad)}</h2><p class="muted">Sicil ${esc(u.sicil)} · ${esc(u.firma)}</p></div>
      <div class="card"><div class="label">Sahada</div><p>İşin ortasında bir adımı hatırlamak için eğitimi açıp adım numarasına dokunun; video o adımdan başlar.</p></div>`,
  });
}

async function tWatch(cs, q) {
  if (!need("t")) return;
  let d;
  try { d = await api(`/api/tekniker/egitim/${cs}`); } catch (e) { return page({ crumb: "Eğitim", role: "t", main: `<div class="card err">${esc(e.message)}</div>`, side: "" }); }
  const seen = new Set(store.get(`izlenen_${cs}`) || []);
  page({
    crumb: `${esc(d.machine)} · <b>${esc(d.task)}</b>`, role: "t",
    main: `<div class="media v169"><video id="v" src="/media/${cs}/video.mp4?v=${d.video_v}" controls playsinline preload="auto"></video></div>
      <div class="strip" id="strip">${d.steps.map((s) => `<button data-i="${s.id}" aria-label="Adım ${s.id}">${s.id}</button>`).join("")}</div>`,
    side: `<div class="card stack" id="cur"></div>
      <div class="row"><button class="btn" id="prev">◀ Önceki</button><button class="btn" id="again">↺ Tekrar</button><button class="btn" id="next">Sonraki ▶</button></div>
      <button class="btn primary big" id="quiz">Bilgi kontrolüne geç</button>`,
  });
  const v = document.getElementById("v"), strip = document.getElementById("strip"), cur = document.getElementById("cur"), qb = document.getElementById("quiz");
  let at = -1;
  const stepAt = (t) => d.steps.filter((s) => s.t <= t + 0.05).pop();
  const show = (s) => {
    const id = s ? s.id : 0;
    if (id === at) return;
    at = id;
    if (id) seen.add(id), store.set(`izlenen_${cs}`, [...seen]);
    strip.querySelectorAll("button").forEach((b) => (b.className = +b.dataset.i === id ? "cur" : seen.has(+b.dataset.i) ? "done" : ""));
    cur.innerHTML = s ? `<div class="label">Adım ${s.id} / ${d.steps.length}</div><h1>${esc(s.headline)}</h1>${caution(s)}${tools(s)}
        ${s.usta_notu ? `<div class="src"><div class="label">Ustanın notu</div><p>${esc(s.usta_notu)}</p></div>` : ""}${doneList(s)}`
      : `<div class="label">Başlangıç</div><h1>${esc(d.task)}</h1><p class="muted">${d.steps.length} adım · ${fmt(d.duration)} dk. Videoyu başlatın; istediğiniz adıma alttaki numaralardan geçebilirsiniz.</p>`;
    const all = seen.size >= d.steps.length;
    qb.disabled = !all;
    qb.title = all ? "" : "Önce tüm adımları izleyin";
  };
  const jump = (id) => { const s = d.steps.find((x) => x.id === id); if (s) { v.currentTime = s.t; v.play(); } };
  v.ontimeupdate = () => show(stepAt(v.currentTime));
  v.onended = () => { d.steps.forEach((s) => seen.add(s.id)); store.set(`izlenen_${cs}`, [...seen]); at = -1; show(d.steps.at(-1)); };
  strip.onclick = (e) => { const b = e.target.closest("button"); if (b) jump(+b.dataset.i); };
  document.getElementById("prev").onclick = () => jump(Math.max(1, at - 1));
  document.getElementById("next").onclick = () => jump(Math.min(d.steps.length, at + 1));
  document.getElementById("again").onclick = () => jump(Math.max(1, at));
  qb.onclick = () => go(`#/t/quiz/${cs}`);
  show(null);
  const t0 = +new URLSearchParams(q).get("adim");
  if (t0) v.addEventListener("loadedmetadata", () => { v.currentTime = d.steps.find((s) => s.id === t0)?.t ?? 0; }, { once: true });
}

async function tQuiz(cs) {
  if (!need("t")) return;
  const d = await api(`/api/tekniker/egitim/${cs}`);
  let i = 0, right = 0;
  const wrong = [];
  const render = () => {
    const q = d.quiz[i], s = d.steps.find((x) => x.id === q.step_id);
    page({
      crumb: `${esc(d.task)} · <b>Bilgi kontrolü</b>`, role: "t",
      main: `<div class="strip">${d.quiz.map((_, k) => `<button class="${k < i ? "done" : k === i ? "cur" : ""}" tabindex="-1">${k + 1}</button>`).join("")}</div>
        <div class="card"><div class="label">Soru ${i + 1} / ${d.quiz.length}</div><h1 style="margin-top:.4rem">${esc(q.question)}</h1></div>
        <div class="media"><img src="${s.keyframe}" alt="Adım ${s.id}: ${esc(s.headline)}"><span class="chip">Adım ${s.id} · ${esc(s.headline)}</span></div>`,
      side: `<div class="label">Bir şık seçin</div>
        <div class="stack" id="opts">${q.options.map((o, k) => `<button class="btn opt" data-k="${k}"><span class="k">${"ABCD"[k]}</span>${esc(o)}</button>`).join("")}</div>
        <div id="fb"></div>`,
    });
    document.getElementById("opts").onclick = (e) => {
      const b = e.target.closest("button");
      if (!b || b.disabled) return;
      const k = +b.dataset.k, ok = k === q.answer;
      if (ok) right++; else wrong.push(q.step_id);
      document.querySelectorAll(".opt").forEach((x) => { x.disabled = true; if (+x.dataset.k === q.answer) x.classList.add("right"); else if (x === b) x.classList.add("wrong"); });
      const last = i === d.quiz.length - 1;
      document.getElementById("fb").innerHTML = `<div class="card stack"><div class="${ok ? "ok-t" : "bad-t"}">${ok ? "Doğru" : "Yanlış"}</div><p>${esc(q.explanation)}</p>
        <button class="btn primary big" id="nx">${last ? "Sonucu gör" : "Sonraki soru"}</button></div>`;
      document.getElementById("nx").onclick = async () => {
        if (!last) { i++; return render(); }
        const u = store.get("tekniker");
        const r = await api(`/api/egitim/${cs}/sonuc`, { ad: u.ad, sicil: u.sicil, dogru: right, toplam: d.quiz.length, yanlis_adimlar: wrong });
        store.set(`sonuc_${cs}`, r);
        go(`#/t/sonuc/${cs}`);
      };
    };
  };
  render();
}

async function tResult(cs) {
  if (!need("t")) return;
  const r = store.get(`sonuc_${cs}`), d = await api(`/api/tekniker/egitim/${cs}`);
  if (!r) return go(`#/t/izle/${cs}`);
  const need_ = Math.ceil(d.pass_ratio * r.toplam);
  page({
    crumb: `${esc(d.task)} · <b>Sonuç</b>`, role: "t",
    main: `<div class="card center" style="flex:1">${r.gecti ? CHECK(40) : CROSS(40)}
        <div class="big-num">${r.dogru} / ${r.toplam}</div>
        <h1>${r.gecti ? "Eğitimi tamamladınız" : "Bir kez daha deneyelim"}</h1>
        <p class="muted">${r.gecti ? "Sonucunuz sorumlu mühendise iletildi." : `Geçmek için en az ${need_} doğru gerekiyor. Yanlış yaptığınız adımları tekrar izleyin.`}</p></div>`,
    side: `${r.yanlis_adimlar.length ? `<div class="label">Tekrar izleyin</div>` + [...new Set(r.yanlis_adimlar)].map((id) => {
        const s = d.steps.find((x) => x.id === id);
        return `<a class="item" href="#/t/izle/${cs}?adim=${id}"><div><b>Adım ${id}</b><p class="muted">${esc(s.headline)}</p></div><span class="go">İzle</span></a>`;
      }).join("") : ""}
      <a class="btn ${r.gecti ? "" : "primary"} big" href="#/t/quiz/${cs}">Bilgi kontrolünü tekrar çöz</a>
      <a class="btn big" href="#/t">Eğitimlerime dön</a>`,
  });
}

/* ---------------- onay mühendisi ---------------- */
const counts = (d) => ({ s: d.steps.filter((s) => s.review.state === "onay").length, q: d.quiz.filter((q) => q.review.state === "onay").length,
  fix: d.steps.filter((s) => s.review.state === "duzeltme").length + d.quiz.filter((q) => q.review.state === "duzeltme").length });

async function mList() {
  if (!need("m")) return;
  const u = store.get("muhendis");
  const list = await Promise.all((await api("/api/egitimler")).map((e) => api(`/api/egitim/${e.case}`)));
  const pending = list.filter((d) => d.status !== "yayında");
  page({
    crumb: "<b>Eğitimler</b>", role: "m",
    main: `<div class="label">Onay bekleyenler</div>
      ${pending.map((d) => { const c = counts(d);
        return `<a class="item" href="#/m/incele/${d.case}/${(d.steps.find((s) => s.review.state !== "onay") || d.steps[0]).id}">
          <img class="thumb" src="${d.thumb}" alt=""><div><h2>${esc(d.task)}</h2>
          <p class="muted">${esc(d.surum)} · ${esc(d.machine)} · ${fmt(d.duration)} dk · ${c.s}/${d.steps.length} adım, ${c.q}/${d.quiz.length} soru onaylı${c.fix ? ` · <span class="bad-t">${c.fix} düzeltme</span>` : ""}</p></div>
          <span class="badge taslak">Taslak</span><span class="go">İncele</span></a>`; }).join("") || `<div class="card muted">Onay bekleyen eğitim yok.</div>`}
      <div class="label" style="margin-top:.6rem">Yayında</div>
      ${list.filter((d) => d.status === "yayında").map((d) => {
        const done = d.results.filter((r) => r.gecti).length;
        return `<a class="item" href="#/m/yayin/${d.case}"><img class="thumb" src="${d.thumb}" alt=""><div><h2>${esc(d.task)}</h2>
          <p class="muted">${esc(d.surum)} · Onaylayan ${esc(d.approved_by)} · ${esc(d.approved_at)} · ${done} tekniker tamamladı</p></div>
          <span class="badge yayında">Yayında</span><span class="go">Sonuçlar</span></a>`; }).join("") || `<div class="card muted">Henüz yayında eğitim yok.</div>`}`,
    side: `<div class="card"><div class="label">Hesap</div><h2>${esc(u.ad)}</h2><p class="muted">${esc(u.unvan)}</p></div>
      <div class="card"><div class="label">Sizden beklenen</div><p>Her adımda ustanın videosuna ve sözüne bakın, sistemin yazdığı başlık, uyarı ve seslendirme aynı şeyi mi söylüyor, karar verin.</p>
      <p class="muted">Yazım, şık dağılımı ve biçim sistemce yapıldı. Bir adım ortalama 30 saniye sürer.</p></div>`,
  });
}

const FIELD = { action: "Eylem", critical_points: "Kritik noktalar", safety: "Güvenlik", tools: "Alet", speech: "Seslendirme", headline: "Başlık",
  caution: "Uyarı", caution_level: "Uyarı türü", question: "Soru", options: "Şıklar", answer: "Doğru şık", explanation: "Açıklama" };
const VALUE = { safety: "güvenlik", critical: "dikkat" };
const showVal = (k, v) => v === null || v.length === 0 ? "yok" : k === "answer" ? "ABCD"[v] : k === "caution_level" ? VALUE[v] : Array.isArray(v) ? v.join(" · ") : v;
const changes = (r) => !r.degisti ? "" : `<div class="label">Notunuza göre değişenler</div>${r.degisti.map((c) =>
  `<div><b>${FIELD[c.alan]}</b><br><del class="bad-t">${esc(showVal(c.alan, c.eski))}</del><br><ins class="ok-t">${esc(showVal(c.alan, c.yeni))}</ins></div>`).join("")}`;
// Üretim sürerken ekranı tazeler; kullanıcı başka ekrana geçtiyse ya da hâlâ sürüyorsa dokunmaz.
function waitJob(cs, running) {
  const h = location.hash;
  const t = setInterval(async () => {
    if (location.hash !== h) return clearInterval(t);
    const d = await api(`/api/egitim/${cs}`).catch(() => null);
    if (d && location.hash === h && !running(d)) { clearInterval(t); route(); }
  }, 3000);
}

// Ortak karar kutusu: onayla ya da neyin yanlış olduğunu yaz.
function decision(item, locked, onSave) {
  const r = item.review;
  const html = `<div class="card stack" id="dec">
    <div class="label">Kararınız</div>
    ${r.state !== "bekliyor" ? `<div class="${r.state === "onay" ? "ok-t" : "bad-t"}">${STATE[r.state]} · ${esc(r.kim)} · ${esc(r.tarih)}</div>` : ""}${r.not ? `<p>“${esc(r.not)}”</p>` : ""}
    ${r.mesaj ? `<div class="err">${esc(r.mesaj)}</div>` : ""}${changes(r)}
    ${item.job ? `<p role="status"><b>Yeniden üretiliyor…</b> Bu sırada diğer maddelere geçebilirsiniz; bitince onayınıza döner.</p>` : locked ? `<p class="muted">Eğitim yayında; değiştirmek için önce yayından kaldırın.</p>` : `
      <button class="btn ok big" id="ok">✓ Doğru, onayla</button>
      <button class="btn bad" id="fixb">Düzeltme gerekli</button>
      <div id="fixf" class="stack" hidden><label>Ne yanlış? Doğrusu ne?<textarea id="note" placeholder="Örn: Vidalar tamamen çıkmaz değil, 4 numaralı vida çıkıyor">${esc(r.state === "duzeltme" ? r.not : "")}</textarea></label>
        <button class="btn primary" id="fixs">Düzeltme notunu kaydet</button><p class="muted">Sistem ${item.question ? "soruyu" : "bu adımın metnini, sesini ve videosunu"} notunuza göre yeniden üretir, size tekrar gelir.</p></div>
      <div class="err" id="err"></div>`}</div>`;
  const bind = () => {
    if (locked || item.job) return;
    const err = document.getElementById("err");
    const send = (state, not = "") => onSave(state, not).catch((e) => (err.textContent = e.message));
    document.getElementById("ok").onclick = () => send("onay");
    document.getElementById("fixb").onclick = () => { document.getElementById("fixf").hidden = false; document.getElementById("note").focus(); };
    document.getElementById("fixs").onclick = () => send("duzeltme", document.getElementById("note").value);
  };
  return [html, bind];
}

const mStrip = (d, cur) => `<div class="strip">
  ${d.steps.map((s) => `<button class="${s.review.state}${cur === `s${s.id}` ? " cur" : ""}" data-h="#/m/incele/${d.case}/${s.id}" aria-label="Adım ${s.id} ${STATE[s.review.state]}">${s.id}${ICON[s.review.state]}</button>`).join("")}
  <button class="wide ${d.quiz.every((q) => q.review.state === "onay") ? "onay" : ""}${cur.startsWith("q") ? " cur" : ""}" data-h="#/m/soru/${d.case}/0">Sorular</button>
  <button class="wide ${d.status === "yayında" ? "onay" : ""}${cur === "y" ? " cur" : ""}" data-h="#/m/yayin/${d.case}">Yayın</button></div>`;
const bindStrip = () => document.querySelectorAll(".strip [data-h]").forEach((b) => (b.onclick = () => go(b.dataset.h)));
const who = () => { const u = store.get("muhendis"); return `${u.ad} (${u.unvan})`; };
const nextPending = (d, kind, from) => {
  const list = kind === "s" ? d.steps.map((s) => [s.id, s.review.state]) : d.quiz.map((q) => [q.i, q.review.state]);
  return (list.find(([k, st]) => k > from && st === "bekliyor") || list.find(([, st]) => st === "bekliyor") || [null])[0];
};

async function mStep(cs, id, q) {
  if (!need("m")) return;
  const d = await api(`/api/egitim/${cs}`), s = d.steps.find((x) => x.id === +id);
  const src = new URLSearchParams(q).get("v") !== "egitim";
  const nextT = d.steps.find((x) => x.id === s.id + 1)?.t ?? d.duration;
  const [decHtml, bindDec] = decision(s, d.status === "yayında", async (state, not) => {
    const nd = await api(`/api/egitim/${cs}/adim`, { id: s.id, state, not, kim: who() });
    const n = nextPending(nd, "s", s.id);
    go(n ? `#/m/incele/${cs}/${n}` : nd.quiz.some((x) => x.review.state === "bekliyor") ? `#/m/soru/${cs}/${nextPending(nd, "q", -1)}` : `#/m/yayin/${cs}`);
  });
  page({
    crumb: `${esc(d.task)} · <b>Adım ${s.id} / ${d.steps.length}</b>`, role: "m",
    main: `${mStrip(d, `s${s.id}`)}
      <div class="row" style="flex:0"><a class="btn ${src ? "primary" : ""}" href="#/m/incele/${cs}/${s.id}">Ustanın videosu (${s.src_start}–${s.src_end})</a>
        <a class="btn ${src ? "" : "primary"}" href="#/m/incele/${cs}/${s.id}?v=egitim">Eğitim videosunda bu adım</a></div>
      <div class="media"><video id="v" src="/media/${cs}/${src ? "kaynak.mp4" : `video.mp4?v=${d.video_v}`}" controls playsinline muted autoplay></video></div>
      ${s.claims.length ? `<div class="card src"><div class="label">Kaynak · her bilgi nereden geliyor</div><ul class="clean claims">${s.claims.map(claim).join("")}</ul>` :
      `<div class="card src"><div class="label">Kaynak · usta ne dedi</div><p>${esc(s.usta_notu) || `<span class="muted">Usta bu adımda konuşmuyor; adım görüntüden çıkarıldı.</span>`}</p>`}
        ${!s.claims.length && (s.critical_points.length || s.safety.length) ? `<ul class="clean">${[...s.safety.map((x) => `<li><b>Güvenlik:</b> ${esc(x)}</li>`), ...s.critical_points.map((x) => `<li>${esc(x)}</li>`)].join("")}</ul>` : ""}</div>`,
    side: `${s.flags.map((f) => `<div class="flag">${WARN}<div><b>Buna özellikle bakın</b><p>${esc(f)}</p></div></div>`).join("")}
      <div class="card stack"><div class="label">Eğitimde böyle görünecek</div><h1>${esc(s.headline)}</h1>${caution(s)}${tools(s)}
        <div><div class="label">Seslendirme</div><p>${esc(s.speech)}</p></div>${doneList(s)}</div>${decHtml}`,
  });
  bindStrip(); bindDec();
  if (s.job) waitJob(cs, (x) => x.steps.find((y) => y.id === s.id).job);
  const v = document.getElementById("v"), [a, b] = src ? [sec(s.src_start), sec(s.src_end)] : [s.t, nextT];
  v.onloadedmetadata = () => (v.currentTime = a);
  v.ontimeupdate = () => { if (v.currentTime >= b || v.currentTime < a - 1) v.currentTime = a; }; // yalnız bu adımın aralığı döner
}

async function mQuestion(cs, i) {
  if (!need("m")) return;
  const d = await api(`/api/egitim/${cs}`), q = d.quiz[+i], s = d.steps.find((x) => x.id === q.step_id);
  const [decHtml, bindDec] = decision(q, d.status === "yayında", async (state, not) => {
    const nd = await api(`/api/egitim/${cs}/soru`, { id: q.i, state, not, kim: who() });
    const n = nextPending(nd, "q", q.i);
    go(n !== null ? `#/m/soru/${cs}/${n}` : `#/m/yayin/${cs}`);
  });
  page({
    crumb: `${esc(d.task)} · <b>Soru ${q.i + 1} / ${d.quiz.length}</b>`, role: "m",
    main: `${mStrip(d, `q${q.i}`)}
      <div class="strip">${d.quiz.map((x) => `<button class="${x.review.state}${x.i === q.i ? " cur" : ""}" data-h="#/m/soru/${cs}/${x.i}">S${x.i + 1}${ICON[x.review.state]}</button>`).join("")}</div>
      <div class="card stack main scroll" style="flex:1"><div class="label">Soru ${q.i + 1} · Adım ${q.step_id}${q.source === "safety" ? " · Güvenlik" : ""}</div>
        <h1>${esc(q.question)}</h1>
        ${q.options.map((o, k) => `<div class="btn opt ${k === q.answer ? "right" : ""}" style="cursor:default"><span class="k">${"ABCD"[k]}</span>${esc(o)}${k === q.answer ? " · doğru cevap" : ""}</div>`).join("")}
        <div><div class="label">Açıklama · tekniker cevaptan sonra görür</div><p>${esc(q.explanation)}</p></div></div>`,
    side: `<div class="card stack"><div class="label">Kaynak: adım ${s.id}</div><img src="${s.keyframe}" alt="" style="width:100%;border-radius:.6rem">
        <b>${esc(s.headline)}</b><p class="muted">${esc(s.usta_notu)}</p></div>${decHtml}`,
  });
  bindStrip(); bindDec();
  if (q.job) waitJob(cs, (x) => x.quiz[q.i].job);
}

async function mPublish(cs) {
  if (!need("m")) return;
  const d = await api(`/api/egitim/${cs}`), c = counts(d), live = d.status === "yayında";
  const blockers = [...d.steps.filter((s) => s.review.state !== "onay").map((s) => `Adım ${s.id}: ${STATE[s.review.state]}`),
    ...d.quiz.filter((q) => q.review.state !== "onay").map((q) => `Soru ${q.i + 1}: ${STATE[q.review.state]}`)];
  const wrongBy = {};
  d.results.forEach((r) => r.yanlis_adimlar.forEach((id) => (wrongBy[id] = (wrongBy[id] || 0) + 1)));
  const hard = Object.entries(wrongBy).sort((a, b) => b[1] - a[1]).slice(0, 3);
  page({
    crumb: `${esc(d.task)} · <b>${live ? "Yayında" : "Yayın"}</b>`, role: "m", mainClass: "scroll",
    main: `${mStrip(d, "y")}
      ${live ? `<div class="card"><div class="label">Tekniker sonuçları</div>
          ${d.results.length ? `<table><tr><th>Ad</th><th>Sicil</th><th>Puan</th><th>Durum</th><th>Yanlış adımlar</th><th>Tarih</th></tr>
            ${d.results.slice().reverse().map((r) => `<tr><td>${esc(r.ad)}</td><td>${esc(r.sicil)}</td><td>${r.dogru}/${r.toplam}</td>
              <td class="${r.gecti ? "ok-t" : "bad-t"}">${r.gecti ? "Geçti" : "Kaldı"}</td><td>${r.yanlis_adimlar.join(", ") || "–"}</td><td>${esc(r.tarih)}</td></tr>`).join("")}</table>`
            : `<p class="muted">Henüz çözen tekniker yok.</p>`}</div>
        ${hard.length ? `<div class="card"><div class="label">En çok yanlış yapılan adımlar</div><ul class="clean">${hard.map(([id, n]) =>
          `<li><b>Adım ${id}</b> · ${esc(d.steps.find((s) => s.id === +id).headline)} · ${n} kez</li>`).join("")}</ul>
          <p class="muted">Bu adımlar sahada da hataya açık olabilir; ustayla konuşup videoyu yeniden çektirmeyi düşünün.</p></div>` : ""}`
      : `<div class="card"><div class="label">Kontrol listesi</div>
          <p>${CHECK(18, c.s === d.steps.length ? "#2E7D4F" : "#DDD7CB")} Adımlar: <b>${c.s} / ${d.steps.length}</b> onaylı</p>
          <p>${CHECK(18, c.q === d.quiz.length ? "#2E7D4F" : "#DDD7CB")} Sorular: <b>${c.q} / ${d.quiz.length}</b> onaylı</p>
          ${blockers.length ? `<div class="label" style="margin-top:.8rem">Yayından önce</div><ul class="clean">${blockers.map((b) => `<li>${esc(b)}</li>`).join("")}</ul>` : `<p class="ok-t">Tümü onaylı, yayına hazır.</p>`}</div>`}
      <div class="card"><div class="label">Kayıt</div><ul class="clean">${d.log.slice().reverse().map((l) => `<li class="muted">${esc(l)}</li>`).join("") || `<li class="muted">Henüz işlem yok.</li>`}</ul></div>`,
    side: live ? `<div class="card stack"><span class="badge yayında">Yayında</span><p>Onaylayan <b>${esc(d.approved_by)}</b><br><span class="muted">${esc(d.approved_at)}</span></p>
        <p class="muted">Teknikerler “Eğitimlerim” ekranında görüyor.</p></div>
        <button class="btn bad" id="unpub">Yayından kaldır</button><div class="err" id="err"></div>`
      : `<form class="card stack" id="f"><div class="label">Yayınla</div>
        <label>Onaylayan<input type="text" name="kim" value="${esc(who())}" required></label>
        <label style="flex-direction:row;align-items:flex-start;gap:.6rem;font-weight:600"><input type="checkbox" required style="width:1.4rem;height:1.4rem;flex-shrink:0">
          İçeriği kontrol ettim; adımlar, uyarılar ve sorular doğru ve güvenli.</label>
        <button class="btn ok big" ${blockers.length ? "disabled" : ""}>Yayınla</button>
        ${blockers.length ? `<p class="muted">${blockers.length} madde onay bekliyor.</p>` : ""}<div class="err" id="err"></div></form>`,
  });
  bindStrip();
  const err = document.getElementById("err");
  const f = document.getElementById("f");
  if (f) f.onsubmit = (e) => { e.preventDefault(); api(`/api/egitim/${cs}/yayinla`, { kim: new FormData(f).get("kim") }).then(() => mPublish(cs)).catch((x) => (err.textContent = x.message + (x.data?.blockers ? ": " + x.data.blockers.join(", ") : ""))); };
  const u = document.getElementById("unpub");
  if (u) u.onclick = () => confirm("Eğitim teknikerlerden kaldırılacak ve yeniden incelemeye açılacak. Emin misiniz?") &&
    api(`/api/egitim/${cs}/geri_al`, { kim: who() }).then(() => mPublish(cs)).catch((x) => (err.textContent = x.message));
}

/* ---------------- yönlendirme ---------------- */
async function route() {
  const [path, q = ""] = location.hash.slice(1).split("?");
  const p = path.split("/").filter(Boolean);
  try {
    if (!p.length) return home();
    if (p[1] === "giris") return login(p[0]);
    if (p[0] === "t") return !p[1] ? tList() : p[1] === "izle" ? tWatch(p[2], q) : p[1] === "quiz" ? tQuiz(p[2]) : tResult(p[2]);
    if (p[0] === "m") return !p[1] ? mList() : p[1] === "incele" ? mStep(p[2], p[3], q) : p[1] === "soru" ? mQuestion(p[2], p[3]) : mPublish(p[2]);
    home();
  } catch (e) {
    $app.innerHTML = `<div class="card err" style="margin:2rem">Bir sorun oldu: ${esc(e.message)}</div>`;
  }
}
window.onhashchange = route;
route();
