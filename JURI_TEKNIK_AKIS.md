# Teknik akış: jüri soru-cevap notu

Örnek: Lenovo ThinkPad T480 RAM değişimi videosu (3:22, İngilizce anlatım). Rakamlar bu videoda ölçüldü.

## Tek cümle

Videoyu anlamayı LLM'ler yapıyor, videoyu çizmeyi kod yapıyor, yayına almayı mühendis yapıyor. Çalışma anında hiçbir adım bir insanın ya da kodlama ajanının elini gerektirmiyor; her aşama bir API çağrısı ya da deterministik bir betik.

## Aşamalar

| # | Aşama | Ne yapıyor | Kim yapıyor | Betik | Çıktı | Ölçülen |
|---|---|---|---|---|---|---|
| 1 | Hazırlık | 720p'ye çevirir, sesi ayırır (16 kHz mono), her 2 sn'de kare alır, kareleri zaman damgalı paftalara dizer | ffmpeg | (şimdilik elle, tek betiğe alınacak) | `video_720p.mp4`, `audio.wav`, `sheets/` | saniyeler |
| 2 | Ses dökümü | Ustanın anlattığını zaman damgalı cümlelere çevirir, dili kendisi tanır | Deepgram Nova-3 (eachlabs) | `eachlabs.py` | `transcript.json` | **$0,015**, birkaç sn |
| 3 | Adım çıkarma | Döküm + kare paftalarından adımları şemaya göre çıkarır: eylem, alet, kritik nokta, güvenlik, usta notu, zaman aralığı, güven seviyesi | Gemini 3.6 Flash (eachlabs LLM Router) | `extract_steps.py` | `steps.json` (taslak) | **< $0,01** |
| 4 | Yazım düzeltme | Tüm Türkçe metinlerde yazım ve ek hatalarını düzeltir. Anlamı çok değiştiren düzeltmeyi reddeder, işaretler | Gemini + `difflib` benzerlik kontrolü | `proofread.py` | aynı dosya, temiz metin | < $0,01 |
| 5 | Doğrulama | Şema kontrolü: id sırası, zorunlu alanlar, anahtar kare aralık içinde mi | kod | `jira_export.py` | hata ya da onay | anında |
| 6 | Mühendis onayı | Adım listesini, anahtar kareleri, şemayı görür; düşük güvenli alanlar işaretli. Onay olmadan hiçbir şey yayına girmez | **insan** | (onay ekranı yapılacak) | `approved_by` dolu | |
| 7 | Animasyon planı | Her adım için görünüm (alt/iç/gerçek görüntü), hareket (vida gevşet, batarya kaydır, modül tak...) ve odak noktalarını seçer. Sadece kütüphanede olan parça ve hareketler kabul edilir | Gemini + kod doğrulaması | `plan_anim.py` | `anim.json` | < $0,01 |
| 8 | Sahne planı | Adımlar + animasyon planı + cihaz şeması → Remotion'a girdi. Sahne süresi Türkçe okuma süresinden hesaplanır, diğer diller aynı zaman çizgisini kullanır | kod (+ çeviri için Gemini, terim sözlüğü kilitli) | `build_scene.py` | `scene_tr.json`, `scene_en.json` | çeviri < $0,01 |
| 9 | Render | Şablonlarla videoyu çizer: başlık, adım kartı, cihaz şeması animasyonu, gerçek görüntü kutusu, uyarılar, usta notu, özet | Remotion (React) | `video/src/Egitim.tsx`, `Device.tsx` | `ram_tr.mp4` | 3 dk video, dizüstünde **5 dk** |
| 10 | Quiz | Onaylı adım listesinden (videodan değil) soru üretir; her soru bir adıma bağlı. Şık dağılımını ve karıştırmayı kod yapar, yazımı 4. aşama düzeltir | Gemini + kod | `make_quiz.py` | `quiz.json` | < $0,01 |
| 11 | İş akışı | Adımları Jira'ya aktarılabilir Epic → Task yapısına çevirir; kritik noktalar kontrol listesi | kod | `jira_export.py` | `jira_import.csv`, `adimlar.md` | anında |

**Video başına model maliyeti: yaklaşık 3–5 sent.** Render maliyeti sunucuda dakika başına sent mertebesinde (Remotion Lambda).

## Cihaz kütüphanesi

`app/library/devices/lenovo_thinkpad_t480.json`: cihazın alt ve iç görünüşü, parçalar, vida ve yuva noktaları (0–1 koordinatlı). Animasyon bu dosyadan çizilir. Bir makine modeli bir kez girilir, onaylanır, aynı modeli kullanan bütün fabrikalar hazır kullanır.

## Neden üretken video modeli kullanmıyoruz

- Üretken model aleti, yönü, düğmeyi yanlış çizebilir; her çıktı farklıdır.
- Tek bir düzeltme diğer sahneleri de değiştirir.
- Bizde LLM sadece plan (JSON) yazar, çizimi kod yapar: **aynı JSON her zaman aynı videoyu verir**, sadece değişen sahne yeniden render edilir, mühendisin onayladığı şey tam olarak yayına giren şeydir.

## Beklenen sorular

- **"Bu sizin elinizle mi oluyor?"** Hayır. Her aşama API ya da betik. Firma videoyu yükler, mühendis onaylar. Bugün prototipte iki aşama (hazırlık ve aşamaların sırayla çağrılması) elle tetikleniyor; ikisi tek bir betik ve iş kuyruğuyla otomatikleşiyor.
- **"AI yanlış adım çıkarırsa?"** Mühendis onayı zorunlu. Model emin olmadığı alanı işaretliyor. Örnek: Gemini bu videoda aşınmış vida tutucusu uyarısını kaçırdı; onay ekranı tam olarak bunu yakalamak için var. Yazım ve şık dağılımı gibi işleri mühendise bırakmıyoruz, otomatik düzeltiliyor; mühendis sadece bilgi doğruluğuna bakıyor.
- **"Animasyon yanlış çizilirse?"** Animasyon serbest üretim değil; kütüphanedeki onaylı şemadan ve izin verilen hareketlerden oluşuyor. Şema da onaydan geçiyor.
- **"Her makine için şema kim çiziyor?"** İlk aşamada LLM anahtar karelerden taslak çıkarır, mühendis noktaları sürükleyip düzeltir. Karmaşık makinelerde ilk kurulumda bizim ekip hazırlar; kütüphane müşteri sayısıyla büyür.
- **"Kamera kötüyse?"** Ana görüntü şema animasyonu, kamera kalitesine bağlı değil. Gerçek görüntü sadece tanıma için küçük bir kutuda; ekran ve menü adımlarında ana görüntüye geçiyor.
- **"Çok dil nasıl?"** Türkçe zaman çizgisi sabit, diğer dillerde sadece metin değişiyor. Çeviri terim sözlüğüyle kilitli. Video yeniden kurgulanmıyor.
- **"Sağlayıcıya bağımlı mısınız?"** Hayır. Modeller eachlabs üzerinden tek anahtarla çağrılıyor (OpenAI uyumlu uç nokta); model adı değiştirilerek Gemini, Claude ya da GPT'ye geçilebiliyor.

## "Bu akışı Claude da kurar, farkınız ne?"

**Kabul et, sonra çevir:** "Evet, kurar. Biz de bu prototipi birkaç saatte kurduk. Bu yüzden ürünümüz akış değil."

Fark akışın etrafındaki şeyler:

1. **Hedef müşterinin alternatifi kendi IT'si değil, hiçbir şey.** 10–249 çalışanlı bir fabrikada bu düzeni kuracak ekip yok. Bugünkü alternatif ustanın yanına yeni elemanı vermek ya da WhatsApp'tan video atmak.
2. **Sorumluluk zinciri.** Mühendis onayı, kim neyi ne zaman onayladı kaydı, İSG eğitim kayıtlarının denetime hazır olması. Bir betik bunu vermez.
3. **Operatör tarafı.** QR ile makinede açılan talimat, quiz, yetkinlik matrisi, usta çağır, tehlike bildir. Video üretmek işin yarısı; doğru kişiye doğru makinede ulaştırmak diğer yarısı.
4. **Büyüyen makine kütüphanesi.** Her onaylı makine şeması sonraki müşteri için hazır. Kopyalanabilen kod, kopyalanamayan veri.
5. **Bakım.** Modeller ve fiyatlar her ay değişiyor. Firma bunu takip etmek zorunda kalmıyor; biz değiştiriyoruz.

## Veri dışarı çıkmasın isteyen firmalar (kurum içi kurulum)

- Mimari buna hazır: model çağrıları tek bir OpenAI uyumlu uç noktadan geçiyor. Adresi firmanın kendi sunucusundaki bir model sunucusuna (ör. vLLM, Ollama) çevirmek yeterli. ffmpeg ve Remotion zaten yerelde çalışıyor.
- Yerelde ses dökümü: Whisper. Adım çıkarma: açık ağırlıklı görsel dil modelleri (Qwen-VL, Gemma vb.). Türkçe usta anlatımında kalitesi **test edilmedi**; bulut modellerinden düşük olabilir, GPU gerekir.
- Ara seçenek: bulutta kalıp sağlayıcıyla veri saklamama sözleşmesi ve bölge kısıtı. Kurum içi kurulumdan çok daha ucuz.
- Konumlandırma: çekirdek iş KOBİ'ye bulut abonelik. Kurum içi kurulum, savunma ve Ar-Ge firmaları için ayrı ve pahalı bir kurumsal paket. Erken aşamada ana odak değil.

## Bilinen sınırlar (dürüstçe söylenecek)

1. Hazırlık ve aşamaların sıralı çalıştırılması henüz tek betik değil.
2. Onay ekranı ve şema düzenleyicisi henüz yok.
3. Şablonlarda taşma kontrolü kısmen var (çok uyarıda yazı küçülüyor), genel bir otomatik görsel kontrol yok.
4. Cihaz şeması şimdilik sadece T480 için ve karelerden elle ölçüldü.
5. Demo videosu internetten; gerçek pilotta ustanın kendi telefon videosu kullanılacak.
