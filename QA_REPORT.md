# QA_REPORT

Bu rapor yalnızca **gerçekten çalıştırılan** testleri ve gerçek sonuçlarını içerir. Hiçbir sayı, ekran görüntüsü veya performans ölçümü uydurulmamıştır.

## Ortam

- Başsız Chromium (Playwright 1.63.0, önceden kurulu tarayıcı), Linux konteyneri, **GPU yok** — WebGL yazılımsal SwiftShader ile (`--use-angle=swiftshader --enable-unsafe-swiftshader --ignore-gpu-blocklist`).
- Node 22, Vite 7, Vitest 3, TypeScript 5.9 (strict).
- E2E testleri `npm run build` çıktısını `vite preview` ile sunar (üretim paketi test edilir).

## Çalıştırılan testler ve sonuçlar

| Komut | Sonuç |
|---|---|
| `npx tsc --noEmit` (strict) | Temiz, hata yok |
| `npm test` (Vitest) | **7 dosya, 60 test geçti** (chemistry 12, content 10, save 11, progress 9, physics 8, biology 5, collision 5) |
| `npm run build` | Başarılı (index.js ≈ 283 kB, three ≈ 572 kB, css ≈ 29 kB; gzip ≈ 100 + 141 + 7 kB) |
| `npm run test:e2e` (tam paket, 2 proje) | **29 test geçti, 0 başarısız, 0 flaky, 13,4 dk** |

Son geliştirme düzeltmelerinden sonra tam e2e paketi bir kez baştan çalıştırılmış ve 29/29 geçmiştir. Bundan sonra yalnızca iki küçük metin değişikliği yapılmıştır (sonuç ekranında "maks. 3000 + süre bonusu" etiketi, kimya bulmacası hedef cümlesinde "sürükleyin" → "koyun"); bunlardan sonra Vitest ve `playthrough.spec.ts` yeniden çalıştırılmıştır (aşağıya bakın).

### E2E kapsamı (Playwright)

- **menu.spec** — tüm menü düğmeleri (Yeni Oyun, Devam Et, Öğrenme, Nasıl Oynanır, Ayarlar, Hakkında) çalışır; WebGL canvas oluşur.
- **settings.spec** — ayar değişiklikleri anında uygulanır ve yeniden yüklemede kalıcıdır; bozuk ayar kaydı varsayılanlara döner.
- **core.spec** — WASD hareketi, kapalı kapıdan/duvardan geçilememesi, dört kart olmadan Kontrol Odası kapısının açılmaması, kilitli istasyon, yanlış cevap geri bildirimi + 3 kademeli ipucu, tamamlanmış bulmacanın tekrarının istatistiği değiştirmemesi, Esc ile bulmaca kapatma, envanter (Tab), duraklat/ayarlar/devam/yeniden başlat/ana menü, kayıt + Devam Et, bozuk ve eski sürümlü kayıt, süre dolunca oyun sonu ve Öğrenme Moduna geçiş, ipucu bütçesi (12) ve H tuşu, Öğrenme Modu laboratuvar başlangıcı, düşük kalitede çizim çağrısı bütçesi.
- **labs.spec** — her laboratuvarın 5 bulmacası gerçek DOM tıklamalarıyla çözülür, kart kazanılır (Matematik, Fizik, Biyoloji, Kimya); koridordan kapı açma.
- **playthrough.spec** — **tam Kaçış Modu oyunu**: 4 laboratuvar (20 bulmaca) → 4 kart → kart yuvaları → f1–f4 + f5 tuş takımı → sinematik → kapıdan çıkış → bitiş metni → sonuç ekranı (25/25 çözüldü, kayıt temizlendi, sayfada yakalanmamış hata yok). Bulmaca ekran görüntüleri bu testte alınır.
- **tablet.spec** (1024×768, dokunmatik, iPad UA) — CDP dokunma olaylarıyla joystick/bakış/EYLEM düğmesi, bulmaca arayüzü, tüm bulmaca türleri için yatay taşma denetimi.

## E2E ile bulunan ve düzeltilen hatalar

| # | Hata | Düzeltme |
|---|---|---|
| 1 | Sınıflandırma (sort) bulmacasında kart seçiliyken kutunun içindeki yerleşmiş karta dokunmak yerleştirmeyi geri alıyordu (Fizik p2, Biyoloji b3 kilitleniyordu) | Seçili kart varken kutu içine dokunmak kutuya bırakır |
| 2 | Ayarlar: ikinci ve sonraki ayar değişiklikleri kaydedilmiyordu (panel bayat nesne tutuyordu) | Panel kendi çalışma kopyasını kullanır |
| 3 | Envanter Tab/I ile açılınca aynı tuş vuruşunda hemen kapanıyordu | Kapatma yakalama aşamasında yapılır |
| 4 | Kimya "Periyodik Sistem Notu" çeker ocağın arkasında kalıyordu; Biyoloji "Mikroskop Kartı" tezgâh proxy'sinin içindeydi → ulaşılamaz | Notlar boş duvar yüzeyine taşındı |
| 5 | Final sinematiği, yavaş karelerde (dt sınırı) çok uzun sürebiliyordu | Gerçek süre (7 sn) de sinematiği bitirir |
| 6 | Test düzeltmeleri: sabit süreli yürüme testi (yavaş yazılımsal çizim), ipucu bütçesi testi beklentisi, sonuç ekranı için Boşluk sayısı | Testler konuma/duruma göre bekleyecek şekilde düzeltildi |
| 7 | Sonuç ekranında "maks. 3000" ile 4154 puan çelişkili görünüyordu (süre bonusu hariç) | Etiket "maks. 3000 + süre bonusu" |

Önceki aşamalarda (birim test/derleme sırasında) bulunan ek sorunlar: spawn yönü (Biyoloji/Kimya), Raycaster'ın eski `matrixWorld` kullanması (test kancası düzeltildi), bulmaca penceresi arkasında 3B çizimin SwiftShader'da tıklamaları aşırı yavaşlatması (bulmaca açıkken 3B çizim her 12. karede yapılır).

## Performans (yalnızca SwiftShader — gerçek cihaz iddiası yoktur)

`core.spec` "performans" testi düşük kalitede karelerin çizildiğini ve çizim çağrısı (draw call) / üçgen bütçesinin makul olduğunu doğrular. Yazılımsal çizimde kare hızı birkaç FPS civarındadır; bu GPU'lu bir cihazı temsil etmez. Gerçek cihaz FPS'i **ölçülmemiştir**.

## Sınırlamalar (dürüst liste)

1. Gerçek GPU, gerçek iPad/telefon, Safari/Firefox ve gerçek kulakla ses testi **yapılmadı**. Tablet testi Chromium'da dokunma olayı taklidiyle yapılmıştır.
2. E2E testleri oyuncuyu bir etkileşim nesnesinin önüne konumlandıran test kancasını (`?test=1`, `window.__SL`) kullanır; yürüyerek her nesneye ulaşma yalnızca hareket/çarpışma testlerinde gerçek klavye ile doğrulanmıştır. Bulmaca çözümleri, tıklamalar ve E tuşu gerçek girdi olaylarıyla yapılır.
3. Pointer lock başsız ortamda gerçek fare bakışıyla sınanamadı; sürükleyerek bakma yedeği ve dokunmatik bakış ayrı kodlanmıştır.
4. Erişilebilirlik: klavye ile gezinme ve ARIA etiketleri eklendi, ancak ekran okuyucu ile elle test **yapılmadı**.
5. Ses prosedürel (Web Audio) olup test ortamında dinlenmemiştir; yalnızca hatasız çalıştığı (sayfa hatası olmaması) doğrulanmıştır.
6. MEB müfredat sitelerine erişim engellendiği için kazanım eşleştirmesi doğrulanamadı — bkz. `CURRICULUM_REPORT.md`.
7. Ekran görüntüleri (`docs/screenshots/`) e2e testleri tarafından üretilmiştir; SwiftShader çıktısıdır.
