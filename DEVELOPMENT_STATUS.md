# DEVELOPMENT_STATUS

Sürüm **1.1.0 — Beyond the Classroom**. Yalnızca yerelde; henüz GitHub'a gönderilmedi ve yayınlanmadı.
Doğrulanmış sonuçlar için `QA_REPORT.md`.

## Durum özeti

| Alan | Durum |
|---|---|
| Tam oyun (menü → 4 laboratuvar → Servis Kanadı → kontrol odası → kaçış → sonuç) | ✅ e2e ile baştan sona |
| 25 bilim bulmacası (içerik v1.0 ile aynı) | ✅ hepsi e2e'de gerçek tıklamalarla çözülüyor |
| Serbest İmleç + Klasik FPS kontrol modları, Q/R, oklar, akıllı etkileşim, F ile gezme | ✅ |
| Servis Kanadı: koridor, Güvenlik Odası, Bakım Bölümü, Araştırma Arşivi | ✅ |
| Kaçış etkileşimleri (aşağıdaki liste) | ✅ |
| Güvenlik robotu (7 durum, görüş, işitme, A*, takip, arama, yakalama) | ✅ |
| Gizlilik: dayanıklılık, çömelme, siper, dolaba saklanma, güvenli bölge, kontrol noktası | ✅ |
| Macera / Öğrenme / Lockdown modları | ✅ |
| Grafik ayarları, FPS sınırı, performans göstergesi | ✅ |
| Kayıt v2 ve v1 kayıtlarının dönüştürülmesi | ✅ |
| Dokunmatik kontroller | ✅ Chromium'da dokunma taklidiyle; **gerçek iPad'de denenmedi** |
| MEB müfredatı doğrulaması | ⚠️ yapılmadı (bkz. `CURRICULUM_REPORT.md`) |

## Yeni kaçış etkileşimleri

1. Saksıda saklı anahtar → kilitli çekmece → servis geçiş kartı
2. Kupayı elde çevirip altındaki rakamları bulma + yapışkan not → dört haneli dolap şifresi
3. Eksik sigortayı panoya takma
4. Bağlantılı şalter panosu (sanal elektrik panosu) → tesis gücü
5. Fizik laboratuvarındaki pil + pilsiz fener → UV feneri (eşya birleştirme)
6. UV ışığıyla görünmez yazı
7. Dört makinedeki işaretlerle sembol kilidi
8. Örüntü tanıma kilidi (zemin kasası)
9. İki çip yarısını birleştirip merkez terminale takma
10. Devriye duraklatma düğmesi, sığınak dolapları, fotoğrafın arkası, üç gizli kayıt (isteğe bağlı)

Odalar arası bağımlılık: Ana Koridor → Güvenlik → Bakım → Fizik → Arşiv → Güvenlik → Kontrol Odası.
Gerekli eşyalar kaybolmaz; kullanılan parça yeniden toplanamaz.

## Mimari notlar

- `src/enemy` mantığı (durum makinesi, görüş, yol bulma) 3B sahneden bağımsızdır ve birim testlidir.
- Hareket etmeyen mesh'ler `userData.static` ile işaretlenir ve oda başına malzemeye göre birleştirilir
  (`src/engine/merge.ts`). Hareket edecek bir nesneyi **işaretlemeyin**.
- Işık havuzu sabit sayıda ışık kullanır; seçim her karede değil 0,2 saniyede bir yapılır.
- "Yüksek" gölgede gölge haritası her karede, "Normal"de üç karede bir yenilenir.

## Uyumluluk

- Kayıt anahtarı aynıdır (`sciencelockdown.save.v1`), biçim sürümü 2'dir. v1 kayıtları otomatik dönüştürülür;
  finale ulaşmış v1 oyuncusundan Yönetici Çipi istenmez.
- **Geri dönüş uyarısı:** v1.1 ile kaydedilen oyunu v1.0 okuyamaz ve siler. Yayından sonra v1.0'a dönülürse
  devam eden kayıtlar kaybolur.
- Kaçış süresi 40 dakikadan 60 dakikaya çıktı (içerik arttığı için). Dönüştürülen kayıtlarda geçen süre korunur.
- Ayar kayıtları korunur; yeni grafik alanları seçili kalite ön ayarından türetilir.
- Varsayılan kontrol modu artık Serbest İmleç'tir (kontrol modu kaydı olmayan eski oyuncular için de).

## Bilinen sınırlamalar

- Gerçek iPad/telefon, Windows, Safari ve Firefox'ta denenmedi; sesler kulakla değerlendirilmedi.
- Zorluk dengesi (robot hızı, fark etme süresi, 60 dk) gerçek oyuncularla sınanmadı.
- Tek robot modeli vardır; Lockdown'daki üç robot aynı görünür.
- Ayrı bir post-processing zinciri (bloom, SSAO vb.) ve ayarı yoktur; derinlik hissi normal haritaları ve
  sabit köşe/temas gölgeleriyle sağlanır.
- Yeni mobilyaların çoğu statik birleştirmeye dahil değildir; Servis Koridoru'nda çizim çağrısı (~315) diğer
  alanlardan yüksektir. M5 Pro'da sorun değildir, zayıf cihazlar için iyileştirilebilir.
- Menü açılışı v1.0'a göre ~0,15–0,4 sn daha uzundur (dört yeni oda ve doku üretimi).
- Kenar yumuşatma değişikliği sayfa yenilenince uygulanır.
