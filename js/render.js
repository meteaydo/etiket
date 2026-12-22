// Etiketi baskı çözünürlüğünde (203 dpi, 8 nokta/mm) bir canvas'a çizer.
// Ekrandaki önizleme ile yazıcıya giden görüntü aynı canvas'tan gelir.

import { toGray, threshold, toMono } from './raster.js';
import { cutsOf, cutRects } from './cuts.js';
import { serialOf, fillSerial } from './serial.js';

// Yazıdaki {no} yerine konacak numara: baskıda doc.no, düzenlerken ilk numara.
const serialText = (text, doc) => {
  if (typeof text !== 'string' || !/\{no\}/i.test(text)) return text;
  const s = serialOf(doc);
  return fillSerial(text, doc && doc.no != null ? doc.no : s.start, s.digits);
};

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

// Web yazı tipleri ilk kullanımda indirilir. Her yazı tipi bir kez istenir (çevrimdışıyken
// döngüye girmesin); indirme bitince yeniden çizim istenir. Tarayıcının document.fonts.check
// yanıtı sayfa açılırken yanıltıcı olabildiğinden (dosya inmeden "hazır" diyebiliyor) yazı
// tipinin hazır olduğu, indirme isteğinin kendi sonucundan öğrenilir.
const fontState = new Map(); // anahtar -> 'loading' | 'ready' | 'failed'
const fontKey = (spec, text) => `${spec.replace(/[0-9.]+px/, '')}|${/[^\u0000-\u00ff]/.test(text || '')}`;
const fontReady = (spec, text) => !document.fonts || fontState.get(fontKey(spec, text)) === 'ready';

function requestFont(spec, text, onReady) {
  if (!document.fonts) return;
  const key = fontKey(spec, text);
  if (fontState.has(key)) return;
  fontState.set(key, 'loading');
  document.fonts.load(spec, text || 'a').then(
    () => { fontState.set(key, 'ready'); onReady?.(); },
    () => { fontState.set(key, 'failed'); },
  );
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

// Yazıyı satırlara böler: Enter ile girilen satır sonları korunur, maxWidth'i aşan satır
// sözcük arasından alt satıra iner. Tek başına sığmayan sözcük harflerinden bölünür.
function wrapLines(ctx, text, maxWidth) {
  const lines = [];
  const fits = (str) => ctx.measureText(str).width <= maxWidth;
  for (const paragraph of String(text).split('\n')) {
    let line = '';
    for (const word of paragraph.split(' ')) {
      const trial = line ? `${line} ${word}` : word;
      if (!line || fits(trial)) {
        line = trial;
      } else {
        lines.push(line);
        line = word;
      }
      while (line.length > 1 && !fits(line)) {
        let n = line.length - 1;
        while (n > 1 && !fits(line.slice(0, n))) n--;
        lines.push(line.slice(0, n));
        line = line.slice(n);
      }
    }
    lines.push(line);
  }
  return lines;
}

// Yazı en çok etiket kadar geniş olabilir (iki yanda 1 mm pay); daha uzunu alt satıra iner.
// Yan çevrilmiş yazıda sınır etiketin boyudur.
function textLimit(el, doc) {
  const side = normAngle(el.rot || 0) % 180 === 90 ? doc.height : doc.width;
  return Math.max(16, dots(side - 2));
}

// Eski sürümde yazının ayrı bir kutu genişliği (w) vardı ve yazı o kutunun içinde
// hizalanıyordu. Kutu artık yazıyı sarar: eski yazı, görünümü değişmeyecek biçimde
// dönüştürülür (kaydırılmış satırlar satır sonuna çevrilir, konum yazının kendisine taşınır).
// Ölçü yazı tipine bağlı olduğundan dönüşüm yazı tipi yüklendikten sonra yapılır.
let migrations = 0; // dönüştürülen eski yazı sayısı

function migrateText(ctx, el, spec) {
  if (!fontReady(spec, el.text)) return;
  migrations += 1;
  const boxW = Math.max(8, dots(el.w));
  const lines = wrapLines(ctx, el.text, boxW);
  const textW = Math.ceil(Math.max(0, ...lines.map((line) => ctx.measureText(line).width)));
  const k = el.align === 'center' ? 0.5 : el.align === 'right' ? 1 : 0;
  el.text = lines.join('\n');
  el.x = Math.round(dots(el.x) + (boxW - textW) * k) / DPMM;
  delete el.w;
}

// Yazı kutusu yazıyı sarar: genişliği en uzun satır kadardır. Hizalama, satırların
// birbirine göre nasıl dizileceğini belirler.
function drawText(ctx, el, onReady, doc) {
  const size = Math.max(6, dots(el.size));
  const spec = fontSpec(el, size);
  ctx.font = spec;
  requestFont(spec, serialText(el.text, doc), onReady);
  ctx.textBaseline = 'top';
  ctx.fillStyle = '#000';
  if (el.w != null) migrateText(ctx, el, spec);
  const text = serialText(el.text, doc); // eski yazı dönüştürüldüyse yeni hâli
  const legacy = el.w != null; // yazı tipi henüz inmedi: bu kare eski düzenle çizilir
  const limit = legacy ? Math.max(8, dots(el.w)) : textLimit(el, doc);
  const lineHeight = Math.round(size * 1.2);
  // Numaralı yazı kelimenin ortasından bölünmez: 004, 001'den genişse "00 / 4" diye kırılmasın.
  let wrapAt = limit;
  if (text !== el.text) {
    for (const word of String(text).split(/\s+/)) wrapAt = Math.max(wrapAt, Math.ceil(ctx.measureText(word).width));
  }
  const lines = wrapLines(ctx, text, wrapAt);
  const widths = lines.map((line) => ctx.measureText(line).width);
  const w = legacy ? limit : Math.max(Math.round(size * 0.4), Math.ceil(Math.max(...widths)));
  let x = dots(el.x);
  // Numara baskıda düzenlemedekinden geniş ya da dar olabilir (9 → 10): ortalı yazı ortasında,
  // sağa yaslı yazı sağ kenarında kalsın. Konum, düzenlemede görünen numaraya göredir.
  if (!legacy && text !== el.text && doc && doc.no != null && el.align !== 'left') {
    const shownText = serialText(el.text, { ...doc, no: null });
    let shownAt = limit;
    for (const word of String(shownText).split(/\s+/)) shownAt = Math.max(shownAt, Math.ceil(ctx.measureText(word).width));
    const shown = wrapLines(ctx, shownText, shownAt);
    const w0 = Math.max(Math.round(size * 0.4), Math.ceil(Math.max(...shown.map((l) => ctx.measureText(l).width))));
    x += Math.round((w0 - w) * (el.align === 'right' ? 1 : 0.5));
  }
  const y = dots(el.y);
  lines.forEach((line, i) => {
    const lw = widths[i];
    const lx = el.align === 'center' ? x + (w - lw) / 2 : el.align === 'right' ? x + w - lw : x;
    ctx.fillText(line, Math.round(lx), y + i * lineHeight + Math.round(size * 0.1));
  });
  // wrap: satırın alt satıra indiği genişlik (etiket üzerindeki yazı alanı bununla hizalanır)
  return { x, y, w, h: Math.max(lineHeight, lines.length * lineHeight), wrap: limit };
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

function drawImageEl(ctx, el, onReady, smooth, doc) {
  const x = dots(el.x);
  const y = dots(el.y);
  const w = Math.max(8, dots(el.w));
  const h = Math.max(8, dots(el.h));
  const img = loadImage(el.src, onReady);
  if (!img) return drawPlaceholder(ctx, { x, y, w, h }, 'yükleniyor');
  // Renkli çıktı (PDF): fotoğraf yazıcının siyah-beyaz nokta deseni yerine kendi renkleriyle ve
  // tam çözünürlüğüyle çizilir. Yazıcıya giden veri bundan etkilenmez.
  if (doc && doc.color) {
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(img, x, y, w, h);
    return { x, y, w, h };
  }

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
    const bits = toMono(gray, w, h, el.mode, el.level ?? 128);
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

// ---------- Çerçeveler ----------
// Etiketin çevresine ya da bir bölümüne çizilen süs çerçeveleri. Çizim nokta
// birimleriyle yapılır; istenen genişlik ve yüksekliğe göre yeniden hesaplanır,
// bu yüzden çerçeve uzatılınca köşeleri ve desenleri bozulmaz.

export const BORDER_STYLES = [
  { id: 'line', name: 'Düz çizgi' },
  { id: 'round', name: 'Yuvarlak köşe' },
  { id: 'double', name: 'Çift çizgi' },
  { id: 'rdouble', name: 'Çift çizgi, yuvarlak' },
  { id: 'thick', name: 'Kalın ve ince' },
  { id: 'dashed', name: 'Kesikli' },
  { id: 'dotted', name: 'Noktalı' },
  { id: 'stitch', name: 'Dikişli' },
  { id: 'corners', name: 'Köşe işaretleri' },
  { id: 'c-thin', name: 'Köşe işareti, ince' },
  { id: 'c-bold', name: 'Köşe işareti, kalın' },
  { id: 'c-long', name: 'Köşe işareti, uzun' },
  { id: 'c-short', name: 'Köşe işareti, kısa' },
  { id: 'c-round', name: 'Köşe işareti, yuvarlak' },
  { id: 'c-double', name: 'Köşe işareti, çift' },
  { id: 'c-dot', name: 'Köşe işareti, noktalı' },
  { id: 'c-gap', name: 'Köşe işareti, ayrık' },
  { id: 'c-notch', name: 'Çentikli köşe' },
  { id: 'c-arc', name: 'Köşe kavsi' },
  { id: 'c-tri', name: 'Köşe üçgeni' },
  { id: 'c-quarter', name: 'Köşe çeyrek daire' },
  { id: 'c-square', name: 'Köşe karesi' },
  { id: 'c-cross', name: 'Köşe artısı' },
  { id: 'c-crop', name: 'Kesim işareti' },
  { id: 'c-frame', name: 'Çerçeve ve köşe' },
  { id: 'c2-diag', name: 'İki köşe, sol üst ve sağ alt' },
  { id: 'c2-anti', name: 'İki köşe, sağ üst ve sol alt' },
  { id: 'c2-top', name: 'İki köşe, üstte' },
  { id: 'c2-bottom', name: 'İki köşe, altta' },
  { id: 'c2-bold', name: 'İki köşe, kalın' },
  { id: 'c2-round', name: 'İki köşe, yuvarlak' },
  { id: 'c2-double', name: 'İki köşe, çift' },
  { id: 'c2-tri', name: 'İki köşe üçgeni' },
  { id: 'c2-quarter', name: 'İki köşe çeyrek daire' },
  { id: 'ticket', name: 'Bilet' },
  { id: 'scallop', name: 'Dantel' },
  { id: 'zigzag', name: 'Zikzak' },
  { id: 'shadow', name: 'Gölgeli' },
  { id: 'oval', name: 'Oval' },
  { id: 'coupon', name: 'Kupon' },
  { id: 'plaque', name: 'Plaket' },
  { id: 'bevel', name: 'Kesik köşe' },
  { id: 'tag', name: 'Askı etiketi' },
  { id: 'banner', name: 'Flama' },
  { id: 'bracket', name: 'Köşeli parantez' },
  { id: 'bars', name: 'Üst alt çizgi' },
  { id: 'side', name: 'Yan şerit' },
  { id: 'wave', name: 'Dalgalı' },
  { id: 'film', name: 'Film şeridi' },
  { id: 'pearl', name: 'İncili' },
  { id: 'stars', name: 'Yıldızlı' },
  { id: 'hearts', name: 'Kalpli' },
  { id: 'deco', name: 'Süslü köşe' },
];

// Köşe işaretleri: biçim, çizgi kalınlığı (kenar kalınlığının katı), kol uzunluğu (kısa kenarın
// oranı) ve hangi köşeler. corners: all (dördü), diag (sol üst + sağ alt), anti (sağ üst + sol alt),
// top, bottom.
const CORNER_MARKS = {
  'c-thin': { shape: 'L', lw: 1, arm: 0.18 },
  'c-bold': { shape: 'L', lw: 3, arm: 0.22 },
  'c-long': { shape: 'L', lw: 1.5, arm: 0.36 },
  'c-short': { shape: 'L', lw: 1.5, arm: 0.11 },
  'c-round': { shape: 'round', lw: 1.5, arm: 0.24 },
  'c-double': { shape: 'double', lw: 1, arm: 0.24 },
  'c-dot': { shape: 'dotL', lw: 1.5, arm: 0.22 },
  'c-gap': { shape: 'gap', lw: 1.5, arm: 0.26 },
  'c-notch': { shape: 'notch', lw: 1.5, arm: 0.24 },
  'c-arc': { shape: 'arc', lw: 1.2, arm: 0.2 },
  'c-tri': { shape: 'tri', arm: 0.2 },
  'c-quarter': { shape: 'quarter', arm: 0.16 },
  'c-square': { shape: 'square', arm: 0.1 },
  'c-cross': { shape: 'cross', lw: 1.2, arm: 0.2 },
  'c-crop': { shape: 'crop', lw: 1, arm: 0.24 },
  'c-frame': { shape: 'L', lw: 3, arm: 0.2, frame: true },
  'c2-diag': { shape: 'L', lw: 1.5, arm: 0.28, corners: 'diag' },
  'c2-anti': { shape: 'L', lw: 1.5, arm: 0.28, corners: 'anti' },
  'c2-top': { shape: 'L', lw: 1.5, arm: 0.28, corners: 'top' },
  'c2-bottom': { shape: 'L', lw: 1.5, arm: 0.28, corners: 'bottom' },
  'c2-bold': { shape: 'L', lw: 3, arm: 0.3, corners: 'diag' },
  'c2-round': { shape: 'round', lw: 1.5, arm: 0.3, corners: 'diag' },
  'c2-double': { shape: 'double', lw: 1, arm: 0.3, corners: 'diag' },
  'c2-tri': { shape: 'tri', arm: 0.24, corners: 'diag' },
  'c2-quarter': { shape: 'quarter', arm: 0.2, corners: 'anti' },
};

const CORNER_SETS = {
  all: ['tl', 'tr', 'br', 'bl'], diag: ['tl', 'br'], anti: ['tr', 'bl'], top: ['tl', 'tr'], bottom: ['bl', 'br'],
};

// Köşe işaretlerini çizer; seçim için kenardan içeri bandın kalınlığını döndürür.
function paintCornerMarks(ctx, spec, x, y, w, h, t) {
  const lw = Math.max(1, t * (spec.lw || 1));
  const arm = Math.max(lw * 3, Math.min(w, h) * spec.arm);
  const a = lw / 2;
  ctx.lineWidth = lw;
  ctx.lineCap = 'butt';
  if (spec.frame) {
    const thin = Math.max(1, t * 0.6);
    ctx.lineWidth = thin;
    const g = lw + thin;
    ctx.strokeRect(x + g, y + g, w - 2 * g, h - 2 * g);
    ctx.lineWidth = lw;
  }
  const corners = {
    tl: [x, y, 1, 1], tr: [x + w, y, -1, 1], br: [x + w, y + h, -1, -1], bl: [x, y + h, 1, -1],
  };
  const stroke = (pts) => {
    ctx.beginPath();
    ctx.moveTo(...pts[0]);
    for (const p of pts.slice(1)) ctx.lineTo(...p);
    ctx.stroke();
  };
  const quadrant = (sx, sy) => (sx > 0 ? (sy > 0 ? 0 : 1.5) : (sy > 0 ? 0.5 : 1)) * Math.PI;
  let band = lw;
  for (const key of CORNER_SETS[spec.corners || 'all']) {
    const [X, Y, sx, sy] = corners[key];
    const cx = X + sx * a; // çizgi kenarın içinde kalsın
    const cy = Y + sy * a;
    switch (spec.shape) {
      case 'round': {
        const r = arm * 0.45;
        ctx.beginPath();
        ctx.moveTo(cx + sx * arm, cy);
        ctx.arcTo(cx, cy, cx, cy + sy * arm, r);
        ctx.lineTo(cx, cy + sy * arm);
        ctx.stroke();
        break;
      }
      case 'double': {
        const g = lw * 2.2;
        stroke([[cx + sx * arm, cy], [cx, cy], [cx, cy + sy * arm]]);
        stroke([[cx + sx * (g + arm * 0.7), cy + sy * g], [cx + sx * g, cy + sy * g], [cx + sx * g, cy + sy * (g + arm * 0.7)]]);
        band = g + lw;
        break;
      }
      case 'dotL': {
        stroke([[cx + sx * arm, cy], [cx, cy], [cx, cy + sy * arm]]);
        ctx.beginPath();
        const off = Math.max(arm * 0.42, lw * 3.2);
        ctx.arc(cx + sx * off, cy + sy * off, Math.max(1.5, lw * 0.95), 0, Math.PI * 2);
        ctx.fill();
        break;
      }
      case 'gap': {
        const g = arm * 0.28;
        stroke([[cx + sx * g, cy], [cx + sx * arm, cy]]);
        stroke([[cx, cy + sy * g], [cx, cy + sy * arm]]);
        break;
      }
      case 'notch': {
        const k = arm * 0.32;
        stroke([[cx + sx * arm, cy], [cx + sx * k, cy], [cx + sx * k, cy + sy * k], [cx, cy + sy * k], [cx, cy + sy * arm]]);
        break;
      }
      case 'arc': {
        const q = quadrant(sx, sy);
        for (const r of [arm, arm * 0.62]) {
          ctx.beginPath();
          ctx.arc(X, Y, r - a, q, q + Math.PI / 2);
          ctx.stroke();
        }
        break;
      }
      case 'tri': {
        ctx.beginPath();
        ctx.moveTo(X, Y);
        ctx.lineTo(X + sx * arm, Y);
        ctx.lineTo(X, Y + sy * arm);
        ctx.closePath();
        ctx.fill();
        band = arm * 0.4;
        break;
      }
      case 'quarter': {
        const q = quadrant(sx, sy);
        ctx.beginPath();
        ctx.moveTo(X, Y);
        ctx.arc(X, Y, arm, q, q + Math.PI / 2);
        ctx.closePath();
        ctx.fill();
        band = arm * 0.6;
        break;
      }
      case 'square': {
        const q = Math.max(lw * 2, arm);
        ctx.fillRect(sx > 0 ? X : X - q, sy > 0 ? Y : Y - q, q, q);
        band = q;
        break;
      }
      case 'cross': {
        const m = arm * 0.55;
        const px = X + sx * m;
        const py = Y + sy * m;
        const len = arm * 0.42;
        stroke([[px - len, py], [px + len, py]]);
        stroke([[px, py - len], [px, py + len]]);
        band = m;
        break;
      }
      case 'crop': {
        const g = arm * 0.3;
        stroke([[X, Y + sy * g], [X + sx * arm, Y + sy * g]]);
        stroke([[X + sx * g, Y], [X + sx * g, Y + sy * arm]]);
        band = g + lw;
        break;
      }
      default:
        stroke([[cx + sx * arm, cy], [cx, cy], [cx, cy + sy * arm]]);
    }
  }
  return band;
}

export const borderName = (id) => (BORDER_STYLES.find((b) => b.id === id) || BORDER_STYLES[0]).name;

function roundRectPath(ctx, x, y, w, h, r) {
  const q = Math.max(0, Math.min(r, w / 2, h / 2));
  ctx.beginPath();
  ctx.moveTo(x + q, y);
  ctx.arcTo(x + w, y, x + w, y + h, q);
  ctx.arcTo(x + w, y + h, x, y + h, q);
  ctx.arcTo(x, y + h, x, y, q);
  ctx.arcTo(x, y, x + w, y, q);
  ctx.closePath();
}

// Bir kenar boyunca eşit aralıklı n adım: desen köşelerde yarım kalmasın diye
// adım sayısı kenar uzunluğuna göre tam sayıya yuvarlanır.
const stepsFor = (len, step) => Math.max(1, Math.round(len / step));

// Çerçeveyi (x, y, w, h) dikdörtgeninin içine çizer. t: çizgi kalınlığı (nokta).
// Dönen değer çerçevenin kenardan içeri doğru kapladığı bant kalınlığıdır.
export function paintBorder(ctx, style, x, y, w, h, t) {
  ctx.save();
  ctx.strokeStyle = '#000';
  ctx.fillStyle = '#000';
  ctx.lineJoin = 'miter';
  ctx.lineWidth = t;
  const rect = (inset, lw = t) => {
    ctx.lineWidth = lw;
    ctx.strokeRect(x + inset + lw / 2, y + inset + lw / 2, w - 2 * inset - lw, h - 2 * inset - lw);
  };
  const rounded = (inset, lw, r) => {
    ctx.lineWidth = lw;
    roundRectPath(ctx, x + inset + lw / 2, y + inset + lw / 2, w - 2 * inset - lw, h - 2 * inset - lw, r);
    ctx.stroke();
  };
  const radius = Math.min(Math.min(w, h) * 0.18, 28);
  let band = t;

  if (CORNER_MARKS[style]) {
    band = paintCornerMarks(ctx, CORNER_MARKS[style], x, y, w, h, t);
  } else if (style === 'round') {
    rounded(0, t, radius);
  } else if (style === 'double') {
    rect(0);
    rect(t * 2);
    band = t * 3;
  } else if (style === 'rdouble') {
    rounded(0, t, radius);
    rounded(t * 2, t, Math.max(2, radius - t * 2));
    band = t * 3;
  } else if (style === 'thick') {
    rect(0, t * 3);
    rect(t * 4.5, Math.max(1, t));
    band = t * 5.5;
  } else if (style === 'dashed') {
    // Her kenarda tam sayıda çizgi olsun diye aralık kenara göre ayarlanır.
    const lw = t;
    const side = (x0, y0, x1, y1) => {
      const len = Math.hypot(x1 - x0, y1 - y0);
      const n = stepsFor(len, t * 7);
      const unit = len / (n * 7 - 3); // 4 birim çizgi, 3 birim boşluk; iki uç çizgiyle biter
      ctx.setLineDash([unit * 4, unit * 3]);
      ctx.beginPath();
      ctx.moveTo(x0, y0);
      ctx.lineTo(x1, y1);
      ctx.stroke();
    };
    ctx.lineWidth = lw;
    ctx.lineCap = 'butt';
    const a = lw / 2;
    side(x, y + a, x + w, y + a);
    side(x + w - a, y, x + w - a, y + h);
    side(x + w, y + h - a, x, y + h - a);
    side(x + a, y + h, x + a, y);
    ctx.setLineDash([]);
  } else if (style === 'dotted') {
    const r = Math.max(1.5, t * 1.1);
    const dots = (x0, y0, x1, y1) => {
      const n = stepsFor(Math.hypot(x1 - x0, y1 - y0), r * 4);
      for (let i = 0; i < n; i++) {
        ctx.beginPath();
        ctx.arc(x0 + ((x1 - x0) * i) / n, y0 + ((y1 - y0) * i) / n, r, 0, Math.PI * 2);
        ctx.fill();
      }
    };
    dots(x + r, y + r, x + w - r, y + r);
    dots(x + w - r, y + r, x + w - r, y + h - r);
    dots(x + w - r, y + h - r, x + r, y + h - r);
    dots(x + r, y + h - r, x + r, y + r);
    band = r * 2;
  } else if (style === 'stitch') {
    rounded(0, t, radius);
    ctx.setLineDash([t * 3, t * 2.5]);
    rounded(t * 2.5, Math.max(1, t * 0.75), Math.max(2, radius - t * 2.5));
    ctx.setLineDash([]);
    band = t * 3.5;
  } else if (style === 'corners') {
    const lw = t * 1.5;
    const arm = Math.max(lw * 3, Math.min(w, h) * 0.24);
    const a = lw / 2;
    ctx.lineWidth = lw;
    ctx.lineCap = 'butt';
    for (const [cx, cy, sx, sy] of [[x + a, y + a, 1, 1], [x + w - a, y + a, -1, 1], [x + w - a, y + h - a, -1, -1], [x + a, y + h - a, 1, -1]]) {
      ctx.beginPath();
      ctx.moveTo(cx + sx * arm, cy);
      ctx.lineTo(cx, cy);
      ctx.lineTo(cx, cy + sy * arm);
      ctx.stroke();
    }
    band = lw;
  } else if (style === 'ticket') {
    // Köşeleri içe doğru oyulmuş bilet biçimi.
    const a = t / 2;
    const r = Math.min(radius, Math.min(w, h) / 3);
    const L = x + a, T = y + a, R = x + w - a, B = y + h - a;
    ctx.beginPath();
    ctx.moveTo(L + r, T);
    ctx.lineTo(R - r, T);
    ctx.arc(R, T, r, Math.PI, Math.PI / 2, true);
    ctx.lineTo(R, B - r);
    ctx.arc(R, B, r, -Math.PI / 2, Math.PI, true);
    ctx.lineTo(L + r, B);
    ctx.arc(L, B, r, 0, -Math.PI / 2, true);
    ctx.lineTo(L, T + r);
    ctx.arc(L, T, r, Math.PI / 2, 0, true);
    ctx.closePath();
    ctx.stroke();
    band = r;
  } else if (style === 'scallop') {
    // Kenarlar boyunca dışa bakan yarım daireler.
    const R0 = Math.max(4, t * 3.5);
    const nx = stepsFor(w - 2 * R0, 2 * R0);
    const ny = stepsFor(h - 2 * R0, 2 * R0);
    const rx = (w - t) / (2 * (nx + 1));
    const ry = (h - t) / (2 * (ny + 1));
    const a = t / 2;
    ctx.beginPath();
    for (let i = 0; i < nx; i++) {
      const cx = x + a + rx * (2 * i + 2);
      ctx.moveTo(cx - rx, y + a + rx);
      ctx.arc(cx, y + a + rx, rx, Math.PI, 0);
      ctx.moveTo(cx + rx, y + h - a - rx);
      ctx.arc(cx, y + h - a - rx, rx, 0, Math.PI);
    }
    for (let i = 0; i < ny; i++) {
      const cy = y + a + ry * (2 * i + 2);
      ctx.moveTo(x + a + ry, cy + ry);
      ctx.arc(x + a + ry, cy, ry, Math.PI / 2, -Math.PI / 2);
      ctx.moveTo(x + w - a - ry, cy - ry);
      ctx.arc(x + w - a - ry, cy, ry, -Math.PI / 2, Math.PI / 2);
    }
    ctx.stroke();
    band = Math.max(rx, ry) + t;
  } else if (style === 'zigzag') {
    const amp = Math.max(3, t * 2.5);
    const a = t / 2;
    const nx = stepsFor(w - 2 * amp, amp * 2) * 2;
    const ny = stepsFor(h - 2 * amp, amp * 2) * 2;
    const L = x + a, T = y + a, R = x + w - a, B = y + h - a;
    ctx.beginPath();
    ctx.moveTo(L + amp, T + amp);
    for (let i = 1; i <= nx; i++) ctx.lineTo(L + amp + ((R - L - 2 * amp) * i) / nx, T + (i % 2 ? 0 : amp));
    for (let i = 1; i <= ny; i++) ctx.lineTo(R - (i % 2 ? 0 : amp), T + amp + ((B - T - 2 * amp) * i) / ny);
    for (let i = 1; i <= nx; i++) ctx.lineTo(R - amp - ((R - L - 2 * amp) * i) / nx, B - (i % 2 ? 0 : amp));
    for (let i = 1; i <= ny; i++) ctx.lineTo(L + (i % 2 ? 0 : amp), B - amp - ((B - T - 2 * amp) * i) / ny);
    ctx.closePath();
    ctx.stroke();
    band = amp + t;
  } else if (style === 'shadow') {
    const sh = Math.max(2, Math.round(t * 2.5));
    ctx.lineWidth = t;
    ctx.strokeRect(x + t / 2, y + t / 2, w - sh - t, h - sh - t);
    ctx.fillRect(x + sh, y + h - sh, w - sh, sh);
    ctx.fillRect(x + w - sh, y + sh, sh, h - sh);
    band = sh + t;
  } else if (style === 'oval') {
    ctx.beginPath();
    ctx.ellipse(x + w / 2, y + h / 2, (w - t) / 2, (h - t) / 2, 0, 0, Math.PI * 2);
    ctx.stroke();
    band = Math.min(w, h) * 0.15;
  } else if (style === 'coupon') {
    // Kesilip alınan kupon: yuvarlak köşeli kesikli çizgi.
    ctx.lineCap = 'butt';
    ctx.setLineDash([t * 3.5, t * 2.5]);
    rounded(0, t, radius);
    ctx.setLineDash([]);
  } else if (style === 'plaque') {
    // Plaket: köşeleri içe oyuk dış çizgi, içinde ince bir ikinci çizgi.
    const a = t / 2;
    const q = Math.min(radius * 0.8, Math.min(w, h) / 4);
    const L = x + a, T = y + a, R = x + w - a, B = y + h - a;
    const shape = (i, r0) => {
      ctx.beginPath();
      ctx.moveTo(L + i + r0, T + i);
      ctx.lineTo(R - i - r0, T + i);
      ctx.arc(R - i, T + i, r0, Math.PI, Math.PI / 2, true);
      ctx.lineTo(R - i, B - i - r0);
      ctx.arc(R - i, B - i, r0, -Math.PI / 2, Math.PI, true);
      ctx.lineTo(L + i + r0, B - i);
      ctx.arc(L + i, B - i, r0, 0, -Math.PI / 2, true);
      ctx.lineTo(L + i, T + i + r0);
      ctx.arc(L + i, T + i, r0, Math.PI / 2, 0, true);
      ctx.closePath();
      ctx.stroke();
    };
    ctx.lineWidth = t * 1.5;
    shape(t * 0.25, q);
    ctx.lineWidth = Math.max(1, t * 0.6);
    shape(t * 2.6, q);
    band = q + t * 2.6;
  } else if (style === 'bevel') {
    const a = t / 2;
    const c = Math.min(radius, Math.min(w, h) / 3);
    const L = x + a, T = y + a, R = x + w - a, B = y + h - a;
    ctx.beginPath();
    ctx.moveTo(L + c, T); ctx.lineTo(R - c, T); ctx.lineTo(R, T + c); ctx.lineTo(R, B - c);
    ctx.lineTo(R - c, B); ctx.lineTo(L + c, B); ctx.lineTo(L, B - c); ctx.lineTo(L, T + c);
    ctx.closePath();
    ctx.stroke();
    band = Math.max(t, c * 0.45);
  } else if (style === 'tag') {
    // Askı etiketi: sol tarafı sivrilen gövde ve ip deliği.
    const a = t / 2;
    const L = x + a, T = y + a, R = x + w - a, B = y + h - a;
    const nose = Math.min(w * 0.22, (B - T) * 0.5);
    const rr = Math.min(radius * 0.6, (B - T) / 4);
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(L + nose, T);
    ctx.lineTo(R - rr, T);
    ctx.arcTo(R, T, R, T + rr, rr);
    ctx.lineTo(R, B - rr);
    ctx.arcTo(R, B, R - rr, B, rr);
    ctx.lineTo(L + nose, B);
    ctx.lineTo(L, (T + B) / 2);
    ctx.closePath();
    ctx.stroke();
    const hole = Math.max(t * 1.6, Math.min(nose * 0.2, (B - T) * 0.09));
    ctx.beginPath();
    ctx.arc(L + nose * 0.82, (T + B) / 2, hole, 0, Math.PI * 2);
    ctx.stroke();
    band = t;
  } else if (style === 'banner') {
    // Flama: iki ucu kırlangıç kuyruğu gibi çentikli şerit.
    const a = t / 2;
    const L = x + a, T = y + a, R = x + w - a, B = y + h - a;
    const notch = Math.min(w * 0.1, (B - T) * 0.4);
    ctx.lineJoin = 'miter';
    ctx.beginPath();
    ctx.moveTo(L, T); ctx.lineTo(R, T); ctx.lineTo(R - notch, (T + B) / 2); ctx.lineTo(R, B);
    ctx.lineTo(L, B); ctx.lineTo(L + notch, (T + B) / 2);
    ctx.closePath();
    ctx.stroke();
    band = t;
  } else if (style === 'bracket') {
    // İki yanda köşeli parantez: [   ]
    const lw = t * 1.5;
    const a = lw / 2;
    const arm = Math.max(lw * 3, Math.min(w * 0.12, h * 0.35));
    ctx.lineWidth = lw;
    ctx.lineCap = 'butt';
    for (const [bx, s] of [[x + a, 1], [x + w - a, -1]]) {
      ctx.beginPath();
      ctx.moveTo(bx + s * arm, y + a); ctx.lineTo(bx, y + a); ctx.lineTo(bx, y + h - a); ctx.lineTo(bx + s * arm, y + h - a);
      ctx.stroke();
    }
    band = lw;
  } else if (style === 'bars') {
    // Üstte ve altta kalın, hemen içinde ince çizgi.
    const thick = t * 2.5;
    const thin = Math.max(1, Math.round(t * 0.7));
    ctx.fillRect(x, y, w, thick);
    ctx.fillRect(x, y + h - thick, w, thick);
    ctx.fillRect(x, y + thick + t, w, thin);
    ctx.fillRect(x, y + h - thick - t - thin, w, thin);
    band = thick + t + thin;
  } else if (style === 'side') {
    // Solda dolu bir şerit, çevresinde ince çizgi.
    rect(0);
    const bar = Math.max(t * 3, Math.min(w * 0.07, 24));
    ctx.fillRect(x, y, bar, h);
    band = t;
  } else if (style === 'wave') {
    // Kenarlar boyunca yumuşak dalga.
    const amp = Math.max(2, t * 1.6);
    const a = t / 2 + amp;
    const L = x + a, T = y + a, R = x + w - a, B = y + h - a;
    const nx = stepsFor(R - L, amp * 7);
    const ny = stepsFor(B - T, amp * 7);
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(L, T);
    const run = (x0, y0, x1, y1, n, ox, oy) => {
      for (let i = 0; i < n; i++) {
        const xa = x0 + ((x1 - x0) * i) / n, ya = y0 + ((y1 - y0) * i) / n;
        const xb = x0 + ((x1 - x0) * (i + 1)) / n, yb = y0 + ((y1 - y0) * (i + 1)) / n;
        const s = i % 2 ? 1 : -1;
        ctx.quadraticCurveTo((xa + xb) / 2 + ox * amp * 2 * s, (ya + yb) / 2 + oy * amp * 2 * s, xb, yb);
      }
    };
    run(L, T, R, T, nx, 0, 1);
    run(R, T, R, B, ny, -1, 0);
    run(R, B, L, B, nx, 0, -1);
    run(L, B, L, T, ny, 1, 0);
    ctx.closePath();
    ctx.stroke();
    band = amp * 2 + t;
  } else if (style === 'film') {
    // Film şeridi: üstte ve altta delikli dolu bant.
    const bh = Math.max(t * 4, Math.min(h * 0.14, 30));
    ctx.fillRect(x, y, w, bh);
    ctx.fillRect(x, y + h - bh, w, bh);
    const hw = bh * 0.5;
    const n = stepsFor(w, hw * 2.2);
    const step = w / n;
    ctx.fillStyle = '#fff';
    for (let i = 0; i < n; i++) {
      const hx = x + step * i + (step - hw) / 2;
      ctx.fillRect(Math.round(hx), Math.round(y + bh * 0.25), Math.round(hw), Math.round(bh * 0.5));
      ctx.fillRect(Math.round(hx), Math.round(y + h - bh * 0.75), Math.round(hw), Math.round(bh * 0.5));
    }
    ctx.fillStyle = '#000';
    band = bh;
  } else if (style === 'pearl') {
    // İnce çizginin içinde bir sıra inci.
    rounded(0, Math.max(1, t * 0.8), radius);
    const rr = Math.max(1.5, t * 0.9);
    const inset = t * 0.8 + rr * 2.2;
    const beads = (x0, y0, x1, y1) => {
      const n = stepsFor(Math.hypot(x1 - x0, y1 - y0), rr * 3.6);
      for (let i = 0; i < n; i++) {
        ctx.beginPath();
        ctx.arc(x0 + ((x1 - x0) * i) / n, y0 + ((y1 - y0) * i) / n, rr, 0, Math.PI * 2);
        ctx.fill();
      }
    };
    const L = x + inset, T = y + inset, R = x + w - inset, B = y + h - inset;
    beads(L, T, R, T); beads(R, T, R, B); beads(R, B, L, B); beads(L, B, L, T);
    band = inset + rr;
  } else if (style === 'stars' || style === 'hearts') {
    // İnce çerçeve; dört köşesinde yıldız ya da kalp.
    const s = Math.max(t * 4, Math.min(Math.min(w, h) * 0.13, 30));
    const m = s * 0.55;
    const lw = Math.max(1, t);
    const a = lw / 2;
    const L = x + m, T = y + m, R = x + w - m, B = y + h - m;
    ctx.lineWidth = lw;
    ctx.lineCap = 'butt';
    const gap = s * 0.85;
    ctx.beginPath();
    ctx.moveTo(L + gap, T); ctx.lineTo(R - gap, T);
    ctx.moveTo(R, T + gap); ctx.lineTo(R, B - gap);
    ctx.moveTo(R - gap, B); ctx.lineTo(L + gap, B);
    ctx.moveTo(L, B - gap); ctx.lineTo(L, T + gap);
    ctx.stroke();
    const star = (cx, cy) => {
      ctx.beginPath();
      for (let i = 0; i < 10; i++) {
        const rad = i % 2 ? s * 0.26 : s * 0.62;
        const ang = -Math.PI / 2 + (i * Math.PI) / 5;
        ctx.lineTo(cx + rad * Math.cos(ang), cy + rad * Math.sin(ang));
      }
      ctx.closePath();
      ctx.fill();
    };
    const heart = (cx, cy) => {
      const k = s * 0.6;
      ctx.beginPath();
      ctx.moveTo(cx, cy + k * 0.9);
      ctx.bezierCurveTo(cx - k * 1.5, cy - k * 0.1, cx - k * 0.75, cy - k * 1.15, cx, cy - k * 0.35);
      ctx.bezierCurveTo(cx + k * 0.75, cy - k * 1.15, cx + k * 1.5, cy - k * 0.1, cx, cy + k * 0.9);
      ctx.closePath();
      ctx.fill();
    };
    for (const [cx, cy] of [[L, T], [R, T], [R, B], [L, B]]) (style === 'stars' ? star : heart)(cx, cy);
    band = m + s * 0.65;
  } else if (style === 'deco') {
    // Süslü köşe: ince çerçeve, köşelerde içe kıvrılan çeyrek daireler ve nokta.
    const lw = Math.max(1, t);
    const q = Math.max(t * 4, Math.min(Math.min(w, h) * 0.16, 34));
    ctx.lineWidth = lw;
    const a = lw / 2;
    const L = x + a, T = y + a, R = x + w - a, B = y + h - a;
    ctx.beginPath();
    ctx.moveTo(L + q, T); ctx.lineTo(R - q, T);
    ctx.moveTo(R, T + q); ctx.lineTo(R, B - q);
    ctx.moveTo(R - q, B); ctx.lineTo(L + q, B);
    ctx.moveTo(L, B - q); ctx.lineTo(L, T + q);
    ctx.stroke();
    for (const [cx, cy, a0] of [[L, T, 0], [R, T, Math.PI / 2], [R, B, Math.PI], [L, B, -Math.PI / 2]]) {
      ctx.beginPath();
      ctx.arc(cx, cy, q, a0, a0 + Math.PI / 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(cx, cy, q * 0.55, a0, a0 + Math.PI / 2);
      ctx.stroke();
      const mid = a0 + Math.PI / 4;
      ctx.beginPath();
      ctx.arc(cx + q * 1.35 * Math.cos(mid), cy + q * 1.35 * Math.sin(mid), Math.max(1.5, lw * 1.1), 0, Math.PI * 2);
      ctx.fill();
    }
    band = q * 1.1;
  } else {
    rect(0);
  }
  ctx.restore();
  return band;
}

function drawBorderEl(ctx, el) {
  const x = dots(el.x);
  const y = dots(el.y);
  const w = Math.max(16, dots(el.w));
  const h = Math.max(16, dots(el.h));
  const t = Math.max(1, Math.round((el.thickness || 0.5) * DPMM));
  // band: çerçevenin kenardan içeri kapladığı kalınlık; yalnızca bu banda dokunmak ögeyi seçer.
  const band = paintBorder(ctx, el.style, x, y, w, h, t);
  return { x, y, w, h, band };
}

function drawElement(ctx, el, onAssetReady, smooth, doc) {
  if (el.type === 'text') return drawText(ctx, el, onAssetReady, doc);
  if (el.type === 'qr') return drawQr(ctx, { ...el, text: serialText(el.text, doc) });
  if (el.type === 'barcode') return drawBarcode(ctx, { ...el, text: serialText(el.text, doc) });
  if (el.type === 'image') return drawImageEl(ctx, el, onAssetReady, smooth, doc);
  if (el.type === 'icon') return drawIconEl(ctx, el);
  if (el.type === 'border') return drawBorderEl(ctx, el);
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
      box = drawElement(ctx, el, onAssetReady, smooth, doc);
    } else {
      scratch ||= document.createElement('canvas').getContext('2d');
      const size = drawElement(scratch, el, null, smooth, doc);
      if (size) {
        const px = Math.floor(size.x + size.w / 2);
        const py = Math.floor(size.y + size.h / 2);
        ctx.translate(px, py);
        ctx.rotate((rot * Math.PI) / 180);
        ctx.translate(-px, -py);
        box = drawElement(ctx, el, onAssetReady, smooth, doc);
        if (box) Object.assign(box, { rot, px, py });
      }
    }
    ctx.restore();
    if (box) boxes.set(el.id, box);
  }
  // Kesim çizgileri (parçalar ayrı tasarlanıyorsa): ögelerin üstüne, basılacak noktalar olarak
  const cuts = cutsOf(doc);
  if (cuts && !cuts.repeat) {
    ctx.fillStyle = '#000';
    for (const [x, y, w, hh] of cutRects(dots(doc.width), dots(doc.height), cuts.cols, cuts.rows, cuts.style)) {
      ctx.fillRect(x, y, w, hh);
    }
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
  const migratedBefore = migrations;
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

  // migrated: bu çizimde eski biçimli bir yazı yeni biçime çevrildi (belge değişti)
  return { mono, width, height, boxes, migrated: migrations > migratedBefore };
}

// PDF için: aynı çizim, yüksek çözünürlükte ve yumuşak kenarlı (varsayılan 12 nokta/mm ≈ 300 dpi).
// Yazıcıya giden siyah-beyaz baskıdan farklı olarak gri tonlar korunur.
export function renderExport(canvas, doc, pxPerMm = 12) {
  const baseW = dots(doc.width);
  const baseH = dots(doc.height);
  const width = Math.max(1, Math.round(doc.width * pxPerMm));
  const height = Math.max(1, Math.round(doc.height * pxPerMm));
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  ctx.setTransform(width / baseW, 0, 0, height / baseH, 0, 0);
  ctx.imageSmoothingQuality = 'high';
  paint(ctx, doc, null, true);
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  return { width, height, rgba: ctx.getImageData(0, 0, width, height).data };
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
