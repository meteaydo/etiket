// Sıra numarası: yazı, QR ya da barkod içindeki {no} yerine o etiketin numarası yazılır.
// doc.serial = { start, step, digits, count }
//   start  : ilk numara          step  : artış (1, 2, 10…)
//   digits : en az basamak (3 → 001, 002…; 0 → olduğu gibi)
//   count  : kaç numara basılacak

export const SERIAL_TOKEN = '{no}';
export const SERIAL_MAX = 999; // tek seferde en çok numara
const TOKEN_RE = /\{no\}/gi;
const HAS_RE = /\{no\}/i;

export const SERIAL_DEFAULT = { start: 1, step: 1, digits: 0, count: 10 };

// Belgede numara alanı var mı?
export function hasSerial(doc) {
  return !!doc?.elements?.some((el) => typeof el.text === 'string' && HAS_RE.test(el.text));
}

// Ayarlar, sınırlar içine çekilmiş olarak.
export function serialOf(doc) {
  const s = { ...SERIAL_DEFAULT, ...(doc?.serial || {}) };
  const int = (v, lo, hi, d) => (Number.isFinite(+v) ? Math.min(hi, Math.max(lo, Math.round(+v))) : d);
  return {
    start: int(s.start, -999999, 9999999, 1),
    step: int(s.step, -1000, 1000, 1) || 1,
    digits: int(s.digits, 0, 8, 0),
    count: int(s.count, 1, SERIAL_MAX, 10),
  };
}

export function formatNo(n, digits = 0) {
  const neg = n < 0;
  const body = String(Math.abs(n)).padStart(digits, '0');
  return neg ? `-${body}` : body;
}

export function fillSerial(text, n, digits = 0) {
  if (typeof text !== 'string' || !text) return text;
  return text.replace(TOKEN_RE, formatNo(n, digits));
}

// Basılacak numaralar sırayla.
export function seriesNumbers(serial) {
  const s = serial;
  return Array.from({ length: s.count }, (_, i) => s.start + i * s.step);
}

// Numaraları etiketlere böler: bir etikette per numara (kesim çizgili, her parçaya aynı
// tasarımda parça sayısı; yoksa 1). Son etiketin boş kalan parçaları null olur.
export function seriesPages(serial, per = 1) {
  const nums = seriesNumbers(serial);
  const pages = [];
  for (let i = 0; i < nums.length; i += per) {
    const page = nums.slice(i, i + per);
    while (page.length < per) page.push(null);
    pages.push(page);
  }
  return pages;
}
