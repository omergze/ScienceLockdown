import type { PuzzleDef, ClueDef } from './types';

export const FINAL_CLUES: ClueDef[] = [
  { id: 'h_c_log', lab: 'final', style: 'screen', title: 'Güvenlik Görevlisi Günlüğü', text: '03.41 — Çekirdek soğutma sisteminde basınç dalgalanması.\n03.44 — Otomatik kilitlenme devreye girdi. Tüm bölüm kapıları mühürlendi.\n03.47 — Kontrol Odası kapısı yalnızca dört bölümün erişim kartıyla açılır: Matematik (mavi), Fizik (sarı), Biyoloji (yeşil), Kimya (mor).\nHer bölümde istasyonlar sırayla çalışır: bir bulmacayı çözünce çıkan parça, sıradaki istasyonu etkinleştirir. Notları ve posterleri okuyun; çözümler orada.' },
  { id: 'f_c_log', lab: 'final', style: 'screen', title: 'Reaktör Günlüğü', text: 'Çekirdek soğutma sistemi dört bağımsız güvenlik protokolüyle kilitli. Her protokol bir rakam üretir. Dört rakam sırayla birleştirilince ana kapının kodunu oluşturur. Protokoller: Matematik–Fizik, Biyoloji–Kimya, Fizik–Kimya, Matematik–Biyoloji.' },
];

export interface FinalChallenge {
  id: 'f1' | 'f2' | 'f3' | 'f4';
  title: string;
  subjects: string;
  story: string;
  digit: number;
  question: string;
  hints: [string, string, string];
  explanation: string;
}

export const FINAL_CHALLENGES: FinalChallenge[] = [
  {
    id: 'f1',
    title: 'Protokol 1 — Sondaj Aracı',
    subjects: 'Matematik + Fizik',
    story: 'Soğutma tünelinde bir araç, sayı doğrusu gibi uzanan rayda ilerliyor. Araç A(−3) noktasından B(5) noktasına gidiyor, sonra C(1) noktasına geri dönüyor.',
    digit: 4,
    question: 'Yer değiştirmenin büyüklüğü kaç metredir? (Protokol rakamı)',
    hints: ['Mutlak değer iki konum arasındaki uzaklığı verir: |x₂ − x₁|.', 'Yol: |5 − (−3)| + |1 − 5| = 8 + 4. Yer değiştirme ise son konum − ilk konumdur.', 'Yol = 12 m, yer değiştirmenin büyüklüğü |1 − (−3)| = 4 m. Rakam: 4.'],
    explanation: 'Yol = |5−(−3)| + |1−5| = 8 + 4 = 12 m. Yer değiştirme = x_son − x_ilk = 1 − (−3) = +4 m; büyüklüğü 4 m. Protokol rakamı yer değiştirmenin büyüklüğüdür: 4.',
  },
  {
    id: 'f2',
    title: 'Protokol 2 — Biyokütle Reaktörü',
    subjects: 'Biyoloji + Kimya',
    story: 'Reaktördeki enzim, 6 glikoz monomerini bir polisakkarit zincirinde birleştiriyor. Her su molekülü iki hidrojen ve bir oksijen atomu içerir.',
    digit: 5,
    question: 'Zincir oluşurken açığa çıkan toplam su molekülü sayısı kaçtır? (Protokol rakamı)',
    hints: ['n monomerli doğrusal zincirde n − 1 bağ kurulur.', 'Her bağ kurulurken bir H₂O açığa çıkar: 6 monomer için 5 bağ vardır.', 'Açığa çıkan su sayısı 5. Toplam hidrojen atomu = 5 × 2 = 10. Rakam: 5 (su sayısı).'],
    explanation: '6 monomer → 5 bağ → 5 H₂O açığa çıkar. Bu sularda toplam 10 hidrojen ve 5 oksijen atomu vardır. Protokol rakamı su molekülü sayısıdır: 5.',
  },
  {
    id: 'f3',
    title: 'Protokol 3 — Basınç Kapısı',
    subjects: 'Fizik + Kimya',
    story: 'Kapıyı iki dik kuvvet zorluyor: 6 N doğuya, 8 N kuzeye. Bileşke kuvvetin newton cinsinden değeri, periyodik tabloda bir elementin atom numarasıdır.',
    digit: 8,
    question: 'Bileşke kuvvetin newton cinsinden değeri atom numarası olan elementin değerlik elektron sayısı kaçtır? (Protokol rakamı)',
    hints: ['Dik kuvvetlerin bileşkesi Pisagor teoremiyle bulunur.', 'R = √(6² + 8²) = 10 N. Atom numarası 10 olan elementin periyodik tablodaki yerini bulun.', 'Z = 10 → neon (Ne), 8A grubu soygaz. Değerlik elektron sayısı 8. Rakam: 8.'],
    explanation: 'R = √(6² + 8²) = 10 N. Atom numarası 10 olan element neondur (Ne): elektron dizilimi 2, 8; son katmanda 8 elektron (değerlik) vardır. Protokol rakamı değerlik elektron sayısıdır: 8.',
  },
  {
    id: 'f4',
    title: 'Protokol 4 — Kültür Tankı',
    subjects: 'Matematik + Biyoloji',
    story: 'Tankta tek bir bakteri vardır. Bakteri her 30 dakikada bir ikiye bölünüyor. Üç saat sonra hücre sayısı 2ⁿ biçiminde yazılacaktır.',
    digit: 6,
    question: '3 saat sonra hücre sayısı 2ⁿ ise n kaçtır? (Protokol rakamı)',
    hints: ['3 saatte kaç tane 30 dakikalık süre vardır?', '3 saat = 180 dakika = 6 bölünme; her bölünmede sayı iki katına çıkar.', 'Hücre sayısı 2⁶ = 64 olur. Üs n = 6. Rakam: 6.'],
    explanation: '3 saat = 6 adet 30 dakika, yani 6 bölünme. Hücre sayısı 1·2⁶ = 64 olur. Protokol rakamı üsdür: 6.',
  },
];

export const FINAL_CODE = FINAL_CHALLENGES.map((c) => c.digit).join('');

export const FINAL_PUZZLES: PuzzleDef[] = [
  ...FINAL_CHALLENGES.map<PuzzleDef>((c, i) => ({
    id: c.id,
    lab: 'final',
    order: i + 1,
    kind: 'final',
    title: c.title,
    topic: c.subjects,
    outcome: 'Farklı alanlardan edindiği bilgileri birleştirerek problem çözer.',
    objective: c.story,
    stationName: 'Merkez Güvenlik Terminali',
    grantsItem: '',
    clues: ['f_c_log'],
    hints: c.hints,
    explanation: c.explanation,
    learnMore: 'Bilim dalları birbirinden bağımsız değildir; matematik ve fizik hesaplamaları biyoloji ve kimyadaki olayları da açıklar.',
    data: { challenge: c.id },
  })),
  {
    id: 'f5',
    lab: 'final',
    order: 5,
    kind: 'keypad',
    title: 'Ana Kapı Kodu',
    topic: 'Dört protokolün birleşimi',
    outcome: 'Elde ettiği sonuçları birleştirerek kodu çözer.',
    objective: 'Dört protokolün rakamlarını sırayla girerek ana kilidi açın.',
    stationName: 'Merkez Güvenlik Terminali',
    grantsItem: '',
    clues: ['f_c_log'],
    hints: ['Rakamlar protokol sırasına göre birleşir: 1, 2, 3, 4.', 'Protokol rakamlarını terminal günlüğünde görebilirsiniz.', `Kod: ${FINAL_CODE}.`],
    explanation: 'Dört bilim dalının bilgisi birleşince tesisin kilidi açıldı: matematik hesapladı, fizik açıkladı, biyoloji üretti, kimya tanımladı.',
    learnMore: 'Tebrikler! Bilimsel düşünce, farklı alanları birleştiren ortak bir dil sunar.',
    data: { code: FINAL_CODE, digitLabels: ['P1', 'P2', 'P3', 'P4'], panelTitle: 'ANA KAPI KİLİDİ' },
  },
];

