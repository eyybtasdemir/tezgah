"""Adım listesi + cihaz şeması -> adım başına animasyon planı (anim.json). LLM sadece plan yazar, çizimi Remotion yapar.

Kullanım: python plan_anim.py ../data/ram ../library/devices/lenovo_thinkpad_t480.json
"""
import json, sys
from pathlib import Path
import eachlabs

# hareket -> geçerli olduğu görünüm
MOTIONS = {
    "none": {"bottom", "inside"},
    "unscrew": {"bottom"}, "screw": {"bottom"},
    "slide_out": {"bottom"}, "slide_in": {"bottom"},
    "edge_trace": {"bottom"}, "press_edges": {"bottom"},
    "lift_cover": {"bottom"}, "place_cover": {"inside"},
    "remove_module": {"inside"}, "insert_module": {"inside"},
}
DESC = {
    "none": "sadece odak noktalarını vurgula",
    "unscrew": "odak vidalarını sırayla saat yönünün tersine gevşet", "screw": "odak vidalarını sırayla sık",
    "slide_out": "mandalları aç, odaktaki parçayı yuvasından dışarı kaydır", "slide_in": "parçayı yuvasına kaydır, mandallar kilitlensin",
    "edge_trace": "kapağın kenarları boyunca klips çözme sırasını ok ile çiz", "press_edges": "kenarlar boyunca bastırarak klipsleri kilitle",
    "lift_cover": "alt kapağı kaldır, iç görünüme geç", "place_cover": "iç görünümden alt kapağı yerine koy",
    "remove_module": "odak yuvasındaki modülün yan klipslerini dışa it, modülü çıkar",
    "insert_module": "modülü odak yuvasına açıyla tak, tık sesine kadar bastır",
}

PROMPT = """Sen bir eğitim videosu yönetmenisin. Her işlem adımı için cihaz şeması üzerinde oynatılacak animasyonu seç.
Şemada iki görünüm var: "bottom" (alt görünüş) ve "inside" (alt kapak açık). Adım şema üzerinde gösterilemiyorsa
(ekran, BIOS, menü, kablo takma, ürün etiketi kontrolü gibi) view "real" seç: o adımda gerçek video ana görüntü olur.

Kullanılabilir hareketler ve görünümleri: {motions}
Görünüm başına odak noktası (focus) olarak kullanılabilecek id'ler: {hotspots}

Kurallar:
- Sadece verilen hareket ve id'leri kullan. Adımda yazmayan bir parçayı odaklama.
- focus, hareketin uygulanacağı noktalar; sırası önemliyse "sequence": true.
- view "real" ise motion "none" ve focus boş olsun.
Çıktı yalnızca: {{"steps": [{{"id": int, "view": "bottom"|"inside"|"real", "motion": str, "focus": [str], "sequence": bool}}]}}"""


def validate(plan, doc, device):
    hot = {v: set(device["views"][v]["hotspots"]) for v in device["views"]}
    ids = [s["id"] for s in doc["steps"]]
    assert [p["id"] for p in plan["steps"]] == ids, "plan adım id'leri adım listesiyle aynı değil"
    for p in plan["steps"]:
        if p["view"] == "real":
            p.update(motion="none", focus=[], sequence=False)
            continue
        assert p["view"] in hot, f"adım {p['id']}: bilinmeyen görünüm {p['view']}"
        assert p["view"] in MOTIONS.get(p["motion"], ()), f"adım {p['id']}: {p['motion']} {p['view']} görünümünde yok"
        bad = [f for f in p["focus"] if f not in hot[p["view"]]]
        assert not bad, f"adım {p['id']}: şemada olmayan nokta {bad}"


def main(root, device_path, model="google/gemini-3.6-flash"):
    root = Path(root)
    doc = json.loads((root / "steps.json").read_text(encoding="utf-8"))
    device = json.loads(Path(device_path).read_text(encoding="utf-8"))
    hotspots = {v: {k: h["label"] for k, h in d["hotspots"].items()} for v, d in device["views"].items()}
    motions = {m: f"{DESC[m]} (görünüm: {', '.join(sorted(v))})" for m, v in MOTIONS.items()}
    steps = [{k: s[k] for k in ("id", "action", "critical_points", "usta_notu")} for s in doc["steps"]]
    msgs = [{"role": "system", "content": PROMPT.format(motions=json.dumps(motions, ensure_ascii=False),
                                                         hotspots=json.dumps(hotspots, ensure_ascii=False))},
            {"role": "user", "content": json.dumps(steps, ensure_ascii=False)}]
    for attempt in range(2):
        text, _ = eachlabs.chat(model, msgs, response_format={"type": "json_object"})
        plan = json.loads(text.strip().removeprefix("```json").removesuffix("```"))
        try:
            validate(plan, doc, device)
            break
        except AssertionError as e:
            print("doğrulama hatası:", e)
            msgs += [{"role": "assistant", "content": text}, {"role": "user", "content": f"Hata: {e}. Düzeltip tüm planı yeniden ver."}]
    else:
        sys.exit("animasyon planı iki denemede de geçersiz")
    plan.update(device=device["device"], device_file=Path(device_path).name)
    (root / "anim.json").write_text(json.dumps(plan, ensure_ascii=False, indent=1), encoding="utf-8")
    for p in plan["steps"]:
        print(p["id"], p["view"], p["motion"], p["focus"], "sıralı" if p["sequence"] else "")


if __name__ == "__main__":
    main(*sys.argv[1:])
