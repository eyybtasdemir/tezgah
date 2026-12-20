# Devir Notu: Usta Videosundan Onaylı Fabrika Eğitimi

_Hazırlanma: 20.12.2026, hackathon gecesi. Tema: "Sanayi ve Finans ekseninde verimlilik"._
_Bu not, Claude Code oturumunun bağlamı sıfırdan kurmasına gerek kalmasın diye yazıldı._

---

## 1. Ürün tek paragrafta

Yönetici, ustanın telefonla çektiği kurgusuz anlatım videosunu panele yüklüyor. AI videodan işlem adımlarını, aletleri, kritik noktaları ve güvenlik uyarılarını çıkarıyor. Bunlar sorumlu mühendisin onayından geçtikten sonra şablon tabanlı, sade bir animasyonlu talimat videosuna dönüştürülüyor. Video birden fazla dilde sunuluyor, otomatik bir quiz üretiliyor. Eğitim kişilere ya da rollere (ör. frezeciler) atanıyor. Her makineye bir QR kod yapıştırılıyor: operatör QR'ı okutup o makinenin talimatını açıyor, quiz çözüyor, tek tuşla usta çağırıyor ya da tehlike bildiriyor. Yönetici kimin hangi makinede yetkin olduğunu panelden görüyor.

Cihaz kurulumu yok. İşçi-işveren aracı platformu değil. Aktif makine ya da çalışan sayısına göre aylık abonelik.

Fikir, ihale tedarik zinciri fikrinden pivot edilerek geldi (bkz. `ihale-fikri-ozet.md`, varsa).

---

## 2. Problem ve doğru rakamlar

Kaynak: İdenfit, "Türkiye'de Çalışan Devir Hızı 2026" (315 şirket, 15 sektör, Ocak–Ekim 2026).

| Gösterge | Değer | Not |
|---|---|---|
| Genel yıllık devir hızı | %56,9 | Tüm sektörler |
| Mavi yaka devir hızı | %63,5 | **Tüm sektörlerin mavi yaka ortalaması, sadece sanayi değil** |
| Beyaz yaka devir hızı | %37,9 | Mavi yaka ≈ 1,7 katı |
| Üretim ve sanayi genel devir hızı | %48 | Otomotiv %48,1 |
| İnşaat / turizm mavi yaka | %105,2 / %88,2 | %63,5'i yukarı çeken sektörler |
| İlk 3 ayda ayrılanlar | %42,1 | Tüm sektörler. 3–6 ay %15,6, 6–12 ay %13,7 |

**Pitch metninde düzeltilmesi gereken:** "Sanayide mavi yaka devir hızı %63,5" ifadesi kaynağa göre yanlış. Önerilen cümle:

> "Türkiye'de mavi yakalı çalışanların yıllık devir hızı %63,5'e ulaşıyor ve bu oran beyaz yakalıların yaklaşık 1,7 katı. Üretim ve sanayide genel devir hızı %48. İşten ayrılanların %42'si ilk üç ayını bile doldurmuyor."

**İddia düzeltmesi:** "Bu kaybı durduruyor" değil, "her yeni elemanın maliyetini düşürüyor" ya da "bu kaybı küçültüyor". İlk üç aydaki ayrılmaların sebebi çoğu zaman maaş ve çalışma koşulları, eğitim değil.

Saha gözlemi: Fabrika sahibi bir arkadaş en büyük kaybın insan kaynaklı süreçlerden geldiğini söyledi (dikkat dağınıklığı, gecikmeler, hastalık, acemi operatör hataları).

---

## 3. Pazar (klasördeki İSO verisi)

`İstanbul sanayi odası veriler/` klasöründeki İstanbul Sanayi Odası üye verilerinden (buyukluk/*.csv, id bazında tekil sayım):

| Çalışan sayısı | Firma |
|---|---|
| 1–9 | 1.256 |
| 10–49 | 14.834 |
| 50–249 | 3.649 |
| 250+ | 514 |
| **Toplam** | **20.253** |

- Hedef segment (10–249 çalışan): **18.483 firma**.
- Makine, metal, plastik ve elektrik ağırlıklı meslek grupları (35, 40–47, 32–34, 36–37, 48–49, 52–54): toplam **6.884 firma**, bunların **6.226**'sı 10–249 çalışan aralığında.
- En kalabalık gruplar: dış giyim (1.803), iç giyim (1.018), özel amaçlı makine (761), genel amaçlı makine (674), plastik enjeksiyon (670).
- Sınırlar: Bu veri sadece İSO üyelerini ve İstanbul'u kapsıyor. Türkiye geneli bunun birkaç katı. Hangi meslek gruplarının dahil edileceği bir varsayım, istenirse değiştirilebilir.

---

## 4. Rakipler ve fark

Kategori: "connected worker" / "digital work instructions". Videodan talimat üretme özelliği büyük oyuncularda zaten var:

- **Poka (IFS):** "Video to Work Instruction" özelliği, çok dilli çeviri, 3.000'den fazla saha.
- **Dozuki:** CreatorPro AI, ustanın gösteriminden SOP üretiyor. Rol bazlı eğitim ve yetkinlik takibi var.
- **Augmentir:** Talimatı çalışanın yetkinliğine göre uyarlıyor.
- **Strivr WorkWise:** Prosedür videolarını adım adım görsel talimatlara dönüştürüyor.
- **SwipeGuide:** Yıllık sözleşmeyle aylık 745 avrodan başlıyor (fiyat referansı).
- Diğerleri: Tulip, Azumuta, Manual.to.

**Konumlanma ve fark:**
1. Türkiye'deki 10–249 çalışanlı KOBİ'ler. Global oyuncular büyük şirketlere avro bazlı fiyatlarla satıyor.
2. Türkçe ve çalışanların kendi dillerinde, Türk fabrika terimleriyle.
3. **Mühendis onayı zorunlu:** AI içeriği yayına almıyor, sorumluluk netleşiyor.
4. **Paylaşılan makine modeli kütüphanesi:** Aynı marka ve model makineyi kullanan fabrikalar hazır temel eğitimleri kullanabiliyor. Müşteri arttıkça kütüphane büyüyor.
5. **TL tasarruf ekranı:** Yetkinliğe ulaşma süresi, kazanılan usta saati, oryantasyon dönemindeki hurda ve duruş. Temanın finans kısmına doğrudan cevap.
6. **Mevzuat kancası (doğrulanacak):** İSG eğitim kayıtları ve bazı meslekler için mesleki yeterlilik belgesi. "Eğitim kayıtları denetime hazır."

**Kopyalanma riski:** Yazılım katmanı tek başına kopyalanabilir. Asıl fark müşteri segmenti, yerel dil ve terminoloji, onay süreci ve zamanla büyüyen makine kütüphanesi.

---

## 5. Ürün akışı

**Roller:** Yönetici, Sorumlu Mühendis, Usta, Operatör.

1. **Yükleme:** Yönetici ya da usta videoyu yükler, makineyi ve rolü seçer.
2. **İşleme:** Ses dökümü → adım çıkarma → anahtar kareler.
3. **Onay 1 – adım listesi:** Mühendis metin ve anahtar karelerle adım listesini görür. Modelin emin olmadığı alanlar işaretlidir. Düzeltmeyi serbest metinle yazar. Sistem değişikliği JSON Patch olarak gösterir, mühendis onaylar.
4. **Render:** Onaylı listeden sahne planı (JSON) → Remotion → video. Çeviri, altyazı, istenirse seslendirme.
5. **Onay 2 – video:** Mühendis videoyu izler. Düzeltme gerekirse 3. adıma döner, sadece değişen sahneler yeniden render edilir.
6. **Quiz:** Onaylı adım listesinden üretilir (videodan değil).
7. **Atama:** Kişiye ya da role. Kural tabanlı otomatik atama da mümkün.
8. **Çalışan uygulaması:** Atanan eğitimler, quizler, QR ile makine talimatı, "usta çağır", "tehlike bildir".
9. **Yetkinlik paneli:** Çalışan × makine matrisi, quiz sonuçları, son eğitim tarihi.
10. **Finans paneli:** Eleman başına yetkinliğe ulaşma süresi, usta saati, hurda ve duruş tahmini, TL karşılığı.

**Cihaz stratejisi:** Birçok fabrikada üretim alanında telefon yasak olabilir. Bunu arkadaş fabrikada doğrula. Yasaksa makine başına sabit tablet ya da kiosk ilk aşamaya alınmalı.

---

## 6. Video üretim hattı

### İlke
Animasyonu üretken bir video modeline **çizdirme**. LLM sadece videoyu anlasın ve sahne planı yazsın. Videoyu kodla çizilmiş sabit şablonlar üretsin. Sebepler: üretken video aleti, yönü ya da düğmeyi yanlış çizebilir, çıktılar tutarsız olur ve tek bir düzeltme diğer sahneleri de değiştirebilir. Şablon tabanlı render deterministik: aynı JSON her zaman aynı videoyu verir.

### Adımlar
1. **Hazırlık:** ffmpeg ile standart formata çevir (ör. 720p, H.264, `-preset veryfast`), sesi ayır (16 kHz mono WAV).
2. **Ses dökümü:** Zaman damgalı. Seçenekler: faster-whisper ya da whisper (yerel, model ağırlığı indirilir), ya da bir bulut API'si.
3. **Video anlama:** Gemini'nin video anlama özelliği videoyu bölümlere ayırıp zaman damgalarına referans verebiliyor. Model adlarını güncel dokümantasyondan kontrol et, sık değişiyor. Alternatif: ffmpeg ile her 1–2 saniyede bir kare çıkarıp döküm metniyle birlikte çok modlu bir LLM'e vermek. Sağlayıcıyı bir arayüzün arkasına sakla, kolayca değiştirilebilsin.
4. **Doğrulama:** JSON şema kontrolü. Alet adlarını kütüphaneye eşle. Düşük güvenli alanları işaretle.
5. **Anahtar kareler:** Her adımın `keyframe` zamanından ffmpeg ile kare kes.
6. **Varlık kütüphanesi:** Aletler için SVG ikonlar. Kütüphanede olmayan alet bir kez çizilir, onaylanır, eklenir.
7. **Sahne planı:** LLM onaylı adımlardan şablon seçip doldurur. Şablonlar: `TitleCard`, `StepCard`, `ToolCallout`, `CriticalPoint`, `SafetyWarning`, `RealFrameInset`, `Summary`.
8. **Render:** Remotion. Sahne JSON'u input props olarak verilir. Yerelde `npx remotion render <CompId> out.mp4 --props=./scene.json`. Ölçeklemek için Node SSR API'leri ya da Lambda (Remotion'a göre dakika başına yaklaşık 0,013 dolardan başlıyor).
9. **Çok dil:** Terim sözlüğü kilitli çeviri. Dil başına seslendirme (TTS) ve altyazı (SRT/VTT). Sahne süresini seslendirme süresi belirler.
10. **Quiz:** Onaylı adımlardan 5–8 soru. Her soru bir adıma ve kritik noktaya bağlı.

### Adım şeması (özet)

```json
{
  "machine": "string",
  "language": "tr",
  "steps": [
    {
      "id": 1,
      "start": "00:12",
      "end": "00:41",
      "action": "Parçayı mengeneye yerleştir ve sık",
      "tools": ["mengene", "tork_anahtari"],
      "unknown_tool": null,
      "critical_points": ["Parça mengene çenesine tam oturmalı"],
      "safety": ["İş mili dururken yerleştir"],
      "ppe": ["eldiven", "gözlük"],
      "keyframe": "00:30",
      "usta_notu": "Ustanın bu adımda söylediklerinin toparlanmış hali",
      "confidence": "high",
      "reason": null
    }
  ]
}
```

### Talimat: adım çıkarma

```text
Sen bir üretim mühendisliği asistanısın. Bu video bir ustanın bir makinede
yaptığı işlemi anlatıyor. Görevin videodaki işlem adımlarını verilen JSON
şemasına göre çıkarmak.

Kurallar:
- Sadece videoda görülen ya da ustanın açıkça söylediği şeyleri yaz.
  Eksik bir adımı tahmin ederek tamamlama.
- Her adım için başlangıç ve bitiş zamanını MM:SS formatında ver.
- Aletleri sadece şu listeden seç: {ALET_KUTUPHANESI}. Listede olmayan bir
  alet görürsen "unknown_tool" alanına kısa bir açıklamayla yaz.
- Güvenlik uyarılarını ve kişisel koruyucu ekipmanı ayrı alanlarda belirt.
- "usta_notu" alanında ustanın o adımda söylediklerini, anlamını
  değiştirmeden, kısa ve açık cümlelerle toparla.
- Emin olmadığın her alan için "confidence": "low" ve kısa bir "reason" yaz.
- Fabrika terim sözlüğü: {TERIM_SOZLUGU}. Bu terimleri değiştirmeden kullan.

Çıktı yalnızca şemaya uyan geçerli bir JSON olsun.
```

### Talimat: revizyon

```text
Aşağıda onaylanmış adım listesi ve mühendisin düzeltme talimatı var.
Talimatı adım listesine uygulayan bir JSON Patch (RFC 6902) üret.
- Talimatta istenmeyen hiçbir alanı değiştirme.
- Yeni bir adım ekliyorsan sonraki adımların id'lerini güncelle.
- Talimat belirsizse patch üretme, "clarification_needed" alanına
  mühendise sorulacak tek bir soru yaz.
```

---

## 7. Önerilen teknik yapı (Code oturumu için başlangıç)

Klasör önerisi (hackathon klasörü içinde):

```
hackathon/
  DEVIR_NOTU_fabrika_egitim.md
  CLAUDE.md
  İstanbul sanayi odası veriler/   (mevcut)
  app/
    pipeline/        # Python: ffmpeg, ses dökümü, video anlama, JSON doğrulama, Jira CSV
    video/           # Remotion projesi (TypeScript), şablonlar, ikonlar
    web/             # Panel + çalışan uygulaması (Next.js ya da Vite + React), PWA
    data/            # Örnek videolar, çıktılar (git'e girmez)
```

- **Dil ve araçlar:** Python (pipeline), TypeScript/React (Remotion ve web). ffmpeg sistemde kurulu olmalı. Platform Windows.
- **Veri:** Hackathon için SQLite ya da JSON dosyaları yeterli. Sonrası Postgres.
- **Sırlar:** API anahtarları `.env` dosyasında, git'e girmez.
- **Sağlayıcı soyutlaması:** `transcribe()`, `extract_steps()`, `translate()`, `tts()` arayüzleri. Demo sırasında internet sorunu olursa önceden üretilmiş çıktılarla çalışan bir "offline" mod.

---

## 8. Sıradaki iş: SSD değiştirme demosu

**Amaç:** Bir bilgisayarda SSD değiştirme videosundan iki çıktı üretmek:
1. Jira'ya kurulabilecek adım adım bir iş akışı
2. Ustanın anlattıklarını daha iyi aktaran, adım adım bir video anlatım

**Video kaynağı:** İnternetten birinin videosunu demoda kullanmak telif sorunu yaratabilir. Tercih sırası: (1) kendi videonu telefonla, kurgusuz ve sesli anlatarak çek; (2) kullanım izni açık (ör. Creative Commons) bir video kullan ve lisansını not et.

**Çıktı 1 – Jira:**
- Yapı: 1 Epic ("Dizüstü bilgisayarda SSD değişimi") → her adım bir Task → kritik noktalar ve güvenlik kontrolleri Sub-task ya da açıklamada kontrol listesi.
- Her görevde: özet, açıklama (eylem + usta notu), kabul kriteri ("Vidalar sayıldı, 6/6"), etiketler (`alet:tornavida-ph0`, `guvenlik:esd`), anahtar kare referansı ve video zaman damgası.
- Format: Jira'nın CSV içe aktarmasına uygun bir CSV. Hiyerarşi için `Issue Id` ve `Parent` sütunları kullanılabilir. Alan eşlemesi içe aktarma sırasında yapılır, Jira sürümüne göre kontrol et. Ayrıca okunabilir bir Markdown sürümü.
- İsteğe bağlı: Jira Cloud REST API ile doğrudan oluşturma (API token gerekir).

**Çıktı 2 – Video:**
- Remotion'da: başlık kartı → her adım için adım kartı + alet ikonu + gerçek kare kutusu + kritik nokta / uyarı → özet.
- Altyazı: usta notları (toparlanmış anlatım). Türkçe + bir ikinci dil.
- Seslendirme: zaman kalırsa TTS.

**Beklenen SSD adımları (sadece kontrol listesi, gerçek adımlar videodan çıkarılmalı):** cihazı kapat ve şarjdan çıkar; antistatik önlem; alt kapak vidalarını sök (vida yerlerini not et); kapağı plastik kazıyıcıyla aç; mümkünse bataryayı ayır; eski SSD'nin vidasını sök ve çıkar; yeni SSD'yi doğru açıyla tak ve sabitle; bataryayı bağla; kapağı kapat; BIOS'ta SSD'nin görüldüğünü doğrula; işletim sistemini kur ya da klonla.

---

## 9. Hackathon MVP ve demo senaryosu

**Kapsam:**
1. Önceden çekilmiş bir ya da iki video (SSD + mümkünse bir makine işlemi)
2. Canlı adım çıkarma → onay ekranı (adım listesi + anahtar kareler + "düzelt" kutusu)
3. Remotion'da üç şablon (adım kartı, alet vurgusu, uyarı) ve 10–15 SVG ikon
4. İki dil, altyazıyla
5. Onaylı adımlardan otomatik quiz
6. QR → mobil sayfada makine talimatı
7. Yetkinlik paneli ve TL tasarruf ekranı (örnek verilerle)

**Jüri önünde en etkili an:** Mühendis "3. adımda önce emniyet kapağını kapat" yazar, değişiklik gösterilir ve onaylanır, sadece o sahne yeniden render edilir.

**Yedek plan:** İnternet ya da API sorunu olursa önceden üretilmiş JSON'lar ve videolarla çalışan offline mod.

---

## 10. Jüri hazırlığı

- Jüride eski REVO, şu an e2vc çalışanı bir yatırımcı var. e2vc'nin tezi: Türkiye, Orta ve Doğu Avrupa ve Baltıklardan çıkan, ilk günden global hedefleyen erken aşama kurucular. Odak alanları AI/ML, geliştirici araçları ve altyapı, fintek, kurumsal yazılım, oyun. Enis Hulli'nin sözleri: "Bütün tezimiz kurucuları ABD'ye itmek", "Yatırım yapmanın tek sebebi kurucu."
- **Global hikâye:** Çok dilli yapı ürünün içinde. Türkiye'deki göçmen işçi gerçekliği ilk kullanım senaryosu. Avrupa'nın sanayi KOBİ'leri de aynı devir hızı ve dil sorununu yaşıyor.
- **Beklenen sorular ve cevaplar:**
  - *Poka/Dozuki'den farkınız ne?* → KOBİ fiyatı, Türkçe ve yerel terimler, mühendis onayı, paylaşılan makine kütüphanesi, TL tasarruf ekranı.
  - *AI yanlış adım çizerse?* → Hiçbir içerik mühendis onayı olmadan yayına girmez. Animasyon şablon tabanlı, serbest üretim değil.
  - *Fabrikada telefon yasaksa?* → Makine başına tablet ya da kiosk.
  - *Eğitim devir hızını gerçekten düşürür mü?* → İddiamız devir hızını sıfırlamak değil, her yeni elemanın maliyetini düşürmek.
  - *KVKK?* → Kamera ile izleme yok. Yetkinlik ve quiz verileri için aydınlatma metni ve amaçla sınırlı kullanım.

---

## 11. Açık sorular ve riskler

1. Arkadaş fabrikada: Üretim alanında telefon serbest mi? Yeni elemanın yetkinliğe ulaşması kaç hafta sürüyor? Usta bu sürede günde kaç saat kaybediyor? Oryantasyon döneminde hurda ne kadar?
2. Video anlama modelinin Türkçe usta anlatımı ve atölye gürültüsündeki doğruluğu.
3. Video başına maliyet: ses dökümü + video anlama + render + TTS.
4. İSG eğitimi ve mesleki yeterlilik mevzuatının güncel kapsamı (satış kancası olarak kullanılacaksa).
5. Animasyonun gerçekten değer katıp katmadığı. Gerçek video + üst katman (adım numarası, alet adı, uyarı) daha iyi olabilir.
6. Makine kütüphanesi için içerik paylaşımının fabrikalar açısından kabul edilebilirliği (rekabet ve gizlilik).
