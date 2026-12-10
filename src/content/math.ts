import type { ClueDef, ItemDef, PuzzleDef } from './types';
import { absEquation, intRange } from '../puzzles/logic/math';

export const MATH_ITEMS: ItemDef[] = [
  { id: 'item_coord_chip', name: 'Koordinat Çipi', desc: 'Mutlak değer lazer geçidini çalıştıran mavi çip.', glyph: '◈', lab: 'math' },
  { id: 'item_holo_lens', name: 'Holografik Mercek', desc: 'Küme projektörünün Venn şemasını görünür kılan mercek.', glyph: '◎', lab: 'math' },
  { id: 'item_power_relay', name: 'Güç Rölesi', desc: 'Üslü sayı dağıtım panosunu besleyen röle.', glyph: '⌁', lab: 'math' },
  { id: 'item_terminal_key', name: 'Terminal Anahtarı', desc: 'Fonksiyon terminalinin kilidini açan anahtar kartı.', glyph: '⚿', lab: 'math' },
  { id: 'card_math', name: 'Matematik Erişim Kartı', desc: 'Merkez Kontrol Odası için mavi erişim kartı.', glyph: '▤', card: true, lab: 'math' },
];

export const MATH_CLUES: ClueDef[] = [
  { id: 'm_c_rad1', lab: 'math', style: 'note', title: 'Kasa Notu 1/3', text: 'Kasanın birinci hanesi: √72 sayısını a√b biçiminde yazın (b olabildiğince küçük, karesiz olsun). Birinci hane a değeridir.' },
  { id: 'm_c_rad2', lab: 'math', style: 'note', title: 'Kasa Notu 2/3', text: 'İkinci hane: √12 + √27 işlemini k√3 biçiminde yazın. İkinci hane k değeridir. (İpucu: Önce her kökü sadeleştirin, sonra benzer kökleri toplayın.)' },
  { id: 'm_c_rad3', lab: 'math', style: 'note', title: 'Kasa Notu 3/3', text: 'Üçüncü hane: √2 · √8 çarpımının sonucudur. (Kural: √a · √b = √(a·b), a, b ≥ 0)' },
  { id: 'm_c_abs', lab: 'math', style: 'poster', title: 'Poster: Mutlak Değer ve Uzaklık', text: '|a|, a sayısının sayı doğrusunda 0\'a olan uzaklığıdır; bu yüzden |a| ≥ 0 olur.\n|x − a| ifadesi, x ile a noktaları arasındaki uzaklıktır.\n• |x − a| = r  ⇒  x = a − r  veya  x = a + r\n• |x − a| ≤ r  ⇒  a − r ≤ x ≤ a + r\n• |x| > r  ⇒  x < −r veya x > r' },
  { id: 'm_c_sets', lab: 'math', style: 'note', title: 'Küme Notu', text: 'A ∩ B: iki kümede de bulunan elemanlar (kesişim).\nA − B: yalnız A\'da olan elemanlar.\nA, B ve hiçbirinde olmayanlar, evrensel kümenin Venn şeması dışında kalan bölgesindedir.\nBir sayının pozitif bölenleri, onu kalansız bölen pozitif tam sayılardır; 1 ve sayının kendisi daima bölendir. Çift sayılar 2\'ye kalansız bölünür.' },
  { id: 'm_c_exp', lab: 'math', style: 'poster', title: 'Poster: Üslü İfadeler', text: 'aᵐ · aⁿ = aᵐ⁺ⁿ\naᵐ / aⁿ = aᵐ⁻ⁿ  (a ≠ 0)\n(aᵐ)ⁿ = aᵐ·ⁿ\na⁰ = 1  (a ≠ 0)\na⁻ⁿ = 1 / aⁿ  (a ≠ 0)\nTaban aynıysa üsler karşılaştırılır.' },
  { id: 'm_c_fn', lab: 'math', style: 'chart', title: 'Terminal Kılavuzu: Doğrusal Fonksiyon', text: 'f(x) = mx + n doğrusunda m eğimdir: x bir artarsa f(x) m kadar değişir. n, grafiğin y eksenini kestiği noktadır (0, n).\nİki noktadan eğim: m = (y₂ − y₁) / (x₂ − x₁).\nDenklem çözerken eşitliğin iki tarafına da aynı işlemi uygulayın.' },
];

export interface KeypadData {
  code: string;
  digitLabels: string[];
  panelTitle: string;
}

export interface AbsStage {
  prompt: string;
  expr: string;
  answer: number[];
  wrongHint: string;
}
export interface AbsLineData {
  min: number;
  max: number;
  stages: AbsStage[];
}

export interface VennData {
  universe: number[];
  aLabel: string;
  bLabel: string;
  a: number[];
  b: number[];
}

export interface ExpFuse {
  id: string;
  before: string;
  after: string;
  answer: number;
  min: number;
  max: number;
  rule: string;
}
export interface ExponentsData {
  fuses: ExpFuse[];
}

export interface GraphFnData {
  points: [number, number][];
  target: { m: number; n: number };
  evalX: number;
  evalAnswer: number;
  eq: { text: string; answer: number; steps: string };
}

const absStages: AbsStage[] = [
  { prompt: 'Lazer sensörleri −10 ile 10 arasında. |x − 1| = 4 denklemini sağlayan TÜM noktalara birer sensör yerleştirin.', expr: '|x − 1| = 4', answer: absEquation(1, 4), wrongHint: 'x, 1 noktasına tam 4 birim uzaklıkta olmalı: hem sağda hem solda bir nokta vardır.' },
  { prompt: '|x + 2| ≤ 2 eşitsizliğini sağlayan TÜM tam sayı noktalarını işaretleyin.', expr: '|x + 2| ≤ 2', answer: intRange(-4, 0), wrongHint: '|x − (−2)| ≤ 2 demek, −2\'ye uzaklığı en fazla 2 olan noktalar demektir; uç noktalar da dahildir.' },
  { prompt: 'Aşağıdaki iki koşulu birlikte sağlayan noktayı işaretleyin: 7 < |x| < 9 ve x < 0.', expr: '7 < |x| < 9 ,  x < 0', answer: [-8], wrongHint: '7 < |x| < 9 ise x, 7 ile 9 arasında ya da −9 ile −7 arasındadır. x negatif olduğundan yalnız ikinci aralık kalır.' },
];

export const MATH_PUZZLES: PuzzleDef[] = [
  {
    id: 'm1',
    lab: 'math',
    order: 1,
    kind: 'keypad',
    title: 'Köklü Sayı Kasası',
    topic: 'Köklü ifadeler',
    outcome: 'Köklü ifadeleri sadeleştirir, toplar ve çarpar.',
    objective: 'Odadaki üç notu bulun, köklü ifadeleri sadeleştirerek kasanın 3 haneli şifresini bulun.',
    stationName: 'Duvar Kasası',
    grantsItem: 'item_coord_chip',
    clues: ['m_c_rad1', 'm_c_rad2', 'm_c_rad3'],
    hints: [
      'Üç not odanın farklı köşelerinde. Her not size bir hane veriyor; üçünü de okuyun.',
      '√72 = √(36·2) = 6√2 olur. √12 = 2√3 ve √27 = 3√3 olduğuna dikkat edin. √2·√8 = √16.',
      'Şifre: 1. hane 6 (√72 = 6√2), 2. hane 2+3 = 5 (√12+√27 = 2√3+3√3 = 5√3), 3. hane √16 = 4. Kod 654.',
    ],
    explanation: 'Köklü bir sayıyı sadeleştirmek için kökün içindeki sayıdan tam kare çarpan dışarı alınır: √72 = √36·√2 = 6√2. Kök içleri aynı olan (benzer) ifadeler katsayıları toplanarak toplanır: 2√3 + 3√3 = 5√3. Çarpmada √a·√b = √(ab) olduğundan √2·√8 = √16 = 4 bulunur.',
    learnMore: 'Kökün içi karesiz olacak şekilde sadeleştirmek, köklü ifadeleri karşılaştırmayı ve toplamayı kolaylaştırır. Örneğin √50 = 5√2 ve √18 = 3√2 olduğundan √50 + √18 = 8√2 olur.',
    data: { code: '654', digitLabels: ['√72 → a', '√12+√27 → k', '√2·√8'], panelTitle: 'GÜVENLİK KASASI' } satisfies KeypadData,
  },
  {
    id: 'm2',
    lab: 'math',
    order: 2,
    kind: 'absLine',
    title: 'Mutlak Değer Lazer Geçidi',
    topic: 'Mutlak değer',
    outcome: 'Mutlak değeri sayı doğrusunda uzaklık olarak yorumlar; mutlak değerli denklem ve eşitsizlikleri çözer.',
    objective: 'Sayı doğrusu üzerindeki lazer sensörlerini, verilen mutlak değer koşullarını sağlayan noktalara yerleştirin.',
    stationName: 'Lazer Geçidi Paneli',
    requiresItem: 'item_coord_chip',
    grantsItem: 'item_holo_lens',
    clues: ['m_c_abs'],
    hints: [
      'Mutlak değeri "uzaklık" olarak düşünün: |x − a| = x ile a arasındaki uzaklık.',
      '|x − 1| = 4 için 1\'e 4 birim sağdaki ve 4 birim soldaki noktalar çözümdür. Eşitsizlikte uç noktalar da sayılır.',
      'Çözümler: 1) {−3, 5}  2) {−4, −3, −2, −1, 0}  3) {−8}.',
    ],
    explanation: '|x − a| ifadesi x ile a arasındaki uzaklıktır. Uzaklık r ise x = a − r ya da x = a + r olur. "≤ r" ise iki uç dahil aradaki tüm noktalar çözümdür. Negatif x şartı, |x| = −x demektir ve iki aralıktan yalnız birini bırakır.',
    learnMore: 'Mutlak değer hiçbir zaman negatif olmaz: |−7| = 7. Bu yüzden |x| = −3 denkleminin çözümü yoktur.',
    data: { min: -10, max: 10, stages: absStages } satisfies AbsLineData,
  },
  {
    id: 'm3',
    lab: 'math',
    order: 3,
    kind: 'venn',
    title: 'Hologram Venn Şeması',
    topic: 'Kümeler',
    outcome: 'Kesişim, fark ve evrensel küme kavramlarını Venn şemasıyla gösterir.',
    objective: 'Evrensel kümedeki 12 sayıyı, A ve B kümelerine göre Venn şemasının doğru bölgelerine yerleştirin.',
    stationName: 'Hologram Masası',
    requiresItem: 'item_holo_lens',
    grantsItem: 'item_power_relay',
    clues: ['m_c_sets'],
    hints: [
      'Önce her sayının A\'da mı, B\'de mi, ikisinde de mi olduğuna karar verin.',
      'A: 2, 4, 6, 8, 10, 12. B: 1, 2, 3, 4, 6, 12. Ortak olanlar kesişim bölgesine gider.',
      'A∩B = {2,4,6,12}; yalnız A = {8,10}; yalnız B = {1,3}; hiçbirinde olmayan = {5,7,9,11}.',
    ],
    explanation: 'E = {1,…,12} evrensel küme. A (çift sayılar) = {2,4,6,8,10,12}, B (12\'nin pozitif bölenleri) = {1,2,3,4,6,12}. A∩B = {2,4,6,12}, A−B = {8,10}, B−A = {1,3}. A∪B = {1,2,3,4,6,8,10,12} ve s(A∪B) = s(A) + s(B) − s(A∩B) = 6 + 6 − 4 = 8 elemanlıdır.',
    learnMore: 'Birleşimin eleman sayısı için s(A∪B) = s(A) + s(B) − s(A∩B) formülü kullanılır; çünkü ortak elemanlar toplamda iki kez sayılır.',
    data: {
      universe: intRange(1, 12),
      aLabel: 'A: 1 ile 12 arasındaki çift sayılar',
      bLabel: 'B: 12\'nin pozitif bölenleri',
      a: [2, 4, 6, 8, 10, 12],
      b: [1, 2, 3, 4, 6, 12],
    } satisfies VennData,
  },
  {
    id: 'm4',
    lab: 'math',
    order: 4,
    kind: 'exponents',
    title: 'Üslü Güç Dağıtımı',
    topic: 'Üslü ifadeler',
    outcome: 'Üslü ifadelerle işlem yapar; üs kurallarını kullanır.',
    objective: 'Sigorta kutusundaki 6 denklemde eksik üsleri bulup ayarlayın; tüm hatlar dengelenince güç verilir.',
    stationName: 'Güç Dağıtım Panosu',
    requiresItem: 'item_power_relay',
    grantsItem: 'item_terminal_key',
    clues: ['m_c_exp'],
    hints: [
      'Posterdeki kuralları kullanın: çarpmada üsler toplanır, bölmede çıkarılır, kuvvetin kuvvetinde çarpılır.',
      '2ᵃ · 2³ = 2⁷ → a + 3 = 7. (3²)ᵇ = 3⁶ → 2b = 6. 5ᶜ / 5² = 5⁴ → c − 2 = 4.',
      'Cevaplar sırasıyla: a = 4, b = 3, c = 6, d = 3, e = 0, f = 2.',
    ],
    explanation: 'Üslü ifadelerde taban aynı olduğunda üsler karşılaştırılır. Çarpmada üsler toplanır (2⁴·2³ = 2⁷), bölmede çıkarılır (5⁶/5² = 5⁴), kuvvetin kuvvetinde çarpılır ((3²)³ = 3⁶). Negatif üs ters çevirir (2⁻³ = 1/8) ve sıfırdan farklı her sayının sıfırıncı kuvveti 1\'dir.',
    learnMore: 'Çok büyük ya da küçük sayılar 10\'un kuvvetleriyle gösterilir: 4 500 000 = 4,5·10⁶. Bu bilimsel gösterim fizik ve kimyada çok kullanılır.',
    data: {
      fuses: [
        { id: 'a', before: '2ᵃ · 2³ = 2⁷', after: '', answer: 4, min: 0, max: 9, rule: 'Çarpma: üsler toplanır' },
        { id: 'b', before: '(3²)ᵇ = 3⁶', after: '', answer: 3, min: 0, max: 9, rule: 'Kuvvetin kuvveti: üsler çarpılır' },
        { id: 'c', before: '5ᶜ ÷ 5² = 5⁴', after: '', answer: 6, min: 0, max: 9, rule: 'Bölme: üsler çıkarılır' },
        { id: 'd', before: '2⁻ᵈ = 1/8', after: '', answer: 3, min: 0, max: 9, rule: 'Negatif üs: tersini al' },
        { id: 'e', before: '7ᵉ = 1', after: '', answer: 0, min: 0, max: 9, rule: 'Sıfırıncı kuvvet: 1' },
        { id: 'f', before: '(2³)² ÷ 2⁴ = 2ᶠ', after: '', answer: 2, min: 0, max: 9, rule: 'Önce parantez, sonra bölme' },
      ],
    } satisfies ExponentsData,
  },
  {
    id: 'm5',
    lab: 'math',
    order: 5,
    kind: 'graphFn',
    title: 'Fonksiyon Terminali',
    topic: 'Fonksiyonlar ve denklemler',
    outcome: 'Doğrusal fonksiyonun grafiğini yorumlar; birinci dereceden denklem çözer.',
    objective: 'Grafikteki noktalardan geçen doğrusal fonksiyonu kurun, değer hesaplayın ve denklemi çözerek çıkış kilidini açın.',
    stationName: 'Fonksiyon Terminali',
    requiresItem: 'item_terminal_key',
    grantsItem: 'card_math',
    clues: ['m_c_fn'],
    hints: [
      'Grafikte işaretli iki nokta var. Önce y eksenini kestiği noktaya (n) ve x bir artınca y\'nin kaç değiştiğine (m) bakın.',
      '(0, −2) ve (2, 2) noktaları: m = (2 − (−2)) / (2 − 0) = 2, n = −2. Yani f(x) = 2x − 2. 3(x − 2) + 4 = 2x + 5 denkleminde parantezi açın.',
      'f(x) = 2x − 2, f(5) = 8. Denklem: 3x − 6 + 4 = 2x + 5 → 3x − 2 = 2x + 5 → x = 7.',
    ],
    explanation: 'Doğrunun eğimi m = (y₂ − y₁)/(x₂ − x₁) = 4/2 = 2, y eksenini kestiği nokta n = −2 olduğundan f(x) = 2x − 2 bulunur. f(5) = 2·5 − 2 = 8. 3(x − 2) + 4 = 2x + 5 denkleminde parantez açılınca 3x − 2 = 2x + 5, x terimleri bir tarafa toplanınca x = 7 bulunur.',
    learnMore: 'Doğrusal fonksiyonun grafiği doğrudur. Eğim pozitifse fonksiyon artan, negatifse azalandır; eğim 0 ise grafik yatay bir doğrudur.',
    data: {
      points: [[0, -2], [2, 2]],
      target: { m: 2, n: -2 },
      evalX: 5,
      evalAnswer: 8,
      eq: { text: '3(x − 2) + 4 = 2x + 5', answer: 7, steps: '3x − 6 + 4 = 2x + 5' },
    } satisfies GraphFnData,
  },
];
