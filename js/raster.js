// Görüntüyü termal yazıcının anlayacağı 1 bitlik veriye çeviren saf fonksiyonlar.
// DOM kullanmaz; Node ile de test edilebilir.

// RGBA piksel dizisini 0-255 gri tonlara çevirir. Saydam alanlar beyaz sayılır.
export function toGray(rgba, width, height) {
  const gray = new Float32Array(width * height);
  for (let i = 0, p = 0; i < gray.length; i++, p += 4) {
    const a = rgba[p + 3] / 255;
    const lum = 0.299 * rgba[p] + 0.587 * rgba[p + 1] + 0.114 * rgba[p + 2];
    gray[i] = lum * a + 255 * (1 - a);
  }
  return gray;
}

// Eşik: verilen değerden koyu her nokta siyah (1) olur. Metin ve logolar için.
export function threshold(gray, level = 128) {
  const mono = new Uint8Array(gray.length);
  for (let i = 0; i < gray.length; i++) mono[i] = gray[i] < level ? 1 : 0;
  return mono;
}

// Floyd-Steinberg hata yayılımı: fotoğraflardaki gri tonları nokta desenine çevirir.
export function ditherFloydSteinberg(gray, width, height, level = 128) {
  const buf = Float32Array.from(gray);
  const mono = new Uint8Array(buf.length);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const i = y * width + x;
      const black = buf[i] < level;
      mono[i] = black ? 1 : 0;
      const err = buf[i] - (black ? 0 : 255);
      if (x + 1 < width) buf[i + 1] += (err * 7) / 16;
      if (y + 1 < height) {
        if (x > 0) buf[i + width - 1] += (err * 3) / 16;
        buf[i + width] += (err * 5) / 16;
        if (x + 1 < width) buf[i + width + 1] += err / 16;
      }
    }
  }
  return mono;
}

// Etiketin yazıcı kafasında soldan kaç nokta içeride başlayacağını hesaplar.
export function leftMargin(labelDots, headDots, align = 'center', offsetDots = 0) {
  let left = 0;
  if (align === 'center') left = Math.floor((headDots - labelDots) / 2);
  else if (align === 'right') left = headDots - labelDots;
  return left + offsetDots;
}

// 0/1 nokta dizisini satır satır baytlara paketler (soldaki nokta en yüksek bit).
// Kafanın dışına taşan noktalar atılır.
export function packRows(mono, width, height, headDots, left = 0) {
  const bytesPerLine = Math.ceil(headDots / 8);
  const data = new Uint8Array(bytesPerLine * height);
  for (let y = 0; y < height; y++) {
    const row = y * width;
    const out = y * bytesPerLine;
    for (let x = 0; x < width; x++) {
      if (!mono[row + x]) continue;
      const hx = x + left;
      if (hx < 0 || hx >= headDots) continue;
      data[out + (hx >> 3)] |= 0x80 >> (hx & 7);
    }
  }
  return { data, bytesPerLine, lines: height };
}

export const countBlack = (mono) => mono.reduce((n, v) => n + v, 0);
