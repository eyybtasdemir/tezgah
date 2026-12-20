"""steps.json + narration.json -> 3B eğitim videosunun sahne planı (video/public/<vaka>/scene_3d.json).

Kullanım: python build_scene3d.py ../data/ram_claude ram
İkinci argüman ustanın kaynak videosunun bulunduğu public klasörü (resim içinde resim için).
"""
import json, sys
from pathlib import Path

VIDEO_PUBLIC = Path(__file__).resolve().parent.parent / "video" / "public"
FPS, LEAD, TAIL = 30, 0.5, 1.8  # TAIL: ses bittikten sonra "bitti sayılır" listesinin okunması için


def sec(mmss):
    m, s = mmss.split(":")
    return int(m) * 60 + int(s)


def main(root, clip_case):
    root = Path(root).resolve()
    case = root.name
    doc = json.loads((root / "steps.json").read_text(encoding="utf-8"))
    seg = {s["key"]: s for s in json.loads((root / "narration.json").read_text(encoding="utf-8"))["segments"]}
    audio = lambda k, floor: {"audio": f"{case}/audio/{k}.wav", "words": seg[k]["words"],
                              "frames": int(max(seg[k]["duration"] + LEAD + TAIL, floor) * FPS)}
    scenes = [{"type": "title", "task": doc["task"], "machine": doc["machine"], "count": len(doc["steps"]), **audio("intro", 6)}]
    for s in doc["steps"]:
        k = f"step_{s['id']:02d}"
        scenes.append({"type": "step", "id": s["id"], "headline": seg[k]["headline"], "caution": seg[k]["caution"],
                       "caution_level": seg[k]["caution_level"], "claims": s["claims"], "done": s["done"],
                       "if_wrong": s["if_wrong"], "clip": f"{clip_case}/video_720p.mp4",
                       "clip_start": sec(s["start"]), "clip_end": sec(s["end"]), **audio(k, 8)})
    scenes.append({"type": "summary", "steps": [seg[f"step_{s['id']:02d}"]["headline"] for s in doc["steps"]], **audio("outro", 7)})
    plan = {"fps": FPS, "lead": LEAD, "task": doc["task"], "machine": doc["machine"], "approved_by": doc.get("approved_by"),
            "scenes": scenes, "total_frames": sum(x["frames"] for x in scenes)}
    assert len({x["id"] for x in scenes if x["type"] == "step"}) == len(doc["steps"])
    out = VIDEO_PUBLIC / case / "scene_3d.json"
    out.write_text(json.dumps(plan, ensure_ascii=False, indent=1), encoding="utf-8")
    print(f"{len(scenes)} sahne, {plan['total_frames'] / FPS:.0f} sn -> {out}")


if __name__ == "__main__":
    main(*sys.argv[1:])
