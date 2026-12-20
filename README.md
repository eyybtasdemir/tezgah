# Tezgah

**Usta videosundan onaylı fabrika eğitimi.**

![Tezgah paneli](docs/tezgah_panel.jpg)

Ustanın telefonla çektiği kısa bir iş videosu, mühendis onayından geçen adım adım bir eğitime dönüşür. Eğitimde seslendirmeli video, kontrol listesi ve senaryo soruları bulunur.

Sistem videodan adımları çıkarır ve her bilgiye kaynağını yazar: **usta** (konuşmadan), **görüntü** (videodan) veya **firma kuralı** (prosedürden). Firma kuralları "onay bekliyor" etiketi taşır. Mühendis onaylamadan hiçbir eğitim yayına çıkmaz.

## Ürün videosu

[![Tezgah ürün videosu: ustanın çekimi, yapay zekâ anlatımı ve quiz'i (TR/AR), çalışanlara atama](docs/tezgah_urun_videosu_kapak.jpg)](docs/tezgah_urun_videosu.mp4)

37 saniyelik akış: ustanın gerçek çekimi, ondan üretilen Türkçe ve Arapça anlatım ile quiz, ardından eğitimin çalışanlara atanması. Görsele tıklayınca video açılır.

## Örnek çıktılar

Videolar `app/video/out/` klasöründe. GitHub'da dosyayı açıp "View raw" ile izleyebilirsiniz.

| Eğitim | Dil | Dosya |
|---|---|---|
| RAM değiştirme, 3B model | TR | [ram_3d_kucuk.mp4](app/video/out/ram_3d_kucuk.mp4) |
| RAM değiştirme, şema animasyonu | TR | [ram_tr_kucuk.mp4](app/video/out/ram_tr_kucuk.mp4) |
| CNC takım değiştirme | TR / EN / AR | [TR](app/video/out/cnc_tr_kucuk.mp4) · [EN](app/video/out/cnc_en_kucuk.mp4) · [AR](app/video/out/cnc_ar_kucuk.mp4) |
| Tornaya parça bağlama | TR | [torna_tr_kucuk.mp4](app/video/out/torna_tr_kucuk.mp4) |

CNC ve torna örneklerinde ustanın gerçek videosu oynar. Görüntünün karanlık kaldığı ya da çekimin bittiği yerde, aynı kamera açısından 3B modele kesintisiz geçilir ve anlatım yapay zekâ seslendirmesiyle sürer.

## Nasıl çalışır

1. **Konuşmadan yazıya:** Ustanın sesi kelime zamanlarıyla birlikte yazıya dökülür.
2. **Adım çıkarma:** LLM adımları, uyarıları ve "bitti sayılır" ölçütlerini kaynak etiketleriyle JSON olarak yazar.
3. **Seslendirme:** Türkçe, İngilizce ve Arapça seslendirme üretilir.
4. **Video:** LLM yalnız sahne planını (JSON) yazar. Remotion ve Three.js şablonları videoyu render eder. Üretken video modeli kullanılmaz, bu yüzden makine ve adımlar tutarlı kalır.
5. **Onay:** Tekniker ve mühendis web ekranlarında eğitimi inceler. Gerekirse düzeltme notu bırakır; ilgili adım ya da soru yeniden üretilir. Yayın kararını mühendis verir.

## Tech stack

| Katman | Teknoloji |
|---|---|
| Yapay zekâ modelleri | [Eachlabs](https://eachlabs.ai) üzerinden: Deepgram Nova-3 (konuşmadan yazıya, kelime zamanlı), Gemini 3.6 Flash (adım çıkarma, yazım düzeltme, quiz, sahne planı, düzeltme), Gemini 3.8 Flash TTS (TR/EN/AR seslendirme) |
| Pipeline | Python 3, ffmpeg (kare ve ses işleme) |
| Video | Remotion 4, React 19, TypeScript |
| 3B | Three.js, React Three Fiber (`@remotion/three`), koddan modellenen makineler (dizüstü, CNC, torna) |
| Web | Bağımlılıksız Python HTTP sunucusu, düz HTML/CSS/JavaScript |
| Dışa aktarma | Jira CSV (adımlar ve anahtar kareler) |

## Klasörler

| Yol | İçerik |
|---|---|
| `app/pipeline/` | Python hattı: yazıya dökme, adım çıkarma, quiz, seslendirme, sahne planı, düzeltme |
| `app/video/` | Remotion projesi: şema ve 3B şablonlar (`src/three/`: dizüstü, CNC, torna) |
| `app/web/` | Tekniker ve mühendis ekranları (bağımlılıksız Python sunucusu) |
| `app/data/<eğitim>/` | Her eğitimin adımları, senaryosu, seslendirme zamanları ve çevirileri |

## Çalıştırma

```
python app/web/server.py 8765
```

Ardından tarayıcıda http://localhost:8765 adresini açın. Pipeline ve video kurulumu için bkz. [KURULUM.md](KURULUM.md).
