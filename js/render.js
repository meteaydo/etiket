// Etiketi baskı çözünürlüğünde (203 dpi, 8 nokta/mm) bir canvas'a çizer.
// Ekrandaki önizleme ile yazıcıya giden görüntü aynı canvas'tan gelir.

import { toGray, threshold, ditherFloydSteinberg } from './raster.js';

export const DPMM = 8; // 203 dpi yaklaşık 8 nokta/mm
const TEXT_LEVEL = 150; // metin kenarları biraz kalınlaşsın diye 128'den yüksek

// Etiket yazı tipleri (dosyalar fonts/ klasöründe, tanımlar css/fonts.css içinde).
// bold: false olanların kalın çizimi yoktur; tarayıcı kalınlığı yapay olarak üretir.
export const FONT_LIST = [
  { id: 'inter', name: 'Inter', css: '"Inter", sans-serif' },
  { id: 'nunito', name: 'Nunito', css: '"Nunito", sans-serif' },
  { id: 'baloo-2', name: 'Baloo 2', css: '"Baloo 2", sans-serif' },
  { id: 'dynapuff', name: 'DynaPuff', css: '"DynaPuff", sans-serif' },
  { id: 'cherry-bomb-one', name: 'Cherry Bomb One', css: '"Cherry Bomb One", sans-serif', bold: false },
  { id: 'sour-gummy', name: 'Sour Gummy', css: '"Sour Gummy", sans-serif' },
  // İçi boş, geniş yüzeyli harfler. Çizgileri ince olduğu için küçük boyutta kopabilir.
  { id: 'rubik-doodle-shadow', name: 'Rubik Doodle Shadow', css: '"Rubik Doodle Shadow", sans-serif', bold: false },
  { id: 'rubik-scribble', name: 'Rubik Scribble', css: '"Rubik Scribble", sans-serif', bold: false },
  { id: 'rubik-doodle-triangles', name: 'Rubik Doodle Triangles', css: '"Rubik Doodle Triangles", sans-serif', bold: false },
  { id: 'ribeye-marrow', name: 'Ribeye Marrow', css: '"Ribeye Marrow", serif', bold: false },
  { id: 'bungee-shade', name: 'Bungee Shade', css: '"Bungee Shade", sans-serif', bold: false },
  { id: 'oswald', name: 'Oswald', css: '"Oswald", sans-serif' },
  { id: 'bebas-neue', name: 'Bebas Neue', css: '"Bebas Neue", sans-serif', bold: false },
  { id: 'roboto-slab', name: 'Roboto Slab', css: '"Roboto Slab", serif' },
  { id: 'playfair-display', name: 'Playfair Display', css: '"Playfair Display", serif' },
  { id: 'caveat', name: 'Caveat', css: '"Caveat", cursive' },
  { id: 'pacifico', name: 'Pacifico', css: '"Pacifico", cursive', bold: false },
];
// Eski kayıtlardaki ve kaldırılan yazı tiplerinin adları en yakın olana eşlenir.
const OLD_NAMES = {
  sans: 'inter', narrow: 'oswald', serif: 'roboto-slab', mono: 'inter',
  'roboto-condensed': 'oswald', 'roboto-mono': 'inter',
};
const UI_FONT = '"Inter", Arial, sans-serif';

export function fontOf(id) {
  const key = OLD_NAMES[id] || id;
  return FONT_LIST.find((f) => f.id === key) || FONT_LIST[0];
}

const fontSpec = (el, size) => `${el.bold ? 700 : 400} ${size}px ${fontOf(el.font).css}`;

// Web yazı tipleri ilk kullanımda indirilir. Hazır değilse indirmeyi başlatır;
// bitince yeniden çizim istenir. Aynı istek bir kez yapılır (çevrimdışıyken döngüye girmesin).
const fontRequests = new Set();
function requestFont(spec, text, onReady) {
  if (!document.fonts || document.fonts.check(spec, text)) return;
  const key = `${spec.replace(/[0-9.]+px/, '')}|${/[^\u0000-\u00ff]/.test(text)}`;
  if (fontRequests.has(key)) return;
  fontRequests.add(key);
  document.fonts.load(spec, text).then(() => onReady?.(), () => {});
}

// Yazdırmadan önce etiketteki bütün yazı tiplerinin yüklendiğinden emin olur.
export function ensureFonts(doc) {
  if (!document.fonts) return Promise.resolve();
  return Promise.all(doc.elements
    .filter((el) => el.type === 'text')
    .map((el) => document.fonts.load(fontSpec(el, 32), el.text || 'a').catch(() => {})));
}

const dots = (mm) => Math.round(mm * DPMM);

const imageCache = new Map(); // src -> HTMLImageElement
const monoCache = new Map(); // "src|w|h|mod|eşik" -> canvas

function loadImage(src, onReady) {
  let img = imageCache.get(src);
  if (!img) {
    img = new Image();
    img.onload = () => onReady?.();
    img.src = src;
    imageCache.set(src, img);
  }
  return img.complete && img.naturalWidth ? img : null;
}

function wrapLines(ctx, text, maxWidth) {
  const lines = [];
  for (const paragraph of String(text).split('\n')) {
    let line = '';
    for (const word of paragraph.split(' ')) {
      const trial = line ? `${line} ${word}` : word;
      if (line && ctx.measureText(trial).width > maxWidth) {
        lines.push(line);
        line = word;
      } else {
        line = trial;
      }
    }
    lines.push(line);
  }
  return lines;
}

function drawText(ctx, el, onReady) {
  const size = Math.max(6, dots(el.size));
  const x = dots(el.x);
  const y = dots(el.y);
  const w = Math.max(8, dots(el.w));
  const spec = fontSpec(el, size);
  ctx.font = spec;
  requestFont(spec, el.text, onReady);
  ctx.textBaseline = 'top';
  ctx.fillStyle = '#000';
  const lineHeight = Math.round(size * 1.2);
  const lines = wrapLines(ctx, el.text, w);
  lines.forEach((line, i) => {
    const lw = ctx.measureText(line).width;
    const lx = el.align === 'center' ? x + (w - lw) / 2 : el.align === 'right' ? x + w - lw : x;
    ctx.fillText(line, Math.round(lx), y + i * lineHeight + Math.round(size * 0.1));
  });
  return { x, y, w, h: Math.max(lineHeight, lines.length * lineHeight) };
}

function drawPlaceholder(ctx, box, label) {
  ctx.save();
  ctx.strokeStyle = '#000';
  ctx.lineWidth = 2;
  ctx.setLineDash([6, 6]);
  ctx.strokeRect(box.x + 1, box.y + 1, box.w - 2, box.h - 2);
  ctx.setLineDash([]);
  ctx.font = `400 ${Math.min(22, Math.max(12, box.h / 3))}px ${UI_FONT}`;
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'center';
  ctx.fillStyle = '#000';
  ctx.fillText(label, box.x + box.w / 2, box.y + box.h / 2, box.w - 8);
  ctx.restore();
  return box;
}

function drawQr(ctx, el) {
  const x = dots(el.x);
  const y = dots(el.y);
  const target = Math.max(21, dots(el.size));
  if (!el.text) return drawPlaceholder(ctx, { x, y, w: target, h: target }, 'QR');
  let qr;
  try {
    qr = window.qrcode(0, 'M');
    qr.addData(el.text, 'Byte');
    qr.make();
  } catch {
    return drawPlaceholder(ctx, { x, y, w: target, h: target }, 'çok uzun');
  }
  const n = qr.getModuleCount();
  // Her kare tam sayıda nokta olmalı, yoksa okuyucular zorlanır.
  const cell = Math.max(1, Math.floor(target / n));
  ctx.fillStyle = '#000';
  for (let r = 0; r < n; r++) {
    for (let c = 0; c < n; c++) {
      if (qr.isDark(r, c)) ctx.fillRect(x + c * cell, y + r * cell, cell, cell);
    }
  }
  return { x, y, w: n * cell, h: n * cell };
}

function drawBarcode(ctx, el) {
  const x = dots(el.x);
  const y = dots(el.y);
  const h = Math.max(16, dots(el.h));
  const off = document.createElement('canvas');
  try {
    if (!el.text) throw new Error('boş');
    window.JsBarcode(off, el.text, {
      format: el.format || 'CODE128',
      width: Math.max(1, Math.min(4, Math.round(el.module || 2))),
      height: h,
      displayValue: !!el.showText,
      margin: 0,
      fontSize: 20,
      textMargin: 2,
      font: 'Arial',
    });
  } catch {
    return drawPlaceholder(ctx, { x, y, w: dots(30), h }, el.text ? 'geçersiz barkod' : 'barkod');
  }
  ctx.imageSmoothingEnabled = false; // çizgi kenarları keskin kalsın
  ctx.drawImage(off, x, y);
  return { x, y, w: off.width, h: off.height };
}

function drawImageEl(ctx, el, onReady, smooth) {
  const x = dots(el.x);
  const y = dots(el.y);
  const w = Math.max(8, dots(el.w));
  const h = Math.max(8, dots(el.h));
  const img = loadImage(el.src, onReady);
  if (!img) return drawPlaceholder(ctx, { x, y, w, h }, 'yükleniyor');

  const key = `${el.src.length}:${el.src.slice(-48)}|${w}|${h}|${el.mode}|${el.level}`;
  let mono = monoCache.get(key);
  if (!mono) {
    mono = document.createElement('canvas');
    mono.width = w;
    mono.height = h;
    const mctx = mono.getContext('2d', { willReadFrequently: true });
    mctx.fillStyle = '#fff';
    mctx.fillRect(0, 0, w, h);
    mctx.drawImage(img, 0, 0, w, h);
    const data = mctx.getImageData(0, 0, w, h);
    const gray = toGray(data.data, w, h);
    const bits =
      el.mode === 'sharp'
        ? threshold(gray, el.level ?? 128)
        : ditherFloydSteinberg(gray, w, h, el.level ?? 128);
    for (let i = 0, p = 0; i < bits.length; i++, p += 4) {
      const v = bits[i] ? 0 : 255;
      data.data[p] = data.data[p + 1] = data.data[p + 2] = v;
      data.data[p + 3] = 255;
    }
    mctx.putImageData(data, 0, 0);
    if (monoCache.size > 40) monoCache.clear();
    monoCache.set(key, mono);
  }
  ctx.imageSmoothingEnabled = smooth;
  ctx.drawImage(mono, x, y);
  return { x, y, w, h };
}

// Ögeleri nokta birimleriyle çizer; kutularını (tıklama ve seçim için) döndürür.
function paint(ctx, doc, onAssetReady, smooth) {
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, dots(doc.width), dots(doc.height));
  const boxes = new Map();
  for (const el of doc.elements) {
    ctx.save();
    let box;
    if (el.type === 'text') box = drawText(ctx, el, onAssetReady);
    else if (el.type === 'qr') box = drawQr(ctx, el);
    else if (el.type === 'barcode') box = drawBarcode(ctx, el);
    else if (el.type === 'image') box = drawImageEl(ctx, el, onAssetReady, smooth);
    ctx.restore();
    if (box) boxes.set(el.id, box);
  }
  return boxes;
}

// Etiketi baskı çözünürlüğünde çizer. Dönen değer:
//   mono   - her nokta için 0/1 (1 = siyah), yazıcıya gidecek veri
//   boxes  - öge kimliği -> nokta cinsinden kutu
export function renderLabel(canvas, doc, onAssetReady) {
  const width = dots(doc.width);
  const height = dots(doc.height);
  if (canvas.width !== width) canvas.width = width;
  if (canvas.height !== height) canvas.height = height;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  const boxes = paint(ctx, doc, onAssetReady, false);

  // Tüm etiketi saf siyah-beyaza indir: yazıcı gri basamaz.
  const image = ctx.getImageData(0, 0, width, height);
  const mono = threshold(toGray(image.data, width, height), TEXT_LEVEL);
  for (let i = 0, p = 0; i < mono.length; i++, p += 4) {
    const v = mono[i] ? 0 : 255;
    image.data[p] = image.data[p + 1] = image.data[p + 2] = v;
    image.data[p + 3] = 255;
  }
  ctx.putImageData(image, 0, 0);

  return { mono, width, height, boxes };
}

// Yumuşak önizleme: aynı çizimi ekranın kendi çözünürlüğünde yapar. Ölçek dönüşümle
// verildiği için satır kırılımları ve konumlar baskıyla aynıdır; yalnızca kenarlar
// pürüzsüz görünür. Yazıcıya giden veri renderLabel'dan gelir, bundan etkilenmez.
export function renderPreview(canvas, doc, cssWidth, pixelRatio = 1) {
  const baseW = dots(doc.width);
  const baseH = dots(doc.height);
  // Yakınlaştırınca tuval büyür; bellek ve hız için toplam piksel sınırlanır.
  const k = Math.max(1, Math.min(6, (cssWidth * pixelRatio) / baseW, Math.sqrt(4e6 / (baseW * baseH))));
  const width = Math.round(baseW * k);
  const height = Math.round(baseH * k);
  if (canvas.width !== width) canvas.width = width;
  if (canvas.height !== height) canvas.height = height;
  const ctx = canvas.getContext('2d');
  ctx.setTransform(width / baseW, 0, 0, height / baseH, 0, 0);
  ctx.imageSmoothingQuality = 'high';
  paint(ctx, doc, null, true);
}
