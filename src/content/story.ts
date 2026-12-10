export const TAGLINE = 'Think. Solve. Escape.';

export const INTRO_LINES: string[] = [
  'ARGE-9 Ulusal Bilim Araştırma Tesisi — 03.47',
  'Çekirdek soğutma sisteminde kritik bir arıza algılandı.',
  'Acil durum kilitlenmesi başlatıldı. Tüm güvenlik kapıları mühürlendi.',
  'Tesisi serbest bırakmak için dört bilim bölümünü yeniden çalıştırmalı, erişim kartlarını toplamalı ve Merkez Kontrol Odası\'na ulaşmalısınız.',
  'Düşünün. Çözün. Kaçın.',
];

export const ANNOUNCEMENTS: string[] = [
  'Güvenlik uyarısı: Acil durum kilitlenmesi devam ediyor.',
  'Tüm personel bölümlerindeki bilim istasyonlarını yeniden etkinleştirmelidir.',
  'Dört erişim kartı olmadan Merkez Kontrol Odası kapısı açılamaz.',
];

export const ENDING_LINES: string[] = [
  'Dört bölümün sistemleri yeniden çalıştı. Çekirdek soğutma kararlı hale geldi.',
  'Acil durum kilitlenmesi kaldırıldı. Tesis normal aydınlatmaya geçti.',
  'Ana güvenlik kapısı açılıyor… Dışarıda gün doğuyor.',
];

export const HOW_TO_PLAY: { title: string; text: string }[] = [
  { title: 'Hareket', text: 'W A S D ile yürüyün, fareyle etrafa bakın, Shift ile koşun. Dokunmatik cihazlarda sol joystick ve sağ ekranı sürükleyin.' },
  { title: 'Etkileşim', text: 'Bir nesneye bakınca adı belirir. E tuşu (veya EYLEM düğmesi) ile inceleyin, alın ya da kullanın.' },
  { title: 'İpuçları ve Notlar', text: 'Odalardaki notları, posterleri ve ekranları inceleyin; çözümler orada gizli. Notlar Tab (Envanter) menüsünde saklanır.' },
  { title: 'Bulmacalar', text: 'Her bölümde 5 bulmaca vardır. Bir bulmacayı çözünce ödül eşyası kazanırsınız; sıradaki istasyon bu eşyayı gerektirir.' },
  { title: 'Hedef', text: 'Dört bölümden erişim kartlarını alın, Merkez Kontrol Odası\'na gidin ve son sınavı çözerek kaçın.' },
  { title: 'Modlar', text: 'Kaçış Modu 40 dakikalıktır ve ipucu sınırı vardır. Öğrenme Modu\'nda süre yoktur, ipucu sınırsızdır ve bulmacaları tekrar çözebilirsiniz.' },
];

export const CONTROLS: [string, string][] = [
  ['W A S D', 'Hareket'],
  ['Fare', 'Etrafa bak'],
  ['Shift', 'Koş'],
  ['E', 'Etkileşim'],
  ['Tab', 'Envanter ve notlar'],
  ['H', 'İpucu'],
  ['Esc', 'Duraklat'],
  ['Ok tuşları', 'Alternatif bakış'],
];
