"""steps.json -> seslendirme metni (LLM) -> yazım düzeltme -> TTS -> kelime zamanları (Deepgram) -> narration.json

Kullanım: python narration.py ../data/ram
         python narration.py ../data/cnc en   # i18n/en.json'daki çeviriyi seslendirir -> narration_en.json, audio_en/
Ses dosyaları video/public/<vaka>/audio/ altına yazılır. Sahne süresini seslendirmenin süresi belirler.
"""
import json, sys, urllib.request, wave
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
import eachlabs
from proofread import proofread

VIDEO_PUBLIC = Path(__file__).resolve().parent.parent / "video" / "public"
VOICE = {"voice_name": "Charon", "language_code": "tr-TR",
         "prompt": "Deneyimli, sakin ve sıcak bir usta gibi; yeni başlayan birine yanında durup anlatıyormuş gibi, orta hızda konuş."}
VOICES = {"tr": VOICE,
          "en": {"voice_name": "Charon", "language_code": "en-US",
                 "prompt": "Speak like an experienced, calm and warm master technician standing next to a beginner; medium pace."},
          "ar": {"voice_name": "Charon", "language_code": "ar-EG",
                 "prompt": "تحدث بالعربية الفصحى كخبير متمرس هادئ ودود يقف بجانب متدرب جديد، بسرعة متوسطة."}}

PROMPT = """Bir fabrikada yeni başlayan bir teknisyen için kısa bir eğitim videosunun seslendirme metnini yazıyorsun.
Konuşan, bu işi yıllardır yapan sakin ve yardımsever bir usta. Onaylı adım listesini kullan.

Her adım için üç alan yaz:
- "speech": Ustanın o adımda söyleyeceği 1-3 kısa cümle. Konuşma dili, "siz" hitabı, sıcak ama ciddi.
  Eylemi mutlaka söyle. Güvenlik uyarılarının hepsini anlamını değiştirmeden söyle. Kritik noktalardan en önemlilerini söyle.
  Usta notundaki pratik ipucunu koru. Listede olmayan bilgi, rakam ya da alet ekleme. Toplam en fazla 40 kelime.
- "headline": Ekranda duracak talimat; en fazla 6 kelime, emir kipi. Örnek: "Alt kapak vidalarını gevşetin".
- "caution": Ekranda duracak tek uyarı; adımın en önemli güvenlik uyarısı ya da kritik noktası, en fazla 9 kelime.
  Uyarı gerekmeyen adımda null.
- "caution_level": güvenlik uyarısıysa "safety", kritik noktaysa "critical", yoksa null.

Ayrıca:
- "intro": Videonun başında ustanın söyleyeceği 1-2 cümle (ne yapacağımızı ve ne kadar süreceğini değil, neyi öğreneceğimizi söyle).
- "outro": Sonda 1-2 cümle; işlemin bittiğini ve emin olunmayan durumda ustaya ya da sorumluya sorulması gerektiğini söyle.

Çıktı yalnızca: {"intro": str, "outro": str, "steps": [{"id": int, "speech": str, "headline": str, "caution": str|null, "caution_level": "safety"|"critical"|null}]}"""


def align(text, heard):
    """Altyazıda kendi metnimiz görünsün ("64 GB"), zamanlar Deepgram'dan gelsin ("altmış dört GB").
    Eşleşen kelimeler zamanını alır; eşleşmeyen aralıktakiler o aralığın süresini paylaşır."""
    import difflib, re
    norm = lambda w: re.sub(r"[^\wçğıöşü]", "", w.lower())
    mine = text.split()
    sm = difflib.SequenceMatcher(None, [norm(w) for w in mine], [norm(h["w"]) for h in heard], autojunk=False)
    out = []
    for tag, i1, i2, j1, j2 in sm.get_opcodes():
        if i1 == i2:
            continue  # duyulan ama metinde olmayan kelime
        if j1 == j2:  # metinde var, duyulmamış: önceki kelimenin sonuna sıkıştır
            t = out[-1]["e"] if out else (heard[0]["s"] if heard else 0)
            out += [{"w": w, "s": t, "e": t} for w in mine[i1:i2]]
            continue
        s, e, n = heard[j1]["s"], heard[j2 - 1]["e"], i2 - i1
        out += [{"w": w, "s": round(s + (e - s) * k / n, 2), "e": round(s + (e - s) * (k + 1) / n, 2)} for k, w in enumerate(mine[i1:i2])]
    return out


def tts_and_time(seg, out_dir, lang="tr"):
    """Bir metni seslendirir, sesi indirir, Deepgram ile kelime zamanlarını çıkarır."""
    p = eachlabs.predict("gemini-3-8-flash-text-to-speech", {"text": seg["speech"], **VOICES[lang]})
    url = p["output"] if isinstance(p["output"], str) else p["output"]["url"]
    dst = out_dir / f"{seg.get('file', seg['key'])}.wav"  # düzeltilen adım yeni dosya adı alır (revise.py)
    urllib.request.urlretrieve(url, dst)
    with wave.open(str(dst)) as w:
        duration = w.getnframes() / w.getframerate()
    stt = eachlabs.predict("deepgram-nova-3-speech-to-text", {"media_url": url, "language_code": lang, "diarize": False})
    words = stt["output"]["results"]["channels"][0]["alternatives"][0]["words"]
    seg.update(duration=round(duration, 2), cost=round(p["metrics"]["cost"] + stt["metrics"]["cost"], 4),
               heard=[{"w": w.get("punctuated_word", w["word"]), "s": round(w["start"], 2), "e": round(w["end"], 2)} for w in words])
    seg["words"] = align(seg["speech"], seg["heard"])
    return seg


def main(root, lang="tr"):
    root = Path(root).resolve()
    doc = json.loads((root / "steps.json").read_text(encoding="utf-8"))
    script = root / "script.json"  # elle (ya da Claude ile) yazılmış metin varsa LLM ve yazım düzeltme atlanır
    suffix = "" if lang == "tr" else f"_{lang}"
    if lang != "tr":  # çeviri elle yazılır ve mühendis onayına girer
        n, flags = json.loads((root / "i18n" / f"{lang}.json").read_text(encoding="utf-8"))["script"], []
    elif script.exists():
        n, flags = json.loads(script.read_text(encoding="utf-8")), []
    else:
        steps = [{k: s[k] for k in ("id", "action", "critical_points", "safety", "usta_notu")} for s in doc["steps"]]
        text, _ = eachlabs.chat("google/gemini-3.6-flash", [
            {"role": "system", "content": PROMPT},
            {"role": "user", "content": json.dumps({"task": doc["task"], "machine": doc["machine"], "steps": steps}, ensure_ascii=False)}],
            response_format={"type": "json_object"})
        n = json.loads(text.strip().removeprefix("```json").removesuffix("```"))
        # yazım düzeltmesi: tüm ekran ve ses metinleri tek çağrıda
        slots = [(n, "intro"), (n, "outro")] + [(s, k) for s in n["steps"] for k in ("speech", "headline", "caution") if s.get(k)]
        fixed, flags = proofread([o[k] for o, k in slots])
        for (o, k), v in zip(slots, fixed):
            o[k] = v
    assert [s["id"] for s in n["steps"]] == [s["id"] for s in doc["steps"]], "seslendirme adımları adım listesiyle eşleşmiyor"
    for s in n["steps"]:
        assert len(s["headline"].split()) <= 8, f"adım {s['id']}: başlık uzun"

    out_dir = VIDEO_PUBLIC / root.name / f"audio{suffix}"
    out_dir.mkdir(parents=True, exist_ok=True)
    segs = [{"key": "intro", "speech": n["intro"]}] + \
           [{"key": f"step_{s['id']:02d}", "id": s["id"], **s} for s in n["steps"]] + [{"key": "outro", "speech": n["outro"]}]
    with ThreadPoolExecutor(6) as ex:
        segs = list(ex.map(lambda s: tts_and_time(s, out_dir, lang), segs))
    for s in segs:
        assert s["duration"] > 0.5 and s["words"], f"{s['key']}: ses ya da kelime zamanı boş"

    # Seslendirme metni de onaylı adımlardan türetildi; mühendis onayına dahildir.
    out = {"status": "taslak", "approved_by": None, "lang": lang, "voice": VOICES[lang], "review_flags": flags, "segments": segs}
    (root / f"narration{suffix}.json").write_text(json.dumps(out, ensure_ascii=False, indent=1), encoding="utf-8")
    total = sum(s["duration"] for s in segs)
    print(f"{len(segs)} parça, {total:.0f} sn ses, maliyet ${sum(s['cost'] for s in segs):.3f}")
    for s in segs:
        print(f"{s['key']:8} {s['duration']:5.1f}s | {s.get('headline', '')} | {s.get('caution')} | {s['speech']}")


if __name__ == "__main__":
    main(*sys.argv[1:])
