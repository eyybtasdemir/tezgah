"""steps.json -> Remotion sahne planı (scene_<dil>.json) + anahtar kareleri video/public altına kopyalar.

Kullanım: python build_scene.py ../data/ram tr en
Türkçe dışındaki diller eachlabs LLM ile, terim sözlüğü kilitli çevrilir.
"""
import json, shutil, sys
from pathlib import Path
import eachlabs

VIDEO_PUBLIC = Path(__file__).resolve().parent.parent / "video" / "public"
FPS = 30
LEAD, TAIL = 0.4, 1.0  # ses başlamadan önce ve bittikten sonra bekleme (sn)
LIBRARY = Path(__file__).resolve().parent.parent / "library" / "devices"
UI = {
    "tr": {"step": "Adım", "critical": "Kritik nokta", "safety": "Güvenlik", "tools": "Alet", "master": "Usta notu", "summary": "Özet", "real": "Ustanın videosu", "safety_label": "Güvenlik", "critical_label": "Dikkat", "speaker": "Usta", "tools_label": "Gerekli alet", "no_tools": "Alet gerekmez", "approved": "Onaylayan", "steps": "adım", "done": "İşlem tamam"},
    "en": {"step": "Step", "critical": "Critical point", "safety": "Safety", "tools": "Tool", "master": "Technician's note", "summary": "Summary", "real": "Real footage", "steps": "steps", "done": "Procedure complete"},
}
TOOL_NAMES = {
    "tr": {"tornavida_ph0": "PH0 tornavida", "tornavida_ph1": "PH1 tornavida", "plastik_kazici": "Plastik kazıyıcı",
           "sarj_adaptoru": "Şarj adaptörü", "antistatik_bileklik": "Antistatik bileklik", "cimbiz": "Cımbız"},
    "en": {"tornavida_ph0": "PH0 screwdriver", "tornavida_ph1": "PH1 screwdriver", "plastik_kazici": "Plastic pry tool",
           "sarj_adaptoru": "Power adapter", "antistatik_bileklik": "Anti-static wrist strap", "cimbiz": "Tweezers"},
}
GLOSSARY_EN = {"alt kapak": "bottom cover", "harici batarya": "external battery", "dahili batarya": "internal battery",
               "RAM modülü": "memory module", "klips": "clip", "Görev Yöneticisi": "Task Manager"}
TEXT_FIELDS = ["action", "critical_points", "safety", "usta_notu"]


def translate(doc, lang):
    payload = {"task": doc["task"], "steps": [{k: s[k] for k in ["id"] + TEXT_FIELDS} for s in doc["steps"]]}
    prompt = (f"Translate every string value in this JSON from Turkish to language code '{lang}'. Keep keys, ids, "
              f"structure and list lengths identical. Use these fixed terms: {json.dumps(GLOSSARY_EN, ensure_ascii=False)}. "
              "Short, plain imperative sentences suitable for factory work instructions. Return only JSON.")
    text, _ = eachlabs.chat("google/gemini-3.6-flash", [{"role": "system", "content": prompt},
                                                        {"role": "user", "content": json.dumps(payload, ensure_ascii=False)}],
                            response_format={"type": "json_object"})
    tr = json.loads(text.strip().removeprefix("```json").removesuffix("```"))
    by_id = {s["id"]: s for s in tr["steps"]}
    out = json.loads(json.dumps(doc))
    out["task"] = tr["task"]
    for s in out["steps"]:
        t = by_id[s["id"]]
        for k in TEXT_FIELDS:
            if isinstance(s[k], list):
                assert len(t[k]) == len(s[k]), f"adım {s['id']} {k}: çeviri liste uzunluğunu değiştirdi"
            s[k] = t[k]
    return out


def sec(mmss):
    m, s = mmss.split(":")
    return int(m) * 60 + int(s)


def frames_for(seg):
    return int((seg["duration"] + LEAD + TAIL) * FPS)


def scene_plan(doc, lang, case, anim, device, narr):
    seg = {s["key"]: s for s in narr["segments"]}
    audio = lambda k: {"audio": f"{case}/audio/{seg[k].get('file', k)}.wav", "words": seg[k]["words"], "frames": max(frames_for(seg[k]), 5 * FPS)}
    tools = sorted({TOOL_NAMES[lang].get(t, t) for s in doc["steps"] for t in s["tools"]})
    scenes = [{"type": "title", "task": doc["task"], "machine": doc["machine"], "count": len(doc["steps"]),
               "tools": tools, **audio("intro")}]
    for s in doc["steps"]:
        k = f"step_{s['id']:02d}"
        scenes.append({"type": "step", "id": s["id"], "headline": seg[k]["headline"], "caution": seg[k]["caution"],
                       "caution_level": seg[k]["caution_level"], "tools": [TOOL_NAMES[lang].get(t, t) for t in s["tools"]],
                       "clip": f"{case}/video_720p.mp4", "clip_start": sec(s["start"]), "clip_end": sec(s["end"]),
                       "anim": anim[s["id"]], **audio(k)})
    scenes.append({"type": "summary", "steps": [seg[f"step_{s['id']:02d}"]["headline"] for s in doc["steps"]], **audio("outro")})
    return {"lang": lang, "fps": FPS, "lead": LEAD, "ui": UI[lang], "device": device, "task": doc["task"],
            "machine": doc["machine"], "approved_by": doc.get("approved_by"), "scenes": scenes,
            "total_frames": sum(x["frames"] for x in scenes)}


def main(root, *langs):
    root = Path(root).resolve()
    case = root.name
    doc = json.loads((root / "steps.json").read_text(encoding="utf-8"))
    anim_doc = json.loads((root / "anim.json").read_text(encoding="utf-8"))
    anim = {a["id"]: a for a in anim_doc["steps"]}
    narr = json.loads((root / "narration.json").read_text(encoding="utf-8"))
    # shortcut: şema etiketleri Türkçe; diğer dillerde de Türkçe görünür. Çok dilde etiketleri de çevir.
    device = json.loads((LIBRARY / anim_doc["device_file"]).read_text(encoding="utf-8"))
    dst = VIDEO_PUBLIC / case
    shutil.copy2(root / "video_720p.mp4", dst / "video_720p.mp4")
    # shortcut: seslendirme yalnız Türkçe; diğer diller için translate() + dil başına TTS bağlanacak.
    if any(l != "tr" for l in langs):
        print("uyarı: şimdilik yalnız tr üretiliyor")
    plan = scene_plan(doc, "tr", case, anim, device, narr)
    (dst / "scene_tr.json").write_text(json.dumps(plan, ensure_ascii=False, indent=1), encoding="utf-8")
    print(f"tr: {len(plan['scenes'])} sahne, {plan['total_frames'] / FPS:.0f} sn -> {dst / 'scene_tr.json'}")


if __name__ == "__main__":
    main(*sys.argv[1:])
