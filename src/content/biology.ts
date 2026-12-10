import type { ClueDef, ItemDef, PuzzleDef } from './types';
import type { AssemblyStage } from '../puzzles/logic/biology';
import type { SortData } from './physics';

export const BIOLOGY_ITEMS: ItemDef[] = [
  { id: 'item_sample_kit', name: 'Numune Kiti', desc: 'Biyolojik numune analizörünün kilidini açan kit.', glyph: '⬡', lab: 'biology' },
  { id: 'item_water_vial', name: 'Saf Su Şişesi', desc: 'Su-mineral analiz istasyonunun referans örneği.', glyph: '◍', lab: 'biology' },
  { id: 'item_binder', name: 'Moleküler Bağlayıcı', desc: 'Makromolekül montaj makinesinin enzim kartuşu.', glyph: '✣', lab: 'biology' },
  { id: 'item_lens100', name: '100× Objektif Lensi', desc: 'Mikroskobun en güçlü objektifi.', glyph: '◉', lab: 'biology' },
  { id: 'card_biology', name: 'Biyoloji Erişim Kartı', desc: 'Merkez Kontrol Odası için yeşil erişim kartı.', glyph: '▤', card: true, lab: 'biology' },
];

export const BIOLOGY_CLUES: ClueDef[] = [
  { id: 'b_c_sci', lab: 'biology', style: 'note', title: 'Araştırma Günlüğü', text: 'Bilimsel araştırma basamakları: gözlem → problem → hipotez → deney (veri toplama) → verileri inceleme → sonuç → paylaşma.\nHipotez sınanabilir bir tahmindir. Deneyde yalnız bir değişken (bağımsız değişken) değiştirilir; diğerleri sabit tutulur. Veriler tablo ve grafikle çözümlenir.' },
  { id: 'b_c_life', lab: 'biology', style: 'poster', title: 'Poster: Canlıların Ortak Özellikleri', text: 'Hücresel yapı · Metabolizma (enerji dönüşümü) · Üreme · Büyüme ve gelişme · Uyarılara tepki · Homeostazi · Uyum.\nCansız varlıklar bazı özellikleri tek başına taklit edebilir (kristal büyür, alev yayılır, robot tepki verir). Canlıyı belirleyen, özelliklerin birlikte ve hücresel temelde bulunmasıdır.' },
  { id: 'b_c_water', lab: 'biology', style: 'poster', title: 'Poster: Suyun Özellikleri', text: 'Kohezyon: Su moleküllerinin birbirine tutunması (yüzey gerilimi, damla oluşumu).\nAdhezyon: Su moleküllerinin başka yüzeylere (cam, bitki dokusu) tutunması; kılcal yükselme.\nYüksek özgül ısı: Su yavaş ısınır, yavaş soğur; sıcaklığı dengeler.\nİyi çözücü: İyonik ve polar maddeleri çözerek taşınmayı sağlar.\nSu ve mineraller inorganik bileşiklerdir; karbohidrat, protein, lipit, nükleik asit ve vitaminler organiktir.' },
  { id: 'b_c_mineral', lab: 'biology', style: 'chart', title: 'Mineral Tablosu', text: 'Demir (Fe): Hemoglobin yapısı → oksijen taşıma; eksikliği kansızlık.\nKalsiyum (Ca): Kemik-diş yapısı, kan pıhtılaşması, kas kasılması.\nİyot (I): Tiroksin hormonu yapısı; eksikliği guatr.\nMagnezyum (Mg): Klorofilin yapısında bulunur; eksikliğinde yapraklar sararır.\nSodyum-Potasyum: Sinir iletimi ve sıvı dengesi.\nFosfor: ATP, DNA, kemik yapısı.' },
  { id: 'b_c_macro', lab: 'biology', style: 'chart', title: 'Makromolekül Şeması', text: 'Monomer (küçük birim) → polimer (zincir). Birleşirken dehidrasyon sentezi olur: her bağda 1 H₂O açığa çıkar. Parçalanırken hidroliz olur: her bağ için 1 H₂O harcanır.\nn monomerden oluşan doğrusal zincirde n − 1 bağ ve n − 1 su molekülü vardır.\nKarbohidrat: monosakkarit (ör. glikoz) → polisakkarit.\nProtein: amino asit → peptit bağı → polipeptit.\nLipit: gliserol + 3 yağ asidi → trigliserit (3 bağ, 3 H₂O). Lipitler polimer değildir.' },
  { id: 'b_c_micro', lab: 'biology', style: 'note', title: 'Mikroskop Kullanım Kartı', text: 'Toplam büyütme = oküler büyütmesi × objektif büyütmesi. Oküler 10×; objektifler 4×, 10×, 40×, 100×.\nÖnce küçük büyütmede bulun, ince ayar (odak) kolunu çevirerek netleştirin.\nBitki hücresinde hücre duvarı ve (genellikle) kloroplast vardır; hayvan hücresinde hücre duvarı yoktur.\nProkaryot hücrelerde (bakteri) zarla çevrili çekirdek yoktur ve çok küçüktür.' },
];

export interface SequenceStep {
  id: string;
  text: string;
  why: string;
}
export interface SequenceData {
  scenario: string;
  steps: SequenceStep[]; // doğru sırada
}

export interface SpecimenTest {
  id: string;
  label: string;
}
export interface SpecimenDef {
  id: string;
  name: string;
  desc: string;
  alive: boolean;
  results: Record<string, { pass: boolean; note: string }>;
  why: string;
}
export interface SpecimenData {
  tests: SpecimenTest[];
  samples: SpecimenDef[];
  minTests: number;
}

export interface SortRoundsData {
  rounds: (SortData & { title: string })[];
}

export interface AssemblerStageDef extends AssemblyStage {
  intro: string;
  waterQuestion: string;
  waterAnswer: number;
  note: string;
}
export interface AssemblerData {
  stages: AssemblerStageDef[];
}

export interface MicroFeature {
  id: string;
  label: string;
  minMag: number;
}
export interface MicroSlide {
  id: 'onion' | 'cheek' | 'bacteria';
  title: string;
  task: string;
  features: MicroFeature[];
  verdict: { question: string; options: { id: string; label: string }[]; answer: string; why: string };
}
export interface MicroscopeData {
  slides: MicroSlide[];
  calcQuestion: string;
  calcAnswer: number;
}

const T = (id: string, label: string): SpecimenTest => ({ id, label });
const tests = [T('cell', 'Hücresel yapı'), T('meta', 'Metabolizma'), T('repro', 'Üreme'), T('resp', 'Uyarana tepki'), T('growth', 'Büyüme')];
const r = (pass: boolean, note: string) => ({ pass, note });

export const BIOLOGY_PUZZLES: PuzzleDef[] = [
  {
    id: 'b1',
    lab: 'biology',
    order: 1,
    kind: 'sequence',
    title: 'Araştırma Kayıtlarını Düzenle',
    topic: 'Bilimsel araştırma',
    outcome: 'Bilimsel araştırma basamaklarını doğru sırayla uygular.',
    objective: 'Dağılmış araştırma kartlarını bilimsel yöntemin doğru sırasına dizin.',
    stationName: 'Araştırma Terminali',
    grantsItem: 'item_sample_kit',
    clues: ['b_c_sci'],
    hints: [
      'Bir araştırma gözlemle başlar ve sonuçların paylaşılmasıyla biter.',
      'Hipotez, deneyden ÖNCE kurulur; sonuç çıkarmadan önce de veriler incelenir.',
      'Sıra: Gözlem → Problem → Hipotez → Deney → Veri analizi → Sonuç → Paylaşma.',
    ],
    explanation: 'Bilimsel araştırma bir gözlemle başlar, gözlemden problem doğar, problemin geçici cevabı hipotezdir. Hipotez deneyle sınanır; veriler analiz edilir ve sonuç çıkarılır. Sonuçların paylaşılması, başkalarının da tekrar edip doğrulamasını sağlar.',
    learnMore: 'Hipotez yanlış çıkarsa araştırma başarısız sayılmaz; yeni bir hipotezle devam edilir. Kontrol grubu, deneyin güvenilirliğini artırır.',
    data: {
      scenario: 'Araştırmacı Dr. Elif, karanlık bir dolapta unutulan fidelerin soluk ve uzamış olduğunu fark etti. Araştırmasının adımlarını doğru sıraya dizin.',
      steps: [
        { id: 's1', text: 'Karanlıkta unutulan fidelerin soluk ve uzun olduğu fark edilir.', why: 'Her araştırma bir gözlemle başlar.' },
        { id: 's2', text: '"Işık, fidelerin gelişimini etkiler mi?" sorusu sorulur.', why: 'Gözlemden sınanabilir bir problem çıkarılır.' },
        { id: 's3', text: '"Işık alan fideler, almayanlardan daha sağlıklı gelişir." tahmini yapılır.', why: 'Problemin geçici cevabı hipotezdir; deneyden önce kurulur.' },
        { id: 's4', text: 'Aynı türden iki fide grubu hazırlanır; biri ışıkta, biri karanlıkta büyütülür (su ve sıcaklık sabit).', why: 'Hipotez, kontrollü bir deneyle sınanır.' },
        { id: 's5', text: 'Fidelerin boyu ve yaprak rengi ölçülüp tablo ve grafikle karşılaştırılır.', why: 'Toplanan veriler sonuca varmadan önce çözümlenir.' },
        { id: 's6', text: 'Verilere dayanarak hipotezin doğrulandığı sonucuna varılır.', why: 'Sonuç, veri analizine dayanır.' },
        { id: 's7', text: 'Bulgular rapor ve poster olarak paylaşılır.', why: 'Bilim ortak bir çabadır; paylaşım son basamaktır.' },
      ],
    } satisfies SequenceData,
  },
  {
    id: 'b2',
    lab: 'biology',
    order: 2,
    kind: 'specimen',
    title: 'Numune Analizörü: Canlı mı, Cansız mı?',
    topic: 'Canlıların ortak özellikleri',
    outcome: 'Canlıların ortak özelliklerini örneklerle açıklar.',
    objective: 'Her numunede testleri çalıştırın, sonuçlara göre numuneyi "Canlı" ya da "Cansız" olarak işaretleyin.',
    stationName: 'Numune Analizörü',
    requiresItem: 'item_sample_kit',
    grantsItem: 'item_water_vial',
    clues: ['b_c_life'],
    hints: [
      'Bir özelliğin tek başına bulunması yetmez. Canlıda özellikler birlikte ve hücresel temelde görülür.',
      'Önce "Hücresel yapı" ve "Metabolizma" testlerine bakın. Hücresi olmayan bir varlık canlı sayılmaz.',
      'Canlı: maya mantarı, fide, bakteri. Cansız: tuz kristali, mum alevi, robot süpürge.',
    ],
    explanation: 'Canlılar; hücresel yapı, metabolizma, üreme, büyüme-gelişme, uyarılara tepki, homeostazi ve uyum özelliklerini birlikte gösterir. Kristal "büyür" ama hücresi yoktur, dışarıdan madde eklenerek büyür. Alev yayılır ama yanma bir kimyasal tepkimedir. Robot sensörle tepki verir ama bu program sonucudur.',
    learnMore: 'Virüsler hücresel yapıya sahip olmadıkları için canlı–cansız sınırında tartışılan varlıklardır; bu görevde yer almazlar.',
    data: {
      minTests: 3,
      tests,
      samples: [
        { id: 'yeast', name: 'Maya kültürü', desc: 'Şekerli besiyerinde kabarcık çıkaran küçük kültür.', alive: true, why: 'Maya tek hücreli bir canlıdır; tüm testleri geçer.', results: { cell: r(true, 'Mikroskopta hücre zarı ve çekirdek görüldü.'), meta: r(true, 'Şekeri parçalayıp CO₂ üretiyor.'), repro: r(true, 'Tomurcuklanarak çoğalıyor.'), resp: r(true, 'Besine doğru yönelim gösteriyor.'), growth: r(true, 'Hücre sayısı ve koloni büyüklüğü arttı.') } },
        { id: 'seedling', name: 'Fasulye fidesi', desc: 'Işığa doğru eğilen küçük bitki.', alive: true, why: 'Fide çok hücreli bir canlıdır.', results: { cell: r(true, 'Dokuları hücrelerden oluşuyor.'), meta: r(true, 'Fotosentez ve solunum yapıyor.'), repro: r(true, 'Tohum oluşturabilecek olgunlukta (üreme yeteneği).'), resp: r(true, 'Işığa doğru eğiliyor.'), growth: r(true, 'Boyu günler içinde uzadı.') } },
        { id: 'crystal', name: 'Tuz kristali', desc: 'Doymuş çözeltide büyüyen parlak kristal.', alive: false, why: 'Kristal büyür ama hücresi ve metabolizması yoktur; yüzeyine dışarıdan madde eklenerek büyür.', results: { cell: r(false, 'Hücre yok; iyonların düzenli dizilimi.'), meta: r(false, 'Enerji dönüşümü yok.'), repro: r(false, 'Kendini eşleyemez.'), resp: r(false, 'Uyarana verdiği biyolojik tepki yok.'), growth: r(true, 'Dışarıdan iyon eklenerek büyüyor (canlıdaki büyümeden farklı).') } },
        { id: 'flame', name: 'Mum alevi', desc: 'Oksijenle yanan, ısı ve ışık veren alev.', alive: false, why: 'Alev yanma tepkimesidir; hücresi, kalıtımı ve üremesi yoktur.', results: { cell: r(false, 'Hücre yok; yanma gazları.'), meta: r(false, 'Yanma kimyasal tepkimedir; enzimli hücresel metabolizma değil.'), repro: r(false, 'Yeni birey oluşturmaz.'), resp: r(false, 'Rüzgârla sönmesi fiziksel etkidir.'), growth: r(true, 'Yakıt arttıkça yayılır (canlıdaki gelişme değil).') } },
        { id: 'robot', name: 'Robot süpürge', desc: 'Engelden kaçınan, pilli otomatik cihaz.', alive: false, why: 'Robotun hücresi yoktur; tepkileri programlanmıştır.', results: { cell: r(false, 'Metal ve plastik parçalar.'), meta: r(false, 'Pil enerjisi kullanır; metabolizması yoktur.'), repro: r(false, 'Kendi kendine çoğalmaz.'), resp: r(true, 'Sensörle engelden kaçınır (programlı tepki).'), growth: r(false, 'Büyümez.') } },
        { id: 'bacteria', name: 'Bakteri kültürü', desc: 'Besi ortamında koloni oluşturan mikroskobik varlık.', alive: true, why: 'Bakteri tek hücreli prokaryot bir canlıdır.', results: { cell: r(true, 'Tek hücreli; zarla çevrili çekirdeği yok.'), meta: r(true, 'Besinden enerji üretiyor.'), repro: r(true, 'İkiye bölünerek çoğalıyor.'), resp: r(true, 'Kimyasal maddelere yönelim gösteriyor.'), growth: r(true, 'Koloni çapı büyüdü.') } },
      ],
    } satisfies SpecimenData,
  },
  {
    id: 'b3',
    lab: 'biology',
    order: 3,
    kind: 'sort',
    title: 'Su ve Mineral Analiz İstasyonu',
    topic: 'Su, mineraller ve inorganik bileşikler',
    outcome: 'Suyun özelliklerini, minerallerin görevlerini ve inorganik bileşikleri açıklar.',
    objective: 'Üç analiz turunu tamamlayın: suyun özellikleri, mineral görevleri, inorganik/organik bileşikler.',
    stationName: 'Su-Mineral İstasyonu',
    requiresItem: 'item_water_vial',
    grantsItem: 'item_binder',
    clues: ['b_c_water', 'b_c_mineral'],
    hints: [
      'Tutunma "kendine" mi yoksa "başka yüzeye" mi? Kohezyon ve adhezyon arasındaki farkı poster anlatıyor.',
      'Mineral tablosuna bakın: hemoglobin → demir, tiroksin → iyot, klorofil → magnezyum, kemik ve kas → kalsiyum.',
      'Tur 1: damla ve su örümceği → kohezyon; kılcal yükselme ve cidara tutunma → adhezyon; kıyı iklimi ve geç donma → özgül ısı; şeker ve taşınma → çözücü. Tur 3: Su, mineral, HCl, CO₂ inorganiktir.',
    ],
    explanation: 'Kohezyon, suyun kendi molekülleriyle; adhezyon ise başka yüzeylerle tutunmasıdır. Yüksek özgül ısı, suyun sıcaklığı dengelemesini sağlar; iyi çözücü olması maddelerin taşınmasına yardım eder. Mineraller küçük miktarlarda gereken inorganik maddelerdir: demir hemoglobinde, iyot tiroksinde, magnezyum klorofilde, kalsiyum kemikte bulunur. Karbohidrat, protein, lipit ve nükleik asitler ise organiktir.',
    learnMore: 'Su, hücrenin kütlece en fazla bulunan bileşiğidir. Metabolik tepkimeler sulu ortamda gerçekleşir; bu nedenle suyun özellikleri yaşam için temeldir.',
    data: {
      rounds: [
        {
          title: 'Tur 1 — Suyun özellikleri',
          prompt: 'Olayları ilgili su özelliğine yerleştirin.',
          buckets: [
            { id: 'koh', label: 'Kohezyon', desc: 'Suyun suya tutunması' },
            { id: 'adh', label: 'Adhezyon', desc: 'Suyun yüzeye tutunması' },
            { id: 'ozg', label: 'Yüksek özgül ısı', desc: 'Sıcaklığı dengeleme' },
            { id: 'coz', label: 'İyi çözücü', desc: 'Maddeleri çözüp taşıma' },
          ],
          items: [
            { id: 'damla', label: 'Su damlasının yaprak üzerinde küre biçiminde kalması', bucket: 'koh', why: 'Su molekülleri birbirine tutunur (kohezyon).' },
            { id: 'orumcek', label: 'Su örümceğinin su yüzeyinde batmadan yürümesi', bucket: 'koh', why: 'Yüzey gerilimi, kohezyondan kaynaklanır.' },
            { id: 'kilcal', label: 'Suyun ince cam boruda yükselmesi', bucket: 'adh', why: 'Su, cam çeperine tutunur (adhezyon).' },
            { id: 'cidar', label: 'Bitkide suyun odun borusu çeperine tutunarak yükselmesi', bucket: 'adh', why: 'Suyun boru duvarına tutunması adhezyondur.' },
            { id: 'kiyi', label: 'Deniz kıyısında gece–gündüz sıcaklık farkının az olması', bucket: 'ozg', why: 'Su yavaş ısınıp yavaş soğuyarak sıcaklığı dengeler.' },
            { id: 'donma', label: 'Büyük göllerin kışın geç donması', bucket: 'ozg', why: 'Yüksek özgül ısı, sıcaklığın hızla değişmesini önler.' },
            { id: 'seker', label: 'Şekerin suda görünmez hale gelmesi', bucket: 'coz', why: 'Su iyi bir çözücüdür.' },
            { id: 'kan', label: 'Besin ve tuzların kanda taşınması', bucket: 'coz', why: 'Maddeler suda çözünerek taşınır.' },
          ],
        },
        {
          title: 'Tur 2 — Mineral görevleri',
          prompt: 'Her durumu ilgili mineralle eşleştirin.',
          buckets: [
            { id: 'fe', label: 'Demir', desc: 'Fe' },
            { id: 'ca', label: 'Kalsiyum', desc: 'Ca' },
            { id: 'i', label: 'İyot', desc: 'I' },
            { id: 'mg', label: 'Magnezyum', desc: 'Mg' },
          ],
          items: [
            { id: 'anemi', label: 'Kansızlık (hemoglobin eksikliği)', bucket: 'fe', why: 'Demir, hemoglobinin yapısına katılır.' },
            { id: 'oksijen', label: 'Kanda oksijen taşınmasını sağlar', bucket: 'fe', why: 'Hemoglobindeki demir oksijeni bağlar.' },
            { id: 'kemik', label: 'Kemik ve diş yapısının sağlamlığı', bucket: 'ca', why: 'Kemik ve diş kalsiyum açısından zengindir.' },
            { id: 'pihti', label: 'Kan pıhtılaşması ve kas kasılması', bucket: 'ca', why: 'Kalsiyum bu olaylar için gereklidir.' },
            { id: 'guatr', label: 'Guatr (tiroit bezinin büyümesi)', bucket: 'i', why: 'İyot eksikliği guatra yol açar.' },
            { id: 'tiroksin', label: 'Tiroksin hormonunun yapısına katılır', bucket: 'i', why: 'Tiroksin iyot içerir.' },
            { id: 'klorofil', label: 'Klorofilin yapısında bulunur', bucket: 'mg', why: 'Klorofil molekülünün merkezinde magnezyum vardır.' },
            { id: 'sararma', label: 'Bitki yapraklarında sararma (klorofil yapılamaması)', bucket: 'mg', why: 'Magnezyum eksikliği yaprakları sarartır.' },
          ],
        },
        {
          title: 'Tur 3 — İnorganik ve organik bileşikler',
          prompt: 'Bileşikleri sınıflandırın.',
          buckets: [
            { id: 'ino', label: 'İNORGANİK', desc: 'Su, mineral, asit...' },
            { id: 'org', label: 'ORGANİK', desc: 'Karbon-hidrojen iskeletli biyomoleküller' },
          ],
          items: [
            { id: 'su', label: 'Su (H₂O)', bucket: 'ino', why: 'Su inorganik bir bileşiktir.' },
            { id: 'tuz', label: 'Mineral tuzlar (NaCl)', bucket: 'ino', why: 'Mineral tuzlar inorganiktir.' },
            { id: 'hcl', label: 'Mide asidi (HCl)', bucket: 'ino', why: 'HCl inorganik bir asittir.' },
            { id: 'co2', label: 'Karbondioksit (CO₂)', bucket: 'ino', why: 'CO₂ karbon içerse de inorganik kabul edilir.' },
            { id: 'glikoz', label: 'Glikoz', bucket: 'org', why: 'Karbohidrat organiktir.' },
            { id: 'protein', label: 'Protein', bucket: 'org', why: 'Proteinler organik makromoleküllerdir.' },
            { id: 'lipit', label: 'Lipit (yağ)', bucket: 'org', why: 'Lipitler organiktir.' },
            { id: 'dna', label: 'DNA (nükleik asit)', bucket: 'org', why: 'Nükleik asitler organiktir.' },
          ],
        },
      ],
    } satisfies SortRoundsData,
  },
  {
    id: 'b4',
    lab: 'biology',
    order: 4,
    kind: 'assembler',
    title: 'Makromolekül Montaj Makinesi',
    topic: 'Biyolojik makromoleküller',
    outcome: 'Dehidrasyon sentezi ve hidrolizi açıklar; monomer–bağ–su ilişkisini kurar.',
    objective: 'Monomerleri birleştirerek (dehidrasyon) ve ayırarak (hidroliz) dört görevi tamamlayın; su sayısını hesaplayın.',
    stationName: 'Montaj Makinesi',
    requiresItem: 'item_binder',
    grantsItem: 'item_lens100',
    clues: ['b_c_macro'],
    hints: [
      'Monomerler arasındaki parlak bağ noktalarına tıklayın: bağ kurulunca bir su açığa çıkar.',
      'n monomerli doğrusal zincirde n − 1 bağ oluşur ve n − 1 su molekülü açığa çıkar. Hidrolizde ise her bağ için bir su harcanır.',
      'Görev 1: 6 glikoz → 5 bağ, 5 H₂O. Görev 2: 4 amino asit → 3 bağ, 3 H₂O. Görev 3: 5 bağı kır → 5 H₂O harcanır. Görev 4: gliserol + 3 yağ asidi → 3 bağ, 3 H₂O.',
    ],
    explanation: 'Monomerler dehidrasyon sentezi ile birleşirken her bağ için bir su molekülü açığa çıkar; n monomerli doğrusal polimerde n − 1 bağ ve n − 1 su vardır. Hidrolizde ise polimer, her bağ için bir su molekülü harcanarak monomerlerine ayrılır. Trigliseritte 3 yağ asidi gliserole 3 bağla bağlanır; lipitler tekrarlayan birimlerden oluşmadığı için polimer sayılmaz.',
    learnMore: 'Sindirim hidrolizdir: nişasta glikoza, protein amino asitlere parçalanır. Vücudumuz ise monomerlerden kendi makromoleküllerini dehidrasyon sentezi ile üretir.',
    data: {
      stages: [
        { id: 'carb', title: 'Görev 1 — Karbohidrat (polisakkarit)', intro: '6 glikoz monomerini zincir hâlinde birleştirin.', monomer: 'Glikoz', unitNames: ['Glikoz', 'Glikoz', 'Glikoz', 'Glikoz', 'Glikoz', 'Glikoz'], edges: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5]], startBonded: [], startWater: 0, goal: 'bond-all', waterQuestion: 'Bu sentezde toplam kaç su molekülü açığa çıktı?', waterAnswer: 5, note: 'Polisakkarit: 6 monomer → 5 glikozit bağı, 5 H₂O.' },
        { id: 'prot', title: 'Görev 2 — Protein (polipeptit)', intro: '4 amino asidi peptit bağlarıyla birleştirin.', monomer: 'Amino asit', unitNames: ['Amino asit', 'Amino asit', 'Amino asit', 'Amino asit'], edges: [[0, 1], [1, 2], [2, 3]], startBonded: [], startWater: 0, goal: 'bond-all', waterQuestion: 'Oluşan peptit bağı sayısı kaçtır?', waterAnswer: 3, note: '4 amino asit → 3 peptit bağı, 3 H₂O.' },
        { id: 'hydro', title: 'Görev 3 — Hidroliz (sindirim)', intro: '6 glikozlu zinciri monomerlerine ayırın. Depodaki suyu kullanın.', monomer: 'Glikoz', unitNames: ['Glikoz', 'Glikoz', 'Glikoz', 'Glikoz', 'Glikoz', 'Glikoz'], edges: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5]], startBonded: [0, 1, 2, 3, 4], startWater: 5, goal: 'break-all', waterQuestion: 'Zinciri tamamen parçalamak için kaç su molekülü harcandı?', waterAnswer: 5, note: 'Hidroliz: her bağ için 1 H₂O harcanır.' },
        { id: 'lipid', title: 'Görev 4 — Lipit (trigliserit)', intro: '1 gliserol ve 3 yağ asidini birleştirin.', monomer: 'Gliserol + yağ asidi', unitNames: ['Gliserol', 'Yağ asidi', 'Yağ asidi', 'Yağ asidi'], edges: [[0, 1], [0, 2], [0, 3]], startBonded: [], startWater: 0, goal: 'bond-all', waterQuestion: 'Trigliserit oluşurken kaç su molekülü açığa çıktı?', waterAnswer: 3, note: 'Trigliserit: 3 ester bağı, 3 H₂O. Lipitler polimer değildir.' },
      ],
    } satisfies AssemblerData,
  },
  {
    id: 'b5',
    lab: 'biology',
    order: 5,
    kind: 'microscope',
    title: 'Mikroskop ve Hücre İncelemesi',
    topic: 'Hücre ve mikroskop',
    outcome: 'Mikroskop kullanarak bitki, hayvan ve prokaryot hücrelerin yapılarını ayırt eder.',
    objective: 'Büyütme ve odak ayarı yaparak üç preparatta yapıları işaretleyin ve hücre türünü belirleyin.',
    stationName: 'Araştırma Mikroskobu',
    requiresItem: 'item_lens100',
    grantsItem: 'card_biology',
    clues: ['b_c_micro'],
    hints: [
      'Net görmek için hem büyütmeyi (objektif) hem de odak kolunu ayarlayın. Yapı bulanıksa tıklayamazsınız.',
      'Soğan zarında hücre duvarı 100×, çekirdek 400× ve üstünde seçilebilir. Bakteri için en yüksek büyütme gerekir.',
      'Soğan: hücre duvarı + çekirdek → bitki. Yanak: çekirdek + hücre zarı, duvar yok → hayvan. Bakteri: 1000×, zarlı çekirdek yok → prokaryot. Toplam büyütme: 10 × 100 = 1000.',
    ],
    explanation: 'Mikroskopta toplam büyütme oküler ile objektifin çarpımıdır (10 × 100 = 1000×). Bitki hücresinde hücre zarının dışında hücre duvarı bulunur; hayvan hücresinde bulunmaz. Bakteriler çok küçüktür ve zarla çevrili çekirdekleri yoktur (prokaryot).',
    learnMore: 'Işık mikroskobunda en fazla yaklaşık 1000–1500× büyütme elde edilir; daha küçük yapılar için elektron mikroskobu kullanılır.',
    data: {
      calcQuestion: 'Oküler 10×, objektif 100× ise toplam büyütme kaç katıdır?',
      calcAnswer: 1000,
      slides: [
        { id: 'onion', title: 'Preparat 1 — Soğan zarı', task: 'Hücre duvarını ve çekirdeği işaretleyin.', features: [{ id: 'wall', label: 'Hücre duvarı', minMag: 100 }, { id: 'nucleus', label: 'Çekirdek', minMag: 400 }], verdict: { question: 'Bu hücre ne tür bir hücredir?', options: [{ id: 'plant', label: 'Bitki hücresi' }, { id: 'animal', label: 'Hayvan hücresi' }], answer: 'plant', why: 'Hücre duvarı varsa hücre bitki hücresidir.' } },
        { id: 'cheek', title: 'Preparat 2 — Yanak epiteli', task: 'Hücre zarını ve çekirdeği işaretleyin.', features: [{ id: 'membrane', label: 'Hücre zarı', minMag: 100 }, { id: 'nucleus', label: 'Çekirdek', minMag: 400 }], verdict: { question: 'Bu hücre ne tür bir hücredir?', options: [{ id: 'plant', label: 'Bitki hücresi' }, { id: 'animal', label: 'Hayvan hücresi' }], answer: 'animal', why: 'Hücre duvarı yoktur; sadece hücre zarı vardır → hayvan hücresi.' } },
        { id: 'bacteria', title: 'Preparat 3 — Bakteri', task: 'Bir bakteri hücresini işaretleyin (en yüksek büyütme gerekir).', features: [{ id: 'cell', label: 'Bakteri hücresi', minMag: 1000 }], verdict: { question: 'Zarla çevrili çekirdek görülmüyor. Bu hücre hangisidir?', options: [{ id: 'prokaryote', label: 'Prokaryot hücre' }, { id: 'eukaryote', label: 'Ökaryot hücre' }], answer: 'prokaryote', why: 'Zarlı çekirdeği olmayan hücreler prokaryottur.' } },
      ],
    } satisfies MicroscopeData,
  },
];
