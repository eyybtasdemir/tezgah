# Kurulum (ajanlar için)

Bu dosya projeyi yeni bir Windows makinesinde ayağa kaldıran ajan için yazıldı. Önce `CLAUDE.md` ve `DEVIR_NOTU_fabrika_egitim.md` dosyalarını oku. Kullanıcıyla Türkçe konuş.

## Gereken araçlar

Eksik olanı kullanıcıya sorarak kur (ör. `winget install Python.Python.3.12`).

- **Python 3.12.** Web sunucusu sadece standart kütüphaneyi kullanır.
- **Node.js 20 veya üstü.** Sadece video render için gerekir; geliştirme Node 26 ile yapıldı.
- **ffmpeg:** `winget install Gyan.FFmpeg`. Sadece pipeline'ın kare kesen adımları için gerekir.
- **git.**

## 1. Demo: web ekranları (ek kurulum yok)

```powershell
python app/web/server.py 8765
```

Uygulama http://localhost:8765 adresinde açılır. Desktop uygulamasında `.claude/launch.json` içindeki "egitim-web" ayarı ile de başlatılabilir.

- `#/m`: Onay mühendisinin ekranları.
- `#/t`: Teknikerin ekranları. Tekniker eğitimi yalnızca durumu "yayında" ise görür.
- "Düzeltme gerekli" notu adımı ya da soruyu arka planda yeniden üretir (`revise.py`). Bunun için `app/.env` içinde anahtar, adımlarda ayrıca ffmpeg ve `app/video` içinde `npm install` gerekir. Her not az miktarda kredi harcar; sonuç yine mühendis onayı bekler.
- Onay ve yayın kayıtları `app/data/ram/review.json` dosyasında, sınav sonuçları `app/data/ram/results.json` dosyasında tutulur.

## 2. Pipeline (Python)

```powershell
python -m venv app/pipeline/.venv
app/pipeline/.venv/Scripts/python -m pip install -r app/pipeline/requirements.txt
Copy-Item app/.env.example app/.env
```

`app/.env` dosyasına Eachlabs anahtarını **kullanıcı kendisi** yazar. Anahtarı isteme, ekrana basma, commit'leme. `.env` dosyası `.gitignore` içinde.

Bütün model çağrıları (LLM, TTS, ses dökümü) `app/pipeline/eachlabs.py` üzerinden tek anahtarla gider. Komutlar `app/pipeline` klasöründe çalıştırılır. Örnek vaka `../data/ram`:

| Sıra | Komut | Ürettiği |
|---|---|---|
| 1 | `python extract_steps.py ../data/ram` | `steps.json` (adımlar + yazım düzeltmesi) |
| 2 | `python jira_export.py ../data/ram/steps.json` | anahtar kareler + `jira_import.csv` |
| 3 | `python make_quiz.py ../data/ram` | `quiz.json` |
| 4 | `python narration.py ../data/ram` | seslendirme + kelime zamanları (`narration.json`) |
| 5 | `python plan_anim.py ../data/ram ../library/devices/lenovo_thinkpad_t480.json` | `anim.json` (şema animasyon planı) |
| 6 | `python build_scene.py ../data/ram tr` | `app/video/public/ram/scene_tr.json` |

Adımlarla ilgili notlar:

- **Hazırlık elle yapıldı:** Ham videoyu 720p'ye çevirme, sesi ayırma ve ses dökümü (`transcript.json`) şimdilik tek bir betikte değil. RAM vakası için bu çıktılar repoda hazır.
- **Kredi harcar:** 1, 3, 4 ve 5. adımlar Eachlabs kredisi harcar. Gerek yoksa tekrar çalıştırma, repodaki çıktılar günceldir.
- **Parametreler:** Bir adımın parametrelerinden emin değilsen o betiğin başındaki açıklamayı oku.

## 3. Eğitim videosu (Remotion)

```powershell
cd app/video
npm install
npx remotion render src/index.ts Egitim out/ram_tr.mp4 --props=public/ram/scene_tr.json --concurrency=8 --scale=1.5
```

- Çıktı 1920x1080 ve yaklaşık 2,5 dakikalık bir video. Render birkaç dakika sürer, arka planda çalıştır.
- Web sunucusu bu dosyayı `/media/egitim.mp4` adresinden sunar.
- Kurala dikkat: animasyonu üretken video modeline çizdirme. LLM sahne planını (JSON) yazar, Remotion şablonları (`src/Egitim.tsx`, `src/Device.tsx`) render eder.

### 3B sürüm (Claude)

`app/data/ram_claude`: adımlar, seslendirme metni (`script.json`) ve sorular elle (Claude ile) yazıldı; her bilgi `usta` / `goruntu` / `kural` kaynağıyla etiketli. `kural` etiketliler ustadan gelmez, mühendis onayı ister.

```powershell
cd app/pipeline
.venv/Scripts/python narration.py ../data/ram_claude     # script.json varsa LLM atlanır, yalnız TTS
python build_scene3d.py ../data/ram_claude ram
cd ../video
npx remotion render src/index.ts Egitim3D out/ram_3d.mp4 --gl=angle --concurrency=6
```

T480'in parametrik 3B modeli `src/three/Laptop.tsx`, adım animasyonları `src/three/state.ts` içinde. Render yaklaşık 8 dakika sürer.

## Repoda olmayanlar

- **`app/.env`:** Herkes kendi anahtarını yazar.
- **`node_modules/` ve `.venv/`:** Yukarıdaki kurulum komutlarıyla gelir.
- **`work_video/` içindeki 1080p ham video:** 99 MB, GitHub sınırına çok yakın olduğu için repoda yok. Pipeline'ın kullandığı 720p kopyası `app/data/ram/video_720p.mp4` olarak repoda.
- **CNC ve torna videolarının tam boy render'ları:** Repoda yalnız `_kucuk` kopyaları var. Tam boyu `npx remotion render src/index.ts Egitim3D out/torna_tr.mp4 --props=public/torna/scene_3d.json --gl=angle` ile yeniden üretilir.
- **İSO ham üye listesi:** Repoda yalnız pazar özeti (`iso_meslek_ozet.csv`) var.

## Kurallar

- Hiçbir eğitim mühendis onayı olmadan "yayında" durumuna geçmez. Ajan mühendis yerine onay vermez, yayınlamaz, sahte sınav sonucu göndermez. Test kaydı açtıysan sonra sil.
- `İstanbul sanayi odası veriler/` klasöründeki dosyalar kaynak veridir. Değiştirme, kopyası üzerinde çalış.
- Dosyalara Türkçe karakter yazarken UTF-8 kullan.
- Git Bash'ten curl ile Türkçe JSON gönderme; Python `urllib` kullan.
