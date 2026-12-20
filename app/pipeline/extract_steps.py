"""Ses dökümü + kare paftaları -> LLM -> adım JSON'u (taslak, mühendis onayı bekler).

Kullanım: python extract_steps.py ../data/ram [model]
"""
import base64, json, sys
from pathlib import Path
import eachlabs
from proofread import proofread

TOOLS = ["tornavida_ph0", "tornavida_ph1", "plastik_kazici", "cimbiz", "antistatik_bileklik", "sarj_adaptoru"]
TERMS = {"alt kapak": "bottom cover", "harici batarya": "external battery", "dahili batarya": "internal battery",
         "RAM modülü": "memory module / RAM stick", "klips": "clip / ear", "BIOS": "BIOS"}

PROMPT = f"""Sen bir üretim mühendisliği asistanısın. Bu video bir ustanın bir cihazda yaptığı işlemi anlatıyor.
Görevin videodaki işlem adımlarını verilen JSON şemasına göre çıkarmak. Sana ustanın zaman damgalı ses dökümü
ve videodan her 2 saniyede bir alınmış karelerin paftaları veriliyor (her karenin sol üstünde zamanı yazıyor).

Kurallar:
- Sadece videoda görülen ya da ustanın açıkça söylediği şeyleri yaz. Eksik bir adımı tahmin ederek tamamlama.
- Kanal tanıtımı, abone ol çağrısı ve ürün kutusu görüntüleri adım değildir.
- Her adım için başlangıç ve bitiş zamanını MM:SS formatında ver. keyframe, adımı en iyi gösteren an olsun.
- Aletleri sadece şu listeden seç: {TOOLS}. Listede olmayan bir alet görürsen "unknown_tool" alanına kısa bir açıklamayla yaz.
- Güvenlik uyarılarını ve kişisel koruyucu ekipmanı ayrı alanlarda belirt.
- "usta_notu" alanında ustanın o adımda söylediklerini, anlamını değiştirmeden, kısa ve açık Türkçe cümlelerle toparla.
- Emin olmadığın her alan için "confidence": "low" ya da "medium" ve kısa bir "reason" yaz; eminsen "high" ve reason null.
- Fabrika terim sözlüğü (Türkçe: kaynak): {json.dumps(TERMS, ensure_ascii=False)}. Bu Türkçe terimleri değiştirmeden kullan.
- Bütün metinler Türkçe olsun.

Çıktı yalnızca şu şemaya uyan geçerli bir JSON olsun, başka metin yazma:
{{"machine": str, "task": str, "language": "tr", "steps": [{{"id": int, "start": "MM:SS", "end": "MM:SS",
"action": str, "tools": [str], "unknown_tool": str|null, "critical_points": [str], "safety": [str], "ppe": [str],
"keyframe": "MM:SS", "usta_notu": str|null, "confidence": "high"|"medium"|"low", "reason": str|null}}]}}"""


def mmss(t):
    return f"{int(t) // 60:02d}:{int(t) % 60:02d}"


def main(root, model="google/gemini-3.6-flash"):
    root = Path(root)
    transcript = json.loads((root / "transcript.json").read_text(encoding="utf-8"))
    lines = "\n".join(f"[{mmss(s['start'])}-{mmss(s['end'])}] {s['text']}" for s in transcript)
    content = [{"type": "text", "text": "SES DÖKÜMÜ:\n" + lines}]
    for sheet in sorted((root / "sheets").glob("*.jpg")):
        b64 = base64.b64encode(sheet.read_bytes()).decode()
        content.append({"type": "image_url", "image_url": {"url": f"data:image/jpeg;base64,{b64}"}})
    text, usage = eachlabs.chat(model, [{"role": "system", "content": PROMPT}, {"role": "user", "content": content}],
                                response_format={"type": "json_object"})
    text = text.strip().removeprefix("```json").removeprefix("```").removesuffix("```")
    doc = json.loads(text)
    # Yazım düzeltmesi ayrı adım: mühendis sadece içerik doğruluğuna baksın.
    fields = [(s, k) for s in doc["steps"] for k in ("action", "usta_notu", "reason") if s.get(k)]
    fields += [(lst, i) for s in doc["steps"] for key in ("critical_points", "safety") for lst in [s[key]] for i in range(len(lst))]
    fixed, flags = proofread([obj[k] for obj, k in fields])
    for (obj, k), v in zip(fields, fixed):
        obj[k] = v
    doc.update(extraction=f"llm:{model}", status="taslak", approved_by=None, review_flags=flags)
    out = root / "steps_llm.json"
    out.write_text(json.dumps(doc, ensure_ascii=False, indent=2), encoding="utf-8")
    print(f"{len(doc['steps'])} adım -> {out.name} | usage {usage}")


if __name__ == "__main__":
    main(*sys.argv[1:])
