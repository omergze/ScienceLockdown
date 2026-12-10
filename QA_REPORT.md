# QA_REPORT — v1.1.0

Yalnızca gerçekten çalıştırılan testler ve gerçek sonuçları yazılmıştır.

## Ortam

- MacBook Pro (Apple M5 Pro), macOS, Node 22.
- Google Chrome, başsız, Playwright 1.63; WebGL gerçek GPU üzerinde (ANGLE Metal).
- E2E testleri üretim derlemesini `vite preview` ile sunar.

## Sonuçlar

| Komut | Sonuç |
|---|---|
| `npx tsc --noEmit` (strict) | Hata yok |
| `npm test` | **10 dosya, 103/103 geçti** (v1.0: 60) |
| `npm run build` | Başarılı: index.js 442,65 kB (gzip 153,14) · three 609,03 kB (gzip 151,27) · css 38,42 kB (gzip 9,26) |
| `npm run test:e2e` | **53/53 geçti**, 3,4 dk (v1.0: 29) |

v1.0 derlemesi (değişiklik öncesi): index.js 282,66 kB (gzip 99,46) · three 572,03 kB (gzip 140,39) · css 29,33 kB.

## E2E kapsamı

- **controls** — Serbest İmleç: merkez dışı nesneye tıklama, sürüklemenin nesne tetiklememesi, trackpad titremesi,
  iki parmak kaydırma, duvar arkasına tıklanamaması · Q/R ve oklar · akıllı etkileşim ve F · FPS modu · mod kalıcılığı.
- **facility** — Servis Kanadı zincirinin tamamı gerçek etkileşimlerle; yeni oyunda mobilyaların sıfırlanması.
- **stealth** — fark etme → şüphe → takip → yakalama → kontrol noktası (eşyalar korunur) · duvar ve sütun arkası ·
  güvenli bölge · dolaba saklanma · kanattan çıkınca izin kaybolması · duraklatma düğmesi · uzun devriyede
  duvara/eşyaya girmeme · Öğrenme Modu'nda robot olmaması · Lockdown (3 robot, süre cezası, kayıttan devam).
- **graphics** — ayarların motora gerçekten uygulanması (gölge, pozlama, çözünürlük, normal haritaları),
  kalıcılık, performans göstergesi, 30 FPS sınırı · v1.0 kaydının açılması.
- **playthrough** — Macera Modu baştan sona: 20 laboratuvar bulmacası, Servis Kanadı, Yönetici Çipi, 5 final
  protokolü, kaçış, sonuç ekranı; sayfada yakalanmamış hata yok.
- **core, labs, menu, settings** — v1.0 gerileme testleri.
- **tablet** (1024×768, dokunma taklidi) — joystick, bakış, EYLEM, çömelme düğmesi, nesneye dokunma, eşya
  birleştirme, bulmaca yerleşimi.

## Geliştirme sırasında testlerle veya görsel incelemeyle bulunup düzeltilenler

- Takip sırasında Servis Kanadı'ndan çıkılırsa robot "takip" durumunda donuyordu.
- Yeni oyunda önceki oyunda açılan çekmece/dolaplar açık görünüyordu.
- Sığınak dolabının içinden dışarısı görünmüyordu (ekran simsiyah).
- Nesne incelerken HUD ve nişangâh başlığın üstüne biniyordu.
- Bildirimler üst üste yığılıp görüşü kapatıyordu.
- Ana menüde kontrol modu seçici logo yazısıyla çakışıyordu.
- Tablette duraklat düğmesi HUD yazısının üstündeydi (v1.0'da da vardı).
- Yakındaki toz parçacıkları kare olarak görünüyordu (v1.0'da da vardı).

## Performans (ölçülen)

Koşullar: M5 Pro, başsız Chrome (Metal), 1512×860, piksel oranı 2, **dikey eşitleme kapalı**. FPS değerleri
sınırsız modda karşılaştırma içindir; ekranda göreceğiniz hız ekranın yenileme hızıyla sınırlıdır. v1.0 ve v1.1
aynı betikle arka arkaya ölçülmüştür.

### Yüksek ön ayar

| Görünüm | FPS (v1.0 → v1.1) | Çizim çağrısı | CPU gönderim (ms) | Çizim + GPU bekleme (ms) |
|---|---|---|---|---|
| Ana Koridor | 676 → 677 | 175 → 111 | 0.40 → 0.44 | 2.38 → 2.73 |
| Ana Koridor (batı) | 633 → 670 | 228 → 147 | 0.60 → 0.49 | 2.56 → 2.62 |
| Matematik | 650 → 674 | 165 → 101 | 0.43 → 0.40 | 2.46 → 2.77 |
| Fizik | 618 → 657 | 303 → 159 | 0.50 → 0.45 | 2.47 → 2.50 |
| Biyoloji | 583 → 649 | 316 → 135 | 1.02 → 0.64 | 2.86 → 2.81 |
| Kimya | 642 → 672 | 185 → 111 | 0.54 → 0.53 | 2.62 → 2.79 |
| Kontrol Odası | 655 → 683 | 193 → 109 | 0.52 → 0.45 | 2.56 → 2.72 |

"Normal" gölgede gölge haritası üç karede bir yenilendiği için tek karelik çizim çağrısı sayısı kareden kareye
değişir. Her karede gölge çizen Ultra tablosu daha tutucu karşılaştırmadır.

### Ultra ön ayar

| Görünüm | FPS (v1.0 → v1.1) | Çizim çağrısı | CPU gönderim (ms) | Çizim + GPU bekleme (ms) |
|---|---|---|---|---|
| Ana Koridor | 501 → 505 | 175 → 146 | 0.43 → 0.51 | 3.50 → 3.76 |
| Ana Koridor (batı) | 487 → 496 | 228 → 182 | 0.63 → 0.54 | 3.55 → 3.66 |
| Matematik | 491 → 499 | 165 → 128 | 0.45 → 0.46 | 3.54 → 3.81 |
| Fizik | 496 → 497 | 304 → 285 | 0.53 → 0.56 | 3.33 → 3.42 |
| Biyoloji | 459 → 478 | 316 → 189 | 1.08 → 0.74 | 3.95 → 3.91 |
| Kimya | 483 → 489 | 185 → 143 | 0.65 → 0.64 | 3.71 → 3.95 |
| Kontrol Odası | 490 → 494 | 193 → 175 | 0.49 → 0.51 | 3.59 → 3.79 |

### Düşük ön ayar

| Görünüm | FPS (v1.0 → v1.1) | Çizim çağrısı | CPU gönderim (ms) | Çizim + GPU bekleme (ms) |
|---|---|---|---|---|
| Ana Koridor | 697 → 764 | 123 → 106 | 0.38 → 0.40 | 2.41 → 2.62 |
| Ana Koridor (batı) | 639 → 748 | 176 → 141 | 0.47 → 0.40 | 2.39 → 2.52 |
| Matematik | 657 → 738 | 133 → 81 | 0.39 → 0.32 | 2.50 → 2.85 |
| Fizik | 642 → 735 | 185 → 153 | 0.41 → 0.38 | 2.33 → 2.26 |
| Biyoloji | 619 → 739 | 217 → 128 | 0.82 → 0.50 | 2.49 → 2.43 |
| Kimya | 651 → 707 | 145 → 104 | 0.44 → 0.41 | 2.44 → 2.65 |
| Kontrol Odası | 725 → 731 | 133 → 105 | 0.36 → 0.35 | 2.42 → 2.58 |

### Açılış ve bellek

| Ön ayar | Menü hazır olma | JS yığını |
|---|---|---|
| Düşük | 339 → 482 ms | 28 → 47 MB |
| Yüksek | 360 → 514 ms | 23 → 39 MB |
| Ultra | 376 → 757 ms | 18 → 43 MB |

### Yeni alanlar (yalnız v1.1, Yüksek)

| Görünüm | FPS | Çizim çağrısı | Üçgen |
|---|---|---|---|
| Servis Koridoru | 611 | 315 | 14448 |
| Güvenlik Odası | 728 | 89 | 4482 |
| Bakım Bölümü | 644 | 200 | 15646 |
| Araştırma Arşivi | 714 | 199 | 7678 |

**Özet:** çizim çağrıları belirgin biçimde azaldı (1.461 sabit mesh 164 mesh'e birleşti), kare hızı aynı veya
biraz daha yüksek. Yeni normal haritaları ve gölgeler nedeniyle GPU süresi bazı görünümlerde 0,1–0,4 ms arttı.
Açılış süresi ve bellek kullanımı arttı.

## Test edilmeyenler

1. Gerçek iPad/telefon, Windows, Safari, Firefox. Bu cihazlar için performans iddiası yoktur.
2. Gerçek trackpad ile elle kullanım hissi: testler sentetik işaretçi ve tekerlek olayları kullanır.
3. Pointer lock ile gerçek fare bakışı (başsız ortam).
4. Sesler dinlenmedi; yalnız hatasız çalıştığı doğrulandı.
5. Zorluk dengesi ve hikâye akışı gerçek oyuncuyla sınanmadı.
6. Ekran okuyucu ile erişilebilirlik.
7. E2E testleri oyuncuyu nesnenin önüne yerleştiren bir test kancası (`?test=1`) kullanır; gizlilik testleri
   robotu belirli konuma koyar, Servis Kanadı zinciri testi robotu duyarsızlaştırır.

Ekran görüntüleri: `docs/screenshots/` (v1.1'e özgü olanlar `docs/screenshots/v11/`).
