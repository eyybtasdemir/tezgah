"""Tekniker ve onay mühendisi ekranlarının sunucusu (yalnız standart kütüphane).

Yayın kapısı burada: tekniker yalnızca durumu "yayında" olan eğitimi görür; "yayında" olmak için
her adım ve her quiz sorusu mühendisçe onaylanmış, onaylayanın adı girilmiş ve bekleyen düzeltme kalmamış olmalı.
Çalıştır: python app/web/server.py  ->  http://localhost:8765
"""
import json, re, sys, time
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from pathlib import Path

APP = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(APP / "pipeline"))
from build_scene import TOOL_NAMES  # noqa: E402

WEB = APP / "web"
# shortcut: tek eğitim (ram) sabit; çok eğitimde data/ altındaki klasörler listelenir.
CASES = {"ram": APP / "data" / "ram"}
MEDIA = {"egitim.mp4": APP / "video" / "out" / "ram_tr.mp4", "kaynak.mp4": APP / "data" / "ram" / "video_720p.mp4"}
PASS = 0.8  # quiz geçme oranı
LABEL = {"onay": "onaylandı", "duzeltme": "düzeltme istendi", "bekliyor": "geri alındı"}


def load(p, default=None):
    return json.loads(p.read_text(encoding="utf-8")) if p.exists() else default


def save(p, d):
    p.write_text(json.dumps(d, ensure_ascii=False, indent=1), encoding="utf-8")


def review_of(root):
    return load(root / "review.json", {"status": "taslak", "steps": {}, "quiz": {}, "approved_by": None, "approved_at": None, "log": []})


def training(case):
    root = CASES[case]
    steps, narr, quiz = load(root / "steps.json"), load(root / "narration.json"), load(root / "quiz.json")
    plan = load(APP / "video" / "public" / "ram" / "scene_tr.json")
    seg = {s["key"]: s for s in narr["segments"]}
    t, chapters = 0.0, {}
    for sc in plan["scenes"]:  # eğitim videosunda her adımın başladığı saniye
        if sc["type"] == "step":
            chapters[sc["id"]] = round(t, 2)
        t += sc["frames"] / plan["fps"]
    rv = review_of(root)
    out = []
    for s in steps["steps"]:
        n = seg[f"step_{s['id']:02d}"]
        flags = []
        if s["confidence"] != "high":
            flags.append(f"Sistem emin değil: {s['reason']}")
        if s.get("unknown_tool"):
            flags.append(f"Alet önerisi: {s['unknown_tool']}")
        out.append(dict(id=s["id"], headline=n["headline"], speech=n["speech"], caution=n["caution"], caution_level=n["caution_level"],
                        tools=[TOOL_NAMES["tr"].get(x, x) for x in s["tools"]], usta_notu=s["usta_notu"], action=s["action"],
                        critical_points=s["critical_points"], safety=s["safety"], src_start=s["start"], src_end=s["end"],
                        keyframe=f"/data/{case}/keyframes/step_{s['id']:02d}.jpg", t=chapters[s["id"]], flags=flags,
                        review=rv["steps"].get(str(s["id"]), {"state": "bekliyor"})))
    qs = [dict(q, i=i, review=rv["quiz"].get(str(i), {"state": "bekliyor"})) for i, q in enumerate(quiz["questions"])]
    return dict(case=case, task=steps["task"], machine=steps["machine"], duration=round(t, 1), steps=out, quiz=qs,
                status=rv["status"], approved_by=rv["approved_by"], approved_at=rv["approved_at"], log=rv["log"][-20:],
                results=load(root / "results.json", []), pass_ratio=PASS)


def publish_blockers(d):
    b = [f"{s['id']}. adım onaylanmadı" for s in d["steps"] if s["review"]["state"] != "onay"]
    b += [f"{q['i'] + 1}. soru onaylanmadı" for q in d["quiz"] if q["review"]["state"] != "onay"]
    return b


class H(SimpleHTTPRequestHandler):
    def __init__(self, *a, **k):
        super().__init__(*a, directory=str(WEB), **k)

    def log_message(self, *a):
        pass

    def send_json(self, obj, code=200):
        body = json.dumps(obj, ensure_ascii=False).encode()
        self.send_response(code)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def send_file(self, p, ctype):
        # Range desteği: video ileri-geri sarılabilsin (adım atlama bunun üstüne kurulu).
        size = p.stat().st_size
        m = re.match(r"bytes=(\d*)-(\d*)", self.headers.get("Range", ""))
        a, b = (int(m[1] or 0), int(m[2]) if m[2] else size - 1) if m else (0, size - 1)
        b = min(b, size - 1)
        self.send_response(206 if m else 200)
        self.send_header("Content-Type", ctype)
        self.send_header("Accept-Ranges", "bytes")
        self.send_header("Content-Length", str(b - a + 1))
        if m:
            self.send_header("Content-Range", f"bytes {a}-{b}/{size}")
        self.end_headers()
        with p.open("rb") as f:
            f.seek(a)
            left = b - a + 1
            try:
                while left > 0:
                    chunk = f.read(min(1 << 16, left))
                    self.wfile.write(chunk)
                    left -= len(chunk)
            except (ConnectionResetError, BrokenPipeError):
                pass  # tarayıcı sarınca eski isteği keser

    def do_GET(self):
        path = self.path.split("?")[0]
        if path.startswith("/media/") and path[7:] in MEDIA:
            return self.send_file(MEDIA[path[7:]], "video/mp4")
        m = re.fullmatch(r"/data/(\w+)/keyframes/(step_\d\d\.jpg)", path)
        if m and m[1] in CASES:
            return self.send_file(CASES[m[1]] / "keyframes" / m[2], "image/jpeg")
        if path == "/api/egitimler":
            return self.send_json([{k: v for k, v in training(c).items() if k in ("case", "task", "machine", "status", "duration", "approved_by")} for c in CASES])
        m = re.fullmatch(r"/api/egitim/(\w+)", path)
        if m and m[1] in CASES:
            return self.send_json(training(m[1]))
        m = re.fullmatch(r"/api/tekniker/egitim/(\w+)", path)
        if m and m[1] in CASES:
            d = training(m[1])
            if d["status"] != "yayında":  # onaysız içerik teknikere hiç gitmez
                return self.send_json({"error": "Bu eğitim henüz yayında değil"}, 403)
            return self.send_json(d)
        return super().do_GET()

    def do_POST(self):
        m = re.fullmatch(r"/api/egitim/(\w+)/(adim|soru|yayinla|geri_al|sonuc)", self.path)
        if not m or m[1] not in CASES:
            return self.send_json({"error": "bulunamadı"}, 404)
        root, kind = CASES[m[1]], m[2]
        try:
            body = json.loads(self.rfile.read(int(self.headers.get("Content-Length", 0))) or b"{}")
        except ValueError:
            return self.send_json({"error": "Geçersiz istek (UTF-8 JSON bekleniyor)"}, 400)
        rv, now = review_of(root), time.strftime("%Y-%m-%d %H:%M")
        if kind == "sonuc":
            if training(m[1])["status"] != "yayında":
                return self.send_json({"error": "Bu eğitim henüz yayında değil"}, 403)
            res = load(root / "results.json", [])
            res.append({"ad": str(body.get("ad", ""))[:60], "sicil": str(body.get("sicil", ""))[:20], "dogru": int(body["dogru"]),
                        "toplam": int(body["toplam"]), "gecti": int(body["dogru"]) >= PASS * int(body["toplam"]), "tarih": now,
                        "yanlis_adimlar": [int(x) for x in body.get("yanlis_adimlar", [])]})
            save(root / "results.json", res)
            return self.send_json(res[-1])
        if rv["status"] == "yayında" and kind != "geri_al":
            return self.send_json({"error": "Yayındaki eğitim değiştirilemez; önce yayından kaldırın"}, 409)
        who = str(body.get("kim", "")).strip()[:60]
        if kind in ("adim", "soru"):
            state = body.get("state")
            if state not in ("onay", "duzeltme", "bekliyor"):
                return self.send_json({"error": "geçersiz durum"}, 400)
            if state == "duzeltme" and not str(body.get("not", "")).strip():
                return self.send_json({"error": "Düzeltme için ne yanlış olduğunu yazın"}, 400)
            key = "steps" if kind == "adim" else "quiz"
            rv[key][str(body["id"])] = {"state": state, "not": str(body.get("not", ""))[:500], "kim": who, "tarih": now}
            rv["log"].append(f"{now} {who}: {'Adım' if kind == 'adim' else 'Soru'} {body['id'] if kind == 'adim' else int(body['id']) + 1}: {LABEL[state]}")
        elif kind == "yayinla":
            if not who:
                return self.send_json({"error": "Onaylayanın adını yazın"}, 400)
            blockers = publish_blockers(training(m[1]))
            if blockers:
                return self.send_json({"error": "Yayınlanamaz", "blockers": blockers}, 409)
            rv.update(status="yayında", approved_by=who, approved_at=now)
            rv["log"].append(f"{now} {who}: yayınladı")
        else:  # geri_al: yayından kaldır, tekrar incelemeye aç
            rv.update(status="taslak", approved_by=None, approved_at=None)
            rv["log"].append(f"{now} {who}: yayından kaldırdı")
        save(root / "review.json", rv)
        return self.send_json(training(m[1]))


if __name__ == "__main__":
    port = int(sys.argv[1]) if len(sys.argv) > 1 else 8765
    print(f"http://localhost:{port}")
    ThreadingHTTPServer(("127.0.0.1", port), H).serve_forever()
