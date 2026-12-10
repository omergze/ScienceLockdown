# CURRICULUM_REPORT — Müfredat Uyum Raporu

> **Önemli sınırlama (dürüst not).** Bu oyun, bulut ortamında geliştirildi ve ağ politikası `*.meb.gov.tr`
> adreslerine erişime izin vermedi (`mufredat.meb.gov.tr`, `ttkb.meb.gov.tr`, `www.meb.gov.tr` bağlantıları
> proxy tarafından reddedildi). Bu nedenle **güncel MEB 9. sınıf öğretim programları ve kazanım kodları
> doğrulanamadı.** Aşağıdaki konular, 9. sınıf düzeyinde yerleşik ve yaygın olarak okutulan temel kavramlara
> dayanır; kazanım *kodu* uydurulmamıştır. Resmî kodlarla eşleştirme, öğretmen/editör tarafından yapılmalıdır.

## Yaklaşım

* Hedef kitle: 9. sınıf (14–15 yaş), Türkçe arayüz ve terminoloji.
* Her bulmaca tek bir konuya odaklanır; konu adı ve "hedeflenen beceri" `src/content/*.ts` dosyalarında
  (`topic`, `outcome`) veri olarak tutulur. Bu tablo o verilerden otomatik üretilmiştir
  (`npx vite-node scripts/gen-curriculum-table.ts`).
* Her bulmaca: net hedef, keşfedilebilir ipucu (not/poster/ekran), doğru çözüm, bağlamsal yanlış-cevap
  geri bildirimi, üç kademeli ipucu ve çözüm sonrası kısa açıklama + "biraz daha öğren" notu içerir.
* Çözümlerin matematiksel/bilimsel doğruluğu birim testlerle (`tests/unit/*.test.ts`) denetlenir
  (ör. dizilimler, bileşke kuvvet, hareket hesapları, küme bölgeleri, makromolekül su sayıları).

## Bulmaca – konu eşlemesi

| Kod | Ders | Bulmaca | Konu | Hedeflenen beceri / kazanım ifadesi | Mekanik |
|---|---|---|---|---|---|
| m1 | Matematik | Köklü Sayı Kasası | Köklü ifadeler | Köklü ifadeleri sadeleştirir, toplar ve çarpar. | keypad |
| m2 | Matematik | Mutlak Değer Lazer Geçidi | Mutlak değer | Mutlak değeri sayı doğrusunda uzaklık olarak yorumlar; mutlak değerli denklem ve eşitsizlikleri çözer. | absLine |
| m3 | Matematik | Hologram Venn Şeması | Kümeler | Kesişim, fark ve evrensel küme kavramlarını Venn şemasıyla gösterir. | venn |
| m4 | Matematik | Üslü Güç Dağıtımı | Üslü ifadeler | Üslü ifadelerle işlem yapar; üs kurallarını kullanır. | exponents |
| m5 | Matematik | Fonksiyon Terminali | Fonksiyonlar ve denklemler | Doğrusal fonksiyonun grafiğini yorumlar; birinci dereceden denklem çözer. | graphFn |
| p1 | Fizik | Vektörlü Robot Rotası | Vektörler | Vektörü büyüklük ve yönle gösterir; vektörleri toplayarak bileşkeyi bulur. | robot |
| p2 | Fizik | Bileşke Kuvvet Masası | Bileşke kuvvet ve denge | Aynı ve dik doğrultudaki kuvvetlerin bileşkesini bulur; dengeyi yorumlar. | forces |
| p3 | Fizik | Ölçüm İstasyonu: Temel ve Türetilmiş Nicelikler | Fiziksel nicelikler | Temel ve türetilmiş nicelikleri ayırt eder, SI birimlerini bilir. | sort |
| p4 | Fizik | Konveyör Sınıflandırıcı: Skaler – Vektörel | Skaler ve vektörel nicelikler | Skaler ve vektörel nicelikleri ayırt eder. | classify |
| p5 | Fizik | Raylı Taşıma Hattı | Hareket: konum, yol, yer değiştirme, sürat, hız | Yol ile yer değiştirmeyi, sürat ile hızı ayırt eder; sabit hızlı hareket hesapları yapar. | motion |
| b1 | Biyoloji | Araştırma Kayıtlarını Düzenle | Bilimsel araştırma | Bilimsel araştırma basamaklarını doğru sırayla uygular. | sequence |
| b2 | Biyoloji | Numune Analizörü: Canlı mı, Cansız mı? | Canlıların ortak özellikleri | Canlıların ortak özelliklerini örneklerle açıklar. | specimen |
| b3 | Biyoloji | Su ve Mineral Analiz İstasyonu | Su, mineraller ve inorganik bileşikler | Suyun özelliklerini, minerallerin görevlerini ve inorganik bileşikleri açıklar. | sort |
| b4 | Biyoloji | Makromolekül Montaj Makinesi | Biyolojik makromoleküller | Dehidrasyon sentezi ve hidrolizi açıklar; monomer–bağ–su ilişkisini kurar. | assembler |
| b5 | Biyoloji | Mikroskop ve Hücre İncelemesi | Hücre ve mikroskop | Mikroskop kullanarak bitki, hayvan ve prokaryot hücrelerin yapılarını ayırt eder. | microscope |
| c1 | Kimya | Atom Yapım Makinesi | Atomun yapısı | Atom numarası, kütle numarası ve yükten proton, nötron, elektron sayılarını bulur. | atomBuilder |
| c2 | Kimya | Elektron Dizilim Makinesi | Elektron dizilimi | Atom ve iyonların elektron dizilimini alt kabuklara göre yazar. | electronConfig |
| c3 | Kimya | Orbital Diyagramı Panosu | Orbital doldurma kuralları | Aufbau ilkesi, Hund kuralı ve Pauli ilkesine göre orbital diyagramı çizer. | orbital |
| c4 | Kimya | Periyodik Sistem Terminali | Periyodik sistem | Elementleri atom numarası, grup, periyot ve özelliklerine göre periyodik sistemde bulur. | periodicQuiz |
| c5 | Kimya | Madde Tanıma Makinesi | Atom yapısı ve periyodik özellikler | Elektron dizilimi ve fiziksel özelliklerden elementi belirler. | identify |
| f1 | Kontrol | Protokol 1 — Sondaj Aracı | Matematik + Fizik | Farklı alanlardan edindiği bilgileri birleştirerek problem çözer. | final |
| f2 | Kontrol | Protokol 2 — Biyokütle Reaktörü | Biyoloji + Kimya | Farklı alanlardan edindiği bilgileri birleştirerek problem çözer. | final |
| f3 | Kontrol | Protokol 3 — Basınç Kapısı | Fizik + Kimya | Farklı alanlardan edindiği bilgileri birleştirerek problem çözer. | final |
| f4 | Kontrol | Protokol 4 — Kültür Tankı | Matematik + Biyoloji | Farklı alanlardan edindiği bilgileri birleştirerek problem çözer. | final |
| f5 | Kontrol | Ana Kapı Kodu | Dört protokolün birleşimi | Elde ettiği sonuçları birleştirerek kodu çözer. | keypad |

Final protokolleri (f1–f4) iki dersi birleştirir: Matematik+Fizik (yol/yer değiştirme, mutlak değer),
Biyoloji+Kimya (monomer–su ilişkisi), Fizik+Kimya (bileşke kuvvet ve atom numarası/değerlik elektronu),
Matematik+Biyoloji (üslü ifade ve bakteri çoğalması). f5 dört rakamı birleştirir.

## Ders bazında kapsam

| Ders | Kapsanan konular |
|---|---|
| Matematik | Köklü ifadeler, mutlak değer (denklem/eşitsizlik, sayı doğrusu), kümeler (Venn, kesişim/fark/evrensel küme), üslü ifadeler (çarpma, bölme, kuvvetin kuvveti, negatif ve sıfırıncı üs), doğrusal fonksiyon, grafik yorumlama ve birinci dereceden denklem |
| Fizik | Vektörler (büyüklük/yön, bileşke), bileşke kuvvet ve denge, temel–türetilmiş nicelikler ve SI birimleri, skaler–vektörel ayrımı, konum/yol/yer değiştirme/sürat/hız |
| Biyoloji | Bilimsel araştırma basamakları, canlıların ortak özellikleri, su ve mineraller (kohezyon, adhezyon, özgül ısı, çözücülük; Fe, Ca, I, Mg), inorganik–organik bileşikler, dehidrasyon sentezi ve hidroliz (karbohidrat, protein, lipit), hücre ve mikroskop (bitki/hayvan/prokaryot, toplam büyütme) |
| Kimya | Atomun yapısı (p, n, e; atom/kütle numarası; iyonlar), elektron dizilimi (alt kabuklar, Aufbau, 4s–3d sırası), orbital diyagramı (Pauli, Hund), periyodik sistem (periyot, grup, halojen, soygaz, alkali), element tanıma (katman dizilimi ve özellikler) |

## Bilinen kapsam sınırları

* Programın tüm ünitelerini kapsamak hedeflenmedi; 25–40 dakikalık bir oturum için her derste
  5 temsilî bulmaca seçildi.
* Periyodik sistem etkileşimi ilk 36 elementle sınırlıdır (9. sınıf sorularının büyük çoğunluğu bu aralıktadır).
* Orbital bulmacası 1s–3p ve 4s/3d alt kabuklarının gerekli kısmıyla sınırlıdır.
* Kazanım kodları (ör. "F.9.x.y") **eklenmemiştir**; çünkü doğrulanamamıştır.

## Önerilen sonraki adım

Bir Türkiye müfredatı uzmanı (öğretmen) bu tabloyu güncel MEB kazanım listesiyle eşleştirmeli; gerekirse
`topic`/`outcome` alanları ve ipucu metinleri veri dosyalarında kolayca güncellenebilir (kod değişikliği gerekmez).
