# İhale Tedarik Zinciri Fikri: Özet ve Devir Notu

_Tarih: 19.12.2026. Hackathon teması: "Sanayi ve Finans ekseninde verimlilik"._

## 1. Fikir tek cümlede

Kamu ihalelerinin (EKAP) tedarik zincirini görünür kılıp her halkaya doğru zamanda iş fırsatı sunmak. Ürün sadece "ihaleye gir" demiyor. İhaleyi kazanan firmanın kime ve neye ihtiyaç duyacağını çıkarıp alt yüklenicileri, tedarikçileri ve distribütörleri, teklif öncesinde ve ihale sonrasında, doğru firmayla eşleştiriyor.

## 2. Neden düz "ihale takip" değil

- Takip ve bildirim pazarı dolu: ihale.com.tr / ekap.com (Ihale Yazılım), ihalepro, ihaledekiler. Akbank, Kurumsal İnternet Şube'de AI eşleştirmeli ihale önerilerini ücretsiz sunuyor. EKAP'ın resmî uygulaması da bildirim gönderiyor.
- Teknik giriş bariyeri neredeyse yok: EKAP v2'nin JSON API'si var ve açık kaynak `ihale-mcp` projesi bunu kullanıyor.
- ABD'deki karşılığı CLEATUS (cleat.ai). Bul → teklif ver → kazan sürecinin tamamını kapsıyor. Mayıs 2026'da 4 milyon dolar seed aldı, turu Las Olas VC ve **REVO Capital** birlikte yönetti. Kurucuları Yiğit Güney, Erik Sherman, Mithat Çakmak. Diğer ABD oyuncuları: GovDash (30M$), Vultron (22M$ toplam), Procurement Sciences (10M$ A serisi).
- Türkiye farkı: ihaleler çoğunlukla standart form ve en düşük fiyatla sonuçlanıyor. Bu yüzden "teklifi AI yazsın" kısmının değeri düşük. Değer yeterlik kontrolüne, belge eksiklerini bulmaya, fiyat istihbaratına ve tedarik zinciri eşleştirmesine kayıyor.

## 3. Ürün katmanları

1. **Veri:** İlanlar, ihale dokümanları (idari ve teknik şartname), sonuç ilanları. Kamuya açık, fark yaratan kısım değil.
2. **Ayrıştırma:** Şartnameyi iş kalemlerine bölmek (donanım, kurulum, lisans, kablolama, eğitim...) ve alt yüklenici izni ile limitlerini çıkarmak. Teknik olarak en zor ve en değerli kısım.
3. **Eşleştirme:**
   - *Teklif öncesi:* KOBİ'ye "bu ihalede alt yüklenici izni var, şu kalem senin alanın, bu tür ihaleleri genelde şu firmalar kazanıyor", distribütöre "önümüzdeki iki hafta içinde teklif tarihi olan sunucu ihaleleri ve muhtemel istekliler".
   - *İhale sonrası:* "X firması ihaleyi kazandı, ihtiyaç listesi bu" + iletişim e-postası taslağı.

**Rekabet avantajı:** Kamuya açık veri sadece işin başını ve sonunu (kazanan, bedel) gösteriyor. Kimin kimden ne aldığı hiçbir yerde yayınlanmıyor, bu bilgi ancak kullanıcılardan gelir. Kullanıcı arttıkça eşleştirmeler isabetlenir. Bir rakip aynı EKAP verisini çekse bile bu birikmiş bilgiyi kopyalayamaz.

## 4. Mevzuat bulguları (zamanlamayı belirliyor)

- **Alt yüklenici** = işin bir bölümünü idarenin izniyle yüklenici adına yapan kişi. İdarenin onayı şart, işin tamamı devredilemez, idare tek bir alt yükleniciye ve tüm alt yüklenicilere verilecek iş için sözleşme bedelinin yüzdesi olarak üst sınır koyabilir.
- **Yapım ve hizmet işleri:** İdare isterse istekli, alt yükleniciye yaptırmayı düşündüğü işleri teklifte belirtir. Alt yüklenici listesi sözleşme öncesinde onaya sunulur. Yani ortaklar çoğu zaman **ihale kazanılmadan önce** seçiliyor, bu yüzden en değerli an **ilan aşaması**.
- **Mal alımı:** Distribütörden parça almak alt yüklenicilik değil, normal tedarik, idarenin izni gerekmez. Kurulumu başka firmaya yaptırırsan o firma alt yüklenici olur.
  - Dikkat: Mal alımı yönetmeliği md. 38'e göre idare yetkili satıcı ya da imalatçı belgesi isteyebilir. Bu durumda marka ve distribütör ilişkisi teklif öncesinde önem kazanır.
  - Entegratörler fiyatı teklif öncesinde distribütörden alıyor (proje kaydı / özel fiyat). İhale sonrası distribütör iletişimi çoğu zaman geç kalır. İşe yaradığı durumlar: stok veya teslim sorunu, kur değişimi, teklifte detaylandırılmamış küçük kalemler.
- **Alt yüklenici iş deneyim belgesi:** KİK'in standart formları arasında "İş Deneyim Belgesi (Alt Yüklenici İş Bitirme)" var. KOBİ için büyüme yolu argümanı: alt yüklenici olarak deneyim kazanır, sonra doğrudan ihaleye girer.
- **Doküman erişimi:** İlanlı ihalelerde doküman EKAP'ta bedelsiz görülebiliyor. Teklif verecek firmanın dokümanı EKAP hesabıyla e-imza ile indirmesi zorunlu. Bedelsiz indirme istekli olabilecek sıfatı kazandırmıyor. İlansız ihalelerde dokümanı sadece davet edilenler görebiliyor.
- **Rekabet hukuku:** Rekabet Kurumu ihalelerde danışıklı fiyatı AI ile izlediğini açıkladı. Ürün sadece eşleştirme yapmalı, firmalar arasında fiyat bilgisi taşımamalı.

## 5. Pazar rakamları (KİK 2025 Kamu Alımları İzleme Raporu)

| Gösterge | Değer |
|---|---|
| Toplam kamu alımı | 3,23 trilyon TL |
| 4734 kapsamında | 2,448 trilyon TL, 62.049 ihale |
| İstisna kapsamında | 477 milyar TL, 18.671 ihale (%62,8'i savunma ve güvenlik) |
| Doğrudan temin | 305 milyar TL, 1.701.034 alım (küçük tutarlı) |
| Usul dağılımı (adet) | %70,35 açık ihale (yaklaşık 43.650 ihale), %29,50 pazarlık, %0,15 belli istekliler |
| Usul dağılımı (tutar) | Yaklaşık %62 açık ihale, %37,2 pazarlık (911,3 milyar TL, bunun yaklaşık 869,6 milyarı 21/b) |
| 2024 açık ihale sayısı | 40.189 |
| Kamu İhale Bülteni'nde yayımlanan ilan | 59.388 (günde ortalama yaklaşık 160) |
| Yüklenici / sözleşme | 38.426 yüklenici, 156.490 sözleşme, 9.270 idare |
| İptal | Doğrudan temin hariç 150.811 ihaleden 23.941'i ihale tarihinden sonra iptal edildi |
| EKAP'a kayıtlı | 55.000+ kurum, 300.000 firma, yaklaşık 1,5 milyon kullanıcı |
| Kamu BİT yatırım ödeneği (2026) | 328 proje, 58,48 milyar TL (BTK 7,59 milyar TL ile ilk sırada) |

**Henüz bulunamayan:** BT dikeyindeki ihale sayısı. KİK raporları sektör kırılımı vermiyor. EKAP'ta OKAS filtresiyle sayılabilir: 30200000 bilgisayar ekipmanı, 48000000 yazılım, 72000000 BT hizmetleri, 32400000 ağlar.

## 6. Kapsam (MVP)

| Katman | Görünürlük | MVP'ye girmeli mi? |
|---|---|---|
| 4734 kapsamındaki ilanlı ihaleler (açık usul, ilanlı pazarlık) | İlan ve doküman EKAP'ta | **Evet, ana hedef** |
| İlansız pazarlık, belli istekliler | Sadece davet edilenler görür | Hayır |
| İstisna (savunma, KİT, belediye şirketleri) | Dağınık | Belki ileride |
| Doğrudan temin | Çok sayıda küçük alım | Hayır |

**Önerilen dikey:** BT donanım ihaleleri (sunucu, depolama, ağ, kurulum). Eyyub'un staj deneyimi (H200 rack, çift RTX 5090 iş istasyonları, GPU/RAM tedariki, ABD ihracat evrakı) burada kurucu-pazar uyumu sağlıyor.

**Demo akışı:** Gerçek bir EKAP sunucu ihalesi → teknik şartnameden çıkarılmış kalemler → her kalem için "teklif öncesi bunlara ulaş" ve "kazanılırsa bunlara ihtiyaç olacak" eşleşmeleri → örnek e-posta taslağı.

## 7. Gelir modeli ve tavanı

- **Önerilen:** KOBİ tarafı ücretsiz ya da çok ucuz. Distribütörler, markalar ve büyük yükleniciler ödüyor (satış fırsatı ve alt yüklenici bulma). Böylece KOBİ'nin düşük ödeme isteği sorun olmaktan çıkıyor ve KOBİ sayısı arttıkça diğer tarafa sunulan değer büyüyor.
- **Sadece abonelik senaryosu (varsayımsal, yıllık 30 bin TL abonelik):** 1.000 / 3–5 bin / 15 bin ödeyen firma için 30 / 90–150 / 450 milyon TL. Gerçekçi senaryo 42 TL/$ varsayımıyla kabaca 2–3,5 milyon dolar ARR.
- **Doğal sınırlar:** müşteri sayısı (aktif yüklenici sayısı yaklaşık 38 bin), ödeme isteği (bankaların ücretsiz özelliği), **kur riski** (gelir TL, LLM ve bulut maliyeti dolar), kamu bütçesine bağımlılık, resmî olmayan API'ye bağımlılık.
- **Tavanı yükseltme yolları:** işlem başına gelir, distribütör ve büyük firma müşterileri, benzer e-ihale sistemleri olan ülkelere açılma. İhale finansmanı da bir seçenekti ama Eyyub bu fikri beğenmedi.

## 8. Teknik notlar

- API (açık kaynak `ihale-mcp` projesinden): base `https://ekapv2.kik.gov.tr`, ihale arama `POST /b_ihalearama/api/Ihale/GetListByParameters`, OKAS listesi `/b_ihalearama/api/IhtiyacKalemleri/GetAll`. Payload'ı ihale-mcp kaynağından (`ihale_client.py`) kontrol et.
- EKAP arama sayfası `/ekap/search` arama yapınca **Cloudflare "gerçek kişi olduğunuzu doğrulayın"** kontrolü gösterebiliyor. Bu kontrol aşılmamalı. Otomatik toplu erişimin kullanım koşullarına uygunluğunu KİK'e sormak gerekiyor. Çekimi düşük frekansta yap ve cache kullan.
- Çalışanların kişisel iletişim bilgilerini toplamak KVKK açısından riskli. Firma düzeyinde iletişim (kurumsal e-posta, şirket sayfası) kullan.

## 9. Jüri ve sunum notları

- Jüride eski REVO, şu an **e2vc** çalışanı bir yatırımcı var. e2vc'nin tezi: Türkiye, Orta ve Doğu Avrupa ve Baltıklardan çıkan, ilk günden global hedefleyen erken aşama kurucular. Odak alanları AI/ML, geliştirici araçları ve altyapı, fintek, kurumsal yazılım, oyun. Enis Hulli: "Bütün tezimiz kurucuları ABD'ye itmek", "Yatırım yapmanın tek sebebi kurucu."
  - Sonuç: Sadece Türkiye'ye özgü bir fikir bu jüri için zayıf. Kurucu-pazar uyumunu ve uluslararası genişleme yolunu net anlat.
- Jürinin sorabileceği sorular: CLEATUS Türkiye'ye gelirse ne olur? Türk KOBİ'si para öder mi? Pazar ne kadar büyük? Mevcut oyuncular AI eklerse ne olur?
- Pitch cümlesi: "Türkiye'de kamu yılda 3 trilyon liradan fazla alım yapıyor, ama bu paranın ihaleyi kazanan firmadan sonra kime aktığı görünmüyor. Biz o tedarik zincirini görünür kılıp her halkaya doğru zamanda iş fırsatı sunuyoruz."

## 10. Açık sorular / sıradaki adımlar

1. BT dikeyinde ihale sayısını EKAP OKAS filtresiyle çıkar.
2. EKAP API'sinden tek bir sunucu ihalesi çek, şartnameyi indir ve kalemleri ayrıştıran bir prototip yap.
3. Staj yapılan firmaya sor: Distribütör teklif öncesinde mi seçiliyor? Fiyat ne zaman alınıyor? İhale kazanıldıktan sonra hiç distribütör değiştirildi mi?
4. Sonuç ilanlarından "bu tür ihaleleri kim kazanıyor" verisini çıkar.
5. Toplu otomatik erişim konusunda KİK'in tutumunu netleştir.

## Değerlendirilen alternatif fikirler (aynı tema için)

- Sanayi için enerji maliyeti ve fiyat riski yönetimi (EPİAŞ PTF verisi). Çok takımın aynı alana gireceği düşünüldüğü için ikinci planda kaldı.
- Teşvik ve destek eşleştirme. Danışmanlık firmaları çok, bu yüzden elendi.
- Atıl stok likiditesi, CBAM'a hazırlık, fason kapasite pazaryeri.
- GPU ve endüstriyel ekipman için AI destekli ikinci el değer ve teminat değerleme. Global, e2vc tezine uygun ve Eyyub'un GPU tedarik deneyimiyle kurucu-pazar uyumu var.
