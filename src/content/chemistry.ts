import type { ClueDef, ItemDef, PuzzleDef } from './types';

export const CHEMISTRY_ITEMS: ItemDef[] = [
  { id: 'item_quantum_core', name: 'Kuantum Çekirdeği', desc: 'Elektron dizilim makinesinin enerji çekirdeği.', glyph: '✦', lab: 'chemistry' },
  { id: 'item_shell_module', name: 'Kabuk Modülü', desc: 'Orbital diyagram panosunun modülü.', glyph: '◌', lab: 'chemistry' },
  { id: 'item_orbital_chip', name: 'Orbital Çipi', desc: 'Periyodik tablo terminalinin kilidini açan çip.', glyph: '◈', lab: 'chemistry' },
  { id: 'item_spectro_key', name: 'Spektrometre Anahtarı', desc: 'Madde tanıma makinesini çalıştırır.', glyph: '⚿', lab: 'chemistry' },
  { id: 'card_chemistry', name: 'Kimya Erişim Kartı', desc: 'Merkez Kontrol Odası için mor erişim kartı.', glyph: '▤', card: true, lab: 'chemistry' },
];

export const CHEMISTRY_CLUES: ClueDef[] = [
  { id: 'c_c_atom', lab: 'chemistry', style: 'poster', title: 'Poster: Atomun Yapısı', text: 'Atom numarası (Z) = proton sayısı = nötr atomda elektron sayısı.\nKütle numarası (A) = proton + nötron sayısı → nötron = A − Z.\nİyonlarda: elektron = Z − yük. Katyon (+) elektron kaybeder, anyon (−) elektron kazanır.\nGösterim: ᴬ_Z X^(yük). Ör. ²³₁₁Na⁺ → 11 proton, 12 nötron, 10 elektron.' },
  { id: 'c_c_config', lab: 'chemistry', style: 'chart', title: 'Elektron Dizilimi Çizelgesi', text: 'Elektronlar enerjisi en düşük alt kabuktan başlayarak yerleşir:\n1s → 2s → 2p → 3s → 3p → 4s → 3d → 4p\nKapasiteler: s: 2, p: 6, d: 10.\nKatman (K, L, M, N) kapasiteleri 2, 8, 18, 32; ilk 20 elementte son katman en çok 8 elektron taşır (ör. Cl: 2, 8, 7 — K: 2, L: 8, M: 7).' },
  { id: 'c_c_orbital', lab: 'chemistry', style: 'note', title: 'Orbital Kuralları Kartı', text: 'Aufbau ilkesi: Elektronlar düşük enerjili alt kabuktan yükseğe doğru yerleşir.\nPauli dışarlama ilkesi: Bir orbitalde en çok 2 elektron bulunur ve spinleri zıttır (↑↓).\nHund kuralı: Aynı alt kabuktaki (ör. 2p) boş orbitaller önce paralel spinli birer elektronla dolar, sonra eşleşme başlar.' },
  { id: 'c_c_table', lab: 'chemistry', style: 'chart', title: 'Periyodik Sistem Notu', text: 'Periyot numarası = katman sayısı. A grubu numarası = değerlik (son katman) elektron sayısı (He hariç).\n1A: alkali metaller (H hariç) · 2A: toprak alkali metaller · 7A: halojenler · 8A: soygazlar.\nSoldan sağa metalik karakter azalır; periyot boyunca atom çapı genelde küçülür, grupta aşağı inildikçe büyür.' },
  { id: 'c_c_ident', lab: 'chemistry', style: 'note', title: 'Tanıma Makinesi Kılavuzu', text: 'Madde tanıma: önce katman dizilimini (ör. 2,8,1), sonra fiziksel hâl ve metalik özelliği tarayın. Katman sayısı periyodu, son katmandaki elektron sayısı grubu verir.\nİyon numunelerde elektron sayısı ve yük verilir: proton sayısı = elektron + yük (katyonda).' },
];

export interface AtomTarget {
  symbol: string;
  mass: number;
  charge: number;
}
export interface AtomBuilderData {
  targets: AtomTarget[];
}

export interface ConfigTarget {
  label: string;
  electrons: number;
  z: number;
}
export interface ElectronConfigData {
  targets: ConfigTarget[];
}

export interface OrbitalTarget {
  label: string;
  electrons: number;
}
export interface OrbitalData {
  targets: OrbitalTarget[];
}

export interface PeriodicRiddle {
  text: string;
  answer: string;
}
export interface PeriodicQuizData {
  riddles: PeriodicRiddle[];
}

export interface ScanDef {
  id: string;
  label: string;
}
export interface IdentSample {
  id: string;
  name: string;
  answer: string;
  readings: Record<string, string>;
}
export interface IdentifyData {
  scans: ScanDef[];
  samples: IdentSample[];
  minScans: number;
}

export const CHEMISTRY_PUZZLES: PuzzleDef[] = [
  {
    id: 'c1',
    lab: 'chemistry',
    order: 1,
    kind: 'atomBuilder',
    title: 'Atom Yapım Makinesi',
    topic: 'Atomun yapısı',
    outcome: 'Atom numarası, kütle numarası ve yükten proton, nötron, elektron sayılarını bulur.',
    objective: 'Verilen atom ve iyonlar için proton, nötron ve elektron sayılarını ayarlayarak makineyi yapılandırın.',
    stationName: 'Atom Yapım Makinesi',
    grantsItem: 'item_quantum_core',
    clues: ['c_c_atom', 'c_c_table'],
    hints: [
      'Atom numarası için duvardaki periyodik tabloya bakın. Proton sayısı atom numarasına eşittir.',
      'Nötron = kütle numarası − proton. Elektron: nötr atomda protona eşit; +1 yükte bir eksik, −1 yükte bir fazla.',
      '¹²C: 6p, 6n, 6e⁻ · ²³Na⁺: 11p, 12n, 10e⁻ · ³⁵Cl⁻: 17p, 18n, 18e⁻ · ²⁷Al³⁺: 13p, 14n, 10e⁻.',
    ],
    explanation: 'Proton sayısı elementin kimliğini belirler (atom numarası). Nötron sayısı kütle numarası − atom numarasıdır. Nötr atomda elektron sayısı proton sayısına eşittir; atom elektron verirse katyon (pozitif), alırsa anyon (negatif) olur. İyon oluşurken proton ve nötron sayıları değişmez, yalnız elektron sayısı değişir.',
    learnMore: 'Proton sayıları aynı, nötron sayıları farklı atomlara izotop denir. Örneğin ¹²C ve ¹⁴C karbonun izotoplarıdır.',
    data: {
      targets: [
        { symbol: 'C', mass: 12, charge: 0 },
        { symbol: 'Na', mass: 23, charge: 1 },
        { symbol: 'Cl', mass: 35, charge: -1 },
        { symbol: 'Al', mass: 27, charge: 3 },
      ],
    } satisfies AtomBuilderData,
  },
  {
    id: 'c2',
    lab: 'chemistry',
    order: 2,
    kind: 'electronConfig',
    title: 'Elektron Dizilim Makinesi',
    topic: 'Elektron dizilimi',
    outcome: 'Atom ve iyonların elektron dizilimini alt kabuklara göre yazar.',
    objective: 'Verilen tür için elektronları alt kabuklara (1s, 2s, 2p…) doğru sayıda yerleştirin.',
    stationName: 'Elektron Dizilim Makinesi',
    requiresItem: 'item_quantum_core',
    grantsItem: 'item_shell_module',
    clues: ['c_c_config'],
    hints: [
      'Önce toplam elektron sayısını bulun (iyonlarda yüke dikkat!). Sonra çizelgedeki sırayla alt kabukları doldurun.',
      'Her alt kabuğu kapasitesine kadar doldurun: s için 2, p için 6. K atomunda 4s, 3d\'den önce dolar.',
      'O: 1s² 2s² 2p⁴ · Cl: 1s² 2s² 2p⁶ 3s² 3p⁵ · K: 1s² 2s² 2p⁶ 3s² 3p⁶ 4s¹ · S²⁻ (18 e⁻): 1s² 2s² 2p⁶ 3s² 3p⁶.',
    ],
    explanation: 'Elektronlar enerjisi en düşük alt kabuktan başlayarak yerleşir: 1s, 2s, 2p, 3s, 3p, 4s, 3d. K (19 e⁻) elementinde son elektron 3d yerine 4s\'ye girer. S²⁻ iyonu 2 elektron aldığı için 18 elektronludur ve argonla aynı dizilime sahiptir. Katman düzeninde Cl: 2, 8, 7 olarak yazılır.',
    learnMore: 'Aynı elektron dizilimine sahip taneciklere izoelektronik denir: S²⁻, Cl⁻, Ar, K⁺ ve Ca²⁺ hepsi 18 elektronludur.',
    data: {
      targets: [
        { label: 'O atomu (Z = 8)', electrons: 8, z: 8 },
        { label: 'Cl atomu (Z = 17)', electrons: 17, z: 17 },
        { label: 'K atomu (Z = 19)', electrons: 19, z: 19 },
        { label: 'S²⁻ iyonu (Z = 16)', electrons: 18, z: 16 },
      ],
    } satisfies ElectronConfigData,
  },
  {
    id: 'c3',
    lab: 'chemistry',
    order: 3,
    kind: 'orbital',
    title: 'Orbital Diyagramı Panosu',
    topic: 'Orbital doldurma kuralları',
    outcome: 'Aufbau ilkesi, Hund kuralı ve Pauli ilkesine göre orbital diyagramı çizer.',
    objective: 'Elektron oklarını (↑ ↓) orbital kutularına sürükleyin; kurallara uygun olarak tüm elektronları yerleştirin.',
    stationName: 'Orbital Panosu',
    requiresItem: 'item_shell_module',
    grantsItem: 'item_orbital_chip',
    clues: ['c_c_orbital'],
    hints: [
      'Elektronları sırayla 1s, 2s, 2p… kutularına koyun. Hatalı bir yerleştirme kırmızı uyarıyla geri çevrilir.',
      '2p\'de üç kutu var: önce her kutuya aynı yönlü (↑) birer elektron koyun; ancak sonra ↓ ile eşleştirin.',
      'N (7 e⁻): 1s↑↓ 2s↑↓ 2p ↑ ↑ ↑ · O (8 e⁻): 2p ↑↓ ↑ ↑ · Na (11 e⁻): 1s↑↓ 2s↑↓ 2p ↑↓ ↑↓ ↑↓ 3s ↑.',
    ],
    explanation: 'Aufbau: düşük enerjili alt kabuktan yükseğe. Pauli: bir orbitalde en fazla iki elektron bulunur ve spinleri zıttır. Hund: aynı enerjili orbitaller önce paralel spinli birer elektronla dolar. Bu nedenle azotun 2p orbitallerinde üç yalnız elektron, oksijenin 2p orbitallerinde ise bir çift ve iki yalnız elektron bulunur.',
    learnMore: 'Yalnız elektronlu atomlar manyetik alana çekilir (paramanyetik). Oksijen gazının sıvı hâlde mıknatısa çekilmesi, yalnız elektronları nedeniyle olur.',
    data: {
      targets: [
        { label: 'N atomu (7 elektron)', electrons: 7 },
        { label: 'O atomu (8 elektron)', electrons: 8 },
        { label: 'Na atomu (11 elektron)', electrons: 11 },
      ],
    } satisfies OrbitalData,
  },
  {
    id: 'c4',
    lab: 'chemistry',
    order: 4,
    kind: 'periodicQuiz',
    title: 'Periyodik Sistem Terminali',
    topic: 'Periyodik sistem',
    outcome: 'Elementleri atom numarası, grup, periyot ve özelliklerine göre periyodik sistemde bulur.',
    objective: 'Tarif edilen elementleri periyodik tabloda bulup tıklayın.',
    stationName: 'Periyodik Sistem Terminali',
    requiresItem: 'item_orbital_chip',
    grantsItem: 'item_spectro_key',
    clues: ['c_c_table'],
    hints: [
      'Periyot numarası katman sayısıdır, A grubu numarası son katmandaki elektron sayısıdır.',
      '"2, 8, 2" dizilimi 3 katman (3. periyot) ve 2 değerlik elektronu (2A) demektir. Soygazlar tablonun en sağındadır.',
      'Cevaplar: Cl (3. periyot 7A), Mg (2,8,2), He, N (Z = 7), K (4. periyot 1A).',
    ],
    explanation: 'Elementler atom numarasına göre dizilir. Periyot, katman sayısını; A grubu numarası değerlik elektron sayısını verir. 7A grubu halojenler, 8A soygazlardır. 2, 8, 2 dizilimli element Mg\'dir (Z = 12): 3 katman → 3. periyot, 2 değerlik elektron → 2A.',
    learnMore: 'Aynı gruptaki elementlerin değerlik elektron sayıları aynı olduğundan kimyasal özellikleri benzerdir.',
    data: {
      riddles: [
        { text: '3. periyotta, 7A grubunda yer alan, oda koşullarında yeşilimsi sarı renkli gaz olan halojen.', answer: 'Cl' },
        { text: 'Elektron dizilimi 2, 8, 2 olan toprak alkali metal.', answer: 'Mg' },
        { text: '1. periyotta bulunan soygaz.', answer: 'He' },
        { text: 'Atom numarası 7 olan, havanın yaklaşık %78\'ini oluşturan ametal gaz.', answer: 'N' },
        { text: '4. periyotta, 1A grubunda yer alan alkali metal.', answer: 'K' },
      ],
    } satisfies PeriodicQuizData,
  },
  {
    id: 'c5',
    lab: 'chemistry',
    order: 5,
    kind: 'identify',
    title: 'Madde Tanıma Makinesi',
    topic: 'Atom yapısı ve periyodik özellikler',
    outcome: 'Elektron dizilimi ve fiziksel özelliklerden elementi belirler.',
    objective: 'Dört bilinmeyen numuneyi tarayın; okumalara göre hangi element (ya da iyon) olduklarını belirleyin.',
    stationName: 'Madde Tanıma Makinesi',
    requiresItem: 'item_spectro_key',
    grantsItem: 'card_chemistry',
    clues: ['c_c_ident', 'c_c_table'],
    hints: [
      'Katman dizilimi (örn. 2,8,1) size periyodu ve değerlik elektron sayısını verir; toplamı atom numarasıdır.',
      'D numunesi bir iyon: katyonda proton = elektron + yük. Fiziksel hâl ve metal/ametal özelliği seçenekleri daraltır.',
      'A: 2,8,7 → Z = 17 → Cl. B: 2,8,1 → Z = 11 → Na. C: 2 elektronlu soygaz → He. D: 10 e⁻ ve 2+ → 12 proton → Mg.',
    ],
    explanation: 'Nötr atomda katman dizilimindeki elektronların toplamı atom numarasını verir: 2+8+7 = 17 → klor; 2+8+1 = 11 → sodyum. Yalnız 2 elektronu olan ve tepkimeye girmeyen gaz helyumdur. D numunesinde 10 elektron ve 2+ yük olduğundan proton sayısı 12\'dir; bu da magnezyumdur (Mg²⁺).',
    learnMore: 'Gerçek laboratuvarlarda elementler atomik spektrumlarıyla da tanınır; her elementin spektrum çizgileri parmak izi gibi özeldir.',
    data: {
      minScans: 2,
      scans: [
        { id: 'shell', label: 'Elektron / katman tarayıcı' },
        { id: 'state', label: 'Hâl ve görünüm' },
        { id: 'metal', label: 'Metal – ametal testi' },
        { id: 'react', label: 'Kimyasal davranış' },
      ],
      samples: [
        { id: 'A', name: 'Numune A', answer: 'Cl', readings: { shell: 'Katman dizilimi: 2, 8, 7 (nötr atom)', state: 'Oda koşullarında yeşilimsi sarı gaz', metal: 'Ametal; elektriği iletmez', react: 'Sodyumla tepkimeye girip tuz (NaCl) oluşturur' } },
        { id: 'B', name: 'Numune B', answer: 'Na', readings: { shell: 'Katman dizilimi: 2, 8, 1 (nötr atom)', state: 'Gümüş renkli, bıçakla kesilebilen yumuşak katı', metal: 'Metal; elektriği iyi iletir', react: 'Suyla şiddetli tepkime verip H₂ gazı çıkarır' } },
        { id: 'C', name: 'Numune C', answer: 'He', readings: { shell: 'Toplam 2 elektron (nötr atom)', state: 'Renksiz, kokusuz, çok hafif gaz', metal: 'Ametal; elektriği iletmez', react: 'Hiçbir elementle bileşik oluşturmaz (kararlı)' } },
        { id: 'D', name: 'Numune D', answer: 'Mg', readings: { shell: 'İyon: 10 elektron, yük 2+ (katman dizilimi 2, 8)', state: 'Kaynağı: gümüşi, hafif katı metal', metal: 'Metal; elektriği iletir', react: 'Havada parlak beyaz alevle yanar; 2A grubu' } },
      ],
    } satisfies IdentifyData,
  },
];
