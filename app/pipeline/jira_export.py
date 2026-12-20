"""steps.json -> anahtar kareler + Jira CSV + okunabilir Markdown.

Kullanım: python jira_export.py ../data/ram/steps.json
"""
import csv, json, shutil, subprocess, sys
from pathlib import Path

REQUIRED = ["id", "start", "end", "action", "tools", "critical_points", "safety", "keyframe", "confidence"]


def ffmpeg_bin():
    found = shutil.which("ffmpeg")
    if found:
        return found
    # winget kurulumu PATH'i yeni kabuklara yazar; eski kabuk için paket klasörüne bak
    hits = sorted(Path.home().glob("AppData/Local/Microsoft/WinGet/Packages/Gyan.FFmpeg*/ffmpeg-*/bin/ffmpeg.exe"))
    if not hits:
        sys.exit("ffmpeg bulunamadı")
    return str(hits[-1])


def validate(doc):
    ids = [s["id"] for s in doc["steps"]]
    assert ids == list(range(1, len(ids) + 1)), f"adım id'leri sıralı değil: {ids}"
    for s in doc["steps"]:
        missing = [k for k in REQUIRED if k not in s]
        assert not missing, f"adım {s.get('id')}: eksik alan {missing}"
        assert s["start"] <= s["keyframe"] <= s["end"], f"adım {s['id']}: keyframe aralık dışında"


def cut_keyframes(doc, video, out_dir):
    out_dir.mkdir(exist_ok=True)
    ff = ffmpeg_bin()
    for s in doc["steps"]:
        dst = out_dir / f"step_{s['id']:02d}.jpg"
        subprocess.run([ff, "-v", "error", "-y", "-ss", s["keyframe"], "-i", str(video),
                        "-frames:v", "1", "-q:v", "3", str(dst)], check=True)
        s["keyframe_file"] = f"keyframes/{dst.name}"


def labels(s):
    out = [f"alet:{t}" for t in s["tools"]]
    out += ["guvenlik:kontrol"] if s["safety"] else []
    out += ["guven:dusuk"] if s["confidence"] != "high" else []
    return out


def description(s):
    lines = [s["action"] + "."]
    if s.get("usta_notu"):
        lines += ["", "Usta notu: " + s["usta_notu"]]
    if s["critical_points"]:
        lines += ["", "Kritik noktalar:"] + [f"- [ ] {c}" for c in s["critical_points"]]
    if s["safety"]:
        lines += ["", "Güvenlik:"] + [f"- [ ] {c}" for c in s["safety"]]
    if s.get("unknown_tool"):
        lines += ["", "Kütüphanede olmayan alet: " + s["unknown_tool"]]
    if s["confidence"] != "high":
        lines += ["", f"Mühendis kontrolü gerekli ({s['confidence']}): {s.get('reason')}"]
    lines += ["", f"Video: {s['start']}-{s['end']} | Anahtar kare: {s['keyframe_file']}"]
    return "\n".join(lines)


def write_csv(doc, path):
    rows = [{"Issue Id": "E1", "Parent": "", "Issue Type": "Epic", "Summary": doc["task"] + f" ({doc['machine']})",
             "Description": ("TASLAK: mühendis onayı bekliyor.\n" if not doc.get("approved_by") else
                             f"Onaylayan: {doc['approved_by']}\n") + f"Kaynak video: {doc['source_video']}",
             "labels": ["egitim"]}]
    for s in doc["steps"]:
        rows.append({"Issue Id": f"T{s['id']}", "Parent": "E1", "Issue Type": "Task",
                     "Summary": f"{s['id']:02d}. {s['action']}", "Description": description(s), "labels": labels(s)})
    n = max(len(r["labels"]) for r in rows)
    # Jira birden çok etiketi aynı başlıklı tekrar eden sütunlardan okur
    with open(path, "w", newline="", encoding="utf-8-sig") as f:
        w = csv.writer(f)
        w.writerow(["Issue Id", "Parent", "Issue Type", "Summary", "Description"] + ["Labels"] * n)
        for r in rows:
            w.writerow([r["Issue Id"], r["Parent"], r["Issue Type"], r["Summary"], r["Description"]]
                       + r["labels"] + [""] * (n - len(r["labels"])))


def write_md(doc, path):
    out = [f"# {doc['task']}: {doc['machine']}", "",
           "**Durum:** " + ("TASLAK, mühendis onayı bekliyor" if not doc.get("approved_by") else f"Onaylı ({doc['approved_by']})"), ""]
    for s in doc["steps"]:
        out += [f"## {s['id']}. {s['action']}", "", f"![adım {s['id']}]({s['keyframe_file']})", "", description(s), ""]
    path.write_text("\n".join(out), encoding="utf-8")


def main(steps_path):
    steps_path = Path(steps_path).resolve()
    root = steps_path.parent
    doc = json.loads(steps_path.read_text(encoding="utf-8"))
    validate(doc)
    cut_keyframes(doc, root / "video_720p.mp4", root / "keyframes")
    write_csv(doc, root / "jira_import.csv")
    write_md(doc, root / "adimlar.md")
    with open(root / "jira_import.csv", encoding="utf-8-sig") as f:
        assert len(list(csv.reader(f))) == len(doc["steps"]) + 2  # başlık + epic + adımlar
    print(f"{len(doc['steps'])} adım -> jira_import.csv, adimlar.md, keyframes/")


if __name__ == "__main__":
    main(sys.argv[1])
