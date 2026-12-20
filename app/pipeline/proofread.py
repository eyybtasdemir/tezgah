"""LLM ile Türkçe yazım düzeltmesi; anlamı çok değiştiren düzeltme reddedilir."""
import difflib, json
import eachlabs

PROOF_PROMPT = """Sana bir JSON dizisi içinde Türkçe metinler veriyorum. Her metindeki yazım, ek, noktalama ve dil bilgisi
hatalarını düzelt. Anlamı, terimleri, sayıları ve cümle yapısını değiştirme, yeni bilgi ekleme, kısaltma yapma.
Hatası olmayan metni aynen geri ver. Çıktı yalnızca {"texts": [...]} olsun; aynı sırada, aynı sayıda metin."""


def proofread(texts, model="google/gemini-3.6-flash"):
    """Yazım düzeltmesi ayrı bir LLM görevi; çok değişen metin reddedilip işaretlenir (anlam kayması koruması)."""
    text, _ = eachlabs.chat(model, [{"role": "system", "content": PROOF_PROMPT},
                                    {"role": "user", "content": json.dumps({"texts": texts}, ensure_ascii=False)}],
                            response_format={"type": "json_object"})
    fixed = json.loads(text.strip().removeprefix("```json").removesuffix("```"))["texts"]
    if len(fixed) != len(texts):
        return texts, ["yazım düzeltmesi metin sayısını değiştirdi, uygulanmadı"]
    out, flags = [], []
    for a, b in zip(texts, fixed):
        if a != b and difflib.SequenceMatcher(None, a, b).ratio() < 0.85:
            out.append(a)
            flags.append(f"yazım düzeltmesi çok fazla değiştirdi, eskisi tutuldu: {a!r} -> {b!r}")
        else:
            out.append(b)
    return out, flags
