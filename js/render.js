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

// ---------- Simgeler ----------
// Simgenin yol verisi (d) ögenin içinde saklanır; kütüphane yüklenmeden de çizilir.
// "!" ile başlayan yollar çift-tek (evenodd) kuralıyla doldurulur.
const pathCache = new Map();
function iconPath(d) {
  let p = pathCache.get(d);
  if (!p) {
    const evenodd = d[0] === '!';
    p = { path: new Path2D(evenodd ? d.slice(1) : d), rule: evenodd ? 'evenodd' : 'nonzero' };
    if (pathCache.size > 4000) pathCache.clear();
    pathCache.set(d, p);
  }
  return p;
}

// halo > 0 ise simgenin çevresine o kalınlıkta (nokta) beyaz pay bırakır;
// böylece arkasından geçen çizgi simgeye yapışmaz.
function fillIcon(ctx, icon, x, y, size, color, halo = 0) {
  const k = size / (icon.v || 24);
  const paths = (icon.d || []).map(iconPath);
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(k, k);
  if (halo > 0) {
    ctx.strokeStyle = '#fff';
    ctx.lineJoin = 'round';
    ctx.lineWidth = (halo * 2) / k;
    for (const p of paths) ctx.stroke(p.path);
  }
  ctx.fillStyle = color;
  for (const p of paths) ctx.fill(p.path, p.rule);
  ctx.restore();
}

// Simgeyi, istenirse bir işaret çerçevesiyle çizer:
//   ban  - yasak (halka, simgenin arkasında ince çapraz çizgi)   tri  - uyarı üçgeni
//   disc - zorunluluk (dolu daire, beyaz simge)  dia - tehlike karosu
export function paintIcon(ctx, icon, x, y, s, frame = 'none') {
  const cx = x + s / 2;
  const cy = y + s / 2;
  ctx.save();
  ctx.strokeStyle = '#000';
  ctx.lineJoin = 'round';
  if (frame === 'ban') {
    // Önce halka ve ince çapraz çizgi, sonra simge: çizgi simgenin arkasından geçer.
    const ring = s * 0.07;
    const r = s * 0.5 - ring / 2 - s * 0.01;
    const o = r * Math.SQRT1_2;
    ctx.lineCap = 'butt';
    ctx.lineWidth = s * 0.045;
    ctx.beginPath(); ctx.moveTo(cx - o, cy - o); ctx.lineTo(cx + o, cy + o); ctx.stroke();
    ctx.lineWidth = ring;
    ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.stroke();
    fillIcon(ctx, icon, x + s * 0.2, y + s * 0.2, s * 0.6, '#000', s * 0.03);
  } else if (frame === 'tri') {
    ctx.lineWidth = s * 0.085;
    ctx.beginPath();
    ctx.moveTo(cx, y + s * 0.09); ctx.lineTo(x + s * 0.95, y + s * 0.9); ctx.lineTo(x + s * 0.05, y + s * 0.9);
    ctx.closePath(); ctx.stroke();
    fillIcon(ctx, icon, cx - s * 0.2, y + s * 0.4, s * 0.4, '#000');
  } else if (frame === 'disc') {
    ctx.fillStyle = '#000';
    ctx.beginPath(); ctx.arc(cx, cy, s * 0.5, 0, Math.PI * 2); ctx.fill();
    fillIcon(ctx, icon, x + s * 0.2, y + s * 0.2, s * 0.6, '#fff');
  } else if (frame === 'dia') {
    ctx.lineWidth = s * 0.07;
    ctx.lineJoin = 'miter';
    ctx.beginPath();
    ctx.moveTo(cx, y + s * 0.05); ctx.lineTo(x + s * 0.95, cy); ctx.lineTo(cx, y + s * 0.95); ctx.lineTo(x + s * 0.05, cy);
    ctx.closePath(); ctx.stroke();
    fillIcon(ctx, icon, x + s * 0.28, y + s * 0.28, s * 0.44, '#000');
  } else {
    fillIcon(ctx, icon, x, y, s, '#000');
  }
  ctx.restore();
}

function drawIconEl(ctx, el) {
  const size = Math.max(8, dots(el.size));
  const x = dots(el.x);
  const y = dots(el.y);
  if (!el.d?.length) return drawPlaceholder(ctx, { x, y, w: size, h: size }, 'simge');
  paintIcon(ctx, el, x, y, size, el.frame);
  return { x, y, w: size, h: size };
}

function drawElement(ctx, el, onAssetReady, smooth) {
  if (el.type === 'text') return drawText(ctx, el, onAssetReady);
  if (el.type === 'qr') return drawQr(ctx, el);
  if (el.type === 'barcode') return drawBarcode(ctx, el);
  if (el.type === 'image') return drawImageEl(ctx, el, onAssetReady, smooth);
  if (el.type === 'icon') return drawIconEl(ctx, el);
  return null;
}

// Döndürülmüş ögenin kutusunu önceden bilmek için ölçüm tuvali (çizim boşa gider).
let scratch = null;

export const normAngle = (deg) => (((Math.round(deg) % 360) + 360) % 360);

// Ögeleri nokta birimleriyle çizer; kutularını (tıklama ve seçim için) döndürür.
// Kutu, ögenin döndürülmemiş hâlidir; döndürülmüşse rot (derece) ve dönme merkezi
// (px, py) eklenir. Merkez tam noktaya yuvarlanır: 90° ve katlarında çizim nokta
// ızgarasına oturur, QR ve barkod kenarları keskin kalır.
function paint(ctx, doc, onAssetReady, smooth) {
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, dots(doc.width), dots(doc.height));
  const boxes = new Map();
  for (const el of doc.elements) {
    const rot = normAngle(el.rot || 0);
    let box;
    ctx.save();
    if (!rot) {
      box = drawElement(ctx, el, onAssetReady, smooth);
    } else {
      scratch ||= document.createElement('canvas').getContext('2d');
      const size = drawElement(scratch, el, null, smooth);
      if (size) {
        const px = Math.floor(size.x + size.w / 2);
        const py = Math.floor(size.y + size.h / 2);
        ctx.translate(px, py);
        ctx.rotate((rot * Math.PI) / 180);
        ctx.translate(-px, -py);
        box = drawElement(ctx, el, onAssetReady, smooth);
        if (box) Object.assign(box, { rot, px, py });
      }
    }
    ctx.restore();
    if (box) boxes.set(el.id, box);
  }
  return boxes;
}

// Kutunun (döndürülmüşse dönmüş hâlinin) dört köşesi, nokta cinsinden.
export function boxCorners(b) {
  const pts = [[b.x, b.y], [b.x + b.w, b.y], [b.x + b.w, b.y + b.h], [b.x, b.y + b.h]];
  if (!b.rot) return pts.map(([x, y]) => ({ x, y }));
  const a = (b.rot * Math.PI) / 180;
  const cos = Math.cos(a);
  const sin = Math.sin(a);
  return pts.map(([x, y]) => ({
    x: b.px + (x - b.px) * cos - (y - b.py) * sin,
    y: b.py + (x - b.px) * sin + (y - b.py) * cos,
  }));
}

// Bir ya da birkaç kutuyu saran, eksenlere paralel dikdörtgen.
export function boundsOf(boxes) {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const b of boxes) {
    for (const p of boxCorners(b)) {
      x0 = Math.min(x0, p.x); y0 = Math.min(y0, p.y);
      x1 = Math.max(x1, p.x); y1 = Math.max(y1, p.y);
    }
  }
  return { x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
}

// Nokta, (döndürülmüş olabilen) kutunun içinde mi? pad: çevresindeki pay.
export function boxContains(b, pt, pad = 0) {
  let { x, y } = pt;
  if (b.rot) {
    const a = (-b.rot * Math.PI) / 180;
    const dx = x - b.px;
    const dy = y - b.py;
    x = b.px + dx * Math.cos(a) - dy * Math.sin(a);
    y = b.py + dx * Math.sin(a) + dy * Math.cos(a);
  }
  return x >= b.x - pad && x <= b.x + b.w + pad && y >= b.y - pad && y <= b.y + b.h + pad;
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
