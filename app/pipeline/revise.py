"""Mühendisin düzeltme notu -> tek adımın ya da tek sorunun yeni hali. Sunucu (web/server.py) çağırır.

İki aşamalı: hazırlık (LLM, ses, render) hiçbir dosyayı değiştirmez; dönen commit() hepsini birlikte yazar.
Böylece yarıda kalan bir iş metinle videoyu birbirinden ayırmaz.
Kontrol: python revise.py   (API'siz, kredi harcamaz)
"""
import json, os, shutil, subprocess, tempfile, time
from pathlib import Path
import eachlabs
from build_scene import LIBRARY, VIDEO_PUBLIC, scene_plan
from extract_steps import TOOLS
from jira_export import ffmpeg_bin, write_csv, write_md
from narration import tts_and_time
from proofread import proofread

VIDEO = VIDEO_PUBLIC.parent
STEP_KEYS = ["action", "critical_points", "safety", "tools"]  # steps.json; usta_notu kaynaktır, değişmez
NARR_KEYS = ["speech", "headline", "caution", "caution_level"]  # narration.json
QUIZ_KEYS = ["question", "options", "answer", "explanation"]
LISTS = {"critical_points", "safety", "tools", "options"}

COMMON = """Sana bir fabrika eğitiminin {what} ve onay mühendisinin düzeltme notu veriliyor. Notu uygula.
- Yalnızca notun gerektirdiği alanları değiştir; notta istenmeyen hiçbir bilgiyi değiştirme, ekleme ya da silme.
- Notla çelişmeyen mevcut uyarıları ve gerekçelerini aynen koru; yeni bilgi eskisinin yerine değil yanına gelir.
- Değişen bilgi birden çok alanda geçiyorsa hepsini tutarlı yap.
- Not belirsizse ya da bu alanlarla yapılamıyorsa (ör. çizim, video aralığı, adım ekleme ya da silme) hiçbir şey değiştirme,
  "soru" alanına mühendise sorulacak ya da söylenecek tek bir cümle yaz.
- Metinler Türkçe, kısa ve sade. Liste alanlarını değiştirirsen listenin tamamını ver.
{rules}
Çıktı yalnızca: {{"soru": str|null, "degisen": {{değişen alanlar ve yeni değerleri}}}}"""
STEP_RULES = f"""- Alanlar: action, critical_points [str], safety [str], tools (yalnızca: {TOOLS}),
  speech (ustanın sesi, "siz" hitabı, en fazla 45 kelime), headline (en fazla 6 kelime, emir kipi),
  caution (ekrandaki tek uyarı, en fazla 9 kelime ya da null), caution_level ("safety"|"critical"|null)."""
QUIZ_RULES = """- Alanlar: question, options (4 farklı şık), answer (doğru şıkkın 0-3 sırası), explanation (şık harfi kullanma).
- Soru, verilen adımdaki bilgiyle çelişmesin."""


class Clarify(Exception):
    """Not uygulanamadı; mesaj mühendise gösterilir."""


def read(p):
    return json.loads(p.read_text(encoding="utf-8"))


def write(p, d, indent):
    p.write_text(json.dumps(d, ensure_ascii=False, indent=indent), encoding="utf-8")


def check(new, keys):
    """Modelin döndürdüğü tam nesneyi denetler."""
    for k in keys:
        v = new[k]
        if k in LISTS:
            assert isinstance(v, list) and all(isinstance(x, str) and x.strip() for x in v), f"{k} metin listesi değil"
        elif k == "answer":
            assert type(v) is int and v in range(4), "geçersiz doğru cevap"
        elif k not in ("caution", "caution_level"):
            assert isinstance(v, str) and v.strip(), f"{k} boş"
    if "options" in keys:
        assert len(new["options"]) == 4 and len(set(new["options"])) == 4, "4 farklı şık yok"
    else:
        assert set(new["tools"]) <= set(TOOLS), f"bilinmeyen alet: {new['tools']}"
        assert len(new["headline"].split()) <= 8, "başlık uzun"
        assert len(new["speech"].split()) <= 60, "seslendirme uzun"
        assert new["caution_level"] in (("safety", "critical") if new["caution"] else (None,)), "uyarı ve türü uyuşmuyor"
        assert new["caution"] is None or isinstance(new["caution"], str), "uyarı metin değil"


def ask(what, rules, old, context, note):
    """old: değişebilecek alanlar. Yeni tam nesneyi ve [{alan, eski, yeni}] listesini döndürür."""
    msgs = [{"role": "system", "content": COMMON.format(what=what, rules=rules)},
            {"role": "user", "content": json.dumps({"mevcut": old, "baglam": context, "not": note}, ensure_ascii=False)}]
    for attempt in range(2):
        text, _ = eachlabs.chat("google/gemini-3.6-flash", msgs, response_format={"type": "json_object"})
        try:
            r = json.loads(text.strip().removeprefix("```json").removesuffix("```"))
            if r.get("soru"):
                raise Clarify(r["soru"])
            changed = r["degisen"]
            assert set(changed) <= set(old), f"izin verilmeyen alan: {set(changed) - set(old)}"
            new = {**old, **changed}
            check(new, list(old))
            break
        except (AssertionError, KeyError, TypeError, ValueError) as e:
            err = e
            msgs += [{"role": "assistant", "content": text}, {"role": "user", "content": f"Hata: {e}. Düzeltip JSON'u yeniden ver."}]
    else:
        raise RuntimeError(f"Model iki denemede de kurallara uymadı: {err}")
    # yazım düzeltmesi yalnız değişen metinlerde
    slots = []
    for k in old:
        if new[k] == old[k] or k in ("tools", "answer", "caution_level"):
            continue
        if isinstance(new[k], list):
            new[k] = list(new[k])
            slots += [(new[k], i) for i, x in enumerate(new[k]) if x not in old[k]]
        elif new[k]:
            slots.append((new, k))
    if slots:
        for (o, k), v in zip(slots, proofread([o[k] for o, k in slots])[0]):
            o[k] = v
        check(new, list(old))
    diff = [{"alan": k, "eski": old[k], "yeni": new[k]} for k in old if new[k] != old[k]]
    if not diff:
        raise Clarify("Nottan bir değişiklik çıkarılamadı. Neyin yerine ne yazılacağını belirtir misiniz?")
    return new, diff


def segments(old, new):
    """Yeni videonun parçaları: (değişti mi, kaynak planda ilk kare, kare sayısı). Komşu aynı tür parçalar birleşir."""
    def view(plan, s):  # sahnenin ekranda görünen her şeyi; başlık kartı toplam dakikayı da yazar
        shared = {k: v for k, v in plan.items() if k not in ("scenes", "total_frames")}
        return shared, s, round(plan["total_frames"] / plan["fps"] / 60) if s["type"] == "title" else None
    out, a, b = [], 0, 0
    for o, n in zip(old["scenes"], new["scenes"], strict=True):
        dirty = view(old, o) != view(new, n)
        start = b if dirty else a
        if out and out[-1][0] == dirty:
            out[-1][2] += n["frames"]
        else:
            out.append([dirty, start, n["frames"]])
        a, b = a + o["frames"], b + n["frames"]
    return out


def render(old_plan, new_plan, old_mp4, tmp):
    """Yalnız değişen sahneleri Remotion ile çizer, kalanını eski videodan alır."""
    # shortcut: her düzeltme videoyu bir kez daha sıkıştırır; kalite düşerse KURULUM.md'deki tam render'ı çalıştır.
    npx, fps, plan_file = shutil.which("npx"), new_plan["fps"], tmp / "plan.json"
    if not npx or not (VIDEO / "node_modules").exists():
        raise RuntimeError("Video için Node.js ve app/video içinde 'npm install' gerekli")
    write(plan_file, new_plan, 1)
    inputs, filters, labels = ["-i", str(old_mp4)], [], ""
    for i, (dirty, start, n) in enumerate(segments(old_plan, new_plan)):
        src, first = 0, start
        if dirty:
            part = tmp / f"part_{i}.mp4"
            run([npx, "remotion", "render", "src/index.ts", "Egitim", str(part), f"--props={plan_file}",
                 f"--frames={start}-{start + n - 1}", "--concurrency=8", "--scale=1.5"])
            inputs += ["-i", str(part)]
            src, first = len(inputs) // 2 - 1, 0
        filters.append(f"[{src}:v]trim=start_frame={first}:end_frame={first + n},setpts=PTS-STARTPTS[v{i}];"
                       f"[{src}:a]atrim={first / fps}:{(first + n) / fps},asetpts=PTS-STARTPTS,apad=whole_dur={n / fps}[a{i}]")
        labels += f"[v{i}][a{i}]"
    out = tmp / "out.mp4"
    run([ffmpeg_bin(), "-v", "error", "-y", *inputs, "-filter_complex",
         ";".join(filters) + f";{labels}concat=n={len(filters)}:v=1:a=1[v][a]", "-map", "[v]", "-map", "[a]", "-r", str(fps),
         "-c:v", "libx264", "-crf", "16", "-preset", "veryfast", "-pix_fmt", "yuvj420p", "-c:a", "aac", "-b:a", "256k",
         "-movflags", "+faststart", str(out)])
    probe = str(Path(ffmpeg_bin()).with_name("ffprobe.exe" if os.name == "nt" else "ffprobe"))
    got = run([probe, "-v", "error", "-select_streams", "v", "-show_entries", "stream=nb_frames", "-of", "csv=p=0", str(out)])
    assert int(got.strip().strip(",")) == new_plan["total_frames"], f"video {got.strip()} kare, plan {new_plan['total_frames']}"
    return out


def run(cmd):
    r = subprocess.run(cmd, cwd=VIDEO, capture_output=True, text=True, encoding="utf-8", errors="replace")
    if r.returncode:
        raise RuntimeError(f"{Path(cmd[0]).stem} hata verdi: {(r.stderr or r.stdout)[-400:]}")
    return r.stdout


def replace(src, dst):
    """Windows'ta sunucu dosyayı o an okuyorsa değiştirme reddedilir; kısa süre tekrar dene."""
    for attempt in range(50):
        try:
            return os.replace(src, dst)
        except PermissionError:
            time.sleep(0.1)
    os.replace(src, dst)


def revise_step(root, step_id, note):
    root = Path(root).resolve()
    case, scene_file = root.name, VIDEO_PUBLIC / root.name / "scene_tr.json"
    mp4 = VIDEO / "out" / f"{case}_tr.mp4"
    doc, narr, anim = read(root / "steps.json"), read(root / "narration.json"), read(root / "anim.json")
    step = next(s for s in doc["steps"] if s["id"] == step_id)
    seg = next(s for s in narr["segments"] if s["key"] == f"step_{step_id:02d}")
    old = {**{k: step[k] for k in STEP_KEYS}, **{k: seg[k] for k in NARR_KEYS}}
    context = {"egitim": doc["task"], "makine": doc["machine"], "adim": step_id, "usta_notu": step["usta_notu"],
               "diger_adimlar": [f"{s['id']}. {s['action']}" for s in doc["steps"] if s["id"] != step_id]}
    new, diff = ask("bir adımı", STEP_RULES, old, context, note)
    step.update({k: new[k] for k in STEP_KEYS})
    seg.update({k: new[k] for k in NARR_KEYS})
    audio_dir = VIDEO_PUBLIC / case / "audio"
    old_wav, new_wav = audio_dir / f"{seg.get('file', seg['key'])}.wav", None
    out = None
    try:
        if new["speech"] != old["speech"]:
            seg["file"] = f"{seg['key']}_{int(time.time())}"
            new_wav = audio_dir / f"{seg['file']}.wav"
            tts_and_time(seg, audio_dir)
            assert seg["duration"] > 0.5 and seg["words"], "ses ya da kelime zamanı boş"
        device = read(LIBRARY / anim["device_file"])
        old_plan = read(scene_file)
        plan = scene_plan(doc, "tr", case, {a["id"]: a for a in anim["steps"]}, device, narr)
        if plan != old_plan:
            # commit aynı diskte olsun diye geçici dosya out/ altına taşınır
            with tempfile.TemporaryDirectory() as t:
                out = mp4.with_name(f"{case}_yeni.mp4")
                shutil.move(render(old_plan, plan, mp4, Path(t)), out)
    except BaseException:
        if new_wav:
            new_wav.unlink(missing_ok=True)
        raise

    def commit():
        if out:
            replace(out, mp4)  # tek başarısız olabilecek adım; önce o
        write(scene_file, plan, 1)
        write(root / "narration.json", narr, 1)
        write(root / "steps.json", doc, 2)
        for s in doc["steps"]:
            s["keyframe_file"] = f"keyframes/step_{s['id']:02d}.jpg"
        write_csv(doc, root / "jira_import.csv")
        write_md(doc, root / "adimlar.md")
        if new_wav:
            old_wav.unlink(missing_ok=True)
    return diff, commit


def revise_question(root, i, note):
    root = Path(root)
    quiz, doc = read(root / "quiz.json"), read(root / "steps.json")
    q = quiz["questions"][i]
    step = next(s for s in doc["steps"] if s["id"] == q["step_id"])
    context = {"adim": {k: step[k] for k in ("id", "action", "critical_points", "safety", "usta_notu")},
               "adim_sirasi": [f"{s['id']}. {s['action']}" for s in doc["steps"]]}
    new, diff = ask("bir quiz sorusu", QUIZ_RULES, {k: q[k] for k in QUIZ_KEYS}, context, note)
    q.update(new)
    return diff, lambda: write(root / "quiz.json", quiz, 2)


if __name__ == "__main__":
    def plan(*scenes, **kw):
        return {"fps": 30, "ui": {}, "total_frames": sum(s["frames"] for s in scenes), "scenes": list(scenes), **kw}
    S = lambda t, n, h="": {"type": t, "frames": n, "h": h}
    a = plan(S("title", 300), S("step", 300, "x"), S("step", 300, "y"), S("summary", 300))
    b = plan(S("title", 300), S("step", 360, "x2"), S("step", 300, "y"), S("summary", 300))
    assert segments(a, a) == [[False, 0, 1200]]
    assert segments(a, b) == [[False, 0, 300], [True, 300, 360], [False, 600, 600]]
    assert segments(a, plan(*a["scenes"], device=1)) == [[True, 0, 1200]]
    ok = dict(action="a", critical_points=[], safety=["s"], tools=["cimbiz"], speech="s", headline="h", caution="c", caution_level="safety")
    check(ok, list(ok))
    for bad in ({"tools": ["balyoz"]}, {"caution": None}, {"safety": "metin"}, {"headline": "a b c d e f g h i"}, {"action": ""}):
        try:
            check({**ok, **bad}, list(ok))
        except AssertionError:
            continue
        raise SystemExit(f"yakalanmadı: {bad}")
    print("tamam")
