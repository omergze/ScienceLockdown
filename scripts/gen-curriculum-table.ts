import { ALL_PUZZLES } from '../src/content';
import { LAB_META } from '../src/core/types';

const esc = (s: string) => s.replace(/\|/g, '\\|');
const rows = ALL_PUZZLES.map((p) => `| ${p.id} | ${LAB_META[p.lab].short} | ${esc(p.title)} | ${esc(p.topic)} | ${esc(p.outcome)} | ${p.kind} |`);
console.log('| Kod | Ders | Bulmaca | Konu | Hedeflenen beceri / kazanım ifadesi | Mekanik |');
console.log('|---|---|---|---|---|---|');
console.log(rows.join('\n'));
