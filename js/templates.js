// Hazır şablonlar. Her şablon ölçüden bağımsız tarif edilir (çerçeve + alt alta ya da yan yana
// dizilen satırlar); yerleşim, seçili etiket boyutuna göre burada hesaplanır. Böylece aynı
// şablon 30 x 20 mm etikete de 50 x 80 mm etikete de oturur.
// Bütün şablonlar bu uygulama için çizilmiştir; simgeler açık lisanslı kütüphanedendir.
import { renderLabel, ensureFonts, DPMM } from './render.js';

export const TEMPLATE_CATS = [
  ['mutfak', 'Mutfak'],
  ['ev', 'Ev düzeni'],
  ['ofis', 'Ofis ve okul'],
  ['satis', 'Satış'],
  ['kargo', 'Kargo'],
  ['saglik', 'Sağlık'],
  ['ozel', 'Özel gün'],
];

// Satır tarifleri. k: satırın göreli yüksekliği (1 = sıradan bir yazı satırı).
const T = (text, k = 1, o = {}) => ({ t: 'text', text, k, ...o });
const I = (key, k = 2) => ({ t: 'icon', key, k });
const Q = (text, k = 3) => ({ t: 'qr', text, k });
const B = (text, k = 2) => ({ t: 'barcode', text, k });
const L = { align: 'left' };
const bold = { bold: true };

// border: çerçeve stili; pad: [sol, üst, sağ, alt] ek boşluk (etiketin oranı olarak);
// side: solda duran simge ya da QR (dik etiketlerde en üste alınır); rows: satırlar.
export const TEMPLATES = [
  // ---- Mutfak ----
  { id: 'baharat', cat: 'mutfak', name: 'Baharat kavanozu', border: 'round', rows: [I('f:hot-pepper', 2.2), T('PUL BİBER', 1.3, bold)] },
  { id: 'recel', cat: 'mutfak', name: 'Reçel kavanozu', border: 'plaque', rows: [T('Çilek Reçeli', 1.5, { font: 'pacifico' }), T('Ev yapımı • {yil}', 0.8)] },
  { id: 'kiler', cat: 'mutfak', name: 'Kiler kabı', border: 'double', rows: [T('UN', 2.2, { bold: true, font: 'oswald' }), T('Tam buğday', 0.9)] },
  { id: 'dondurucu', cat: 'mutfak', name: 'Dondurucu', side: I('m:snowflake'), rows: [T('Kıyma', 1.4, { ...bold, ...L }), T('500 g', 0.9, L), T('{tarih}', 0.9, L)] },
  { id: 'skt', cat: 'mutfak', name: 'Açılış ve son kullanma', border: 'dashed', rows: [T('Açılış: {tarih}', 1), T('Son kullanma:', 1, bold), T('__ / __ / ____', 1.1)] },
  { id: 'kahve', cat: 'mutfak', name: 'Kahve, çay', border: 'pearl', rows: [I('m:coffee', 2), T('Kahve', 1.4, { bold: true, font: 'baloo-2' })] },
  { id: 'alerjen', cat: 'mutfak', name: 'Alerjen uyarısı', border: 'thick', side: I('m:barley'), rows: [T('GLÜTEN', 1.3, { ...bold, ...L }), T('içerir', 1, L)] },

  // ---- Ev düzeni ----
  { id: 'kutu', cat: 'ev', name: 'Saklama kutusu', border: 'thick', rows: [T('KIŞLIKLAR', 1.8, { bold: true, font: 'oswald' }), T('Kutu 1 / 3', 0.9)] },
  { id: 'kablo', cat: 'ev', name: 'Kablo etiketi', side: I('m:cable-data'), rows: [T('TV', 1.5, { ...bold, ...L }), T('HDMI 1', 1, L)] },
  { id: 'adaptor', cat: 'ev', name: 'Adaptör, şarj', border: 'round', side: I('m:power-plug'), rows: [T('Modem', 1.4, { ...bold, ...L }), T('12 V • 2 A', 0.9, L)] },
  { id: 'wifi', cat: 'ev', name: 'Wi-Fi (QR ile bağlan)', border: 'round', side: Q('WIFI:T:WPA;S:AgAdi;P:sifre123;;'), rows: [T('Wi-Fi', 1.5, { ...bold, ...L }), T('Ağ: AgAdi', 0.9, L), T('Şifre: sifre123', 0.9, L)] },
  { id: 'temizlik', cat: 'ev', name: 'Temizlik şişesi', border: 'bevel', rows: [I('m:spray-bottle', 2), T('Cam Temizleyici', 1.1, bold)] },
  { id: 'anahtar', cat: 'ev', name: 'Anahtarlık', border: 'tag', pad: [0.24, 0, 0.02, 0], rows: [T('BODRUM', 1.4, bold), T('Yedek anahtar', 0.9)] },
  { id: 'bitki', cat: 'ev', name: 'Saksı, fide', border: 'wave', rows: [I('m:sprout', 1.8), T('Fesleğen', 1.3, { bold: true, font: 'caveat' }), T('Ekim: {tarih}', 0.8)] },
  { id: 'alet', cat: 'ev', name: 'Alet, hırdavat kutusu', border: 'bracket', pad: [0.06, 0, 0.06, 0], rows: [T('VİDALAR', 1.6, { bold: true, font: 'oswald' }), T('4 × 40 mm', 1)] },

  // ---- Ofis ve okul ----
  { id: 'dosya', cat: 'ofis', name: 'Dosya, klasör', border: 'side', pad: [0.08, 0, 0, 0], rows: [T('FATURALAR', 1.6, bold), T('{yil}', 1.2)] },
  { id: 'demirbas', cat: 'ofis', name: 'Demirbaş (barkodlu)', border: 'line', rows: [T('DEMİRBAŞ', 1, bold), B('000123', 2.2)] },
  { id: 'isim', cat: 'ofis', name: 'İsim etiketi', border: 'stars', rows: [T('Elif Yılmaz', 1.7, { bold: true, font: 'baloo-2' }), T('2-A', 1)] },
  { id: 'kalem', cat: 'ofis', name: 'Kalem, eşya etiketi', side: I('f:pencil'), rows: [T('Elif', 1.6, { bold: true, font: 'baloo-2', ...L }), T('2-A', 1, L)] },
  { id: 'defter', cat: 'ofis', name: 'Defter etiketi', border: 'rdouble', rows: [T('Adı Soyadı:', 1, L), T('Sınıfı / No:', 1, L), T('Dersi:', 1, L)] },
  { id: 'kitap', cat: 'ofis', name: 'Kitap sahibi', border: 'deco', rows: [T('Bu kitap', 0.9), T('Elif Yılmaz', 1.5, { bold: true, font: 'caveat' }), T('kitaplığına aittir', 0.9)] },
  { id: 'ziyaretci', cat: 'ofis', name: 'Ziyaretçi kartı', border: 'bars', rows: [T('ZİYARETÇİ', 0.9, bold), T('Ad Soyad', 1.7, bold), T('Firma', 0.9)] },

  // ---- Satış ----
  { id: 'fiyat', cat: 'satis', name: 'Fiyat etiketi', border: 'tag', pad: [0.24, 0, 0.02, 0], rows: [T('Ürün adı', 0.9), T('₺149,90', 1.9, bold)] },
  { id: 'indirim', cat: 'satis', name: 'İndirim', border: 'zigzag', rows: [T('%20', 2.4, { bold: true, font: 'oswald' }), T('İNDİRİM', 1.1, bold)] },
  { id: 'barkod', cat: 'satis', name: 'Ürün barkodu', rows: [T('Ürün adı', 1, bold), B('12345678', 2.2), T('₺49,90', 1.2, bold)] },
  { id: 'yeni', cat: 'satis', name: 'Yeni ürün flaması', border: 'banner', pad: [0.13, 0, 0.13, 0], rows: [T('YENİ ÜRÜN', 1.5, bold)] },
  { id: 'elyapimi', cat: 'satis', name: 'El yapımı', border: 'oval', rows: [I('m:heart', 1.1), T('El yapımı', 1.5, { font: 'pacifico' }), T('sevgiyle', 0.8)] },
  { id: 'tesekkur', cat: 'satis', name: 'Teşekkür', border: 'hearts', rows: [T('Teşekkürler!', 1.7, { font: 'pacifico' }), T('Bizi tercih ettiğiniz için', 0.8)] },
  { id: 'beden', cat: 'satis', name: 'Beden etiketi', border: 'round', rows: [T('BEDEN', 0.8), T('M', 2.6, { bold: true, font: 'oswald' }), T('%100 pamuk', 0.8)] },
  { id: 'taki', cat: 'satis', name: 'Takı etiketi', border: 'plaque', rows: [T('925 AYAR', 1.2, bold), T('Gümüş kolye', 0.9), T('₺750', 1.3, bold)] },
  { id: 'icindekiler', cat: 'satis', name: 'İçindekiler', border: 'line', rows: [T('İçindekiler', 1.1, { ...bold, ...L }), T('Un, şeker, tereyağı,', 0.85, L), T('yumurta, vanilya', 0.85, L), T('Net: 250 g', 0.9, { ...bold, ...L })] },
  { id: 'takip', cat: 'satis', name: 'Bizi takip edin (QR)', border: 'round', side: Q('https://example.com'), rows: [T('Bizi takip edin', 1.1, { ...bold, ...L }), T('@hesabiniz', 1, L)] },

  // ---- Kargo ----
  { id: 'adres', cat: 'kargo', name: 'Alıcı adresi', rows: [T('ALICI', 0.8, { ...bold, ...L }), T('Ad Soyad', 1.3, { ...bold, ...L }), T('Mahalle, Sokak No: 1', 0.9, L), T('İlçe / İl', 0.9, L), T('Tel: 05__ ___ __ __', 0.9, L)] },
  { id: 'kirilir', cat: 'kargo', name: 'Kırılır', border: 'thick', side: I('m:glass-fragile'), rows: [T('KIRILIR', 1.7, { ...bold, ...L }), T('Dikkatli taşıyın', 0.9, L)] },
  { id: 'yukari', cat: 'kargo', name: 'Bu taraf yukarı', border: 'line', rows: [I('m:arrow-up-bold-box', 2), T('BU TARAF YUKARI', 1, bold)] },
  { id: 'gonderen', cat: 'kargo', name: 'Gönderen', border: 'coupon', rows: [T('Gönderen', 0.8), T('Mağaza Adı', 1.4, bold), T('magazaadi.com', 0.9)] },
  { id: 'siparis', cat: 'kargo', name: 'Sipariş numarası', rows: [T('Sipariş No', 0.9), T('#10245', 1.5, bold), B('10245', 1.8)] },

  // ---- Sağlık ----
  { id: 'ilac', cat: 'saglik', name: 'İlaç saati', border: 'round', side: I('m:pill'), rows: [T('Sabah • Akşam', 1.2, { ...bold, ...L }), T('Tok karnına', 0.9, L), T('1 tablet', 0.9, L)] },
  { id: 'ilkyardim', cat: 'saglik', name: 'İlk yardım', border: 'thick', rows: [I('m:medical-bag', 2), T('İLK YARDIM', 1.2, bold)] },
  { id: 'cocuk', cat: 'saglik', name: 'Çocuklardan uzak tutun', border: 'double', side: I('m:alert'), rows: [T('ÇOCUKLARDAN', 1, { ...bold, ...L }), T('UZAK TUTUN', 1, { ...bold, ...L })] },
  { id: 'acil', cat: 'saglik', name: 'Acil durum kişisi', border: 'bars', rows: [T('ACİL DURUMDA', 0.9), T('Ad Soyad', 1.3, bold), T('Tel: 05__ ___ __ __', 1)] },

  // ---- Özel gün ----
  { id: 'hediye', cat: 'ozel', name: 'Hediye etiketi', border: 'deco', rows: [T('Sevgiyle', 1.6, { font: 'pacifico' }), T('Kime: ..........', 0.9), T('Kimden: ..........', 0.9)] },
  { id: 'dogumgunu', cat: 'ozel', name: 'Doğum günü', border: 'scallop', rows: [I('f:birthday-cake', 2), T('İyi ki doğdun!', 1.2, { bold: true, font: 'baloo-2' })] },
  { id: 'yilbasi', cat: 'ozel', name: 'Yılbaşı', border: 'stars', rows: [I('f:christmas-tree', 2), T('Mutlu Yıllar!', 1.2, { font: 'pacifico' })] },
  { id: 'bayram', cat: 'ozel', name: 'Bayram', border: 'pearl', rows: [T('İyi Bayramlar', 1.6, { font: 'pacifico' }), T('Sevgilerle', 0.9)] },
  { id: 'nikah', cat: 'ozel', name: 'Nikâh, nişan hatırası', border: 'hearts', rows: [T('Elif & Mert', 1.7, { font: 'pacifico' }), T('{tarih}', 0.9)] },
  { id: 'afiyet', cat: 'ozel', name: 'İkramlık', border: 'wave', rows: [T('Afiyet olsun', 1.6, { bold: true, font: 'caveat' }), T('El emeği, göz nuru', 0.8)] },
];

const MIN_TEXT = 2; // mm: bundan küçük yazı termal baskıda okunmaz
const dot = (mm) => Math.round(mm * DPMM) / DPMM;
const two = (n) => String(n).padStart(2, '0');

function fill(text, now) {
  return text
    .replace('{tarih}', `${two(now.getDate())}.${two(now.getMonth() + 1)}.${now.getFullYear()}`)
    .replace('{yil}', String(now.getFullYear()));
}

let scratch = null;
function measure(W, H, elements) {
  scratch ||= document.createElement('canvas');
  return renderLabel(scratch, { width: W, height: H, elements }, null).boxes;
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

  // Dik etikette yan yana dizilim sığmaz: soldaki öge en üste alınır, satırlar ortalanır.
  const sideways = tpl.side && innerW >= innerH * 1.15;
  const rows = sideways || !tpl.side
    ? tpl.rows
    : [{ ...tpl.side, k: tpl.side.t === 'qr' ? 3 : 2.2 }, ...tpl.rows.map((r) => ({ ...r, align: 'center' }))];

  // Soldaki öge (varsa) ve satırların sütunu
  let col = { x0: inner.x0, x1: inner.x1 };
  const metas = [];
  const make = (row, size, maxW) => {
    if (row.t === 'text') {
      return {
        id: id(), type: 'text', x: col.x0, y: inner.y0, size: Math.max(MIN_TEXT, size / 1.2),
        bold: !!row.bold, align: row.align || 'center', font: row.font || 'inter', text: fill(row.text, now), rot: 0,
      };
    }
    if (row.t === 'icon') {
      const data = icons[row.key];
      if (!data) return null;
      const [, frame] = row.key.split('@');
      return {
        id: id(), type: 'icon', x: col.x0, y: inner.y0, size: Math.min(size, maxW), frame: data.f || frame || 'none',
        key: data.k, label: data.l, v: data.v, d: data.d, rot: 0,
      };
    }
    if (row.t === 'qr') return { id: id(), type: 'qr', x: col.x0, y: inner.y0, size: Math.min(size, maxW), text: row.text, rot: 0 };
    return {
      id: id(), type: 'barcode', x: col.x0, y: inner.y0, h: Math.max(4, size * 0.72), module: 2,
      format: 'CODE128', showText: true, text: row.text, rot: 0,
    };
  };

  let sideEl = null;
  if (sideways) {
    const s = Math.min(innerH, innerW * (tpl.side.t === 'qr' ? 0.42 : 0.34));
    sideEl = make(tpl.side, s, s);
    if (sideEl) {
      els.push(sideEl);
      col = { x0: inner.x0 + s + Math.max(1, innerW * 0.05), x1: inner.x1 };
    }
  }
  const colW = Math.max(4, col.x1 - col.x0);
  const sum = rows.reduce((a, r) => a + r.k, 0);
  const GAP = 0.16; // satır arası, birim cinsinden
  // Birim yükseklik: satırlar alana sığsın, ama geniş olmayan etikette devleşmesin.
  const unit = Math.min(innerH / (sum + GAP * (rows.length - 1)), colW / 3.2);
  for (const row of rows) {
    const el = make(row, row.k * unit, colW);
    if (!el) continue;
    els.push(el);
    metas.push({ row, el });
  }
  await ensureFonts({ elements: els });

  // Sığdırma: genişliği aşan ya da kendiliğinden alt satıra inen yazı küçültülür.
  let boxes = measure(W, H, els);
  for (let pass = 0; pass < 10; pass++) {
    let changed = false;
    for (const { el } of metas) {
      const b = boxes.get(el.id);
      if (!b) continue;
      if (el.type === 'text' && el.size > MIN_TEXT) {
        const lineH = Math.round(Math.max(6, Math.round(el.size * DPMM)) * 1.2);
        const wrapped = b.h > lineH * el.text.split('\n').length + 2;
        const over = b.w > colW * DPMM + 1;
        if (wrapped || over) {
          const factor = over ? Math.max(0.6, ((colW * DPMM) / b.w) * 0.98) : 0.88;
          const next = Math.floor(el.size * factor * 4) / 4;
          el.size = Math.max(MIN_TEXT, Math.min(next, el.size - 0.25));
          changed = true;
        }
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
  const groups = new Map();
  for (const { row, el } of metas) {
    if (el.type !== 'text') continue;
    const key = `${row.k}|${el.font}|${el.bold}`;
    groups.set(key, Math.min(groups.get(key) ?? Infinity, el.size));
  }
  let evened = false;
  for (const { row, el } of metas) {
    if (el.type !== 'text') continue;
    const size = groups.get(`${row.k}|${el.font}|${el.bold}`);
    if (size < el.size) { el.size = size; evened = true; }
  }
  if (evened) boxes = measure(W, H, els);

  // Yerleştirme: satırlar sütunda dikeyde ortalanır; hizalamaya göre yatayda dizilir.
  const gap = Math.min(1.5, unit * GAP);
  const sizes = metas.map(({ el }) => {
    const b = boxes.get(el.id);
    return { w: b.w / DPMM, h: b.h / DPMM };
  });
  const total = sizes.reduce((a, s) => a + s.h, 0) + gap * Math.max(0, sizes.length - 1);
  let y = inner.y0 + Math.max(0, (innerH - total) / 2);
  metas.forEach(({ el }, i) => {
    const left = el.type === 'text' ? el.align === 'left' : sideways;
    el.x = dot(left ? col.x0 : col.x0 + (colW - sizes[i].w) / 2);
    el.y = dot(y);
    y += sizes[i].h + gap;
  });
  if (sideEl) {
    const b = boxes.get(sideEl.id);
    sideEl.x = dot(inner.x0);
    sideEl.y = dot(inner.y0 + (innerH - b.h / DPMM) / 2);
  }
  for (const el of els) if (el.type === 'text') el.size = Math.round(el.size * 100) / 100;
  return els;
}
