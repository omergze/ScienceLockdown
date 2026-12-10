/** İlk 36 elementin eğitsel verisi (9. sınıf düzeyi). */
export type ElementCategory = 'alkali metal' | 'toprak alkali metal' | 'geçiş metali' | 'metal' | 'yarı metal' | 'ametal' | 'halojen' | 'soygaz';
export type MatterState = 'katı' | 'sıvı' | 'gaz';

export interface ElementInfo {
  z: number;
  symbol: string;
  name: string;
  mass: number; // en yaygın izotopun kütle numarası
  group: string; // "1A", "8A", "3B" ...
  groupNo: number; // 1-18 (IUPAC)
  period: number;
  category: ElementCategory;
  state: MatterState;
  metallic: 'metal' | 'ametal' | 'yarı metal';
}

type Row = [number, string, string, number, number, number, ElementCategory, MatterState];
// z, sembol, ad, kütle, IUPAC grup (1-18), periyot, kategori, hâl
const ROWS: Row[] = [
  [1, 'H', 'Hidrojen', 1, 1, 1, 'ametal', 'gaz'],
  [2, 'He', 'Helyum', 4, 18, 1, 'soygaz', 'gaz'],
  [3, 'Li', 'Lityum', 7, 1, 2, 'alkali metal', 'katı'],
  [4, 'Be', 'Berilyum', 9, 2, 2, 'toprak alkali metal', 'katı'],
  [5, 'B', 'Bor', 11, 13, 2, 'yarı metal', 'katı'],
  [6, 'C', 'Karbon', 12, 14, 2, 'ametal', 'katı'],
  [7, 'N', 'Azot', 14, 15, 2, 'ametal', 'gaz'],
  [8, 'O', 'Oksijen', 16, 16, 2, 'ametal', 'gaz'],
  [9, 'F', 'Flor', 19, 17, 2, 'halojen', 'gaz'],
  [10, 'Ne', 'Neon', 20, 18, 2, 'soygaz', 'gaz'],
  [11, 'Na', 'Sodyum', 23, 1, 3, 'alkali metal', 'katı'],
  [12, 'Mg', 'Magnezyum', 24, 2, 3, 'toprak alkali metal', 'katı'],
  [13, 'Al', 'Alüminyum', 27, 13, 3, 'metal', 'katı'],
  [14, 'Si', 'Silisyum', 28, 14, 3, 'yarı metal', 'katı'],
  [15, 'P', 'Fosfor', 31, 15, 3, 'ametal', 'katı'],
  [16, 'S', 'Kükürt', 32, 16, 3, 'ametal', 'katı'],
  [17, 'Cl', 'Klor', 35, 17, 3, 'halojen', 'gaz'],
  [18, 'Ar', 'Argon', 40, 18, 3, 'soygaz', 'gaz'],
  [19, 'K', 'Potasyum', 39, 1, 4, 'alkali metal', 'katı'],
  [20, 'Ca', 'Kalsiyum', 40, 2, 4, 'toprak alkali metal', 'katı'],
  [21, 'Sc', 'Skandiyum', 45, 3, 4, 'geçiş metali', 'katı'],
  [22, 'Ti', 'Titanyum', 48, 4, 4, 'geçiş metali', 'katı'],
  [23, 'V', 'Vanadyum', 51, 5, 4, 'geçiş metali', 'katı'],
  [24, 'Cr', 'Krom', 52, 6, 4, 'geçiş metali', 'katı'],
  [25, 'Mn', 'Mangan', 55, 7, 4, 'geçiş metali', 'katı'],
  [26, 'Fe', 'Demir', 56, 8, 4, 'geçiş metali', 'katı'],
  [27, 'Co', 'Kobalt', 59, 9, 4, 'geçiş metali', 'katı'],
  [28, 'Ni', 'Nikel', 59, 10, 4, 'geçiş metali', 'katı'],
  [29, 'Cu', 'Bakır', 64, 11, 4, 'geçiş metali', 'katı'],
  [30, 'Zn', 'Çinko', 65, 12, 4, 'geçiş metali', 'katı'],
  [31, 'Ga', 'Galyum', 70, 13, 4, 'metal', 'katı'],
  [32, 'Ge', 'Germanyum', 73, 14, 4, 'yarı metal', 'katı'],
  [33, 'As', 'Arsenik', 75, 15, 4, 'yarı metal', 'katı'],
  [34, 'Se', 'Selenyum', 79, 16, 4, 'ametal', 'katı'],
  [35, 'Br', 'Brom', 80, 17, 4, 'halojen', 'sıvı'],
  [36, 'Kr', 'Kripton', 84, 18, 4, 'soygaz', 'gaz'],
];

function groupLabel(iupac: number): string {
  if (iupac === 1) return '1A';
  if (iupac === 2) return '2A';
  if (iupac >= 13) return `${iupac - 10}A`;
  // geçiş elementleri: 3B..7B, 8B (8-10), 1B, 2B
  if (iupac >= 3 && iupac <= 7) return `${iupac}B`;
  if (iupac >= 8 && iupac <= 10) return '8B';
  return iupac === 11 ? '1B' : '2B';
}

function metallic(cat: ElementCategory, z: number): ElementInfo['metallic'] {
  if (cat === 'yarı metal') return 'yarı metal';
  if (cat === 'ametal' || cat === 'halojen' || cat === 'soygaz') return 'ametal';
  return z === 1 ? 'ametal' : 'metal';
}

export const ELEMENTS: ElementInfo[] = ROWS.map(([z, symbol, name, mass, groupNo, period, category, state]) => ({
  z,
  symbol,
  name,
  mass,
  group: groupLabel(groupNo),
  groupNo,
  period,
  category,
  state,
  metallic: metallic(category, z),
}));

export function elementByZ(z: number): ElementInfo {
  const e = ELEMENTS[z - 1];
  if (!e) throw new Error(`Bilinmeyen element: ${z}`);
  return e;
}

export function elementBySymbol(sym: string): ElementInfo {
  const e = ELEMENTS.find((x) => x.symbol === sym);
  if (!e) throw new Error(`Bilinmeyen sembol: ${sym}`);
  return e;
}

/** Geleneksel periyodik tablo yerleşimi: (satır, sütun) 1 tabanlı, 18 sütun. */
export function tablePosition(z: number): { row: number; col: number } {
  const e = elementByZ(z);
  return { row: e.period, col: e.groupNo };
}
