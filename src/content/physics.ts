import type { ClueDef, ItemDef, PuzzleDef } from './types';
import type { Wall } from '../puzzles/logic/physics';

export const PHYSICS_ITEMS: ItemDef[] = [
  { id: 'item_servo', name: 'Servo Motor', desc: 'Kuvvet masasının kollarını harekete geçiren servo.', glyph: '⚙', lab: 'physics' },
  { id: 'item_gauge', name: 'Hassas Ölçüm Kartuşu', desc: 'Ölçüm istasyonunu çalıştıran kartuş.', glyph: '▥', lab: 'physics' },
  { id: 'item_sorter_key', name: 'Ayırıcı Anahtarı', desc: 'Konveyör sınıflandırıcısının kilidini açar.', glyph: '⚿', lab: 'physics' },
  { id: 'item_rail_coil', name: 'Ray Bobini', desc: 'Taşıma hattının elektromıknatıs bobini.', glyph: '◉', lab: 'physics' },
  { id: 'card_physics', name: 'Fizik Erişim Kartı', desc: 'Merkez Kontrol Odası için sarı erişim kartı.', glyph: '▤', card: true, lab: 'physics' },
];

export const PHYSICS_CLUES: ClueDef[] = [
  { id: 'p_c_vec', lab: 'physics', style: 'chart', title: 'Vektör Çizelgesi', text: 'Bir vektör büyüklük (uzunluk) ve yön ile verilir.\nBileşenler: vₓ = |v|·cosθ , vᵧ = |v|·sinθ\nBüyüklük: |v| = √(vₓ² + vᵧ²)\nAçı θ, doğudan (→) saat yönünün tersine ölçülür: 0° doğu, 90° kuzey, 180° batı.\nÖzel üçgen: (3, 4, 5) → tanθ = 4/3 için θ ≈ 53°, tanθ = 3/4 için θ ≈ 37°.' },
  { id: 'p_c_robot', lab: 'physics', style: 'note', title: 'Robot Bakım Notu', text: 'Rota robotu duvardaki tek kapıdan geçmek zorundadır: kapı açıklığı y = −1,5 ile y = 1,5 arasındadır. Robot her vektörü sırayla uygular; son konum, vektörlerin toplamıyla (bileşke) bulunur. Robot duvara çarparsa başlangıca döner.' },
  { id: 'p_c_force', lab: 'physics', style: 'poster', title: 'Poster: Bileşke Kuvvet', text: 'Aynı doğrultuda, aynı yönlü kuvvetler toplanır; zıt yönlüler çıkarılır.\nDik iki kuvvetin bileşkesi: R = √(F₁² + F₂²)\nDenge: bileşke kuvvet sıfırdır (ΣF = 0).\nKuvvet vektörel bir büyüklüktür, birimi newton (N)\'dur.' },
  { id: 'p_c_quant', lab: 'physics', style: 'chart', title: 'SI Birim Tablosu', text: 'Temel nicelikler (7): uzunluk (m), kütle (kg), zaman (s), sıcaklık (K), elektrik akımı (A), madde miktarı (mol), ışık şiddeti (cd).\nTüretilmiş nicelikler, temel niceliklerden türetilir: alan (m²), hacim (m³), hız (m/s), ivme (m/s²), kuvvet (N = kg·m/s²), yoğunluk (kg/m³), basınç (Pa).' },
  { id: 'p_c_scalar', lab: 'physics', style: 'note', title: 'Skaler – Vektörel Not', text: 'Skaler büyüklük yalnız sayı ve birimle (büyüklükle) tanımlanır: kütle, zaman, sıcaklık, enerji, yol, sürat.\nVektörel büyüklükte büyüklüğün yanında yön de gerekir: yer değiştirme, hız, ivme, kuvvet, ağırlık.\n"Sürat" skalerdir, "hız" vektöreldir.' },
  { id: 'p_c_motion', lab: 'physics', style: 'chart', title: 'Hareket Panosu', text: 'Yol: hareketlinin aldığı toplam uzunluk (skaler, hep ≥ 0).\nYer değiştirme: başlangıç ile son konum arasındaki yönlü uzaklık (vektörel): Δx = x_son − x_ilk.\nOrtalama sürat = toplam yol / toplam süre.\nOrtalama hız = yer değiştirme / toplam süre.\nSabit hızlı harekette Δx = v·t. Geri dönüşte hız işareti (yön) değişir.' },
];

export interface RobotData {
  start: { x: number; y: number };
  target: { x: number; y: number };
  tolerance: number;
  wall: Wall;
  maxMoves: number;
  maxMagnitude: number;
}

export interface ForceItem {
  id: string;
  label: string;
  /** birim vektör (yön) */
  dir: { x: number; y: number };
  value: number;
  adjustable: boolean;
  min: number;
  max: number;
  step: number;
}
export interface ForceStage {
  title: string;
  prompt: string;
  forces: ForceItem[];
  goal: { kind: 'components'; x: number; y: number } | { kind: 'magnitude'; value: number } | { kind: 'zero' };
  wrongHint: string;
}
export interface ForcesData {
  stages: ForceStage[];
}

export interface SortItem {
  id: string;
  label: string;
  bucket: string;
  sub?: string;
  why: string;
}
export interface SortBucket {
  id: string;
  label: string;
  desc: string;
}
export interface SortData {
  buckets: SortBucket[];
  items: SortItem[];
  prompt: string;
}

export interface ClassifyData {
  buckets: SortBucket[];
  items: SortItem[];
  prompt: string;
}

export interface MotionData {
  targetDisplacement: number;
  targetPath: number;
  totalTime: number;
  maxSpeed: number;
  maxSegments: number;
  avgSpeed: number;
  avgVelocity: number;
}

export const PHYSICS_PUZZLES: PuzzleDef[] = [
  {
    id: 'p1',
    lab: 'physics',
    order: 1,
    kind: 'robot',
    title: 'Vektörlü Robot Rotası',
    topic: 'Vektörler',
    outcome: 'Vektörü büyüklük ve yönle gösterir; vektörleri toplayarak bileşkeyi bulur.',
    objective: 'Robotun vektör komutlarını (yön ve büyüklük) ayarlayın; robot kapıdan geçerek T hedefine ulaşsın.',
    stationName: 'Robot Rota Konsolu',
    grantsItem: 'item_servo',
    clues: ['p_c_vec', 'p_c_robot'],
    hints: [
      'Robot x = 4 çizgisindeki duvarın yalnızca kapı açıklığından (−1,5 < y < 1,5) geçebilir. İlk vektörü kapıdan geçecek şekilde seçin.',
      'İlk vektör doğuya (0°) 6 birim olsun: robot (6, 0) konumuna gelir. Hedef (8, 6) için kalan vektör (2, 6)\'dır; büyüklüğü √(4+36) ≈ 6,3 ve açısı ≈ 72°.',
      'Çözüm örneği: 1. vektör 6 birim, 0°; 2. vektör 6,3 birim, 72°. Bileşkesi (6,0)+(2,6) = (8,6) = hedef.',
    ],
    explanation: 'Her vektör, büyüklük ve yönle (açıyla) verilir. Robotun son konumu, vektörlerin toplamına (bileşke) eşittir: (6,0) + (2,6) = (8,6). İkinci vektörün büyüklüğü √(2²+6²) ≈ 6,3, açısı arctan(6/2) ≈ 72°\'dir. Aynı noktaya farklı vektör dizileriyle de ulaşılabilir; bileşke değişmez.',
    learnMore: 'Vektörler uç uca eklenerek (üçgen yöntemi) toplanır. Toplamı bulmak için bileşenlere ayırıp x ve y bileşenlerini ayrı ayrı toplamak da mümkündür.',
    data: {
      start: { x: 0, y: 0 },
      target: { x: 8, y: 6 },
      tolerance: 0.6,
      wall: { x: 4, gapFrom: -1.5, gapTo: 1.5, yMin: -8, yMax: 10 },
      maxMoves: 3,
      maxMagnitude: 12,
    } satisfies RobotData,
  },
  {
    id: 'p2',
    lab: 'physics',
    order: 2,
    kind: 'forces',
    title: 'Bileşke Kuvvet Masası',
    topic: 'Bileşke kuvvet ve denge',
    outcome: 'Aynı ve dik doğrultudaki kuvvetlerin bileşkesini bulur; dengeyi yorumlar.',
    objective: 'Sandığa etki eden kuvvetlerin büyüklüklerini ayarlayın ve istenen bileşke kuvveti elde edin.',
    stationName: 'Kuvvet Masası',
    requiresItem: 'item_servo',
    grantsItem: 'item_gauge',
    clues: ['p_c_force'],
    hints: [
      'Zıt yönlü kuvvetlerin etkisi birbirini azaltır. Önce yatay, sonra düşey bileşeni ayrı ayrı düşünün.',
      '1. aşamada yatay bileşke = 10 − F₂ = 4, düşey bileşke = F₃ − 8 = 3. 2. aşamada toplam sıfır olmalı. 3. aşamada dik kuvvetlerde R² = F₁² + F₂².',
      '1) F₂ = 6 N, F₃ = 11 N  2) F₃ = 8 N (batı)  3) F_y = 8 N, çünkü √(6² + 8²) = 10.',
    ],
    explanation: 'Zıt yönlü kuvvetlerin bileşkesi büyüklüklerinin farkıdır: 10 − 6 = 4 N. Aynı doğrultuda dengede olan cisimde bileşke sıfırdır: 15 = 7 + 8. Birbirine dik iki kuvvetin bileşkesi Pisagor teoremiyle bulunur: R = √(6² + 8²) = 10 N.',
    learnMore: 'Bileşke kuvvet sıfır ise cisim ya durur ya da sabit hızla doğrusal hareketine devam eder (Newton\'un birinci yasası).',
    data: {
      stages: [
        {
          title: 'Aşama 1: Yön ve büyüklük',
          prompt: 'Bileşke kuvvet 4 N doğuya ve 3 N kuzeye olacak şekilde F₂ ve F₃ kuvvetlerini ayarlayın.',
          forces: [
            { id: 'F1', label: 'F₁ (doğu, sabit)', dir: { x: 1, y: 0 }, value: 10, adjustable: false, min: 0, max: 10, step: 1 },
            { id: 'F2', label: 'F₂ (batı)', dir: { x: -1, y: 0 }, value: 0, adjustable: true, min: 0, max: 20, step: 1 },
            { id: 'F3', label: 'F₃ (kuzey)', dir: { x: 0, y: 1 }, value: 0, adjustable: true, min: 0, max: 20, step: 1 },
            { id: 'F4', label: 'F₄ (güney, sabit)', dir: { x: 0, y: -1 }, value: 8, adjustable: false, min: 0, max: 8, step: 1 },
          ],
          goal: { kind: 'components', x: 4, y: 3 },
          wrongHint: 'Yatayda 10 N doğu ile F₂ batı birbirini azaltır; düşeyde F₃ ile 8 N güney birbirini azaltır.',
        },
        {
          title: 'Aşama 2: Denge',
          prompt: 'Sandık dengede kalmalı (bileşke = 0). 15 N doğuya, 7 N batıya etki ediyor. F₃\'ü ayarlayın (− değer batı demektir).',
          forces: [
            { id: 'G1', label: 'F₁ (doğu, sabit)', dir: { x: 1, y: 0 }, value: 15, adjustable: false, min: 0, max: 15, step: 1 },
            { id: 'G2', label: 'F₂ (batı, sabit)', dir: { x: -1, y: 0 }, value: 7, adjustable: false, min: 0, max: 7, step: 1 },
            { id: 'G3', label: 'F₃ (doğu +, batı −)', dir: { x: 1, y: 0 }, value: 0, adjustable: true, min: -20, max: 20, step: 1 },
          ],
          goal: { kind: 'zero' },
          wrongHint: 'Denge için tüm kuvvetlerin vektörel toplamı sıfır olmalı: 15 − 7 + F₃ = 0.',
        },
        {
          title: 'Aşama 3: Dik kuvvetler',
          prompt: 'Doğuya 6 N kuvvet etki ediyor. Kuzeye etki eden F_y kuvvetini, bileşke tam 10 N olacak biçimde ayarlayın.',
          forces: [
            { id: 'H1', label: 'F_x (doğu, sabit)', dir: { x: 1, y: 0 }, value: 6, adjustable: false, min: 0, max: 6, step: 1 },
            { id: 'H2', label: 'F_y (kuzey)', dir: { x: 0, y: 1 }, value: 0, adjustable: true, min: 0, max: 20, step: 1 },
          ],
          goal: { kind: 'magnitude', value: 10 },
          wrongHint: 'Dik kuvvetlerde bileşke R = √(F_x² + F_y²). 10² = 6² + F_y² eşitliğini çözün.',
        },
      ],
    } satisfies ForcesData,
  },
  {
    id: 'p3',
    lab: 'physics',
    order: 3,
    kind: 'sort',
    title: 'Ölçüm İstasyonu: Temel ve Türetilmiş Nicelikler',
    topic: 'Fiziksel nicelikler',
    outcome: 'Temel ve türetilmiş nicelikleri ayırt eder, SI birimlerini bilir.',
    objective: 'Nicelik kartlarını, birimlerine bakarak "Temel" ya da "Türetilmiş" bölmesine yerleştirin.',
    stationName: 'Ölçüm İstasyonu',
    requiresItem: 'item_gauge',
    grantsItem: 'item_sorter_key',
    clues: ['p_c_quant'],
    hints: [
      'Temel nicelikler yedi tanedir ve başka niceliklerden türetilemez. Tabloya bakın.',
      'Birimi başka birimlerin bileşimiyse (m/s, m², N = kg·m/s² gibi) nicelik türetilmiştir.',
      'Temel: uzunluk, kütle, zaman, sıcaklık, elektrik akımı, madde miktarı. Türetilmiş: hız, alan, hacim, kuvvet, yoğunluk, ivme.',
    ],
    explanation: 'SI sisteminde yedi temel nicelik vardır: uzunluk, kütle, zaman, sıcaklık, elektrik akımı, madde miktarı ve ışık şiddeti. Diğer tüm nicelikler bunların çarpımı ve bölümüyle türetilir: hız = uzunluk/zaman, alan = uzunluk², kuvvet = kütle·uzunluk/zaman².',
    learnMore: 'Ölçülen her niceliğin bir birimi vardır; ölçüm sonuçları sayı + birim olarak yazılır. Aynı niceliği farklı birimlerle ifade etmek mümkündür (km/h ↔ m/s).',
    data: {
      prompt: 'Her kartın SI birimine bakın ve doğru bölmeye yerleştirin.',
      buckets: [
        { id: 'base', label: 'TEMEL NİCELİK', desc: 'Başka niceliklerden türetilemez' },
        { id: 'derived', label: 'TÜRETİLMİŞ NİCELİK', desc: 'Temel niceliklerden oluşur' },
      ],
      items: [
        { id: 'uzunluk', label: 'Uzunluk (m)', bucket: 'base', why: 'Uzunluk temel niceliktir; birimi metredir.' },
        { id: 'kutle', label: 'Kütle (kg)', bucket: 'base', why: 'Kütle temel niceliktir. (Ağırlık ise kuvvettir, türetilmiştir.)' },
        { id: 'zaman', label: 'Zaman (s)', bucket: 'base', why: 'Zaman temel niceliktir; birimi saniyedir.' },
        { id: 'sicaklik', label: 'Sıcaklık (K)', bucket: 'base', why: 'Sıcaklık temel niceliktir; SI birimi kelvindir.' },
        { id: 'akim', label: 'Elektrik akımı (A)', bucket: 'base', why: 'Elektrik akımı temel niceliktir; birimi amperdir.' },
        { id: 'madde', label: 'Madde miktarı (mol)', bucket: 'base', why: 'Madde miktarı temel niceliktir; birimi moldür.' },
        { id: 'hiz', label: 'Hız (m/s)', bucket: 'derived', why: 'Hız = uzunluk / zaman olduğundan türetilmiştir.' },
        { id: 'alan', label: 'Alan (m²)', bucket: 'derived', why: 'Alan = uzunluk × uzunluk olduğundan türetilmiştir.' },
        { id: 'hacim', label: 'Hacim (m³)', bucket: 'derived', why: 'Hacim = uzunluk³ olduğundan türetilmiştir.' },
        { id: 'kuvvet', label: 'Kuvvet (N)', bucket: 'derived', why: 'Kuvvet = kütle × ivme; N = kg·m/s². Türetilmiştir.' },
        { id: 'yogunluk', label: 'Yoğunluk (kg/m³)', bucket: 'derived', why: 'Yoğunluk = kütle / hacim olduğundan türetilmiştir.' },
        { id: 'ivme', label: 'İvme (m/s²)', bucket: 'derived', why: 'İvme = hız değişimi / zaman olduğundan türetilmiştir.' },
      ],
    } satisfies SortData,
  },
  {
    id: 'p4',
    lab: 'physics',
    order: 4,
    kind: 'classify',
    title: 'Konveyör Sınıflandırıcı: Skaler – Vektörel',
    topic: 'Skaler ve vektörel nicelikler',
    outcome: 'Skaler ve vektörel nicelikleri ayırt eder.',
    objective: 'Konveyörden gelen her niceliği, doğru yönlendirici kolla "Skaler" veya "Vektörel" kanala gönderin.',
    stationName: 'Konveyör Sınıflandırıcı',
    requiresItem: 'item_sorter_key',
    grantsItem: 'item_rail_coil',
    clues: ['p_c_scalar'],
    hints: [
      'Kendinize sorun: "Bu niceliği tam anlatmak için yön de söylemem gerekir mi?"',
      'Konum değiştirmeyi, hızı, ivmeyi, kuvveti ve ağırlığı anlatırken yön gerekir. Yol, sürat, kütle, sıcaklık, enerji ve zamanda yön yoktur.',
      'Vektörel: yer değiştirme, hız, ivme, kuvvet, ağırlık, bileşke kuvvet. Skaler: yol, sürat, kütle, sıcaklık, enerji, zaman.',
    ],
    explanation: 'Skaler nicelikler yalnız büyüklükle (sayı + birim) belirtilir: kütle, zaman, sıcaklık, yol, sürat, enerji. Vektörel niceliklerin yönü de vardır: yer değiştirme, hız, ivme, kuvvet, ağırlık. Sürat skalerdir; hız ise sürat ve yönü birlikte içeren vektörel bir niceliktir.',
    learnMore: 'Vektörel nicelikler toplanırken yönleri de hesaba katılır; skalerler ise doğrudan sayı olarak toplanır. 3 kg + 2 kg = 5 kg, ancak 3 N + 4 N dik ise bileşke 5 N\'dur.',
    data: {
      prompt: 'Banttan gelen niceliği bir kanala yönlendirin.',
      buckets: [
        { id: 'scalar', label: 'SKALER', desc: 'Yalnız büyüklük' },
        { id: 'vector', label: 'VEKTÖREL', desc: 'Büyüklük + yön' },
      ],
      items: [
        { id: 'yol', label: 'Yol', bucket: 'scalar', why: 'Yol, alınan toplam uzunluktur; yönü yoktur.' },
        { id: 'yerdeg', label: 'Yer değiştirme', bucket: 'vector', why: 'Yer değiştirme başlangıçtan sona doğru yönlüdür.' },
        { id: 'surat', label: 'Sürat', bucket: 'scalar', why: 'Sürat, hızın yalnız büyüklüğüdür; yönü yoktur.' },
        { id: 'hiz', label: 'Hız', bucket: 'vector', why: 'Hız, sürat ve yönü birlikte içerir.' },
        { id: 'kutle', label: 'Kütle', bucket: 'scalar', why: 'Kütle yalnız büyüklükle (kg) belirtilir.' },
        { id: 'kuvvet', label: 'Kuvvet', bucket: 'vector', why: 'Kuvvetin uygulandığı yön önemlidir.' },
        { id: 'sicaklik', label: 'Sıcaklık', bucket: 'scalar', why: 'Sıcaklığın yönü yoktur.' },
        { id: 'ivme', label: 'İvme', bucket: 'vector', why: 'İvme, hızın değişim yönünü de içerir.' },
        { id: 'enerji', label: 'Enerji', bucket: 'scalar', why: 'Enerji skaler bir niceliktir (joule).' },
        { id: 'agirlik', label: 'Ağırlık', bucket: 'vector', why: 'Ağırlık bir kuvvettir ve yer merkezine doğrudur.' },
        { id: 'zaman', label: 'Zaman', bucket: 'scalar', why: 'Zaman skalerdir.' },
        { id: 'bileske', label: 'Bileşke kuvvet', bucket: 'vector', why: 'Bileşke kuvvet de bir kuvvettir; yönlüdür.' },
      ],
    } satisfies ClassifyData,
  },
  {
    id: 'p5',
    lab: 'physics',
    order: 5,
    kind: 'motion',
    title: 'Raylı Taşıma Hattı',
    topic: 'Hareket: konum, yol, yer değiştirme, sürat, hız',
    outcome: 'Yol ile yer değiştirmeyi, sürat ile hızı ayırt eder; sabit hızlı hareket hesapları yapar.',
    objective: 'Taşıma arabasının hız–süre programını kurun: toplam 10 s\'de yol 50 m, yer değiştirme +30 m olsun. Sonra ortalama sürat ve hızı hesaplayın.',
    stationName: 'Taşıma Hattı Kontrolü',
    requiresItem: 'item_rail_coil',
    grantsItem: 'card_physics',
    clues: ['p_c_motion'],
    hints: [
      'Yer değiştirme (+30 m) yoldan (50 m) küçük: araba bir süre ileri, sonra biraz geri gitmeli.',
      'İleri x₁ metre, geri x₂ metre gidersek: x₁ + x₂ = 50 ve x₁ − x₂ = 30. Buradan ileri 40 m, geri 10 m olur. Süreleri ve hızları Δx = v·t ile seçin (toplam 10 s).',
      'Örnek program: 1) v = +8 m/s, t = 5 s (+40 m)  2) v = −5 m/s, t = 2 s (−10 m)  3) v = 0, t = 3 s. Ortalama sürat 50/10 = 5 m/s, ortalama hız 30/10 = 3 m/s.',
    ],
    explanation: 'Yol toplam alınan uzunluktur (40 + 10 = 50 m), yer değiştirme ise son konum − ilk konumdur (40 − 10 = +30 m). Ortalama sürat = yol/süre = 50/10 = 5 m/s; ortalama hız = yer değiştirme/süre = 30/10 = 3 m/s. Hız vektörel olduğundan geri dönüşte işaret değiştirir; sürat ise hep pozitiftir.',
    learnMore: 'Başlangıç noktasına dönen bir cismin yer değiştirmesi sıfırdır; fakat yolu sıfır değildir. Bu yüzden ortalama hızı 0, ortalama sürati 0\'dan büyüktür.',
    data: {
      targetDisplacement: 30,
      targetPath: 50,
      totalTime: 10,
      maxSpeed: 10,
      maxSegments: 3,
      avgSpeed: 5,
      avgVelocity: 3,
    } satisfies MotionData,
  },
];
