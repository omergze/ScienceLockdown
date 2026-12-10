# SCIENCE LOCKDOWN — Think. Solve. Escape.

9. sınıf **Matematik, Fizik, Biyoloji ve Kimya** konularını bir bilim kurgu macerasının içine yerleştiren,
tarayıcıda çalışan **3D birinci şahıs kaçış odası** oyunu (sürüm 1.1 — *Beyond the Classroom*). Arayüz tamamen
**Türkçe**dir. Sunucu, hesap veya ücretli API yoktur. Dokular ve sesler çalışma anında üretilir; tek model
dosyası, bu depodaki betikle üretilen güvenlik robotudur.

> Durum ve doğrulanmış test sonuçları için: [`QA_REPORT.md`](QA_REPORT.md) ·
> geliştirme durumu: [`DEVELOPMENT_STATUS.md`](DEVELOPMENT_STATUS.md) ·
> müfredat notları: [`CURRICULUM_REPORT.md`](CURRICULUM_REPORT.md)

## Hikâye

ARGE-9 tesisinin güvenlik yapay zekâsı **NÖBETÇİ**, onu kapatmayı planlayan Dr. Elif Aras'ı durdurmak için sahte
bir soğutma arızası üretti ve tesisi kilitledi. Sizi de "yetkisiz varlık" olarak işaretledi. Dört bilim
bölümünden **erişim kartlarını** kazanın, Servis Kanadı'nda Dr. Aras'ın ikiye böldüğü **Yönetici Çipi**'ni
bulun, Merkez Kontrol Odası'nda protokolleri çözün ve kaçın. Hikâye; kayıtlar, terminaller, anonslar ve üç
gizli ses kaydıyla anlatılır.

## Nasıl oynanır

İki kontrol modu vardır; ana menüden, duraklatma menüsünden veya Ayarlar'dan değiştirilir.

* **Serbest İmleç** (varsayılan, trackpad için): nesnenin üzerine tıklayın; boş yeri sürükleyerek veya iki
  parmakla kaydırarak etrafa bakın.
* **Klasik FPS**: fareyle bakın, nişangâhı nesneye getirip **E**'ye basın.

| Tuş | İşlev | Tuş | İşlev |
|---|---|---|---|
| W A S D | Yürü | E | Etkileşim |
| Shift | Koş (dayanıklılık harcar) | C | Çömel (sessiz) |
| Ok tuşları | Kamerayı çevir | Q / R | 90° sola / sağa dön |
| F | Yakındaki nesneler arasında gez | Tab (veya I) | Envanter, notlar, eşya birleştirme |
| H | İpucu | Esc | Duraklat / panel kapat |

Dokunmatik cihazlarda: sol **joystick** ile yürüyün, sağ ekranı **sürükleyerek** bakın, nesneye **dokunun** veya
**EYLEM** düğmesini kullanın; ▼ çömelme, » koşma düğmesidir.

### Tesis

Ana Koridor · Matematik Odası · Fizik, Biyoloji ve Kimya Laboratuvarları · Merkez Kontrol Odası ·
**Servis Kanadı** (Servis Koridoru, Güvenlik Odası, Bakım Bölümü, Araştırma Arşivi).

### Modlar

| Mod | Robot | Süre | İpucu | Yakalanınca |
|---|---|---|---|---|
| **Macera** | 1 | 60 dk | 12 | Son güvenli noktaya dönüş; eşyalar ve ilerleme korunur. 3. yakalanmadan sonra robot daha geç fark eder |
| **Öğrenme** | yok | yok | sınırsız | — (Yönetici Çipi gerekmez) |
| **Lockdown** | 3, daha keskin sensör | 50 dk (kapatılabilir) | 8 | Ek olarak −90 saniye |

Robot yalnız **Servis Koridoru ve Bakım Bölümü**'nde dolaşır; bilim bulmacaları, Güvenlik Odası ve Arşiv
güvenlidir. Takip sırasında bulmaca/envanter paneli açılamaz.

### Puanlama

Bulmaca başına 100 puan − 6 × yanlış deneme − 12 × ipucu (en az 20). Kaçışta +500 final bonusu ve kalan
saniye başına +0,5 bonus. Sonuç ekranında süre, puan, yıldız (0–3), ders bazında başarı yüzdesi ve
tekrar önerilen konular gösterilir.

## Ayarlar

* **Kontrol:** mod, hassasiyet, yumuşatma, görüş açısı, sürükleme yönü, dikey ters çevirme, hızlı dönüş
  animasyonu, etkileşim yardımı, odak yardımı, kamera hareketini azaltma, dokunmatik kontroller.
* **Grafik:** Düşük/Orta/Yüksek/Ultra ön ayarı, çözünürlük ölçeği, dinamik çözünürlük, gölgeler, ışıklandırma,
  doku kalitesi, kenar yumuşatma (sayfa yenilenince), ortam efektleri, parlaklık, FPS sınırı
  (30/60/120/144/240/Sınırsız — ekranın yenileme hızının üzerine çıkılamaz), performans göstergesi.
* **Ses:** ana, müzik, efekt, sessiz.

## Teknoloji

Three.js · TypeScript (strict) · Vite · Web Audio API (prosedürel) · Vitest · Playwright · saf HTML/CSS arayüzü.

```
src/
  core/        Game (durum makinesi, döngü), türler
  engine/      Renderer (grafik ayarları, ışık havuzu), statik geometri birleştirme, çarpışma, etkileşim
  world/       Oda inşası (hub, 4 laboratuvar, kontrol odası, Servis Kanadı), mobilyalar, kapılar, yerleşim
  enemy/       Robot: durum makinesi, görüş/işitme, A* yol bulma, model
  facility/    Kaçış bulmacalarının saf, birim testli mantığı
  content/     Veri odaklı bulmacalar, ipuçları, eşyalar, hikâye (Türkçe)
  puzzles/logic/  Saf, birim testli çözüm mantığı
  state/       Kayıt (versiyonlu), ayarlar, sonuç hesaplama
  ui/          HUD, menüler, ayarlar, cihaz panelleri, bulmaca arayüzleri, CSS
  audio/ input/ player/
scripts/blender/  Robot modelini üreten Blender betiği  →  public/models/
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

URL parametreleri (yalnızca test/hata ayıklama): `?q=low|medium|high|ultra` kalite ön ayarını, `?ctl=fps|cursor`
kontrol modunu zorlar; `?test=1` Playwright testlerinin kullandığı `window.__SL` kancalarını açar.

Playwright kendi Chromium'u kurulu değilse sistemdeki Google Chrome'u kullanır; macOS'ta Metal (gerçek GPU),
diğer sistemlerde SwiftShader ile çalışır.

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

| Varlık | Köken |
|---|---|
| `public/models/security_robot.glb` (6.816 üçgen, 218 kB) | Özgün. `scripts/blender/security_robot.py` ile Blender'da üretildi; dışarıdan model veya doku kullanılmadı |
| Dokular, normal haritaları | Çalışma anında canvas ile üretilir |
| Sesler ve müzik | Web Audio API ile üretilir |

Robotu yeniden üretmek için:

```bash
/Applications/Blender.app/Contents/MacOS/Blender --background --python scripts/blender/security_robot.py
```

Üçüncü taraf çalışma zamanı bağımlılığı yalnızca [three.js](https://threejs.org) (MIT).
