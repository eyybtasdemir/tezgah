"""steps.json (onaylı adım listesi) -> quiz.json. Quiz videodan değil, adım listesinden üretilir.

Kullanım: python make_quiz.py ../data/ram [soru_sayısı]
"""
import json, random, sys
from pathlib import Path
import eachlabs
from proofread import proofread

def balance_answers(qs, seed):
    """Doğru şıkkın yerini modele bırakmaz: A-D eşit dağılır, yanlış şıklar karışır. Aynı seed aynı sonucu verir."""
    rng = random.Random(seed)
    slots = [i % 4 for i in range(len(qs))]
    rng.shuffle(slots)
    for q, slot in zip(qs, slots):
        right = q["options"][q["answer"]]
        wrong = [o for i, o in enumerate(q["options"]) if i != q["answer"]]
        rng.shuffle(wrong)
        wrong.insert(slot, right)
        q["options"], q["answer"] = wrong, slot


def proofread_quiz(qs):
    flat = [s for q in qs for s in [q["question"], *q["options"], q["explanation"]]]
    fixed, flags = proofread(flat)
    it = iter(fixed)
    for q in qs:
        q["question"], q["options"], q["explanation"] = next(it), [next(it) for _ in range(4)], next(it)
    return flags

PROMPT = """Sen bir fabrika eğitim uzmanısın. Aşağıdaki onaylı işlem adımlarından, operatörün işlemi güvenli ve doğru
yapıp yapamayacağını ölçen {n} soruluk çoktan seçmeli bir quiz yaz.

Kurallar:
- Her soru tek bir adıma bağlı olsun ve o adımın kritik noktasını, güvenlik uyarısını ya da sırasını ölçsün.
- Güvenlik uyarısı olan adımlardan en az biri mutlaka sorulsun. En az bir soru adım sırasını sorsun.
- Sadece adım listesinde yazan bilgiyi kullan. Listede olmayan bilgi, rakam ya da alet uydurma.
- 4 seçenek. Tek doğru cevap. Yanlış seçenekler akla yatkın olsun ama adım listesine göre açıkça yanlış olsun.
- "explanation" alanında doğru cevabın neden doğru olduğunu tek cümleyle, adıma atıf yaparak yaz. Şık harfi (A, B...) kullanma.
- Türkçe, kısa ve sade cümleler.

Çıktı yalnızca şu JSON olsun:
{{"questions": [{{"step_id": int, "source": "critical_points"|"safety"|"order"|"action",
"question": str, "options": [str, str, str, str], "answer": 0-3, "explanation": str}}]}}"""


def validate(quiz, doc, n):
    ids = {s["id"] for s in doc["steps"]}
    qs = quiz["questions"]
    assert len(qs) == n, f"{n} soru istendi, {len(qs)} geldi"
    for i, q in enumerate(qs, 1):
        assert q["step_id"] in ids, f"soru {i}: olmayan adım {q['step_id']}"
        assert len(q["options"]) == 4 and len(set(q["options"])) == 4, f"soru {i}: 4 farklı seçenek yok"
        assert q["answer"] in range(4), f"soru {i}: geçersiz cevap"
    safety_steps = {s["id"] for s in doc["steps"] if s["safety"]}
    assert any(q["step_id"] in safety_steps for q in qs), "güvenlik adımından soru yok"


def main(root, n="6"):
    root, n = Path(root), int(n)
    doc = json.loads((root / "steps.json").read_text(encoding="utf-8"))
    steps = [{k: s[k] for k in ("id", "action", "critical_points", "safety", "usta_notu")} for s in doc["steps"]]
    for attempt in range(2):  # model kurala uymazsa bir kez daha dene
        text, usage = eachlabs.chat("google/gemini-3.6-flash", [
            {"role": "system", "content": PROMPT.format(n=n)},
            {"role": "user", "content": json.dumps({"task": doc["task"], "steps": steps}, ensure_ascii=False)}],
            response_format={"type": "json_object"})
        quiz = json.loads(text.strip().removeprefix("```json").removesuffix("```"))
        try:
            validate(quiz, doc, n)
            break
        except AssertionError as e:
            print("doğrulama hatası:", e)
    else:
        sys.exit("quiz iki denemede de kurallara uymadı")
    quiz["review_flags"] = proofread_quiz(quiz["questions"])
    validate(quiz, doc, n)  # düzeltme seçenekleri aynılaştırmış olabilir
    balance_answers(quiz["questions"], seed=doc["task"])
    counts = [sum(q["answer"] == i for q in quiz["questions"]) for i in range(4)]
    assert max(counts) - min(counts) <= 1, counts
    # Adım listesi onaylı değilse quiz de taslaktır; onay adım listesiyle birlikte verilir.
    quiz.update(task=doc["task"], machine=doc["machine"], language="tr",
                based_on_status=doc["status"], status="taslak", approved_by=None)
    (root / "quiz.json").write_text(json.dumps(quiz, ensure_ascii=False, indent=2), encoding="utf-8")
    print(f"{n} soru -> quiz.json | usage {usage}")


if __name__ == "__main__":
    main(*sys.argv[1:])
