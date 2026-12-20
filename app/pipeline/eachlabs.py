"""each::labs için küçük istemci: dosya yükleme, tahmin (prediction), LLM sohbeti. Sadece stdlib."""
import hashlib, json, mimetypes, os, time, urllib.error, urllib.request
from pathlib import Path

API = "https://api.eachlabs.ai/v1"


def _env():
    env = Path(__file__).resolve().parent.parent / ".env"
    if not env.exists():
        return
    for line in env.read_text(encoding="utf-8").splitlines():
        if "=" in line and not line.lstrip().startswith("#"):
            k, v = line.split("=", 1)
            os.environ.setdefault(k.strip(), v.strip().strip('"'))


_env()
KEY = os.environ.get("EACHLABS_API_KEY")  # web sunucusu anahtarsız da açılır; eksikse _req durdurur
# eachlabs her istekte kişiye bağlı sabit, takma adlı bir kimlik istiyor; isim/e-posta asla girmez.
SAFETY_ID = os.environ.get("EACHLABS_SAFETY_ID") or hashlib.sha256(b"usr_0001").hexdigest()


def _req(method, url, body=None, headers=None, auth=True, timeout=120):
    h = {"Content-Type": "application/json", **(headers or {})}
    if auth:
        if not KEY:
            raise RuntimeError("EACHLABS_API_KEY yok: app/.env dosyasına yazın (şablon: app/.env.example)")
        h["Authorization"] = f"Bearer {KEY}"
    data = body if isinstance(body, (bytes, type(None))) else json.dumps(body).encode()
    req = urllib.request.Request(url, data=data, method=method, headers=h)
    try:
        with urllib.request.urlopen(req, timeout=timeout) as r:
            raw = r.read()
    except urllib.error.HTTPError as e:
        raise RuntimeError(f"{method} {url} -> {e.code}: {e.read()[:500]!r}") from None
    return json.loads(raw) if raw.strip() else {}


def upload(path, keep_days=7):
    """Dosyayı each::storage'a yükler, public_url döner. URL'yi bilen herkes okuyabilir."""
    path = Path(path)
    ctype = mimetypes.guess_type(path.name)[0] or "application/octet-stream"
    p = _req("POST", f"{API}/upload/presign", {"content_type": ctype, "file_type": ctype.split("/")[0],
                                                "expires_in_seconds": keep_days * 86400})
    _req("PUT", p["presigned_url"], path.read_bytes(), headers={"Content-Type": ctype, **(p.get("required_headers") or {})},
         auth=False, timeout=600)
    return p["public_url"]


def predict(model, inp, poll=2, max_wait=900):
    r = _req("POST", f"{API}/prediction", {"model": model, "input": inp, "safety_identifier": SAFETY_ID})
    pid = r["predictionID"]
    t0 = time.time()
    while time.time() - t0 < max_wait:
        p = _req("GET", f"{API}/prediction/{pid}")
        if p["status"] in ("success", "error", "cancelled"):
            if p["status"] != "success":
                raise RuntimeError(f"{model} {p['status']}: {p.get('output')}")
            return p
        time.sleep(poll)
    raise TimeoutError(f"{model} {pid} {max_wait}s içinde bitmedi")


def chat(model, messages, **kw):
    r = _req("POST", f"{API}/chat/completions",
             {"model": model, "messages": messages, "safety_identifier": SAFETY_ID, **kw}, timeout=600)
    return r["choices"][0]["message"]["content"], r.get("usage")
