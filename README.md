# SCIENCE LOCKDOWN — Think. Solve. Escape.

9. sınıf **Matematik, Fizik, Biyoloji ve Kimya** konularını pekiştiren, tarayıcıda çalışan **3D birinci şahıs
bilim kaçış odası** oyunu. Arayüz tamamen **Türkçe**dir. Sunucu, hesap, ücretli API veya harici ses/görsel
dosyası yoktur: tüm dokular, modeller ve sesler çalışma anında üretilir.

> Durum ve doğrulanmış test sonuçları için: [`QA_REPORT.md`](QA_REPORT.md) ·
> geliştirme durumu: [`DEVELOPMENT_STATUS.md`](DEVELOPMENT_STATUS.md) ·
> müfredat notları: [`CURRICULUM_REPORT.md`](CURRICULUM_REPORT.md)

## Hikâye

ARGE-9 bilim tesisinde çekirdek soğutma sistemi arızalandı ve acil durum kilitlenmesi başladı. Dört bilim
bölümünü (Matematik Odası, Fizik, Biyoloji ve Kimya laboratuvarları) yeniden çalıştırın, her bölümden bir
**erişim kartı** kazanın, **Merkez Kontrol Odası**'nda dört final protokolünü çözün ve tesisten kaçın.

## Nasıl oynanır

| Tuş | İşlev | Tuş | İşlev |
|---|---|---|---|
| W A S D | Yürü | E | Etkileşim (incele / al / kullan) |
| Fare | Etrafa bak | Tab (veya I) | Envanter ve notlar |
| Shift | Koş | H | Kademeli ipucu |
| Ok tuşları | Alternatif bakış | Esc | Duraklat / panel kapat |

Dokunmatik cihazlarda (iPad/telefon): sol **joystick** ile yürüyün, sağ ekranı **sürükleyerek** bakın,
**EYLEM** düğmesiyle etkileşin; ENV / ? / II düğmeleri envanter, ipucu ve duraklatma içindir.

Odalardaki **notları, posterleri ve ekranları** inceleyin; çözümler orada gizlidir. Notlar envanterde saklanır.
Her laboratuvarda 5 istasyon sırayla çalışır: bir bulmacayı çözünce kazandığınız parça sıradaki istasyonu etkinleştirir.

### Modlar

* **Kaçış Modu** — 40 dakika geri sayım, 12 ipucu hakkı, puan ve yıldız. Süre dolarsa oyun biter
  (baştan deneyebilir ya da ilerlemenizi Öğrenme Moduna taşıyabilirsiniz).
* **Öğrenme Modu** — süre yok, sınırsız ipucu, laboratuvar seçerek başlama, çözülen bulmacaları (puanı
  etkilemeden) tekrar oynama.

### Puanlama

Bulmaca başına 100 puan − 6 × yanlış deneme − 12 × ipucu (en az 20). Kaçışta +500 final bonusu ve kalan
saniye başına +0,5 bonus. Sonuç ekranında süre, puan, yıldız (0–3), ders bazında başarı yüzdesi ve
tekrar önerilen konular gösterilir. Tekrar oynanan bulmacalar istatistiği değiştirmez.

## Teknoloji

Three.js · TypeScript (strict) · Vite · Web Audio API (prosedürel) · Vitest · Playwright · saf HTML/CSS arayüzü.

```
src/
  core/        Game (durum makinesi, döngü), türler
  engine/      Renderer (kalite ön ayarları, ışık havuzu), çarpışma, etkileşim, prosedürel doku/malzeme
  world/       Oda inşası (hub, 4 laboratuvar, kontrol odası), kapılar, istasyonlar, yerleşim
  content/     Veri odaklı bulmacalar, ipuçları, eşyalar, hikâye (Türkçe)
  puzzles/logic/  Saf, birim testli çözüm mantığı
  state/       Kayıt (versiyonlu), ayarlar, sonuç hesaplama
  ui/          HUD, menüler, bulmaca penceresi ve 20 bulmaca arayüzü, CSS
  audio/ input/ player/
tests/unit/    Vitest   ·   tests/e2e/   Playwright
docs/screenshots/  Test sırasında üretilen gerçek ekran görüntüleri
```

## Komutlar

```bash
npm ci               # bağımlılıkları kur (Node 22)
npm run dev          # geliştirme sunucusu
npm run build        # tsc --noEmit + vite build  →  dist/
npm run preview      # dist'i yerelde sun
npm test             # Vitest birim testleri
npm run test:e2e     # Playwright (build alıp preview sunucusunu kendisi başlatır)
```

URL parametreleri (yalnızca test/hata ayıklama): `?q=low|medium|high|ultra` kalite ön ayarını zorlar,
`?test=1` Playwright testlerinin kullandığı `window.__SL` kancalarını açar (oyun içi normal oynanışı etkilemez).

### Playwright'ı bu ortamda çalıştırma

Bulut ortamında GPU yoktur; Chromium WebGL'i SwiftShader ile çalıştırılır
(`--use-angle=swiftshader --enable-unsafe-swiftshader`, `playwright.config.ts` içinde ayarlıdır).
Yerel makinenizde GPU varsa bu bayraklar zararsızdır.

## Cloudflare Pages'e yayınlama

Oyun tamamen statiktir. Cloudflare panelinde **Workers & Pages → Create → Pages → Connect to Git**, depoyu seçin:

| Ayar | Değer |
|---|---|
| Framework preset | None (Vite) |
| Build command | `npm run build` |
| Build output directory | `dist` |
| Node sürümü | 22 (`NODE_VERSION=22` ortam değişkeni ya da `.node-version`) |
| Ortam değişkeni | gerekmez |

`public/_headers` dosyası güvenli başlıklar ve önbellek ayarlarını içerir. Üretim derlemesi göreli yol
kullanır (`base: './'`), bu nedenle alt dizinde de çalışır. Bu depo Cloudflare'e dağıtım yapmaz; yalnızca hazırdır.

## Lisans / Kaynaklar

Tüm kod ve içerik bu depoya özgüdür; harici varlık (görsel, ses, font) kullanılmaz. Üçüncü taraf bağımlılıklar:
[three.js](https://threejs.org) (MIT).
