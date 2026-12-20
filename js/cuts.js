// Kesim çizgileri: etiketi eşit parçalara bölen, makasla kesmek için basılan noktalı ya da
// kesikli çizgiler. Hepsi yazıcı noktası (8 nokta/mm) cinsindendir; ekrandaki çizim ve
// yazıcıya giden veri aynı desenden çıkar.
//
// doc.cuts = { cols, rows, style: 'dot' | 'dash', repeat }
//   cols × rows : parça sayısı (yan yana × alt alta)
//   repeat      : true ise tasarım alanı tek parçadır; baskıda her parçaya aynı tasarım basılır

export const CUT_STYLES = {
  dot: { on: 2, off: 4 }, // 0,25 mm nokta, 0,5 mm boşluk
  dash: { on: 10, off: 6 }, // 1,25 mm çizgi, 0,75 mm boşluk
};
export const CUT_WIDTH = 2; // çizgi kalınlığı: 2 nokta = 0,25 mm
export const CUT_MAX = 6; // en çok 6 × 6 parça

// Geçerli bölme ayarı ya da (bölme yoksa) null.
export function cutsOf(doc) {
  const c = doc && doc.cuts;
  if (!c) return null;
  const cols = Math.max(1, Math.min(CUT_MAX, Math.round(c.cols) || 1));
  const rows = Math.max(1, Math.min(CUT_MAX, Math.round(c.rows) || 1));
  if (cols * rows < 2) return null;
  return { cols, rows, style: CUT_STYLES[c.style] ? c.style : 'dot', repeat: !!c.repeat };
}

// total noktalık kenarı n parçaya bölen iç çizgilerin başladığı noktalar (çizgi ortalanır).
export function cutPositions(total, n) {
  const out = [];
  for (let i = 1; i < n; i++) out.push(Math.round((i * total) / n) - CUT_WIDTH / 2);
  return out;
}

// len noktalık bir çizginin dolu parçaları: [başlangıç, uzunluk] listesi. Desen ortalanır,
// böylece çizgi iki uçta da aynı biçimde biter.
export function cutSegments(len, style = 'dot') {
  const { on, off } = CUT_STYLES[style] || CUT_STYLES.dot;
  const period = on + off;
  const count = Math.max(1, Math.floor((len + off) / period));
  const used = count * period - off;
  const start = Math.floor((len - used) / 2);
  const out = [];
  for (let i = 0; i < count; i++) out.push([start + i * period, on]);
  return out;
}

// Çizgilerin dikdörtgenleri [x, y, w, h] (nokta). Hem tuvale hem tek renkli veriye çizilir.
export function cutRects(width, height, cols, rows, style = 'dot') {
  const rects = [];
  for (const x of cutPositions(width, cols)) {
    for (const [s, l] of cutSegments(height, style)) rects.push([x, s, CUT_WIDTH, l]);
  }
  for (const y of cutPositions(height, rows)) {
    for (const [s, l] of cutSegments(width, style)) rects.push([s, y, l, CUT_WIDTH]);
  }
  return rects;
}

// Tek renkli veriye (1 = siyah) çizgileri işler.
export function drawCutsMono(mono, width, height, cols, rows, style) {
  for (const [x, y, w, h] of cutRects(width, height, cols, rows, style)) {
    for (let j = Math.max(0, y); j < Math.min(height, y + h); j++) {
      mono.fill(1, j * width + Math.max(0, x), j * width + Math.min(width, x + w));
    }
  }
  return mono;
}

// Parçaları soldan sağa, yukarıdan aşağı dizer; her parça ayrı olabilir (ör. her birinde
// başka sıra numarası). null parça boş (beyaz) kalır.
export function tileMonos(monos, width, height, cols, rows) {
  const W = width * cols;
  const H = height * rows;
  const out = new Uint8Array(W * H);
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const mono = monos[r * cols + c];
      if (!mono) continue;
      for (let y = 0; y < height; y++) {
        out.set(mono.subarray(y * width, (y + 1) * width), (r * height + y) * W + c * width);
      }
    }
  }
  return { mono: out, width: W, height: H };
}

// Tek parçanın verisini cols × rows kez yan yana / alt alta dizer.
export function tileMono(mono, width, height, cols, rows) {
  return tileMonos(Array(cols * rows).fill(mono), width, height, cols, rows);
}
