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

// Atkinson hata yayılımı: hatanın yalnızca dörtte üçünü yayar. Açık ve koyu alanlar
// temiz kalır, noktalar daha seyrek olur; küçük etiketlerde fotoğraf daha net görünür.
export function ditherAtkinson(gray, width, height, level = 128) {
  const buf = Float32Array.from(gray);
  const mono = new Uint8Array(buf.length);
  const add = (x, y, e) => { if (x >= 0 && x < width && y < height) buf[y * width + x] += e; };
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const i = y * width + x;
      const black = buf[i] < level;
      mono[i] = black ? 1 : 0;
      const e = (buf[i] - (black ? 0 : 255)) / 8;
      add(x + 1, y, e); add(x + 2, y, e);
      add(x - 1, y + 1, e); add(x, y + 1, e); add(x + 1, y + 1, e);
      add(x, y + 2, e);
    }
  }
  return mono;
}

// 8 x 8 Bayer matrisi (0-63): düzenli, dokuma gibi bir desen verir.
const BAYER8 = (() => {
  let m = [[0]];
  for (let n = 1; n < 8; n *= 2) {
    const next = [];
    for (let y = 0; y < n * 2; y++) {
      next.push([]);
      for (let x = 0; x < n * 2; x++) {
        const base = 4 * m[y % n][x % n];
        next[y].push(base + [[0, 2], [3, 1]][y < n ? 0 : 1][x < n ? 0 : 1]);
      }
    }
    m = next;
  }
  return m;
})();

// Sıralı (Bayer) noktalama: her nokta, yerine göre değişen bir eşikle karşılaştırılır.
export function ditherOrdered(gray, width, height, level = 128) {
  const mono = new Uint8Array(gray.length);
  const shift = level - 128;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const t = ((BAYER8[y & 7][x & 7] + 0.5) / 64) * 255 + shift;
      mono[y * width + x] = gray[y * width + x] < t ? 1 : 0;
    }
  }
  return mono;
}

// Gazete baskısı (yarım ton): 45° eğik bir ızgarada, koyulukla büyüyen yuvarlak noktalar.
// Eşikler 8 x 8'lik bir karoda sıralanır ki her gri ton kendi oranında siyah versin.
const HALFTONE8 = (() => {
  const k = (2 * Math.PI) / 8;
  const cells = [];
  for (let y = 0; y < 8; y++) {
    for (let x = 0; x < 8; x++) cells.push({ i: y * 8 + x, v: Math.cos((x + y + 1) * k) + Math.cos((x - y) * k) });
  }
  cells.sort((p, q) => p.v - q.v || p.i - q.i);
  const tile = new Float32Array(64);
  cells.forEach((c, rank) => { tile[c.i] = ((rank + 0.5) / 64) * 255; });
  return tile;
})();

export function halftone(gray, width, height, level = 128) {
  const mono = new Uint8Array(gray.length);
  const shift = level - 128;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      mono[y * width + x] = gray[y * width + x] < HALFTONE8[(y & 7) * 8 + (x & 7)] + shift ? 1 : 0;
    }
  }
  return mono;
}

// Çizgi: yalnızca kenarlar (ton geçişleri) siyah olur; fotoğraf karakalem çizime benzer.
// level yükseldikçe daha zayıf geçişler de çizilir.
export function edges(gray, width, height, level = 128) {
  // Önce hafif bulanıklaştır: fotoğraf kumu çizgi sanılmasın.
  const at = (src, x, y) => src[Math.min(height - 1, Math.max(0, y)) * width + Math.min(width - 1, Math.max(0, x))];
  const soft = new Float32Array(gray.length);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      let sum = 0;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) sum += at(gray, x + dx, y + dy);
      soft[y * width + x] = sum / 9;
    }
  }
  const limit = Math.max(6, (256 - level) * 0.3);
  const mono = new Uint8Array(gray.length);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const gx = at(soft, x + 1, y - 1) + 2 * at(soft, x + 1, y) + at(soft, x + 1, y + 1)
        - at(soft, x - 1, y - 1) - 2 * at(soft, x - 1, y) - at(soft, x - 1, y + 1);
      const gy = at(soft, x - 1, y + 1) + 2 * at(soft, x, y + 1) + at(soft, x + 1, y + 1)
        - at(soft, x - 1, y - 1) - 2 * at(soft, x, y - 1) - at(soft, x + 1, y - 1);
      mono[y * width + x] = Math.hypot(gx, gy) / 4 > limit ? 1 : 0;
    }
  }
  return mono;
}

// Görseli siyah-beyaza çevirme yöntemleri (ögenin "mode" alanı).
const CONVERTERS = {
  sharp: (gray, w, h, level) => threshold(gray, level),
  dither: ditherFloydSteinberg,
  atkinson: ditherAtkinson,
  bayer: ditherOrdered,
  halftone,
  edge: edges,
};
export function toMono(gray, width, height, mode = 'dither', level = 128) {
  return (CONVERTERS[mode] || ditherFloydSteinberg)(gray, width, height, level);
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
