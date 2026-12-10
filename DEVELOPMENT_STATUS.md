# DEVELOPMENT_STATUS

Son güncelleme: geliştirme oturumunun sonu (tam e2e paketi 29/29, Vitest 60/60, build başarılı). Bu dosya, neyin bitirildiğini ve neyin bilinçli olarak sınırlı bırakıldığını dürüstçe listeler.

## Durum özeti

| Alan | Durum |
|---|---|
| Oynanabilir tam oyun (menü → 4 laboratuvar → kontrol odası → kaçış → sonuç) | ✅ Tamamlandı, e2e ile baştan sona doğrulandı |
| 25 bulmaca (20 laboratuvar + 5 final) | ✅ Hepsi uygulandı; hepsi e2e testinde gerçek DOM tıklamalarıyla çözülüyor |
| Kaçış Modu (40 dk, sınırlı ipucu, puan) | ✅ |
| Öğrenme Modu (süresiz, sınırsız ipucu, laboratuvar seçimi, tekrar oynama) | ✅ |
| Kayıt / Devam Et / sürüm / bozuk kayıt | ✅ birim + e2e testli |
| Ayarlar (ses, kalite, ölçek, hassasiyet, hareketi azalt, dokunmatik) | ✅ kalıcı, e2e testli |
| Prosedürel ses (Web Audio) | ✅ (otomatik oynatma kuralına uyar; kulakla doğrulanmadı, bkz. sınırlamalar) |
| Dokunmatik kontroller (joystick, bakış, EYLEM) | ✅ tablet e2e projesi (CDP dokunma olayları) |
| Cloudflare Pages yapılandırması | ✅ statik; `npm run build` → `dist` (dağıtım yapılmadı) |
| MEB müfredatı doğrulaması | ⚠️ yapılamadı (bkz. `CURRICULUM_REPORT.md`) |

## Mimari özeti

- `src/engine` — Three.js yenileyici, doku üretimi, malzemeler, ışık havuzu (sabit ışık sayısı, shader yeniden derlemesi yok).
- `src/world` — oda modelleri (`rooms/*`), koridor/kapılar, çarpışma, etkileşim (raycast + görünmez proxy'ler).
- `src/content` — veriye dayalı bulmaca/ipucu/eşya içerikleri (Türkçe). `src/puzzles/logic` — saf, birim testli mantık.
- `src/ui` — DOM tabanlı arayüz; `puzzles/*` her bulmaca türü için bir arayüz.
- `src/state` — ilerleme, kayıt (`sciencelockdown.save.v1`), ayarlar, sonuç hesabı.
- `src/core/Game.ts` — durum makinesi (menü, giriş, oyun, bulmaca, duraklatma, sinematik, bitiş, sonuç).

## Bu oturumda e2e ile bulunup düzeltilen hatalar

1. Sınıflandırma kartları: kart seçiliyken kutunun içindeki bir karta dokunmak yerleştirmeyi iptal ediyordu → artık kutuya bırakır.
2. Ayarlar: ardışık değişikliklerde ikincisi kayboluyordu (bayat nesne) → panel kendi çalışma kopyasını kullanır.
3. Envanter: Tab/I aynı tuş vuruşunda açılıp anında kapanıyordu → kapatma yakalama aşamasında ele alınır.
4. Kimya ve Biyoloji'deki iki not çeker ocak / tezgâhın içinde kaldığı için erişilemiyordu → duvara taşındı.
5. Final sinematiği yavaş cihazlarda kare süresi sınırı yüzünden uzayabiliyordu → gerçek süre de sınır koyar.

## Bilinen sınırlamalar / yapılmayanlar

- Gerçek GPU, gerçek iPad/telefon ve gerçek kulakla ses testi yapılmadı (ortam: başsız Chromium + yazılımsal SwiftShader).
- Performans ölçümleri yalnızca SwiftShader'da alındı; gerçek cihaz FPS'i hakkında iddia yoktur.
- E2E testleri oyuncuyu bir nesnenin önüne yerleştiren bir test kancası (`?test=1`) kullanır; yürüyerek nesneye ulaşma yalnızca hareket/çarpışma testlerinde gerçek klavyeyle yapılır.
- Doku ve modeller tamamen prosedürel; harici model/doku yok. Karakter animasyonu yok.
- MEB müfredat sitelerine bu oturumun ağ politikası izin vermediği için kazanım kodları doğrulanmadı ve uydurulmadı.
- Çok oyunculu, hesap, liderlik tablosu vb. yok (spesifikasyon gereği arka uç yok).
