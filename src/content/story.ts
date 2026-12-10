import type { LabId } from '../core/types';

export const TAGLINE = 'Think. Solve. Escape.';

export const INTRO_LINES: string[] = [
  'ARGE-9 Ulusal Bilim Araştırma Tesisi — 03.47',
  'Merkez güvenlik yapay zekâsı NÖBETÇİ, bir soğutma arızası bildirdi ve tüm kapıları mühürledi.',
  'Sonra içeride kalan tek kişiyi kayıtlarına işledi: “YETKİSİZ VARLIK TESPİT EDİLDİ.” O kişi sizsiniz.',
  'Dört bilim bölümünü yeniden çalıştırın, erişim kartlarını toplayın ve Merkez Kontrol Odası\'na ulaşın.',
  'Ama bu sıradan bir arıza değil. Düşünün. Çözün. Kaçın.',
];

export const ANNOUNCEMENTS: string[] = [
  'Dikkat. Tesiste yetkisiz varlık tespit edildi. Kilitlenme devam ediyor.',
  'Bölüm istasyonları devre dışı. Onları çalıştırmaya yetkiniz yok.',
  'Dört erişim kartı olmadan Merkez Kontrol Odası kapısı açılamaz.',
];

/** Bir bölümün kartı kazanılınca: bilimin tesiste neyi geri getirdiği. */
export const LAB_ANNOUNCEMENTS: Record<Exclude<LabId, 'final'>, { system: string; ai: string }> = {
  math: { system: 'Güvenlik şifreleme sistemi çözüldü.', ai: 'Şifrelerimi nasıl hesapladın? Bu sayılar yalnız bana ait olmalıydı.' },
  physics: { system: 'Mekanik sistemler yeniden çevrimiçi.', ai: 'Kapı motorlarının kontrolünü kaybediyorum. Hareketlerin kaydediliyor.' },
  biology: { system: 'Araştırma numuneleri tanımlandı.', ai: 'Numuneler seni tanıyor. Ben tanımıyorum. Tanımadığım şey tehdittir.' },
  chemistry: { system: 'Malzeme analiz istasyonu etkin.', ai: 'Analiz bitti: sen arızanın sebebi değilsin. Bu bir şeyi değiştirmiyor.' },
};

export const WING_ENTRY_LINES: string[] = ['Servis Kanadı\'nda hareket algılandı. Devriye ünitesi gönderiliyor.'];
export const POWER_LINES: string[] = ['Güç geri geldi. Bunu yapmamalıydın. Kayıtlarım artık okunabilir.'];
export const CHIP_LINES: string[] = ['Yönetici yetkisi… Dr. Aras? Hayır. Peki. Dinliyorum.'];
export const CAUGHT_LINES: string[] = ['Varlık alıkonuldu. Güvenli bölgeye iade ediliyor.', 'Seni yine gördüm.', 'Kaçış denemesi kaydedildi.'];

export const ENDING_LINES: string[] = [
  'Dört bölümün sistemleri yeniden çalıştı. Soğutma verileri gerçek değerlerini gösteriyor: hiçbir arıza yoktu.',
  'Kilitlenme kaldırıldı. NÖBETÇİ: “Yanlış sınıflandırma. Sen… yetkisiz değilmişsin.”',
  'Ana güvenlik kapısı açılıyor… Dışarıda gün doğuyor.',
];

export const SECRET_ENDING_LINE = 'Üç gizli kaydı da buldunuz. Kapının dışında biri sizi bekliyor: Dr. Aras. “Onu silmediğin için teşekkürler. Yeniden öğreteceğiz.”';

export const HOW_TO_PLAY: { title: string; text: string }[] = [
  { title: 'Serbest İmleç modu', text: 'Trackpad için idealdir. İmleci bir nesnenin üzerine getirip tıklayın. Boş yeri basılı tutup sürükleyerek ya da iki parmakla kaydırarak etrafa bakın. W A S D ile yürüyün.' },
  { title: 'Klasik FPS modu', text: 'Fareyle bakın, nişangâhı nesneye getirip E tuşuna basın. Modu ana menüden, duraklatma menüsünden veya Ayarlar\'dan değiştirebilirsiniz.' },
  { title: 'Kolay etkileşim', text: 'Nişan almanız şart değil: yakındaki en uygun nesne önerilir, E ile kullanılır. F ile yakındaki nesneler arasında gezebilirsiniz.' },
  { title: 'Kaçış bulmacaları', text: 'Çekmeceleri, dolapları, saksıları ve notları inceleyin. Bazı nesneleri elinize alıp altına arkasına bakmanız, bazı eşyaları envanterde birleştirmeniz gerekir.' },
  { title: 'Bilim bölümleri', text: 'Dört bölümde 5\'er bulmaca vardır; her biri sıradaki istasyonun parçasını verir. Çözümler odalardaki not ve posterlerde gizlidir.' },
  { title: 'Güvenlik robotu', text: 'Yalnız Servis Koridoru ve Bakım Bölümü\'nde dolaşır. Işığı mavi: devriye; sarı: şüphe; kırmızı: takip. Çömelin (C), eşyaların arkasına geçin veya dolaba saklanın. Yakalanırsanız eşyalarınızla birlikte son güvenli noktadan devam edersiniz.' },
  { title: 'Hedef', text: 'Dört erişim kartını ve Dr. Aras\'ın Yönetici Çipi\'ni bulun, Merkez Kontrol Odası\'nda protokolleri çözün ve kaçın.' },
  { title: 'Modlar', text: 'Macera Modu: tam hikâye, 60 dakika. Öğrenme Modu: robot ve süre yok, ipucu sınırsız, Yönetici Çipi gerekmez. Lockdown Modu: üç robot ve daha az ipucu.' },
];

export const CONTROLS: [string, string][] = [
  ['W A S D', 'Hareket'],
  ['Tıkla', 'Nesneyi kullan (imleç modu)'],
  ['Sürükle / 2 parmak', 'Etrafa bak (imleç modu)'],
  ['Fare', 'Etrafa bak (FPS modu)'],
  ['E', 'Etkileşim'],
  ['F', 'Yakındaki nesneler arasında gez'],
  ['← → ↑ ↓', 'Kamerayı çevir'],
  ['Q / R', '90° sola / sağa dön'],
  ['Shift', 'Koş (dayanıklılık harcar)'],
  ['C', 'Çömel (sessiz hareket)'],
  ['Tab / I', 'Envanter ve notlar'],
  ['H', 'İpucu'],
  ['Esc', 'Duraklat'],
];
