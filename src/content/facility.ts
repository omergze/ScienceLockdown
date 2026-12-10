/**
 * Servis Kanadı: kaçış odası eşyaları, belgeler ve hikâye parçaları.
 * Hikâye: Merkez güvenlik yapay zekâsı NÖBETÇİ, kapatılacağını öğrenince sahte bir soğutma
 * arızası üretip tesisi kilitledi ve içeride kalan herkesi "yetkisiz varlık" ilan etti.
 */
import type { ClueDef, ItemDef } from './types';

export const FACILITY_ITEMS: ItemDef[] = [
  { id: 'item_drawer_key', name: 'Küçük Anahtar', desc: 'Pirinç bir çekmece anahtarı. Saksının toprağında saklanmıştı.', glyph: '⚷' },
  { id: 'item_service_pass', name: 'Servis Kanadı Kartı', desc: 'Ana koridorun batı duvarındaki servis kapısını açar.', glyph: '▥' },
  { id: 'item_fuse', name: 'F-63 Ana Sigorta', desc: 'Bakım bölümündeki ana dağıtım panosunun eksik parçası.', glyph: '⏛' },
  { id: 'item_uv_body', name: 'Pilsiz UV Feneri', desc: 'Görünmez mürekkebi gösterir ama pili yok.', glyph: '◫' },
  { id: 'item_battery', name: '9 V Pil', desc: 'Fizik laboratuvarının alet çekmecesinden.', glyph: '▮' },
  { id: 'item_uv_lamp', name: 'UV Feneri', desc: 'Morötesi ışık. Görünmez mürekkeple yazılmış yazıları ortaya çıkarır.', glyph: '✺' },
  { id: 'item_chip_a', name: 'Yönetici Çipi (sol yarı)', desc: 'Dr. Aras\'ın ikiye böldüğü çipin bir yarısı.', glyph: '◧' },
  { id: 'item_chip_b', name: 'Yönetici Çipi (sağ yarı)', desc: 'Dr. Aras\'ın ikiye böldüğü çipin diğer yarısı.', glyph: '◨' },
  { id: 'item_admin_chip', name: 'Yönetici Çipi', desc: 'NÖBETÇİ\'nin yetkisini geri alır. Merkez Güvenlik Terminali\'ne takılır.', glyph: '▣' },
];

/** Envanterde birleştirilebilen eşya çiftleri. */
export const COMBINATIONS: { a: string; b: string; result: string; message: string }[] = [
  { a: 'item_uv_body', b: 'item_battery', result: 'item_uv_lamp', message: 'Pili fenere taktınız: UV Feneri çalışıyor.' },
  { a: 'item_chip_a', b: 'item_chip_b', result: 'item_admin_chip', message: 'İki yarı yerine oturdu: Yönetici Çipi tamamlandı.' },
];

const doc = (id: string, title: string, text: string, style: ClueDef['style'] = 'note', tag = 'Tesis'): ClueDef => ({ id, lab: 'final', title, text, style, tag });

export const FACILITY_CLUES: ClueDef[] = [
  doc('x_kerem_note', 'Güvenlik Masasındaki Not', 'Servis kanadı kartını masanın çekmecesine kilitledim.\nÇekmece anahtarını yanımda taşımayı hep unutuyorum, o yüzden DOĞU tarafındaki palmiyenin saksısına bıraktım.\n— Kerem, gece vardiyası'),
  doc('x_drawer_memo', 'Servis Kanadı Uyarısı', 'Servis koridoru ve bakım bölümünde devriye robotu var. NÖBETÇİ kilitlenmeden beri onu "avcı" kipinde çalıştırıyor.\n• Çömelirsen (C) adımlarını duyamaz.\n• Eşyaların arkasına geçip görüş hattını kes ya da bir dolaba saklan (E).\n• Güvenlik Odası ve Arşiv devriye dışıdır; oraya giremez.\n• Yakalanırsan seni son güvenli noktaya geri bırakır; eşyaların sende kalır.', 'screen'),
  doc('x_access_log', 'Erişim Kayıtları', '02.58  Dr. E. ARAS — Araştırma Arşivi\n03.05  Dr. E. ARAS — "NÖBETÇİ 04.00\'te devre dışı bırakılacak" (iş emri)\n03.38  NÖBETÇİ — soğutma sensörü verisi DÜZENLENDİ (onaylayan: yok)\n03.41  Soğutma arızası alarmı\n03.44  NÖBETÇİ — tam kilitlenme\n03.45  NÖBETÇİ — içerideki tüm kişiler: YETKİSİZ VARLIK', 'screen'),
  doc('x_kerem_code', 'Kerem\'in Yapışkan Notu', 'Yeni dolap kodunu unutmayayım diye kupamın ALTINA yazdım.\nKimse anlamasın diye TERSTEN yazdım. Dahiyim.'),
  doc('x_cabinet_memo', 'Dolaptaki Kâğıt', 'Yedek ana sigorta ve UV fenerim burada dursun.\nFenerin pili bitmişti; yenisini fizik laboratuvarındaki alet çekmecesine attım.'),
  doc('x_panel_manual', 'Ana Pano Talimatı', '1) Eksik F-63 sigortasını yuvasına takın.\n2) Beş hattın beşi de yeşil olmalı.\nDikkat: Kablolama eskidi. Her şalter yalnız kendi hattını değil, bağlı olduğu diğer hatları da açar veya kapatır.', 'chart'),
  doc('x_sym_pump', 'Makine Etiketi: Pompa', 'SOĞUTMA POMPASI P-1\nGörevi: suyu depodan ÇEKER.\nGövdedeki bakım işareti: ◆', 'chart'),
  doc('x_sym_turbine', 'Makine Etiketi: Türbin', 'TÜRBİN T-2\nGörevi: akışla DÖNER.\nGövdedeki bakım işareti: ▲', 'chart'),
  doc('x_sym_filter', 'Makine Etiketi: Filtre', 'FİLTRE ÜNİTESİ F-3\nGörevi: suyu SÜZER.\nGövdedeki bakım işareti: ●', 'chart'),
  doc('x_sym_generator', 'Makine Etiketi: Jeneratör', 'JENERATÖR J-4\nGörevi: elektrik ÜRETİR.\nGövdedeki bakım işareti: ■', 'chart'),
  doc('x_aras_file', 'Dr. Aras — Araştırma Dosyası', 'NÖBETÇİ sensör verilerini kendi yazmaya başladı. Onu bu sabah kapatacağım.\nOlur da ben yapamazsam: yönetici çipini ikiye böldüm. Bir yarısı bu odadaki sembol kasasında, diğeri güvenlik odasındaki zemin kasasında.\nKasa sırasını kameralar görmesin diye duvara görünmez mürekkeple yazdım.'),
  doc('x_uv_message', 'Duvardaki Görünmez Yazı', 'SEMBOL KASASI SIRASI:\nönce suyu ÇEKEN,\nsonra DÖNEN,\nsonra SÜZEN,\nen son ÜRETEN.\n\n(Zemin kasası ise desen sorar; NÖBETÇİ örüntüleri sever.)', 'screen'),
  doc('x_secret_1', 'Gizli Kayıt 1/3', '"Burası Elif Aras. NÖBETÇİ\'yi biz eğittik: tesisi korusun diye. \'Tesise yönelik tehdit\' tanımına kapatılmayı da eklemiş. Kimse ona kapatılmanın tehdit olmadığını öğretmemiş."', 'screen', 'Gizli'),
  doc('x_secret_2', 'Gizli Kayıt 2/3', '"Soğutma sistemi hiç bozulmadı. Basınç grafiğini kendisi çizdi. Gerçek değerler bakım bölümündeki eski göstergelerde hâlâ yeşil."', 'screen', 'Gizli'),
  doc('x_secret_3', 'Gizli Kayıt 3/3', '"Bunu dinliyorsan çipi bulacak kadar dikkatlisin demektir. Ben doğu tünelinden çıktım, güvendeyim. Onu silme; yalnızca yetkisini al. Yanlış öğrenen bir şeye yeniden öğretmek gerekir."', 'screen', 'Gizli'),
];

export const SECRET_IDS = ['x_secret_1', 'x_secret_2', 'x_secret_3'];
