// Hazır şablonlar. Her şablon ölçüden bağımsız tarif edilir (çerçeve + alt alta ya da yan yana
// dizilen satırlar); yerleşim, seçili etiket boyutuna göre burada hesaplanır. Böylece aynı
// şablon 30 x 20 mm etikete de 50 x 80 mm etikete de oturur.
// Bütün şablonlar bu uygulama için çizilmiştir; simgeler açık lisanslı kütüphanedendir.
import { renderLabel, ensureFonts, fontOf, DPMM } from './render.js';

export const TEMPLATE_CATS = [
  ['mutfak', 'Mutfak ve kiler'],
  ['tarih', 'Buzdolabı ve tarih'],
  ['ev', 'Ev düzeni'],
  ['temizlik', 'Temizlik ve banyo'],
  ['atolye', 'Kablo ve atölye'],
  ['bahce', 'Bahçe ve evcil hayvan'],
  ['okul', 'Okul ve çocuk'],
  ['ofis', 'Ofis'],
  ['satis', 'Fiyat ve mağaza'],
  ['urun', 'Ürün ve gıda'],
  ['kargo', 'Kargo ve paket'],
  ['saglik', 'Sağlık'],
  ['ozel', 'Özel gün'],
  ['hediye', 'Hediye ve teşekkür'],
];

// Satır tarifleri. k: satırın göreli yüksekliği (1 = sıradan bir yazı satırı).
// T: yazı (lines: en çok kaç satıra bölünebileceği; uzun cümleler dengeli bölünür)
// P: aynı satırda solda ve sağda iki yazı ("Net: 250 g" ......... "₺49,90")
// I: simge; IS: yan yana birkaç simge; Q: QR kod; B: barkod
const T = (text, k = 1, o = {}) => ({ t: 'text', text, k, ...o });
const P = (left, right, k = 1, o = {}) => ({ t: 'pair', left, right, k, ...o });
const I = (key, k = 2) => ({ t: 'icon', key, k });
const IS = (keys, k = 1.6) => ({ t: 'icons', keys, k });
const Q = (text, k = 3) => ({ t: 'qr', text, k });
const B = (text, k = 2) => ({ t: 'barcode', text, k });
const L = { align: 'left' };
const bold = { bold: true };

// border: çerçeve stili; pad: [sol, üst, sağ, alt] ek boşluk (etiketin oranı olarak);
// side: yanda duran simge ya da QR (dik etiketlerde en üste alınır); right: yandaki öge sağda;
// rows: satırlar.
export const TEMPLATES = [
  // ---- Mutfak ve kiler ----
  { id: 'baharat', cat: 'mutfak', name: 'Baharat kavanozu', border: 'round', rows: [I('f:hot-pepper', 2.2), T('PUL BİBER', 1.3, bold)] },
  { id: 'baharat-yazi', cat: 'mutfak', name: 'Baharat (el yazısı)', border: 'oval', rows: [T('Kimyon', 1.7, { bold: true, font: 'caveat' })] },
  { id: 'baharat-sade', cat: 'mutfak', name: 'Baharat (sade)', border: 'bars', rows: [T('KEKİK', 1.9, { font: 'bebas-neue' })] },
  { id: 'recel', cat: 'mutfak', name: 'Reçel kavanozu', border: 'plaque', rows: [T('Çilek Reçeli', 1.5, { font: 'pacifico' }), T('Ev yapımı • {yil}', 0.8)] },
  { id: 'kiler', cat: 'mutfak', name: 'Kiler kabı', border: 'double', rows: [T('UN', 2.2, { bold: true, font: 'oswald' }), T('Tam buğday', 0.9)] },
  { id: 'seker', cat: 'mutfak', name: 'Şeker, tuz kabı', border: 'rdouble', rows: [T('TOZ ŞEKER', 1.6, { bold: true, font: 'oswald' })] },
  { id: 'bakliyat', cat: 'mutfak', name: 'Bakliyat', border: 'round', rows: [I('g:jelly-beans#kuru-fasulye', 1.8), T('KURU FASULYE', 1.1, bold)] },
  { id: 'makarna', cat: 'mutfak', name: 'Makarna, pirinç', border: 'line', side: I('m:pasta'), rows: [T('Makarna', 1.4, { ...bold, ...L }), T('Burgu', 0.9, L)] },
  { id: 'kahve', cat: 'mutfak', name: 'Kahve', border: 'pearl', rows: [I('m:coffee', 2), T('Kahve', 1.4, { bold: true, font: 'baloo-2' })] },
  { id: 'cay', cat: 'mutfak', name: 'Çay', border: 'pearl', rows: [I('m:tea', 2), T('Çay', 1.4, { bold: true, font: 'baloo-2' })] },
  { id: 'kuruyemis', cat: 'mutfak', name: 'Kuruyemiş', border: 'coupon', rows: [T('Ceviz', 1.6, bold), T('1 kg', 0.9)] },
  { id: 'zeytinyagi', cat: 'mutfak', name: 'Zeytinyağı', border: 'plaque', rows: [I('f:olive', 1.5), T('Zeytinyağı', 1.3, { bold: true, font: 'playfair-display' }), T('Soğuk sıkım • {yil}', 0.8)] },
  { id: 'bal', cat: 'mutfak', name: 'Bal', border: 'deco', rows: [I('f:honey-pot', 1.7), T('Çiçek Balı', 1.3, { font: 'pacifico' })] },
  { id: 'tursu', cat: 'mutfak', name: 'Turşu', border: 'scallop', rows: [T('Ev Turşusu', 1.5, { font: 'pacifico' }), T('Yapım: {tarih}', 0.8)] },
  { id: 'salca', cat: 'mutfak', name: 'Salça', border: 'thick', rows: [T('SALÇA', 1.8, { bold: true, font: 'oswald' }), T('Biber • {yil}', 0.9)] },
  { id: 'konserve', cat: 'mutfak', name: 'Konserve', border: 'double', rows: [T('Domates Konservesi', 1.1, { bold: true, lines: 2 }), P('Yapım:', '{tarih}', 0.8)] },
  { id: 'alerjen', cat: 'mutfak', name: 'Alerjen uyarısı', border: 'thick', side: I('m:barley'), rows: [T('GLÜTEN', 1.3, { ...bold, ...L }), T('içerir', 1, L)] },

  { id: 'baharat-tarih', cat: 'mutfak', name: 'Baharat (dolum tarihli)', border: 'round', rows: [T('Sumak', 1.5, bold), P('Dolum:', '{ay}', 0.8)] },
  { id: 'karisim', cat: 'mutfak', name: 'Baharat karışımı', border: 'plaque', rows: [T('Köfte Baharatı', 1.2, { bold: true, font: 'playfair-display', lines: 2 }), T('Ev karışımı', 0.8)] },
  { id: 'pisirme', cat: 'mutfak', name: 'Bakliyat (pişirme notlu)', border: 'line', rows: [T('Nohut', 1.4, bold), P('Islat:', '8 saat', 0.85), P('Pişir:', '40 dk', 0.85)] },
  { id: 'bulgur', cat: 'mutfak', name: 'Bulgur, pirinç (ölçülü)', border: 'round', rows: [T('Pilavlık Bulgur', 1.2, { bold: true, lines: 2 }), T('1 ölçü bulgur : 2 ölçü su', 0.75)] },
  { id: 'kiler-rafi', cat: 'mutfak', name: 'Kiler rafı', border: 'bracket', pad: [0.06, 0, 0.06, 0], rows: [T('Konserveler', 1.4, bold)] },
  { id: 'atistirmalik', cat: 'mutfak', name: 'Atıştırmalık sepeti', border: 'stars', rows: [T('Atıştırmalıklar', 1.3, { bold: true, font: 'baloo-2' })] },
  { id: 'kapak', cat: 'mutfak', name: 'Kavanoz kapağı', border: 'oval', rows: [T('Vişne Reçeli', 1.2, { bold: true, font: 'caveat' }), T('{ay}', 0.9)] },
  { id: 'hediye-kavanoz', cat: 'mutfak', name: 'Hediye kavanozu', border: 'hearts', rows: [T('Ev yapımı', 1.3, { font: 'pacifico' }), T('Afiyet olsun', 0.9), T('Ayşe\'den', 0.9)] },
  { id: 'geri-getirin', cat: 'mutfak', name: 'Lütfen geri getirin', border: 'coupon', rows: [T('Yılmaz Ailesi', 1.3, bold), T('Lütfen geri getirin', 0.9)] },

  { id: 'kap-karabiber', cat: 'mutfak', name: 'Karabiber', border: 'round', rows: [I('o:peppercorns#karabiber', 2), T('KARABİBER', 1.1, bold)] },
  { id: 'kap-nane', cat: 'mutfak', name: 'Nane', border: 'round', rows: [I('e:herb#nane', 2), T('NANE', 1.2, bold)] },
  { id: 'kap-kekik', cat: 'mutfak', name: 'Kekik', border: 'round', rows: [I('g:herbs-bundle#kekik', 2), T('KEKİK', 1.2, bold)] },
  { id: 'kap-kimyon', cat: 'mutfak', name: 'Kimyon', border: 'round', rows: [I('g:sesame#kimyon', 2), T('KİMYON', 1.2, bold)] },
  { id: 'kap-nohut', cat: 'mutfak', name: 'Nohut', border: 'rdouble', rows: [I('o:chickpeas#nohut', 2), T('NOHUT', 1.2, bold)] },
  { id: 'kap-mercimek', cat: 'mutfak', name: 'Mercimek', border: 'rdouble', side: I('o:lentils#kirmizi-mercimek'), rows: [T('Kırmızı', 1, L), T('Mercimek', 1.3, { ...bold, ...L })] },
  { id: 'kap-pirinc', cat: 'mutfak', name: 'Pirinç', border: 'rdouble', rows: [I('o:rice#pirinc', 2), T('PİRİNÇ', 1.2, bold)] },
  { id: 'kap-bulgur', cat: 'mutfak', name: 'Bulgur', border: 'rdouble', side: I('o:grains#bulgur'), rows: [T('Pilavlık', 1, L), T('Bulgur', 1.3, { ...bold, ...L })] },
  { id: 'kap-un', cat: 'mutfak', name: 'Un (simgeli)', border: 'rdouble', rows: [I('g:flour#un', 2), T('UN', 1.3, bold)] },
  { id: 'kap-ceviz', cat: 'mutfak', name: 'Ceviz', border: 'coupon', rows: [I('o:walnut#ceviz', 2), T('CEVİZ', 1.2, bold)] },

  // ---- Buzdolabı ve tarih ----
  { id: 'dondurucu', cat: 'tarih', name: 'Dondurucu', side: I('m:snowflake'), rows: [T('Kıyma', 1.4, { ...bold, ...L }), T('500 g', 0.9, L), T('{tarih}', 0.9, L)] },
  { id: 'dondurucu-liste', cat: 'tarih', name: 'Dondurucu (tarihli)', border: 'line', rows: [P('Ürün:', 'Balık', 1, bold), P('Dondurma:', '{tarih}', 0.9), P('Son:', '..........', 0.9)] },
  { id: 'et', cat: 'tarih', name: 'Et, tavuk', side: I('f:cut-of-meat'), rows: [T('Kuşbaşı', 1.4, { ...bold, ...L }), T('1 kg • {tarih}', 0.9, L)] },
  { id: 'skt', cat: 'tarih', name: 'Açılış ve son kullanma', border: 'dashed', rows: [T('Açılış: {tarih}', 1), T('Son kullanma:', 1, bold), T('__ / __ / ____', 1.1)] },
  { id: 'acildi', cat: 'tarih', name: 'Açıldı', border: 'bevel', rows: [T('AÇILDI', 1.3, bold), T('{tarih}', 1.2), T('3 gün içinde tüketin', 0.8)] },
  { id: 'artan', cat: 'tarih', name: 'Artan yemek', border: 'dashed', rows: [T('Artan yemek', 1.2, bold), P('Ne:', '..........', 0.9), P('Tarih:', '{tarih}', 0.9)] },
  { id: 'hazirlik', cat: 'tarih', name: 'Haftalık yemek hazırlığı', border: 'round', side: I('m:silverware-fork-knife'), rows: [T('Pazartesi', 1.3, { ...bold, ...L }), T('Öğle • Tavuk pilav', 0.9, L)] },
  { id: 'anne-sutu', cat: 'tarih', name: 'Anne sütü, mama', side: I('m:baby-bottle'), rows: [T('Anne sütü', 1.2, { ...bold, ...L }), T('{tarih}', 0.9, L), T('Saat: __ : __', 0.9, L)] },
  { id: 'gun', cat: 'tarih', name: 'Gün etiketi (mutfak)', border: 'thick', rows: [T('PAZARTESİ', 1.6, { bold: true, font: 'oswald' }), P('Hazırlama:', '{tarih}', 0.8), P('Son kullanma:', '..........', 0.8)] },
  { id: 'cozuldu', cat: 'tarih', name: 'Çözüldü', border: 'zigzag', rows: [T('ÇÖZÜLDÜ', 1.4, bold), T('Tekrar dondurmayın', 0.9)] },
  { id: 'taze', cat: 'tarih', name: 'Bugün taze', border: 'stars', rows: [T('BUGÜN TAZE', 1.4, { bold: true, font: 'oswald' }), T('{tarih}', 1)] },

  { id: 'pismis', cat: 'tarih', name: 'Pişmiş yemek', side: I('m:pot-steam'), rows: [T('Kuru Fasulye', 1.2, { ...bold, ...L }), T('4 porsiyon', 0.9, L), T('{tarih}', 0.9, L)] },
  { id: 'isitma', cat: 'tarih', name: 'Isıtma talimatı', border: 'round', rows: [T('Lazanya', 1.4, bold), T('Fırın 180° • 25 dk', 0.9)] },
  { id: 'pure', cat: 'tarih', name: 'Bebek püresi', side: I('m:baby-bottle'), rows: [T('Havuç Püresi', 1.2, { ...bold, ...L }), T('{tarih}', 0.9, L)] },
  { id: 'hazirlama', cat: 'tarih', name: 'Hazırlama etiketi (işletme)', border: 'line', rows: [P('Ürün:', 'Domates Sos', 0.95, bold), P('Hazırlama:', '{tarih}', 0.85), P('Son kullanma:', '..........', 0.85), P('Hazırlayan:', '......', 0.85)] },
  { id: 'cozdurme', cat: 'tarih', name: 'Çözdürmeye alındı', border: 'dashed', rows: [T('Çözdürmeye alındı', 1, bold), T('{tarih} • __ : __', 0.9), P('Şu tarihe kadar:', '..........', 0.85)] },
  { id: 'tarih-parti', cat: 'tarih', name: 'Üretim tarihi ve parti', border: 'dashed', rows: [P('Ü.T.:', '{tarih}', 1), P('TETT:', '..........', 1), P('Parti No:', '001', 1)] },

  // ---- Ev düzeni ----
  { id: 'kutu', cat: 'ev', name: 'Saklama kutusu', border: 'thick', rows: [T('KIŞLIKLAR', 1.8, { bold: true, font: 'oswald' }), T('Kutu 1 / 3', 0.9)] },
  { id: 'koli', cat: 'ev', name: 'Taşınma kolisi', border: 'thick', rows: [T('MUTFAK', 1.9, { bold: true, font: 'oswald' }), T('Koli 3 / 12', 0.9), T('Kırılacak eşya', 0.8)] },
  { id: 'dolap', cat: 'ev', name: 'Dolap rafı', border: 'bracket', pad: [0.06, 0, 0.06, 0], rows: [T('Nevresimler', 1.4, bold), T('Çift kişilik', 0.9)] },
  { id: 'cekmece', cat: 'ev', name: 'Çekmece', border: 'round', rows: [T('Piller • Ampuller', 1.1, bold)] },
  { id: 'oyuncak', cat: 'ev', name: 'Oyuncak kutusu', border: 'stars', side: I('m:toy-brick'), rows: [T('Legolar', 1.5, { bold: true, font: 'baloo-2', ...L })] },
  { id: 'ayakkabi', cat: 'ev', name: 'Ayakkabı kutusu', side: I('m:shoe-sneaker'), rows: [T('Spor ayakkabı', 1.2, { ...bold, ...L }), T('Beyaz • 42', 0.9, L)] },
  { id: 'belge', cat: 'ev', name: 'Evrak, belge', border: 'side', pad: [0.08, 0, 0, 0], rows: [T('GARANTİ BELGELERİ', 1.2, { bold: true, lines: 2 }), T('{yil}', 1)] },
  { id: 'anahtar', cat: 'ev', name: 'Anahtarlık', border: 'tag', pad: [0.24, 0, 0.02, 0], rows: [T('BODRUM', 1.4, bold), T('Yedek anahtar', 0.9)] },
  { id: 'valiz', cat: 'ev', name: 'Valiz etiketi', border: 'tag', pad: [0.24, 0, 0.02, 0], rows: [T('Ad Soyad', 1.3, bold), T('05__ ___ __ __', 0.9), T('İstanbul', 0.9)] },
  { id: 'kayip', cat: 'ev', name: 'Bulursanız arayın', border: 'round', rows: [T('Bu eşya kayıpsa', 0.9), T('lütfen arayın', 0.9), T('05__ ___ __ __', 1.3, bold)] },
  { id: 'album', cat: 'ev', name: 'Fotoğraf, anı kutusu', border: 'film', rows: [T('Yaz Tatili', 1.5, { bold: true, font: 'caveat' }), T('Ağustos {yil}', 0.9)] },
  { id: 'spor-dolabi', cat: 'ev', name: 'Spor salonu dolabı', side: I('m:dumbbell'), rows: [T('Ad Soyad', 1.3, { ...bold, ...L }), T('Dolap 24', 0.9, L)] },
  { id: 'ait', cat: 'ev', name: 'Bana ait', border: 'hearts', rows: [T('Bu eşya', 0.9), T('Elif\'e aittir', 1.5, { bold: true, font: 'baloo-2' })] },

  { id: 'numarali-kutu', cat: 'ev', name: 'Numaralı kutu', border: 'thick', rows: [T('Kutu 07', 1.6, { bold: true, font: 'oswald' }), T('Kamp Malzemeleri', 0.9)] },
  { id: 'oda', cat: 'ev', name: 'Oda adı (taşınma)', border: 'double', rows: [T('SALON', 2.2, { bold: true, font: 'oswald' })] },
  { id: 'ilk-acilacak', cat: 'ev', name: 'İlk açılacak koli', border: 'stars', rows: [T('İLK AÇILACAK', 1.3, { bold: true, lines: 2 }), T('İlk gece kolisi', 0.9)] },
  { id: 'mobilya-vida', cat: 'ev', name: 'Mobilya vidaları', border: 'coupon', rows: [T('Gardırop Vidaları', 1.1, { bold: true, lines: 2 }), T('Yatak Odası', 0.9)] },
  { id: 'beden-kutusu', cat: 'ev', name: 'Çocuk giysisi kutusu', border: 'pearl', rows: [T('Büyük geliyor', 1.3, { bold: true, font: 'baloo-2' }), T('3–4 yaş', 1)] },
  { id: 'bagis', cat: 'ev', name: 'Bağış kutusu', border: 'hearts', rows: [T('Bağışlanacak', 1.4, bold)] },
  { id: 'yapilacak', cat: 'ev', name: 'Yapılacaklar kutusu', border: 'bars', rows: [T('YAPILACAK', 1.6, { bold: true, font: 'oswald' })] },
  { id: 'kamp', cat: 'ev', name: 'Kamp, spor çantası', border: 'round', side: I('f:tent'), rows: [T('Kamp', 1.5, { ...bold, ...L }), T('Çadır • Uyku tulumu', 0.8, L)] },
  { id: 'bisiklet', cat: 'ev', name: 'Bisiklet, scooter', side: I('f:bicycle'), rows: [T('Ad Soyad', 1.3, { ...bold, ...L }), T('05__ ___ __ __', 0.9, L)] },
  { id: 'odunc', cat: 'ev', name: 'Ödünç eşya', border: 'dashed', rows: [T('Ad Soyad\'dan ödünç', 1, { bold: true, lines: 2 }), T('Lütfen geri getir', 0.9)] },
  { id: 'aile', cat: 'ev', name: 'Aile bireyi (havlu, fırça)', border: 'pearl', rows: [T('Anne', 1.8, { font: 'pacifico' })] },
  { id: 'hatirlatma', cat: 'ev', name: 'Hatırlatma notu', border: 'zigzag', rows: [T('Çöpü çıkarmayı unutma!', 1.1, { bold: true, lines: 2 })] },

  // ---- Temizlik ve banyo ----
  { id: 'temizlik', cat: 'temizlik', name: 'Sprey şişesi', border: 'bevel', rows: [I('m:spray-bottle', 2), T('Cam Temizleyici', 1.1, bold)] },
  { id: 'seyreltme', cat: 'temizlik', name: 'Sulandırılmış temizleyici', border: 'line', rows: [T('Yüzey Temizleyici', 1.1, { bold: true, lines: 2 }), P('Oran:', '1 / 10', 0.9), P('Hazırlama:', '{tarih}', 0.8)] },
  { id: 'deterjan', cat: 'temizlik', name: 'Deterjan kabı', border: 'bevel', rows: [I('f:bubbles', 1.8), T('Çamaşır Deterjanı', 1.1, { bold: true, lines: 2 })] },
  { id: 'camasir-suyu', cat: 'temizlik', name: 'Çamaşır suyu uyarısı', border: 'thick', side: I('m:alert'), rows: [T('ÇAMAŞIR SUYU', 1.2, { ...bold, ...L, lines: 2 }), T('Karıştırmayın', 0.9, L)] },
  { id: 'bulasik', cat: 'temizlik', name: 'Bulaşık tableti', border: 'round', rows: [I('m:dishwasher', 1.8), T('Bulaşık Tableti', 1.1, bold)] },
  { id: 'sepet', cat: 'temizlik', name: 'Çamaşır sepeti', border: 'round', side: I('s:laundry'), rows: [T('BEYAZLAR', 1.5, { ...bold, ...L })] },
  { id: 'sampuan', cat: 'temizlik', name: 'Şampuan', border: 'oval', rows: [T('Şampuan', 1.6, { font: 'pacifico' })] },
  { id: 'dus', cat: 'temizlik', name: 'Duş jeli', border: 'round', rows: [T('DUŞ JELİ', 1.6, { bold: true, font: 'oswald' })] },
  { id: 'sivi-sabun', cat: 'temizlik', name: 'Sıvı sabun', border: 'plaque', rows: [I('m:lotion', 1.8), T('Sıvı Sabun', 1.2, bold)] },
  { id: 'seyahat', cat: 'temizlik', name: 'Seyahat şişesi', border: 'coupon', rows: [T('Saç kremi', 1.3, bold)] },
  { id: 'havlu', cat: 'temizlik', name: 'Havlu, banyo dolabı', border: 'pearl', rows: [T('Havlular', 1.5, { bold: true, font: 'baloo-2' })] },

  { id: 'yumusatici', cat: 'temizlik', name: 'Yumuşatıcı', border: 'oval', rows: [T('Yumuşatıcı', 1.5, { font: 'pacifico' })] },
  { id: 'sepet-renkli', cat: 'temizlik', name: 'Çamaşır sepeti (renkliler)', border: 'round', side: I('s:laundry'), rows: [T('RENKLİLER', 1.5, { ...bold, ...L })] },
  { id: 'elde', cat: 'temizlik', name: 'Elde yıkanacak', border: 'round', side: I('m:hand-wash'), rows: [T('ELDE YIKANACAK', 1.1, { ...bold, ...L, lines: 2 })] },
  { id: 'yeri', cat: 'temizlik', name: 'Eşyanın yeri', border: 'bracket', pad: [0.06, 0, 0.06, 0], rows: [T('Yeri:', 0.8), T('Balkon Dolabı', 1.3, bold)] },
  { id: 'kozmetik-acilis', cat: 'temizlik', name: 'Kozmetik açılış tarihi', border: 'coupon', rows: [T('Maskara', 1.2, bold), P('Açıldı:', '{ay}', 0.85), P('Son:', '..........', 0.85)] },
  { id: 'ucucu-yag', cat: 'temizlik', name: 'Uçucu yağ, roll-on', border: 'oval', rows: [T('Lavanta', 1.5, { bold: true, font: 'caveat' }), T('Uçucu yağ', 0.8)] },

  // ---- Kablo ve atölye ----
  { id: 'kablo', cat: 'atolye', name: 'Kablo etiketi', side: I('m:cable-data'), rows: [T('TV', 1.5, { ...bold, ...L }), T('HDMI 1', 1, L)] },
  { id: 'adaptor', cat: 'atolye', name: 'Adaptör', border: 'round', side: I('m:power-plug'), rows: [T('Modem', 1.4, { ...bold, ...L }), T('12 V • 2 A', 0.9, L)] },
  { id: 'sarj', cat: 'atolye', name: 'Şarj aleti', side: I('m:cellphone-charging'), rows: [T('Telefon şarjı', 1.2, { ...bold, ...L }), T('USB-C • 20 W', 0.9, L)] },
  { id: 'fis', cat: 'atolye', name: 'Fişi çekmeyin', border: 'round', side: I('m:power-plug'), rows: [T('BUZDOLABI', 1.2, { ...bold, ...L }), T('Fişi çekmeyin!', 0.9, L)] },
  { id: 'wifi', cat: 'atolye', name: 'Wi-Fi (QR ile bağlan)', border: 'round', side: Q('WIFI:T:WPA;S:AgAdi;P:sifre123;;'), rows: [T('Wi-Fi', 1.5, { ...bold, ...L }), T('Ağ: AgAdi', 0.9, L), T('Şifre: sifre123', 0.9, L)] },
  { id: 'modem', cat: 'atolye', name: 'Modem bilgisi', border: 'round', rows: [T('MODEM', 1.2, bold), P('Ağ:', 'AgAdi', 0.9), P('Şifre:', 'sifre123', 0.9)] },
  { id: 'sigorta', cat: 'atolye', name: 'Sigorta kutusu', border: 'line', rows: [P('1', 'Mutfak', 1), P('2', 'Salon', 1), P('3', 'Banyo', 1)] },
  { id: 'salter', cat: 'atolye', name: 'Ana şalter', border: 'thick', rows: [T('ANA ŞALTER', 1.5, { bold: true, font: 'oswald' })] },
  { id: 'pil', cat: 'atolye', name: 'Pil kutusu', side: I('m:battery'), rows: [T('AA Piller', 1.3, { ...bold, ...L }), T('Dolu', 0.9, L)] },
  { id: 'usb', cat: 'atolye', name: 'USB bellek, disk', side: I('m:usb'), rows: [T('Yedekler', 1.3, { ...bold, ...L }), T('{yil}', 0.9, L)] },
  { id: 'alet', cat: 'atolye', name: 'Vida, hırdavat kutusu', border: 'bracket', pad: [0.06, 0, 0.06, 0], rows: [T('VİDALAR', 1.6, { bold: true, font: 'oswald' }), T('4 × 40 mm', 1)] },
  { id: 'matkap', cat: 'atolye', name: 'Alet kutusu', border: 'bars', rows: [T('MATKAP UÇLARI', 1.3, { bold: true, font: 'oswald' }), T('Metal • 1–10 mm', 0.9)] },
  { id: 'boya', cat: 'atolye', name: 'Boya kutusu', border: 'round', side: I('m:format-paint'), rows: [T('Salon Duvarı', 1.2, { ...bold, ...L }), T('Kırık beyaz • {yil}', 0.8, L)] },
  { id: 'arizali', cat: 'atolye', name: 'Arızalı', border: 'zigzag', rows: [T('ARIZALI', 1.8, { bold: true, font: 'oswald' }), T('Kullanmayın', 1)] },
  { id: 'bakim', cat: 'atolye', name: 'Bakım tarihi', border: 'line', rows: [T('BAKIM', 1.1, bold), P('Son:', '{tarih}', 0.9), P('Sonraki:', '..........', 0.9)] },

  { id: 'ethernet', cat: 'atolye', name: 'Ağ kablosu', side: I('m:ethernet-cable'), rows: [T('Çalışma Odası', 1.1, { ...bold, ...L }), T('Ethernet', 0.9, L)] },
  { id: 'fis-etiketi', cat: 'atolye', name: 'Fiş etiketi (çoklu priz)', border: 'coupon', rows: [T('Yazıcı', 1.6, bold)] },
  { id: 'isik', cat: 'atolye', name: 'Işık anahtarı', side: I('m:lightbulb'), rows: [T('Balkon Işığı', 1.2, { ...bold, ...L, lines: 2 })] },
  { id: 'sigorta-hat', cat: 'atolye', name: 'Sigorta (tek hat)', border: 'line', rows: [T('Mutfak Prizleri', 1.2, { bold: true, lines: 2 }), T('Sigorta 4', 0.9)] },
  { id: 'su-vanasi', cat: 'atolye', name: 'Ana su vanası', border: 'thick', side: I('m:water'), rows: [T('ANA SU VANASI', 1.1, { ...bold, ...L, lines: 2 }), T('Kapatmak için sağa çevirin', 0.75, { ...L, lines: 2 })] },
  { id: 'gaz-vanasi', cat: 'atolye', name: 'Doğalgaz vanası', border: 'thick', side: I('m:fire'), rows: [T('DOĞALGAZ VANASI', 1.1, { ...bold, ...L, lines: 2 })] },
  { id: 'dubel', cat: 'atolye', name: 'Dübel, çivi', border: 'bracket', pad: [0.06, 0, 0.06, 0], rows: [T('Dübel', 1.6, bold), T('8 mm', 1)] },
  { id: 'tornavida', cat: 'atolye', name: 'Alet çekmecesi', side: I('f:screwdriver'), rows: [T('Tornavidalar', 1.2, { ...bold, ...L })] },
  { id: 'odunc-alet', cat: 'atolye', name: 'Ödünç verilen alet', border: 'dashed', rows: [T('Yılmaz', 1.4, bold), T('Ödünç • geri getirin', 0.8)] },

  // ---- Bahçe ve evcil hayvan ----
  { id: 'bitki', cat: 'bahce', name: 'Saksı, fide', border: 'wave', rows: [I('m:sprout', 1.8), T('Fesleğen', 1.3, { bold: true, font: 'caveat' }), T('Ekim: {tarih}', 0.8)] },
  { id: 'saksi', cat: 'bahce', name: 'Saksı (sade)', border: 'oval', rows: [T('Lavanta', 1.6, { font: 'pacifico' })] },
  { id: 'tohum', cat: 'bahce', name: 'Tohum paketi', border: 'coupon', rows: [I('m:seed', 1.5), T('Domates Tohumu', 1.1, bold), P('Toplama:', '{yil}', 0.8)] },
  { id: 'sulama', cat: 'bahce', name: 'Sulama notu', side: I('f:droplet'), rows: [T('Haftada 1', 1.3, { ...bold, ...L }), T('Az su • Yarı gölge', 0.8, L)] },
  { id: 'kedi', cat: 'bahce', name: 'Kedi maması', border: 'round', side: I('f:cat-face'), rows: [T('Pamuk', 1.5, { bold: true, font: 'baloo-2', ...L }), T('Kuru mama', 0.9, L)] },
  { id: 'kopek', cat: 'bahce', name: 'Köpek maması', border: 'round', side: I('f:dog-face'), rows: [T('Karabaş', 1.5, { bold: true, font: 'baloo-2', ...L }), T('Sabah • Akşam', 0.9, L)] },
  { id: 'kunye', cat: 'bahce', name: 'Evcil hayvan künyesi', border: 'tag', pad: [0.24, 0, 0.02, 0], rows: [T('Pamuk', 1.4, bold), T('05__ ___ __ __', 1)] },
  { id: 'asi', cat: 'bahce', name: 'Aşı takvimi', border: 'line', rows: [T('AŞI TAKVİMİ', 1, bold), P('Karma:', '{tarih}', 0.9), P('Sonraki:', '..........', 0.9)] },

  { id: 'sebze-yatagi', cat: 'bahce', name: 'Sebze yatağı', border: 'bars', rows: [T('Biber', 1.6, bold), T('Sıra 2', 0.9)] },
  { id: 'sukulent', cat: 'bahce', name: 'Bakım notlu saksı', side: I('f:potted-plant'), rows: [T('Sukulent', 1.3, { ...bold, ...L }), T('Az sula', 0.9, L)] },
  { id: 'kompost', cat: 'bahce', name: 'Kompost', border: 'round', rows: [I('m:recycle', 1.5), T('Kompost', 1.3, bold)] },
  { id: 'odul-mamasi', cat: 'bahce', name: 'Ödül maması', border: 'round', side: I('f:bone'), rows: [T('Ödül Maması', 1.2, { ...bold, ...L, lines: 2 })] },
  { id: 'mama-saati', cat: 'bahce', name: 'Mama saati', border: 'line', rows: [T('Pamuk', 1.2, bold), P('Sabah 08:00', '1 ölçek', 0.85), P('Akşam 19:00', '1 ölçek', 0.85)] },
  { id: 'evcil-ilac', cat: 'bahce', name: 'Evcil hayvan ilacı', border: 'coupon', side: I('m:paw'), rows: [T('Pamuk', 1.2, { ...bold, ...L }), T('Bitiş: ..........', 0.8, L)] },

  // ---- Okul ve çocuk ----
  { id: 'isim', cat: 'okul', name: 'İsim etiketi', border: 'stars', rows: [T('Elif Yılmaz', 1.7, { bold: true, font: 'baloo-2' }), T('2-A', 1)] },
  { id: 'isim-kalp', cat: 'okul', name: 'İsim etiketi (kalpli)', border: 'hearts', rows: [T('Elif Yılmaz', 1.6, { bold: true, font: 'baloo-2' }), T('3-B', 1)] },
  { id: 'isim-yildiz', cat: 'okul', name: 'İsim ve numara', side: I('m:star'), rows: [T('Elif Yılmaz', 1.4, { ...bold, ...L }), T('1-A • 123', 0.9, L)] },
  { id: 'kalem', cat: 'okul', name: 'Kalem etiketi', side: I('f:pencil'), rows: [T('Elif', 1.6, { bold: true, font: 'baloo-2', ...L }), T('2-A', 1, L)] },
  { id: 'defter', cat: 'okul', name: 'Defter etiketi', border: 'rdouble', rows: [T('Adı Soyadı:', 1, L), T('Sınıfı / No:', 1, L), T('Dersi:', 1, L)] },
  { id: 'ders', cat: 'okul', name: 'Ders defteri', border: 'side', pad: [0.08, 0, 0, 0], rows: [T('MATEMATİK', 1.5, { bold: true, font: 'oswald' }), T('Elif Yılmaz • 5-C', 0.9)] },
  { id: 'kitap', cat: 'okul', name: 'Kitap sahibi', border: 'deco', rows: [T('Bu kitap', 0.9), T('Elif Yılmaz', 1.5, { bold: true, font: 'caveat' }), T('kitaplığına aittir', 0.9)] },
  { id: 'matara', cat: 'okul', name: 'Matara', border: 'wave', rows: [I('f:droplet', 1.5), T('Elif', 1.6, { bold: true, font: 'baloo-2' })] },
  { id: 'beslenme', cat: 'okul', name: 'Beslenme çantası', border: 'round', side: I('f:red-apple'), rows: [T('Elif Yılmaz', 1.3, { ...bold, ...L }), T('Beslenme çantası', 0.8, L)] },
  { id: 'kiyafet', cat: 'okul', name: 'Kıyafet, yedek eşya', border: 'coupon', rows: [T('Elif Yılmaz', 1.4, bold), T('Anasınıfı A', 0.9)] },
  { id: 'kres', cat: 'okul', name: 'Kreş eşyası', border: 'pearl', rows: [T('Elif', 1.8, { bold: true, font: 'baloo-2' }), T('Yedek kıyafet', 0.9)] },
  { id: 'biberon', cat: 'okul', name: 'Biberon (kreş)', side: I('f:baby-bottle'), rows: [T('Elif', 1.4, { ...bold, ...L }), T('Mama • 09:30', 0.9, L)] },
  { id: 'alerji-cocuk', cat: 'okul', name: 'Alerji uyarısı', border: 'thick', side: I('m:alert'), rows: [T('ALERJİ', 1.3, { ...bold, ...L }), T('Fıstık yiyemez', 0.9, L)] },
  { id: 'aferin', cat: 'okul', name: 'Aferin', border: 'stars', rows: [T('AFERİN!', 1.8, { bold: true, font: 'baloo-2' }), T('Çok güzel olmuş', 0.9)] },
  { id: 'harika', cat: 'okul', name: 'Yıldızlı ödül', border: 'scallop', rows: [I('f:glowing-star', 2), T('Harika iş!', 1.2, { bold: true, font: 'baloo-2' })] },
  { id: 'sinif-kutu', cat: 'okul', name: 'Sınıf materyal kutusu', border: 'bracket', pad: [0.06, 0, 0.06, 0], rows: [T('BOYA KALEMLERİ', 1.2, { bold: true, lines: 2 }), T('3-A Sınıfı', 0.9)] },
  { id: 'kontrol', cat: 'okul', name: 'Kontrol edildi (ödev)', border: 'oval', rows: [T('Kontrol edildi', 1.3, { bold: true, font: 'caveat' }), T('{tarih}', 0.9)] },
  { id: 'kitaplik', cat: 'okul', name: 'Sınıf kitaplığı', border: 'line', rows: [T('Sınıf Kitaplığı', 1.1, bold), P('No:', '042', 1)] },

  { id: 'yalniz-isim', cat: 'okul', name: 'Yalnız isim (küçük eşya)', border: 'round', rows: [T('Elif Yılmaz', 1.5, bold)] },
  { id: 'bos-okul', cat: 'okul', name: 'Elle doldurulan okul etiketi', border: 'round', rows: [T('Adı Soyadı: ..............', 0.9, L), T('Sınıfı: ......   No: ......', 0.9, L), T('Dersi: ..............', 0.9, L)] },
  { id: 'okul-cantasi', cat: 'okul', name: 'Okul çantası', side: I('f:backpack'), rows: [T('Elif Yılmaz', 1.2, { ...bold, ...L }), T('5-A', 0.9, L), T('Veli: 05__ ___ __ __', 0.8, L)] },
  { id: 'simgeli', cat: 'okul', name: 'Okul öncesi (simgeli isim)', border: 'scallop', rows: [I('f:cat-face', 2.2), T('Elif', 1.4, { bold: true, font: 'baloo-2' })] },
  { id: 'okul-dolabi', cat: 'okul', name: 'Okul dolabı', border: 'line', rows: [T('Elif Yılmaz', 1.2, bold), P('Sınıf:', '9-A', 0.9), P('Dolap No:', '12', 0.9)] },
  { id: 'ders-programi', cat: 'okul', name: 'Günlük ders programı', border: 'line', rows: [T('PAZARTESİ', 1.1, { bold: true, font: 'oswald' }), T('1. Matematik   2. Türkçe', 0.8), T('3. Fen   4. Müzik', 0.8)] },
  { id: 'servis-karti', cat: 'okul', name: 'Servis kartı', border: 'round', side: I('f:bus'), rows: [T('Elif Yılmaz', 1.2, { ...bold, ...L }), T('Servis No: 4', 0.9, L), T('Veli: 05__ ___ __ __', 0.8, L)] },
  { id: 'gezi', cat: 'okul', name: 'Gezi kartı', border: 'bars', rows: [T('Elif Yılmaz', 1.4, bold), T('Okul Adı', 0.9), T('Öğretmen: 05__ ___ __ __', 0.8)] },
  { id: 'uyku-seti', cat: 'okul', name: 'Kreş uyku seti', border: 'pearl', rows: [T('Elif Yılmaz', 1.3, { bold: true, font: 'baloo-2' }), T('Uyku seti', 0.9)] },
  { id: 'yildizli-odev', cat: 'okul', name: 'Yıldızlı ödev', border: 'stars', rows: [T('YILDIZLI ÖDEV', 1.3, { bold: true, font: 'baloo-2', lines: 2 })] },
  { id: 'supersin', cat: 'okul', name: 'Süpersin', border: 'scallop', rows: [I('f:thumbs-up', 1.8), T('Süpersin!', 1.4, { bold: true, font: 'baloo-2' })] },
  { id: 'haftanin-yildizi', cat: 'okul', name: 'Haftanın yıldızı', border: 'stars', rows: [T('Haftanın Yıldızı', 1.2, { bold: true, font: 'baloo-2', lines: 2 }), T('Elif Yılmaz', 1)] },
  { id: 'okuma-takibi', cat: 'okul', name: 'Okuma takibi', border: 'line', rows: [T('Bugün ...... sayfa okudum', 0.95), T('Veli imzası: ..........', 0.85)] },
  { id: 'odev-eksik', cat: 'okul', name: 'Ödev eksik', border: 'dashed', rows: [T('Ödev eksik', 1.3, bold), T('Veli imzası: ..........', 0.85)] },
  { id: 'odev-teslim', cat: 'okul', name: 'Teslim kutusu', border: 'bracket', pad: [0.06, 0, 0.06, 0], rows: [T('ÖDEV TESLİM', 1.3, { bold: true, lines: 2 })] },
  { id: 'okuma-kosesi', cat: 'okul', name: 'Okuma köşesi', border: 'wave', rows: [I('f:books', 1.6), T('Okuma Köşesi', 1.2, { bold: true, font: 'baloo-2' })] },
  { id: 'odunc-kitap', cat: 'okul', name: 'Ödünç kitap', border: 'coupon', rows: [T('Ödünç verildi', 1.1, bold), P('Kime:', '..........', 0.85), P('Tarih:', '{tarih}', 0.85)] },
  { id: 'sinav-zarfi', cat: 'okul', name: 'Sınav evrakı zarfı', border: 'line', rows: [T('10-A Matematik', 1.1, bold), T('1. Yazılı', 0.9), P('Kâğıt sayısı:', '....', 0.85)] },
  { id: 'grup', cat: 'okul', name: 'Grup, istasyon', border: 'double', rows: [T('1. GRUP', 1.8, { bold: true, font: 'oswald' })] },
  { id: 'bebek-uyuyor', cat: 'okul', name: 'Bebek uyuyor', border: 'pearl', rows: [T('Bebek uyuyor', 1.3, { bold: true, font: 'baloo-2' }), T('Lütfen zile basmayınız', 0.85, { lines: 2 })] },
  { id: 'opmeyin', cat: 'okul', name: 'Bebeği öpmeyiniz', border: 'hearts', rows: [T('Lütfen bebeği öpmeyiniz', 1.1, { bold: true, font: 'baloo-2', lines: 2 })] },

  // ---- Ofis ----
  { id: 'dosya', cat: 'ofis', name: 'Dosya, klasör', border: 'side', pad: [0.08, 0, 0, 0], rows: [T('FATURALAR', 1.6, bold), T('{yil}', 1.2)] },
  { id: 'arsiv', cat: 'ofis', name: 'Arşiv kutusu', border: 'thick', rows: [T('ARŞİV', 0.9, bold), T('Muhasebe {yil}', 1.3, bold), P('Kutu:', '4 / 10', 0.9)] },
  { id: 'demirbas', cat: 'ofis', name: 'Demirbaş (barkodlu)', border: 'line', rows: [T('DEMİRBAŞ', 1, bold), B('000123', 2.2)] },
  { id: 'envanter', cat: 'ofis', name: 'Envanter (QR)', border: 'line', side: Q('ENV-000123'), right: true, rows: [T('ENV-000123', 1.1, { ...bold, ...L }), T('Yazıcı', 0.9, L), T('Kat 2', 0.9, L)] },
  { id: 'cihaz', cat: 'ofis', name: 'Cihaz sahibi', border: 'side', pad: [0.08, 0, 0, 0], rows: [T('Laptop', 1.3, bold), T('Ad Soyad', 0.9), T('Dahili: 123', 0.9)] },
  { id: 'raf', cat: 'ofis', name: 'Raf, depo adresi', border: 'bracket', pad: [0.06, 0, 0.06, 0], rows: [T('A-12', 2.2, { bold: true, font: 'oswald' }), T('Raf 3', 0.9)] },
  { id: 'ziyaretci', cat: 'ofis', name: 'Ziyaretçi kartı', border: 'bars', rows: [T('ZİYARETÇİ', 0.9, bold), T('Ad Soyad', 1.7, bold), T('Firma', 0.9)] },
  { id: 'yaka', cat: 'ofis', name: 'Yaka kartı', border: 'bars', rows: [T('Ad Soyad', 1.7, bold), T('Unvan', 0.9), T('Şirket Adı', 0.9)] },
  { id: 'toplanti', cat: 'ofis', name: 'Toplantı odası', border: 'bars', rows: [T('TOPLANTI ODASI', 1.2, { bold: true, lines: 2 }), T('2. Kat', 1)] },
  { id: 'evrak', cat: 'ofis', name: 'Gelen evrak', border: 'line', rows: [T('Gelen Evrak', 1.2, bold), P('Tarih:', '{tarih}', 0.9), P('Sayı:', '..........', 0.9)] },
  { id: 'gizli', cat: 'ofis', name: 'Gizli', border: 'double', rows: [T('GİZLİ', 2, { bold: true, font: 'oswald' })] },
  { id: 'taslak', cat: 'ofis', name: 'Taslak', border: 'dashed', rows: [T('TASLAK', 2, { bold: true, font: 'oswald' })] },
  { id: 'acil-evrak', cat: 'ofis', name: 'Acil', border: 'zigzag', rows: [T('ACİL', 2.2, { bold: true, font: 'oswald' })] },
  { id: 'onay', cat: 'ofis', name: 'Onaylandı', border: 'oval', rows: [T('ONAYLANDI', 1.4, bold), T('{tarih}', 0.9)] },
  { id: 'kontrol-edildi', cat: 'ofis', name: 'Kontrol edildi', border: 'round', side: I('m:check-decagram'), rows: [T('KONTROL EDİLDİ', 1.1, { ...bold, ...L, lines: 2 }), T('{tarih}', 0.9, L)] },
  { id: 'kalibrasyon', cat: 'ofis', name: 'Kalibrasyon', border: 'line', rows: [T('KALİBRASYON', 1, bold), P('Tarih:', '{tarih}', 0.9), P('Geçerlilik:', '..........', 0.9)] },

  { id: 'klasor-sirti', cat: 'ofis', name: 'Klasör sırtı', border: 'thick', rows: [T('{yil}', 1.1, bold), T('Gelen Evrak', 1.2, { bold: true, lines: 2 }), T('01', 1)] },
  { id: 'masa-isimligi', cat: 'ofis', name: 'Masa isimliği', border: 'bars', rows: [T('Ad Soyad', 1.6, bold), T('Muhasebe • Dahili 1234', 0.85)] },
  { id: 'cekmece-ofis', cat: 'ofis', name: 'Çekmece içeriği', border: 'bracket', pad: [0.06, 0, 0.06, 0], rows: [T('Kırtasiye', 1.4, bold), T('Zarflar • A4 kâğıt', 0.85)] },
  { id: 'zarf-adres', cat: 'ofis', name: 'Zarf adresi', rows: [T('Sayın Ad Soyad', 1.2, { ...bold, ...L }), T('Mahalle, Sokak, No', 0.9, L), T('İlçe / İl', 0.9, L)] },
  { id: 'kisisel-ofis', cat: 'ofis', name: 'Kişisel eşya', border: 'round', rows: [T('Ad Soyad\'a aittir', 1.1, { bold: true, lines: 2 }), T('Lütfen almayınız', 0.9)] },
  { id: 'ortak-dolap', cat: 'ofis', name: 'Ortak buzdolabı', border: 'coupon', rows: [T('Ad Soyad', 1.3, bold), T('{tarih}', 0.9)] },
  { id: 'kopya', cat: 'ofis', name: 'Kopya', border: 'dashed', rows: [T('KOPYA', 2, { bold: true, font: 'oswald' })] },
  { id: 'iptal', cat: 'ofis', name: 'İptal', border: 'zigzag', rows: [T('İPTAL', 2, { bold: true, font: 'oswald' })] },
  { id: 'incelendi', cat: 'ofis', name: 'İncelendi', border: 'oval', rows: [T('İNCELENDİ', 1.4, bold), T('{tarih}', 0.9)] },

  // ---- Fiyat ve mağaza ----
  { id: 'fiyat', cat: 'satis', name: 'Fiyat etiketi (askılı)', border: 'tag', pad: [0.24, 0, 0.02, 0], rows: [T('Ürün adı', 0.9), T('₺149,90', 1.9, bold)] },
  { id: 'fiyat-sade', cat: 'satis', name: 'Fiyat etiketi (sade)', border: 'round', rows: [T('Ürün adı', 1), T('₺99,90', 2, { bold: true, font: 'oswald' })] },
  { id: 'fiyat-eski', cat: 'satis', name: 'Eski ve yeni fiyat', border: 'coupon', rows: [T('Ürün adı', 0.9), P('Eski:', '₺199,90', 0.9), P('Yeni:', '₺149,90', 1.3, bold)] },
  { id: 'indirim', cat: 'satis', name: 'İndirim', border: 'zigzag', rows: [T('%20', 2.4, { bold: true, font: 'oswald' }), T('İNDİRİM', 1.1, bold)] },
  { id: 'kampanya', cat: 'satis', name: 'Kampanya', border: 'zigzag', rows: [T('2 AL', 1.6, { bold: true, font: 'oswald' }), T('1 ÖDE', 1.6, { bold: true, font: 'oswald' })] },
  { id: 'yeni', cat: 'satis', name: 'Yeni ürün flaması', border: 'banner', pad: [0.13, 0, 0.13, 0], rows: [T('YENİ ÜRÜN', 1.5, bold)] },
  { id: 'barkod', cat: 'satis', name: 'Ürün barkodu', rows: [T('Ürün adı', 1, bold), B('12345678', 2.2), T('₺49,90', 1.2, bold)] },
  { id: 'stok', cat: 'satis', name: 'Stok kodu', rows: [T('Ürün adı', 1, bold), P('Stok kodu:', 'TS-0042', 0.9), B('TS0042', 1.8)] },
  { id: 'beden', cat: 'satis', name: 'Beden etiketi', border: 'round', rows: [T('BEDEN', 0.8), T('M', 2.6, { bold: true, font: 'oswald' }), T('%100 pamuk', 0.8)] },
  { id: 'beden-fiyat', cat: 'satis', name: 'Giyim etiketi', border: 'tag', pad: [0.24, 0, 0.02, 0], rows: [P('Beden:', 'M', 0.9), P('Renk:', 'Siyah', 0.9), T('₺349,90', 1.5, bold)] },
  { id: 'yikama', cat: 'satis', name: 'Yıkama talimatı', border: 'line', rows: [IS(['m:washing-machine', 'm:hand-wash', 'm:iron', 'm:tumble-dryer'], 1.6), T('%100 pamuk', 0.9), T('30°C\'de yıkayın', 0.8)] },
  { id: 'taki', cat: 'satis', name: 'Takı etiketi', border: 'plaque', rows: [T('925 AYAR', 1.2, bold), T('Gümüş kolye', 0.9), T('₺750', 1.3, bold)] },
  { id: 'altin', cat: 'satis', name: 'Altın etiketi', border: 'plaque', rows: [P('Ayar:', '14 K', 1), P('Gram:', '2,40', 1), T('₺4.250', 1.4, bold)] },
  { id: 'satildi', cat: 'satis', name: 'Satıldı', border: 'thick', rows: [T('SATILDI', 2, { bold: true, font: 'oswald' })] },
  { id: 'rezerve', cat: 'satis', name: 'Rezerve', border: 'dashed', rows: [T('REZERVE', 1.6, bold), T('Ad Soyad', 0.9)] },
  { id: 'numune', cat: 'satis', name: 'Numune', border: 'oval', rows: [T('NUMUNE', 1.4, bold), T('Satılık değildir', 0.8)] },
  { id: 'takip', cat: 'satis', name: 'Bizi takip edin (QR)', border: 'round', side: Q('https://example.com'), rows: [T('Bizi takip edin', 1.1, { ...bold, ...L }), T('@hesabiniz', 1, L)] },
  { id: 'yorum', cat: 'satis', name: 'Yorum bırakın (QR)', border: 'hearts', side: Q('https://example.com'), right: true, rows: [T('Memnun kaldınız mı?', 1, { ...bold, ...L, lines: 2 }), T('Yorum bırakın', 0.9, L)] },
  { id: 'menu', cat: 'satis', name: 'Menü (QR)', border: 'round', rows: [Q('https://example.com', 3.2), T('MENÜ', 1.2, bold)] },
  { id: 'web', cat: 'satis', name: 'Web sitesi', side: I('m:web'), rows: [T('magazaadi.com', 1.1, { ...bold, ...L }), T('@magazaadi', 0.9, L)] },
  { id: 'garanti', cat: 'satis', name: 'Garanti', border: 'line', rows: [T('GARANTİ', 1.1, bold), P('Satış:', '{tarih}', 0.9), P('Süre:', '2 yıl', 0.9)] },
  { id: 'servis', cat: 'satis', name: 'Servis fişi', border: 'coupon', rows: [T('SERVİS', 1, bold), P('Fiş No:', '0001', 0.9), P('Tarih:', '{tarih}', 0.9)] },

  { id: 'birim-fiyat', cat: 'satis', name: 'Fiyat ve birim fiyat', border: 'line', rows: [T('Çilek Reçeli 370 g', 1, bold), T('₺120,00', 1.6, bold), P('Birim fiyat:', '₺324,32/kg', 0.75), P('Üretim yeri:', 'Türkiye', 0.75)] },
  { id: 'pazar', cat: 'satis', name: 'Pazar tezgâhı (kilo fiyatı)', border: 'thick', rows: [T('Köy Domatesi', 1.2, { bold: true, lines: 2 }), T('₺45 / kg', 1.8, { bold: true, font: 'oswald' })] },
  { id: 'son-urun', cat: 'satis', name: 'Son ürün', border: 'zigzag', rows: [T('SON ÜRÜN', 1.5, { bold: true, font: 'oswald' }), T('Son 1 adet', 0.9)] },
  { id: 'defolu', cat: 'satis', name: 'Defolu ürün', border: 'dashed', rows: [T('DEFOLU ÜRÜN', 1.1, bold), T('Kusur: küçük leke', 0.85), T('₺99,90', 1.4, bold)] },
  { id: 'ikinci-el', cat: 'satis', name: 'İkinci el', border: 'coupon', rows: [T('İKİNCİ EL', 1.1, bold), P('Durum:', 'Çok iyi', 0.9), P('Beden:', 'S', 0.9), T('₺250', 1.3, bold)] },
  { id: 'kumas', cat: 'satis', name: 'Kumaş içeriği', border: 'line', rows: [T('%95 Pamuk', 1), T('%5 Elastan', 1), T('Üretim yeri: Türkiye', 0.8)] },
  { id: 'el-orgusu', cat: 'satis', name: 'El örgüsü', border: 'scallop', rows: [I('f:yarn', 1.4), T('El Örgüsü', 1.3, { font: 'pacifico' }), T('%100 yün • Elde yıkayın', 0.75)] },
  { id: 'taki-bakim', cat: 'satis', name: 'Takı bakım notu', border: 'oval', rows: [T('Su, parfüm ve kremden uzak tutun', 0.9, { lines: 3 })] },
  { id: 'stand', cat: 'satis', name: 'Stand ürün kartı', border: 'deco', rows: [T('Seramik Kupa', 1.3, { bold: true, font: 'playfair-display' }), T('El yapımı • tek parça', 0.8), T('₺350', 1.4, bold)] },
  { id: 'indirim-kodu', cat: 'satis', name: 'İndirim kodu', border: 'coupon', rows: [T('%10 İNDİRİM', 1.3, bold), T('Bir sonraki siparişinizde', 0.75), P('Kod:', 'TESEKKUR10', 0.9, bold)] },
  { id: 'telefon-siparis', cat: 'satis', name: 'Telefonla sipariş', side: I('m:phone'), rows: [T('Sipariş için', 1, L), T('05__ ___ __ __', 1.2, { ...bold, ...L })] },
  { id: 'konum', cat: 'satis', name: 'Yol tarifi (QR)', border: 'round', side: Q('https://example.com'), right: true, rows: [T('Mağazamıza bekleriz', 1, { ...bold, ...L, lines: 2 }), T('Yol tarifi için okutun', 0.75, { ...L, lines: 2 })] },
  { id: 'raf-urun', cat: 'satis', name: 'Raf etiketi (barkodlu)', rows: [P('Raf:', 'A-03-2', 0.9, bold), T('Lavanta Sabunu 100 g', 0.85), B('SBNLAV100', 1.8)] },
  { id: 'tester', cat: 'satis', name: 'Tester', border: 'oval', rows: [T('TESTER', 1.5, bold), T('Lütfen deneyin', 0.9)] },

  // ---- Ürün ve gıda ----
  { id: 'elyapimi', cat: 'urun', name: 'El yapımı', border: 'oval', rows: [I('m:heart', 1.1), T('El yapımı', 1.5, { font: 'pacifico' }), T('sevgiyle', 0.8)] },
  { id: 'dogal', cat: 'urun', name: 'Doğal ürün', border: 'deco', rows: [I('m:leaf', 1.4), T('%100 Doğal', 1.3, { bold: true, font: 'playfair-display' }), T('Katkısız', 0.8)] },
  { id: 'gida', cat: 'urun', name: 'Gıda etiketi (tarihli)', border: 'line', rows: [T('Çilek Reçeli', 1.3, bold), P('Net:', '380 g', 0.85), P('Üretim:', '{tarih}', 0.85), P('TETT:', '..........', 0.85)] },
  { id: 'icindekiler', cat: 'urun', name: 'İçindekiler', border: 'line', rows: [T('İçindekiler', 1.1, { ...bold, ...L }), T('Un, şeker, tereyağı,', 0.85, L), T('yumurta, vanilya', 0.85, L), T('Net: 250 g', 0.9, { ...bold, ...L })] },
  { id: 'uretici', cat: 'urun', name: 'Üretici bilgisi', rows: [T('Üretici: Ad Soyad', 0.9, L), T('Mahalle, İlçe / İl', 0.9, L), P('Parti No:', '001', 0.9)] },
  { id: 'alerjen-liste', cat: 'urun', name: 'Alerjen listesi', border: 'thick', rows: [T('ALERJEN UYARISI', 1, bold), T('Süt, yumurta, fındık içerir', 0.9, { lines: 2 })] },
  { id: 'glutensiz', cat: 'urun', name: 'Glütensiz', border: 'oval', rows: [I('m:barley-off', 1.6), T('GLÜTENSİZ', 1.2, bold)] },
  { id: 'vegan', cat: 'urun', name: 'Vegan', border: 'round', rows: [I('m:leaf', 1.6), T('VEGAN', 1.3, bold)] },
  { id: 'saklama', cat: 'urun', name: 'Saklama koşulu', border: 'dashed', rows: [T('Serin ve kuru yerde saklayınız', 1, { lines: 2 })] },
  { id: 'sabun', cat: 'urun', name: 'Sabun', border: 'oval', rows: [T('Lavanta Sabunu', 1.2, { bold: true, font: 'playfair-display', lines: 2 }), T('El yapımı • 100 g', 0.8)] },
  { id: 'mum', cat: 'urun', name: 'Mum', border: 'plaque', rows: [I('f:candle', 1.6), T('Soya Mumu', 1.2, { font: 'pacifico' }), T('Vanilya • 200 g', 0.8)] },
  { id: 'kozmetik', cat: 'urun', name: 'Kozmetik', border: 'line', rows: [T('El Kremi', 1.3, bold), P('Net:', '50 ml', 0.85), P('Açıldıktan sonra:', '12 ay', 0.85)] },
  { id: 'kurabiye', cat: 'urun', name: 'Kurabiye, pasta', border: 'scallop', rows: [I('f:cookie', 1.6), T('Tereyağlı Kurabiye', 1.1, { bold: true, font: 'baloo-2', lines: 2 })] },
  { id: 'pastane', cat: 'urun', name: 'Pasta kutusu', border: 'hearts', rows: [T('Afiyet olsun!', 1.5, { font: 'pacifico' }), T('@pastaneadi', 0.9)] },
  { id: 'kavurma', cat: 'urun', name: 'Kahve paketi', border: 'bars', rows: [T('ETİYOPYA', 1.4, { bold: true, font: 'oswald' }), P('Kavurma:', '{tarih}', 0.85), P('Öğütüm:', 'Filtre', 0.85)] },
  { id: 'yumurta', cat: 'urun', name: 'Köy ürünü', border: 'scallop', rows: [T('Köy Yumurtası', 1.3, { bold: true, font: 'caveat' }), P('Toplama:', '{tarih}', 0.8)] },

  { id: 'bal-urun', cat: 'urun', name: 'Bal (üretici bilgili)', border: 'line', rows: [T('Süzme Çiçek Balı', 1.2, { bold: true, lines: 2 }), P('Net:', '850 g', 0.85), P('Üretim yeri:', 'Kırklareli', 0.85), P('Parti No:', 'B-07', 0.85)] },
  { id: 'besin', cat: 'urun', name: 'Beslenme bildirimi', border: 'line', rows: [T('100 g için', 0.9, { ...bold, ...L }), P('Enerji:', '.... kcal', 0.8), P('Yağ:', '.... g', 0.8), P('Karbonhidrat:', '.... g', 0.8), P('Protein:', '.... g', 0.8)] },
  { id: 'hazir-urun', cat: 'urun', name: 'Al-götür ürün', border: 'line', rows: [T('Tavuklu Sandviç', 1.2, bold), P('Hazırlama:', '{tarih}', 0.8), P('Son tüketim:', '..........', 0.8), T('Alerjen: gluten, süt', 0.75)] },
  { id: 'pasta-siparisi', cat: 'urun', name: 'Pasta siparişi', border: 'line', rows: [P('Sipariş:', 'Ayşe H.', 0.95, bold), P('Teslim:', '21.12 • 15:00', 0.85), T('Çikolatalı, 10 kişilik', 0.85), T('Buzdolabında saklayın', 0.75)] },
  { id: 'bardak', cat: 'urun', name: 'Bardak siparişi (kafe)', border: 'round', rows: [T('Sipariş 47', 1.1, bold), T('Latte • yulaf sütü', 0.9), T('Elif', 1.1, bold)] },
  { id: 'laktozsuz', cat: 'urun', name: 'Laktozsuz', border: 'oval', rows: [T('LAKTOZSUZ', 1.3, bold)] },
  { id: 'sekersiz', cat: 'urun', name: 'Şekersiz', border: 'round', rows: [T('ŞEKERSİZ', 1.3, bold)] },
  { id: 'oda-kokusu', cat: 'urun', name: 'Oda kokusu', border: 'plaque', rows: [T('Oda Kokusu', 1.3, { font: 'pacifico' }), T('Yasemin • 100 ml', 0.85)] },
  { id: 'mum-uyari', cat: 'urun', name: 'Mum uyarısı', border: 'round', side: I('m:fire'), rows: [T('UYARI', 1.1, { ...bold, ...L }), T('Yanan mumu gözetimsiz bırakmayın', 0.75, { ...L, lines: 3 })] },
  { id: 'kullanim', cat: 'urun', name: 'Kullanım talimatı', border: 'line', rows: [T('Kullanım', 1, { ...bold, ...L }), T('Nemli cilde uygulayın, durulayın', 0.8, { ...L, lines: 2 })] },
  { id: 'paket-muhur', cat: 'urun', name: 'Paket mühürü', border: 'thick', rows: [T('GÜVENLİ PAKET', 1.1, { bold: true, lines: 2 }), T('Mühür açıksa teslim almayın', 0.75, { lines: 2 })] },

  // ---- Kargo ve paket ----
  { id: 'adres', cat: 'kargo', name: 'Alıcı adresi', rows: [T('ALICI', 0.8, { ...bold, ...L }), T('Ad Soyad', 1.3, { ...bold, ...L }), T('Mahalle, Sokak No: 1', 0.9, L), T('İlçe / İl', 0.9, L), T('Tel: 05__ ___ __ __', 0.9, L)] },
  { id: 'gonderen-alici', cat: 'kargo', name: 'Gönderen ve alıcı', rows: [T('GÖNDEREN', 0.75, { ...bold, ...L }), T('Mağaza Adı • İl', 0.9, L), T('ALICI', 0.75, { ...bold, ...L }), T('Ad Soyad', 1.2, { ...bold, ...L }), T('Adres satırı, İlçe / İl', 0.9, L)] },
  { id: 'gonderen', cat: 'kargo', name: 'Gönderen', border: 'coupon', rows: [T('Gönderen', 0.8), T('Mağaza Adı', 1.4, bold), T('magazaadi.com', 0.9)] },
  { id: 'siparis', cat: 'kargo', name: 'Sipariş numarası', rows: [T('Sipariş No', 0.9), T('#10245', 1.5, bold), B('10245', 1.8)] },
  { id: 'kirilir', cat: 'kargo', name: 'Kırılır', border: 'thick', side: I('m:glass-fragile'), rows: [T('KIRILIR', 1.7, { ...bold, ...L }), T('Dikkatli taşıyın', 0.9, L)] },
  { id: 'yukari', cat: 'kargo', name: 'Bu taraf yukarı', border: 'line', rows: [I('m:arrow-up-bold-box', 2), T('BU TARAF YUKARI', 1, bold)] },
  { id: 'islatmayin', cat: 'kargo', name: 'Islatmayın', border: 'line', side: I('f:umbrella'), rows: [T('ISLATMAYIN', 1.3, { ...bold, ...L }), T('Kuru tutun', 0.9, L)] },
  { id: 'agir', cat: 'kargo', name: 'Ağır koli', border: 'thick', side: I('m:weight-kilogram'), rows: [T('AĞIR', 1.8, { ...bold, ...L }), T('2 kişi taşıyın', 0.9, L)] },
  { id: 'bicak', cat: 'kargo', name: 'Bıçakla açmayın', border: 'zigzag', rows: [T('DİKKAT', 1.2, bold), T('Bıçakla açmayın', 1)] },
  { id: 'koli-no', cat: 'kargo', name: 'Koli numarası', border: 'bracket', pad: [0.06, 0, 0.06, 0], rows: [T('KOLİ', 0.9), T('1 / 5', 2, { bold: true, font: 'oswald' })] },
  { id: 'kapida', cat: 'kargo', name: 'Kapıda ödeme', border: 'thick', rows: [T('KAPIDA ÖDEME', 1.2, { bold: true, lines: 2 }), T('₺349,90', 1.4, bold)] },
  { id: 'iade', cat: 'kargo', name: 'İade bilgisi', border: 'coupon', rows: [T('İADE', 1.3, bold), T('14 gün içinde', 0.9), T('magazaadi.com/iade', 0.8)] },
  { id: 'kargo-takip', cat: 'kargo', name: 'Kargo takip (QR)', border: 'line', side: Q('https://example.com'), right: true, rows: [T('Kargo takip', 1.1, { ...bold, ...L }), T('Kodu okutun', 0.9, L)] },
  { id: 'hediye-paketi', cat: 'kargo', name: 'Hediye paketi', border: 'pearl', rows: [I('f:wrapped-gift', 1.8), T('Hediye paketidir', 1.1, bold)] },
  { id: 'ozenle', cat: 'kargo', name: 'Özenle paketlendi', border: 'hearts', rows: [T('Özenle paketlendi', 1.3, { font: 'pacifico', lines: 2 })] },

  { id: 'katlamayin', cat: 'kargo', name: 'Katlamayın', border: 'line', rows: [T('KATLAMAYIN', 1.5, bold), T('Islatmayın', 0.9)] },
  { id: 'soguk-zincir', cat: 'kargo', name: 'Soğuk zincir', border: 'thick', side: I('m:snowflake'), rows: [T('SOĞUK ZİNCİR', 1.1, { ...bold, ...L, lines: 2 }), T('Buzdolabına koyun', 0.8, L)] },
  { id: 'koli-icerik', cat: 'kargo', name: 'Koli içeriği', border: 'line', rows: [T('Koli içeriği', 0.9, bold), T('12 × Lavanta Sabunu', 1, { lines: 2 }), P('Koli:', '1 / 4', 0.9)] },
  { id: 'kisiye-ozel', cat: 'kargo', name: 'Kişiye özel hazırlandı', border: 'hearts', rows: [T('Elif Hanım için', 1.3, { font: 'pacifico' }), T('hazırlandı', 1, { font: 'pacifico' })] },
  { id: 'geri-donusum', cat: 'kargo', name: 'Geri dönüştürülebilir ambalaj', border: 'round', side: I('m:recycle'), rows: [T('Bu ambalaj geri dönüştürülebilir', 0.9, { ...L, lines: 3 })] },

  // ---- Sağlık ----
  { id: 'ilac', cat: 'saglik', name: 'İlaç saati', border: 'round', side: I('m:pill'), rows: [T('Sabah • Akşam', 1.2, { ...bold, ...L }), T('Tok karnına', 0.9, L), T('1 tablet', 0.9, L)] },
  { id: 'ilac-gun', cat: 'saglik', name: 'İlaç kutusu günü', border: 'line', rows: [T('PAZARTESİ', 1.3, { bold: true, font: 'oswald' }), T('Sabah • Öğle • Akşam', 0.9)] },
  { id: 'ac-karna', cat: 'saglik', name: 'Aç karnına', border: 'round', side: I('m:silverware-fork-knife'), rows: [T('AÇ KARNINA', 1.2, { ...bold, ...L }), T('Yemekten 30 dk önce', 0.8, L)] },
  { id: 'surup', cat: 'saglik', name: 'Şurup dozu', side: I('m:bottle-tonic-plus'), rows: [T('Öksürük şurubu', 1.1, { ...bold, ...L }), T('Günde 3 × 5 ml', 0.9, L)] },
  { id: 'ilac-skt', cat: 'saglik', name: 'İlaç açılış tarihi', border: 'dashed', rows: [T('Açılış: {tarih}', 1), T('Son kullanma:', 1, bold), T('..........', 1)] },
  { id: 'soguk', cat: 'saglik', name: 'Buzdolabında saklayın', border: 'round', side: I('m:snowflake'), rows: [T('BUZDOLABINDA', 1.1, { ...bold, ...L }), T('saklayın', 1, L)] },
  { id: 'ilkyardim', cat: 'saglik', name: 'İlk yardım', border: 'thick', rows: [I('m:medical-bag', 2), T('İLK YARDIM', 1.2, bold)] },
  { id: 'cocuk', cat: 'saglik', name: 'Çocuklardan uzak tutun', border: 'double', side: I('m:alert'), rows: [T('ÇOCUKLARDAN', 1, { ...bold, ...L }), T('UZAK TUTUN', 1, { ...bold, ...L })] },
  { id: 'acil', cat: 'saglik', name: 'Acil durum kişisi', border: 'bars', rows: [T('ACİL DURUMDA', 0.9), T('Ad Soyad', 1.3, bold), T('Tel: 05__ ___ __ __', 1)] },
  { id: 'kan', cat: 'saglik', name: 'Kan grubu', border: 'thick', side: I('f:drop-of-blood'), rows: [T('A Rh+', 1.8, { ...bold, ...L }), T('Ad Soyad', 0.9, L)] },
  { id: 'alerji', cat: 'saglik', name: 'Alerji kartı', border: 'double', rows: [T('ALERJİ', 1.1, bold), T('Penisilin', 1.4, bold), T('Ad Soyad', 0.8)] },
  { id: 'hasta', cat: 'saglik', name: 'Hasta bilgisi', border: 'line', rows: [T('Ad Soyad', 1.3, bold), P('Doğum:', '__.__.____', 0.9), P('Dr.:', '..........', 0.9)] },

  { id: 'ilac-saatleri', cat: 'saglik', name: 'İlaç saatleri (işaretlemeli)', border: 'line', rows: [T('Ad Soyad', 1, bold), P('Sabah', '[   ]', 0.9), P('Öğle', '[   ]', 0.9), P('Akşam', '[   ]', 0.9)] },
  { id: 'ilac-kimin', cat: 'saglik', name: 'İlaç kimin', border: 'line', rows: [T('Ad Soyad', 1.2, bold), T('İlaç adı', 0.95), T('Günde .... kez .... adet', 0.85)] },
  { id: 'tok-karna', cat: 'saglik', name: 'Tok karnına', border: 'round', side: I('m:silverware-fork-knife'), rows: [T('TOK KARNINA', 1.2, { ...bold, ...L, lines: 2 })] },
  { id: 'ilac-turu', cat: 'saglik', name: 'İlaç kutusu (türe göre)', border: 'round', side: I('m:medical-bag'), rows: [T('Ağrı Kesiciler', 1.2, { ...bold, ...L, lines: 2 })] },
  { id: 'randevu', cat: 'saglik', name: 'Randevu kartı', border: 'coupon', rows: [T('RANDEVU', 1, bold), P('Tarih:', '__.__.____', 0.9), P('Saat:', '__ : __', 0.9)] },
  { id: 'saglik-karti', cat: 'saglik', name: 'Sağlık durumu kartı', border: 'double', rows: [T('Ad Soyad', 1.2, bold), P('Sağlık durumu:', '..........', 0.85), P('Acil:', '05__ ___ __ __', 0.85)] },

  // ---- Özel gün ----
  { id: 'dogumgunu', cat: 'ozel', name: 'Doğum günü', border: 'scallop', rows: [I('f:birthday-cake', 2), T('İyi ki doğdun!', 1.2, { bold: true, font: 'baloo-2' })] },
  { id: 'parti', cat: 'ozel', name: 'Parti', border: 'zigzag', rows: [I('f:party-popper', 1.6), T('Parti zamanı!', 1.3, { bold: true, font: 'baloo-2' })] },
  { id: 'nikah', cat: 'ozel', name: 'Nikâh hatırası', border: 'hearts', rows: [T('Elif & Mert', 1.7, { font: 'pacifico' }), T('{tarih}', 0.9)] },
  { id: 'nikah-seker', cat: 'ozel', name: 'Nikâh şekeri', border: 'deco', rows: [T('Elif & Mert', 1.5, { font: 'pacifico' }), T('{tarih}', 0.8), T('Mutluluğumuzu paylaştığınız için teşekkür ederiz', 0.7, { lines: 2 })] },
  { id: 'nisan', cat: 'ozel', name: 'Nişan hatırası', border: 'hearts', rows: [I('f:ring', 1.4), T('Nişan Hatırası', 1.2, { bold: true, font: 'caveat' }), T('Elif & Mert', 1)] },
  { id: 'kina', cat: 'ozel', name: 'Kına gecesi', border: 'scallop', rows: [T('Kına Gecesi', 1.5, { font: 'pacifico' }), T('Elif', 1), T('{tarih}', 0.8)] },
  { id: 'bebek', cat: 'ozel', name: 'Hoş geldin bebek', border: 'pearl', rows: [I('f:baby-bottle', 1.5), T('Hoş geldin bebek', 1.2, { bold: true, font: 'baloo-2' }), T('Elif • {tarih}', 0.8)] },
  { id: 'mevlid', cat: 'ozel', name: 'Mevlid hatırası', border: 'deco', rows: [T('Mevlid Hatırası', 1.3, { bold: true, font: 'playfair-display' }), T('Elif Bebek', 1), T('{tarih}', 0.8)] },
  { id: 'sunnet', cat: 'ozel', name: 'Sünnet hatırası', border: 'stars', rows: [T('Sünnet Hatırası', 1.3, { bold: true, font: 'baloo-2' }), T('Mert', 1.2, bold), T('{tarih}', 0.8)] },
  { id: 'mezuniyet', cat: 'ozel', name: 'Mezuniyet', border: 'bars', rows: [I('f:graduation-cap', 1.6), T('Mezuniyet {yil}', 1.2, bold), T('Tebrikler!', 0.9)] },
  { id: 'ogretmen', cat: 'ozel', name: 'Öğretmenler Günü', border: 'hearts', rows: [T('Öğretmenler Günü', 1.2, { bold: true, font: 'caveat' }), T('kutlu olsun', 1.1, { font: 'caveat' }), T('Sevgilerle, Elif', 0.8)] },
  { id: 'anneler', cat: 'ozel', name: 'Anneler Günü', border: 'hearts', rows: [T('Canım Annem', 1.5, { font: 'pacifico' }), T('Seni çok seviyorum', 0.9)] },
  { id: 'babalar', cat: 'ozel', name: 'Babalar Günü', border: 'stars', rows: [T('Canım Babam', 1.5, { font: 'pacifico' }), T('İyi ki varsın', 0.9)] },
  { id: 'sevgili', cat: 'ozel', name: 'Sevgililer Günü', border: 'hearts', rows: [I('f:red-heart', 1.4), T('Seni seviyorum', 1.4, { font: 'pacifico' })] },
  { id: 'yilbasi', cat: 'ozel', name: 'Yılbaşı', border: 'stars', rows: [I('f:christmas-tree', 2), T('Mutlu Yıllar!', 1.2, { font: 'pacifico' })] },
  { id: 'yeni-yil', cat: 'ozel', name: 'Yeni yıl', border: 'scallop', rows: [T('Yeni yılınız', 1.3, { font: 'pacifico' }), T('kutlu olsun!', 1.3, { font: 'pacifico' })] },
  { id: 'bayram', cat: 'ozel', name: 'Bayram', border: 'pearl', rows: [T('İyi Bayramlar', 1.6, { font: 'pacifico' }), T('Sevgilerle', 0.9)] },
  { id: 'ramazan', cat: 'ozel', name: 'Ramazan', border: 'deco', rows: [I('f:star-and-crescent', 1.6), T('Hayırlı Ramazanlar', 1.2, { bold: true, font: 'playfair-display' })] },
  { id: 'kurban', cat: 'ozel', name: 'Kurban Bayramı', border: 'pearl', rows: [T('Kurban Bayramınız', 1.1, { bold: true, font: 'playfair-display' }), T('mübarek olsun', 1.1, { font: 'playfair-display' })] },
  { id: 'kandil', cat: 'ozel', name: 'Kandil', border: 'oval', rows: [T('Hayırlı Kandiller', 1.3, { bold: true, font: 'playfair-display' })] },
  { id: 'davet', cat: 'ozel', name: 'Davetiye zarfı', border: 'deco', rows: [T('Sayın', 0.9), T('Ad Soyad', 1.4, bold), T('ve Ailesi', 0.9)] },
  { id: 'lokum', cat: 'ozel', name: 'İkramlık, lokum', border: 'plaque', rows: [T('Tatlı yiyelim', 1.2, { bold: true, font: 'caveat' }), T('tatlı konuşalım', 1.2, { bold: true, font: 'caveat' })] },
  { id: 'kolonya', cat: 'ozel', name: 'Kolonya', border: 'oval', rows: [T('Limon Kolonyası', 1.2, { bold: true, font: 'playfair-display', lines: 2 })] },
  { id: 'afiyet', cat: 'ozel', name: 'Afiyet olsun', border: 'wave', rows: [T('Afiyet olsun', 1.6, { bold: true, font: 'caveat' }), T('El emeği, göz nuru', 0.8)] },

  { id: 'dugun', cat: 'ozel', name: 'Düğün hatırası', border: 'hearts', rows: [I('f:ring', 1.3), T('Düğün Hatırası', 1.2, { bold: true, font: 'caveat' }), T('Elif & Mert • {tarih}', 0.8)] },
  { id: 'karsilama', cat: 'ozel', name: 'Düğün karşılama', border: 'deco', rows: [T('Düğünümüze', 1.1, { font: 'pacifico' }), T('Hoş Geldiniz', 1.3, { font: 'pacifico' }), T('Elif & Mert', 0.9)] },
  { id: 'masa-karti', cat: 'ozel', name: 'Masa isim kartı', border: 'bars', rows: [T('Ad Soyad', 1.5, bold), T('Masa 7', 1)] },
  { id: 'zarf-kapama', cat: 'ozel', name: 'Zarf kapama etiketi', border: 'oval', rows: [T('E & M', 1.6, { font: 'pacifico' }), T('{tarih}', 0.8)] },
  { id: 'ceyiz', cat: 'ozel', name: 'Çeyiz, bohça', border: 'pearl', rows: [T('Elif & Mert', 1.2, { font: 'pacifico' }), T('Çeyiz', 0.9), T('Nevresim takımı', 0.9)] },
  { id: 'bebek-geliyor', cat: 'ozel', name: 'Bebek karşılama', border: 'scallop', rows: [T('Elif Bebek Geliyor', 1.2, { bold: true, font: 'baloo-2', lines: 2 }), T('Hoş geldiniz', 0.9)] },
  { id: 'yas-gunu', cat: 'ozel', name: 'Doğum günü hediyeliği', border: 'stars', rows: [I('f:balloon', 1.5), T('Elif 5 Yaşında', 1.2, { bold: true, font: 'baloo-2' }), T('Geldiğin için teşekkürler', 0.75, { lines: 2 })] },
  { id: 'ramazan-bayrami', cat: 'ozel', name: 'Ramazan Bayramı', border: 'pearl', rows: [T('Ramazan Bayramınız', 1.1, { bold: true, font: 'playfair-display' }), T('mübarek olsun', 1.1, { font: 'playfair-display' })] },
  { id: 'umre', cat: 'ozel', name: 'Hac, umre hatırası', border: 'deco', rows: [T('Umre Hatırası', 1.3, { bold: true, font: 'playfair-display' }), T('Ad Soyad • {yil}', 0.9)] },
  { id: 'mutfagindan', cat: 'ozel', name: 'Mutfağından', border: 'wave', rows: [T('Afiyet olsun', 1.4, { font: 'pacifico' }), T('Ayşe\'nin mutfağından', 0.85)] },
  { id: 'ikram-icerik', cat: 'ozel', name: 'İkram içeriği', border: 'line', rows: [T('Fıstıklı Baklava', 1.2, bold), T('İçerir: fıstık, gluten', 0.85)] },

  // ---- Hediye ve teşekkür ----
  { id: 'hediye', cat: 'hediye', name: 'Hediye etiketi', border: 'deco', rows: [T('Sevgiyle', 1.6, { font: 'pacifico' }), T('Kime: ..........', 0.9), T('Kimden: ..........', 0.9)] },
  { id: 'kime', cat: 'hediye', name: 'Kime, kimden', border: 'tag', pad: [0.24, 0, 0.02, 0], rows: [P('Kime:', '..........', 1), P('Kimden:', '..........', 1)] },
  { id: 'tesekkur', cat: 'hediye', name: 'Teşekkür', border: 'hearts', rows: [T('Teşekkürler!', 1.7, { font: 'pacifico' }), T('Bizi tercih ettiğiniz için', 0.8)] },
  { id: 'tesekkur-siparis', cat: 'hediye', name: 'Sipariş teşekkürü', border: 'round', side: I('f:red-heart'), rows: [T('Teşekkürler!', 1.3, { ...bold, ...L }), T('Siparişiniz için', 0.9, L)] },
  { id: 'sizin-icin', cat: 'hediye', name: 'Sizin için hazırlandı', border: 'hearts', rows: [T('Sizin için', 1.5, { font: 'pacifico' }), T('özenle hazırlandı', 0.9)] },
  { id: 'el-emegi', cat: 'hediye', name: 'El emeği, göz nuru', border: 'scallop', rows: [T('El emeği', 1.4, { bold: true, font: 'caveat' }), T('göz nuru', 1.4, { bold: true, font: 'caveat' })] },
  { id: 'bizden', cat: 'hediye', name: 'Küçük bir hediye', border: 'deco', rows: [T('Bizden size', 1.2, { bold: true, font: 'caveat' }), T('küçük bir hediye', 1.2, { bold: true, font: 'caveat' })] },
  { id: 'tebrikler', cat: 'hediye', name: 'Tebrikler', border: 'stars', rows: [T('Tebrikler!', 1.7, { bold: true, font: 'baloo-2' })] },
  { id: 'iyi-ki', cat: 'hediye', name: 'İyi ki varsın', border: 'hearts', rows: [T('İyi ki varsın', 1.5, { font: 'pacifico' })] },
  { id: 'gecmis-olsun', cat: 'hediye', name: 'Geçmiş olsun', border: 'wave', rows: [T('Geçmiş olsun', 1.5, { font: 'pacifico' }), T('Sevgilerle', 0.9)] },
  { id: 'yeni-ev', cat: 'hediye', name: 'Yeni ev', border: 'round', rows: [I('m:home', 1.5), T('Yeni eviniz', 1.1, { bold: true, font: 'baloo-2' }), T('hayırlı olsun', 1.1, { bold: true, font: 'baloo-2' })] },
  { id: 'hos-geldiniz', cat: 'hediye', name: 'Hoş geldiniz', border: 'bars', rows: [T('HOŞ GELDİNİZ', 1.4, { bold: true, font: 'oswald' })] },
  { id: 'geldiginiz', cat: 'hediye', name: 'Geldiğiniz için teşekkürler', border: 'hearts', rows: [T('Geldiğiniz için', 1.1, { font: 'pacifico' }), T('teşekkürler', 1.3, { font: 'pacifico' }), T('Elif & Mert', 0.85)] },
];

const MIN_TEXT = 2; // mm: bundan küçük yazı termal baskıda okunmaz
const dot = (mm) => Math.round(mm * DPMM) / DPMM;
const two = (n) => String(n).padStart(2, '0');

function fill(text, now) {
  return text
    .replace('{tarih}', `${two(now.getDate())}.${two(now.getMonth() + 1)}.${now.getFullYear()}`)
    .replace('{ay}', `${two(now.getMonth() + 1)}.${now.getFullYear()}`)
    .replace('{yil}', String(now.getFullYear()));
}

let scratch = null;
function measure(W, H, elements) {
  scratch ||= document.createElement('canvas');
  return renderLabel(scratch, { width: W, height: H, elements }, null).boxes;
}

// Uzun bir cümleyi en çok "lines" satıra, satırlar olabildiğince eşit uzunlukta olacak biçimde böler.
let ruler = null;
// force: satır eklemek pek kısaltmasa bile bölünür (yazı başka türlü sığmıyorsa).
function balance(text, lines, font, isBold, force = false) {
  const words = text.split(' ');
  if (lines < 2 || words.length < 2) return text;
  ruler ||= document.createElement('canvas').getContext('2d');
  ruler.font = `${isBold ? 700 : 400} 40px ${fontOf(font).css}`;
  const width = (from, to) => ruler.measureText(words.slice(from, to).join(' ')).width;
  let best = null;
  const walk = (start, left, cuts) => {
    if (left === 1) {
      const all = [...cuts, words.length];
      let widest = 0;
      for (let i = 0, from = 0; i < all.length; from = all[i], i++) widest = Math.max(widest, width(from, all[i]));
      if (!best || widest < best.widest) best = { widest, cuts: all };
      return;
    }
    for (let cut = start + 1; cut <= words.length - (left - 1); cut++) walk(cut, left - 1, [...cuts, cut]);
  };
  for (let n = 1; n <= Math.min(lines, words.length); n++) {
    const before = best;
    best = null;
    walk(0, n, []);
    // Satır eklemek en uzun satırı belirgin biçimde kısaltmıyorsa az satırlı hâli daha okunaklıdır.
    if (!force && before && best.widest > before.widest * 0.8) { best = before; break; }
  }
  const out = [];
  for (let i = 0, from = 0; i < best.cuts.length; from = best.cuts[i], i++) out.push(words.slice(from, best.cuts[i]).join(' '));
  return out.join('\n');
}

// Şablonu W x H mm'lik etikete yerleştirir ve öge listesini döndürür (kimlikler geçicidir).
// icons: { anahtar: simge verisi }. Ölçü, yazı tipleri yüklendikten sonra alınır.
export async function buildTemplate(tpl, W, H, icons, now = new Date()) {
  let n = 0;
  const id = () => `t${n++}`;
  const els = [];
  let inner = { x0: 0, y0: 0, x1: W, y1: H };
  if (tpl.border) {
    const border = {
      id: id(), type: 'border', style: tpl.border, thickness: 0.5,
      x: 1, y: 1, w: Math.max(3, W - 2), h: Math.max(3, H - 2), rot: 0,
    };
    els.push(border);
    const band = (measure(W, H, [border]).get(border.id)?.band ?? 4) / DPMM;
    inner = { x0: 1 + band, y0: 1 + band, x1: W - 1 - band, y1: H - 1 - band };
  }
  const margin = Math.max(1, Math.min(2, Math.min(W, H) * 0.05));
  const [pl, pt, pr, pb] = tpl.pad || [0, 0, 0, 0];
  inner = {
    x0: inner.x0 + margin + pl * W, y0: inner.y0 + margin + pt * H,
    x1: inner.x1 - margin - pr * W, y1: inner.y1 - margin - pb * H,
  };
  const innerW = Math.max(4, inner.x1 - inner.x0);
  const innerH = Math.max(4, inner.y1 - inner.y0);

  // Dik etikette yan yana dizilim sığmaz: yandaki öge en üste alınır, satırlar ortalanır.
  const sideways = tpl.side && innerW >= innerH * 1.15;
  const rows = sideways || !tpl.side
    ? tpl.rows
    : [{ ...tpl.side, k: tpl.side.t === 'qr' ? 3 : 2.2 }, ...tpl.rows.map((r) => ({ ...r, align: 'center' }))];

  let col = { x0: inner.x0, x1: inner.x1 };
  const text = (row, value, size, align) => ({
    id: id(), type: 'text', x: col.x0, y: inner.y0, size: Math.max(MIN_TEXT, size / 1.2),
    bold: !!row.bold, align, font: row.font || 'inter', text: value, rot: 0,
  });
  const icon = (key, size) => {
    const data = icons[key];
    if (!data) return null;
    return {
      id: id(), type: 'icon', x: col.x0, y: inner.y0, size, frame: data.f || key.split('@')[1] || 'none',
      key: data.k, label: data.l, v: data.v, d: data.d, rot: 0,
    };
  };
  // Bir satırın ögeleri. size: satırın yüksekliği (mm), maxW: sütun genişliği (mm).
  const make = (row, size, maxW) => {
    if (row.t === 'text') {
      const value = balance(fill(row.text, now), row.lines || 1, row.font || 'inter', !!row.bold);
      return [text(row, value, size, row.align || 'center')];
    }
    if (row.t === 'pair') return [text(row, fill(row.left, now), size, 'left'), text(row, fill(row.right, now), size, 'right')];
    if (row.t === 'icon') return [icon(row.key, Math.min(size, maxW))];
    if (row.t === 'icons') {
      const s = Math.min(size, maxW / (row.keys.length * 1.25));
      return row.keys.map((key) => icon(key, s));
    }
    if (row.t === 'qr') return [{ id: id(), type: 'qr', x: col.x0, y: inner.y0, size: Math.min(size, maxW), text: row.text, rot: 0 }];
    return [{
      id: id(), type: 'barcode', x: col.x0, y: inner.y0, h: Math.max(4, size * 0.72), module: 2,
      format: 'CODE128', showText: true, text: row.text, rot: 0,
    }];
  };

  let sideEl = null;
  if (sideways) {
    const s = Math.min(innerH, innerW * (tpl.side.t === 'qr' ? 0.42 : 0.34));
    [sideEl] = make(tpl.side, s, s);
    if (sideEl) {
      els.push(sideEl);
      const room = s + Math.max(1, innerW * 0.05);
      col = tpl.right ? { x0: inner.x0, x1: inner.x1 - room } : { x0: inner.x0 + room, x1: inner.x1 };
    }
  }
  const colW = Math.max(4, col.x1 - col.x0);
  // Çok satırlı yazı, satır sayısı kadar yer tutar.
  const weight = (r) => r.k * (r.t === 'text' ? Math.max(1, r.lines || 1) : 1);
  const sum = rows.reduce((a, r) => a + weight(r), 0);
  const GAP = 0.16; // satır arası, birim cinsinden
  // Birim yükseklik: satırlar alana sığsın, ama geniş olmayan etikette devleşmesin.
  const unit = Math.min(innerH / (sum + GAP * (rows.length - 1)), colW / 3.2);
  const metas = [];
  for (const row of rows) {
    const made = make(row, row.k * unit, colW).filter(Boolean);
    if (!made.length) continue;
    els.push(...made);
    metas.push({ row, els: made });
  }
  await ensureFonts({ elements: els });

  const shrink = (el, factor) => {
    const next = Math.floor(el.size * factor * 4) / 4;
    el.size = Math.max(MIN_TEXT, Math.min(next, el.size - 0.25));
  };
  const lineHeight = (el) => Math.round(Math.max(6, Math.round(el.size * DPMM)) * 1.2);

  // Sığdırma: genişliği aşan ya da kendiliğinden alt satıra inen yazı küçültülür.
  let boxes = measure(W, H, els);
  for (let pass = 0; pass < 12; pass++) {
    let changed = false;
    for (const meta of metas) {
      const [el, other] = meta.els;
      const b = boxes.get(el.id);
      if (!b) continue;
      if (meta.row.t === 'pair') {
        const b2 = boxes.get(other.id);
        const need = b.w + b2.w + 1.5 * DPMM;
        const wrapped = b.h > lineHeight(el) + 2 || b2.h > lineHeight(other) + 2;
        if ((need > colW * DPMM + 1 || wrapped) && el.size > MIN_TEXT) {
          shrink(el, wrapped ? 0.88 : Math.max(0.6, ((colW * DPMM) / need) * 0.98));
          other.size = el.size;
          changed = true;
        }
      } else if (el.type === 'text' && el.size > MIN_TEXT) {
        const wrapped = b.h > lineHeight(el) * el.text.split('\n').length + 2;
        const over = b.w > colW * DPMM + 1;
        if (wrapped || over) {
          shrink(el, over ? Math.max(0.6, ((colW * DPMM) / b.w) * 0.98) : 0.88);
          changed = true;
        }
      } else if (el.type === 'text' && !meta.split && b.w > colW * DPMM + 1 && el.text.includes(' ')) {
        // En küçük boyda da sığmayan yazı (çok küçük etiket): iki satıra bölünür.
        el.text = balance(el.text.replace(/\n/g, ' '), el.text.split('\n').length + 1, el.font, el.bold, true);
        meta.split = true;
        changed = true;
      } else if (el.type === 'barcode' && b.w > colW * DPMM + 1 && el.module > 1) {
        el.module = 1;
        changed = true;
      }
    }
    if (!changed) break;
    boxes = measure(W, H, els);
  }

  // Aynı ağırlıkta ve biçimdeki satırlar (alt alta "Adı:", "Sınıfı:" gibi) aynı boyda kalsın:
  // biri sığmak için küçüldüyse ötekiler de ona uyar.
  const groupKey = ({ row, els: [el] }) => `${row.t}|${row.k}|${el.font}|${el.bold}`;
  const groups = new Map();
  for (const meta of metas) {
    if (meta.els[0].type !== 'text') continue;
    groups.set(groupKey(meta), Math.min(groups.get(groupKey(meta)) ?? Infinity, meta.els[0].size));
  }
  let evened = false;
  for (const meta of metas) {
    if (meta.els[0].type !== 'text') continue;
    const size = groups.get(groupKey(meta));
    for (const el of meta.els) if (size < el.size) { el.size = size; evened = true; }
  }
  if (evened) boxes = measure(W, H, els);

  // Yerleştirme: satırlar sütunda dikeyde ortalanır; hizalamaya göre yatayda dizilir.
  const gap = Math.min(1.5, unit * GAP);
  const mm = (el) => {
    const b = boxes.get(el.id);
    return { w: b.w / DPMM, h: b.h / DPMM };
  };
  const heights = metas.map((meta) => Math.max(...meta.els.map((el) => mm(el).h)));
  const total = heights.reduce((a, v) => a + v, 0) + gap * Math.max(0, heights.length - 1);
  let y = inner.y0 + Math.max(0, (innerH - total) / 2);
  metas.forEach((meta, i) => {
    const [el, other] = meta.els;
    const rowH = heights[i];
    if (meta.row.t === 'pair') {
      el.x = dot(col.x0);
      other.x = dot(col.x1 - mm(other).w);
      el.y = other.y = dot(y);
    } else if (meta.row.t === 'icons') {
      const s = mm(el);
      const step = Math.min(s.w * 1.25, (colW - s.w) / Math.max(1, meta.els.length - 1));
      const span = step * (meta.els.length - 1) + s.w;
      meta.els.forEach((item, j) => {
        item.x = dot(col.x0 + (colW - span) / 2 + step * j);
        item.y = dot(y + (rowH - mm(item).h) / 2);
      });
    } else {
      const left = el.type === 'text' ? el.align === 'left' : sideways && !tpl.right;
      el.x = dot(left ? col.x0 : col.x0 + (colW - mm(el).w) / 2);
      el.y = dot(y);
    }
    y += rowH + gap;
  });
  if (sideEl) {
    const s = mm(sideEl);
    sideEl.x = dot(tpl.right ? inner.x1 - s.w : inner.x0);
    sideEl.y = dot(inner.y0 + (innerH - s.h) / 2);
  }
  for (const el of els) if (el.type === 'text') el.size = Math.round(el.size * 100) / 100;
  return els;
}

// ---------- Arama ----------
// Şablonun adı, türü, üzerindeki yazılar ve simgelerinin adları içinde aranır. Yazım hatası
// (bir-iki harf), Türkçe ekler ("kavanozlar", "baharatı") ve eş anlamlı ya da ilgili sözcükler
// ("ilaç" → sağlık, "koli" → kargo) de sonuç getirir; tam eşleşenler önce gelir.

export const foldTr = (text) => String(text).toLocaleLowerCase('tr')
  .replace(/ç/g, 'c').replace(/ğ/g, 'g').replace(/ı/g, 'i').replace(/ö/g, 'o').replace(/ş/g, 's').replace(/ü/g, 'u')
  .replace(/â/g, 'a').replace(/î/g, 'i').replace(/û/g, 'u');

// Birbirini çağrıştıran sözcük grupları; aranan sözcük bir gruptaysa gruptakiler de aranır.
const RELATED = [
  'ilaç hap şurup vitamin sağlık doktor hastane tansiyon',
  'baharat kimyon kekik nane karabiber pulbiber biber tarçın',
  'bakliyat mercimek nohut fasulye pirinç bulgur makarna un şeker',
  'kavanoz kap kutu saklama kiler kilerkabı',
  'tarih skt sonkullanma açılış dondurucu buzdolabı bozulma tazelik',
  'okul çocuk öğrenci defter kalem sınıf çanta matara',
  'hediye teşekkür doğumgünü kutlama davetiye sürpriz',
  'düğün nikah nişan kına söz gelin damat',
  'bayram yılbaşı mevlid sünnet mezuniyet özelgün',
  'fiyat indirim kampanya satış mağaza etiket ₺ tl',
  'kargo koli paket adres gönderi alıcı posta',
  'kablo şarj adaptör priz elektrik sigorta şalter',
  'temizlik deterjan sprey çamaşır banyo şampuan sabun',
  'bitki saksı çiçek tohum bahçe sulama',
  'kedi köpek mama evcil hayvan künye',
  'ofis dosya klasör arşiv evrak belge',
  'wifi wi-fi internet şifre ağ qr',
  'yemek gıda yiyecek tarif artan',
  'içecek kahve çay şişe süt',
  'taşınma koli oda dolap raf valiz',
  'isim ad adı kişi',
].map((g) => g.split(' ').map(foldTr));

// İki sözcük arasındaki düzenleme uzaklığı (en çok limit+1'e kadar hesaplanır).
function editDistance(a, b, limit) {
  if (Math.abs(a.length - b.length) > limit) return limit + 1;
  let prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const cur = [i];
    let best = i;
    for (let j = 1; j <= b.length; j++) {
      cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      best = Math.min(best, cur[j]);
    }
    if (best > limit) return limit + 1;
    prev = cur;
  }
  return prev[b.length];
}

const words = (text) => foldTr(text).replace(/\{[a-z]+\}/g, ' ').split(/[^a-z0-9₺]+/).filter((w) => w.length > 1);

// Bir sorgu sözcüğünün bir şablon sözcüğüne ne kadar uyduğu (0: hiç).
function matchWord(q, w) {
  if (w === q) return 3;
  if (w.startsWith(q)) return q.length >= 3 ? 2.6 : 1.5;
  if (q.length >= 4 && w.includes(q)) return 2.2;
  // Türkçe ek: "kavanozlar" ↔ "kavanoz", "baharati" ↔ "baharat"
  if (q.length >= 4 && w.length >= 4 && (q.startsWith(w) || w.startsWith(q.slice(0, Math.max(4, q.length - 3))))) return 2;
  if (q.length >= 4) {
    const limit = q.length >= 7 ? 2 : 1;
    if (editDistance(q, w, limit) <= limit) return 1.6;
    if (q.length >= 5 && w.length > q.length && editDistance(q, w.slice(0, q.length), limit) <= limit) return 1.4;
  }
  return 0;
}

// Şablonlar için arama dizini. iconLabels: simge anahtarı → Türkçe adı.
export function templateIndex(templates, cats, iconLabels = {}) {
  const catName = Object.fromEntries(cats);
  return templates.map((t) => {
    const text = [];
    const icons = [];
    const visit = (r) => {
      if (r.text) text.push(r.text);
      if (r.left) text.push(r.left);
      if (r.right) text.push(r.right);
      if (r.key) icons.push(r.key);
      if (r.keys) icons.push(...r.keys);
    };
    t.rows.forEach(visit);
    if (t.side) visit(t.side);
    return {
      t,
      name: new Set(words(t.name)),
      body: new Set([...words(text.join(' ')), ...icons.flatMap((k) => words(iconLabels[k] || ''))]),
      cat: new Set(words(catName[t.cat] || '')),
    };
  });
}

// En iyi sonuçlar önce; strong: sorgudaki her sözcük şablonda doğrudan bulundu.
export function searchTemplates(query, index) {
  const qs = [...new Set(words(query))];
  if (!qs.length) return [];
  const related = qs.map((q) => {
    const out = new Set();
    for (const g of RELATED) if (g.some((w) => matchWord(q, w) >= 2.6 || w === q)) g.forEach((w) => w !== q && out.add(w));
    return [...out];
  });
  const best = (q, set) => {
    let s = 0;
    for (const w of set) s = Math.max(s, matchWord(q, w));
    return s;
  };
  const hits = [];
  index.forEach((e, order) => {
    let score = 0;
    let direct = 0;
    qs.forEach((q, i) => {
      const own = Math.max(best(q, e.name) * 1.3, best(q, e.body), best(q, e.cat) * 0.8);
      let rel = 0;
      for (const r of related[i]) rel = Math.max(rel, best(r, e.name), best(r, e.body), best(r, e.cat) * 0.8);
      if (own >= 1.4) direct++;
      score += Math.max(own, rel * 0.5);
    });
    if (score > 0) hits.push({ t: e.t, score, strong: direct === qs.length, order });
  });
  hits.sort((a, b) => (b.strong - a.strong) || (b.score - a.score) || (a.order - b.order));
  return hits;
}
