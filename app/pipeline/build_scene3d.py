"""steps.json + narration.json -> 3B eğitim videosunun sahne planı (video/public/<vaka>/scene_3d.json).

Kullanım: python build_scene3d.py ../data/ram_claude ram
         python build_scene3d.py ../data/cnc cnc cnc   # üçüncü argüman 3B model; cnc'de ustanın videosu başa tam ekran konur
         python build_scene3d.py ../data/cnc cnc cnc en  # dördüncü argüman dil: i18n/en.json + narration_en.json -> scene_3d_en.json
İkinci argüman ustanın kaynak videosunun bulunduğu public klasörü (resim içinde resim için).
"""
import json, sys
from pathlib import Path

VIDEO_PUBLIC = Path(__file__).resolve().parent.parent / "video" / "public"
FPS, LEAD, TAIL = 30, 0.5, 1.8  # TAIL: ses bittikten sonra "bitti sayılır" listesinin okunması için


def sec(mmss):
    m, s = mmss.split(":")
    return int(m) * 60 + int(s)


def main(root, clip_case, model="laptop", lang="tr"):
    root = Path(root).resolve()
    case = root.name
    suffix = "" if lang == "tr" else f"_{lang}"
    doc = json.loads((root / "steps.json").read_text(encoding="utf-8"))
    tr = json.loads((root / "i18n" / f"{lang}.json").read_text(encoding="utf-8")) if lang != "tr" else None
    if tr:  # ekrandaki her metin çeviriden; kaynak türü ve zaman damgası Türkçe asıldan
        doc.update(task=tr["task"], machine=tr["machine"])
        for s in doc["steps"]:
            x = tr["steps"][str(s["id"])]
            assert len(x["claims"]) == len(s["claims"]), f"adım {s['id']}: çeviride kaynak sayısı farklı"
            s.update(claims=[dict(c, text=t) for c, t in zip(s["claims"], x["claims"])], done=x["done"], if_wrong=x["if_wrong"])
    seg = {s["key"]: s for s in json.loads((root / f"narration{suffix}.json").read_text(encoding="utf-8"))["segments"]}
    def fit(s):  # Deepgram bazı dillerde (Arapça) sesten uzun zaman veriyor; altyazı sesin gerisinde kalmasın
        k = min(1, s["duration"] * 0.98 / max(w["e"] for w in s["words"]))
        return [dict(w, s=round(w["s"] * k, 2), e=round(w["e"] * k, 2)) for w in s["words"]]
    audio = lambda k, floor: {"audio": f"{case}/audio{suffix}/{k}.wav", "words": fit(seg[k]),
                              "frames": int(max(seg[k]["duration"] + LEAD + TAIL, floor) * FPS)}
    scenes = []
    seamless = bool(doc.get("clip_steps"))  # ustanın anlattığı adımlar videoda kalır, 3B onun bittiği yerden devam eder
    if seamless:
        raw = json.loads((root / "transcript_raw.json").read_text(encoding="utf-8"))
        c0, dur = doc["clip_start"], raw["metadata"]["duration"]
        words = [{"w": w.get("punctuated_word", w["word"]), "s": round(w["start"] - c0, 2), "e": round(w["end"] - c0, 2)}
                 for w in raw["results"]["channels"][0]["alternatives"][0]["words"] if w["start"] >= c0]
        chapters = [{"id": s["id"], "from": round(s["clip_from"] - c0, 2), "headline": seg[f"step_{s['id']:02d}"]["headline"],
                     "caution": seg[f"step_{s['id']:02d}"]["caution"], "caution_level": seg[f"step_{s['id']:02d}"]["caution_level"]}
                    for s in doc["steps"] if s["id"] in doc["clip_steps"]]
        scenes.append({"type": "clip", "seamless": True, "clip": f"{clip_case}/video_720p.mp4", "clip_start": c0, "clip_end": dur,
                       "dark_from": 999, "words": words, "chapters": chapters, "task": doc["task"], "machine": doc["machine"],
                       "audio": None, "frames": int((dur - c0) * FPS)})
    elif model == "cnc":  # ustanın kendi videosu, kendi sesi ve sözleriyle; karanlık kısımdan sonra 3B'ye geçilir
        raw = json.loads((root / "transcript_raw.json").read_text(encoding="utf-8"))
        words = [{"w": w.get("punctuated_word", w["word"]), "s": round(w["start"], 2), "e": round(w["end"], 2)}
                 for w in raw["results"]["channels"][0]["alternatives"][0]["words"]]
        dur = raw["metadata"]["duration"]
        if tr:  # ustanın sözünün çevirisi, onun konuştuğu süreye eşit yayılır
            a, b, ws = words[0]["s"], words[-1]["e"], tr["usta_subtitle"].split()
            words = [{"w": w, "s": round(a + (b - a) * k / len(ws), 2), "e": round(a + (b - a) * (k + 1) / len(ws), 2)} for k, w in enumerate(ws)]
        scenes.append({"type": "clip", "clip": f"{clip_case}/video_720p.mp4", "clip_end": dur, "dark_from": doc["dark_from"],
                       "words": words, "audio": None, "frames": int(dur * FPS)})
    if not seamless:
        scenes += [{"type": "title", "task": doc["task"], "machine": doc["machine"], "count": len(doc["steps"]), **audio("intro", 6)}]
    for s in doc["steps"]:
        if s["id"] in doc.get("clip_steps", []):
            continue
        k = f"step_{s['id']:02d}"
        scenes.append({"type": "step", "id": s["id"], "headline": seg[k]["headline"], "caution": seg[k]["caution"],
                       "caution_level": seg[k]["caution_level"], "claims": s["claims"], "done": s["done"],
                       "if_wrong": s["if_wrong"],
                       # videoda görünmeyen adımda resim içinde resim yok; panel bunun yerine "videoda yok" der
                       "clip": f"{clip_case}/video_720p.mp4" if any(c["source"] != "kural" for c in s["claims"]) else None,
                       "clip_start": sec(s["start"]), "clip_end": sec(s["end"]), **audio(k, 8)})
    scenes.append({"type": "summary", "steps": [seg[f"step_{s['id']:02d}"]["headline"] for s in doc["steps"]], **audio("outro", 7)})
    first = next(x for x in scenes if x["type"] == "step")
    first["panel_in"] = seamless  # sağ panel videodan sonra kayarak gelir
    plan = {"model": model, "lang": lang, "step_count": len(doc["steps"]), "fps": FPS, "lead": LEAD, "task": doc["task"], "machine": doc["machine"], "approved_by": doc.get("approved_by"),
            "scenes": scenes, "total_frames": sum(x["frames"] for x in scenes)}
    assert len({x["id"] for x in scenes if x["type"] == "step"}) + len(doc.get("clip_steps", [])) == len(doc["steps"])
    out = VIDEO_PUBLIC / case / f"scene_3d{suffix}.json"
    out.write_text(json.dumps(plan, ensure_ascii=False, indent=1), encoding="utf-8")
    print(f"{len(scenes)} sahne, {plan['total_frames'] / FPS:.0f} sn -> {out}")


if __name__ == "__main__":
    main(*sys.argv[1:])
