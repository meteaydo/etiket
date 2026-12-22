// Arayüz: etiket tasarımı, önizleme, yazıcı bağlantısı ve yazdırma.

import { Printer } from './printer.js';
import { TEMPLATES, TEMPLATE_CATS, buildTemplate, templateIndex, searchTemplates } from './templates.js';
import { MODELS, DEFAULT_MODEL, getModel, detectModel, modelTitle, modelCalib } from './models.js';
import { prepareJob, runJob, rotateCW } from './drivers.js';
import { isNativeApp, createNativeBluetooth, capacitorBluetoothPlugin } from './ble-native.js';
import { leftMargin, countBlack, toGray, threshold } from './raster.js';
import { PAPERS, sheetLayout, pagesFor, makePdf, toGrayBytes } from './pdf.js';
import { cutsOf, tileMono, tileMonos, drawCutsMono, cutRects, CUT_MAX } from './cuts.js';
import { hasSerial, serialOf, seriesNumbers, seriesPages, formatNo, SERIAL_TOKEN, SERIAL_MAX } from './serial.js';
import {
  renderLabel, renderPreview, renderExport, ensureFonts, paintIcon, DPMM, FONT_LIST, fontOf,
  boundsOf, boxContains, normAngle, paintBorder, BORDER_STYLES, borderName,
} from './render.js';

const STORE_KEY = 'etiket-yazici.v1';
const TYPE_NAMES = { text: 'Metin', qr: 'QR kod', barcode: 'Barkod', image: 'Görsel', icon: 'Simge', border: 'Çerçeve' };
const TYPE_ICONS = { text: 'i-text', qr: 'i-qr', barcode: 'i-barcode', image: 'i-image', icon: 'i-shapes', border: 'i-frame' };
const FRAME_NAMES = { none: 'Yok', ban: 'Yasak', tri: 'Uyarı', disc: 'Zorunlu', dia: 'Karo' };
const TAB_TITLES = { edit: 'Düzenle', settings: 'Ayarlar' };
const MEDIA_NAMES = { gap: 'Aralıklı', continuous: 'Sürekli rulo', mark: 'Siyah işaretli' };
const MEDIA_SHORT = { gap: 'Aralıklı', continuous: 'Sürekli', mark: 'İşaretli' }; // Ayarlar'daki dar düğmeler için

const $ = (id) => document.getElementById(id);
const snap = (mm, step = 0.5) => Math.round(mm / step) * step;
const r3 = (v) => Math.round(v * 1000) / 1000;
const newId = () => Math.random().toString(36).slice(2, 10);
const wide = window.matchMedia('(min-width: 900px)');

function h(tag, props = {}, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (k === 'class') el.className = v;
    else if (k in el) el[k] = v;
    else el.setAttribute(k, v);
  }
  el.append(...kids.flat().filter((x) => x != null));
  return el;
}

function icon(name) {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('class', 'ic');
  svg.setAttribute('aria-hidden', 'true');
  const use = document.createElementNS('http://www.w3.org/2000/svg', 'use');
  use.setAttribute('href', `#${name}`);
  svg.append(use);
  return svg;
}

// Sayı alanını "− değer +" düğmeleriyle sarar: telefonda klavye açmadan ayar yapılır.
function stepper(input) {
  const bump = (dir) => {
    try {
      if (dir > 0) input.stepUp(); else input.stepDown();
    } catch { return; }
    input.dispatchEvent(new Event('input', { bubbles: true }));
    input.dispatchEvent(new Event('change', { bubbles: true }));
  };
  const name = input.getAttribute('aria-label') || '';
  const wrap = h('div', { class: 'stepper' });
  if (input.parentNode) input.replaceWith(wrap);
  wrap.append(
    h('button', { type: 'button', 'aria-label': `${name} azalt`, onclick: () => bump(-1) }, '−'),
    input,
    h('button', { type: 'button', 'aria-label': `${name} artır`, onclick: () => bump(1) }, '+'),
  );
  return wrap;
}

// ---------- Durum ----------

function defaults() {
  return {
    doc: {
      width: 40,
      height: 30,
      media: 'gap',
      elements: [
        { id: newId(), type: 'text', x: 3, y: 5, w: 34, size: 7, bold: true, align: 'center', font: 'inter', text: 'Merhaba', rot: 0 },
        { id: newId(), type: 'text', x: 3, y: 16, w: 34, size: 3, bold: false, align: 'center', font: 'inter', text: 'Bu yazıya dokunup düzenleyin', rot: 0 },
      ],
    },
    settings: {
      density: 10, speed: 3, copies: 1,
      // M108'de rulo sağa dayalı durur; etiketin sağ kenarı kafanın 47,5 mm'sine gelir (ölçüldü).
      headDots: 384, align: 'right', offsetMm: -0.5, calib: 2,
      chunk: 128, delay: 20, withResponse: false,
      smooth: true, // yalnızca ekrandaki önizlemeyi etkiler
      rulers: false, // milimetre cetvelleri
      iconText: false, // simge eklerken adını da metin olarak ekle
      printerName: '', // son bağlanılan yazıcının yayınladığı Bluetooth adı (seri numarası)
      printerNick: '', // kullanıcının yazıcıya verdiği ad
      // PDF olarak kaydetme: kağıt, yön, sayfayı doldur ya da belirli sayıda, boşluklar (mm), kesim çizgisi
      // kenar boşlukları (üst, sağ, alt, sol) ve etiketler arası (yatay, dikey) mm; yerleşim: ortala / sol üst
      pdf: { paper: 'a4', orient: 'auto', mode: 'fill', count: 10, margins: { top: 8, right: 8, bottom: 8, left: 8 },
        gapX: 2, gapY: 2, align: 'center', cut: true, color: false },
      model: 'auto', // seçilen yazıcı modeli; 'auto' ise Bluetooth adından tanınır
      detected: '', // son bağlanılan yazıcının adından tanınan model
      flip: false, // baskıyı 180° çevir
      calibs: {}, // diğer modellerin kafa genişliği, hizalama ve çevirme ayarları
    },
  };
}

function load() {
  const base = defaults();
  try {
    const saved = JSON.parse(localStorage.getItem(STORE_KEY));
    if (saved?.doc?.elements) {
      for (const el of saved.doc.elements) el.rot ??= 0; // döndürme sonradan eklendi
      // Eski sürüm ruloyu ortada sayıyordu; o hizalama ayarı yeni varsayılanla değiştirilir.
      if (saved.settings && saved.settings.calib !== 2) {
        delete saved.settings.align;
        delete saved.settings.offsetMm;
      }
      return {
        doc: { ...base.doc, ...saved.doc },
        settings: { ...base.settings, ...saved.settings },
        design: saved.design || null, // açık olan kayıtlı tasarım: { id, name }
      };
    }
  } catch { /* kayıt yoksa ya da bozuksa varsayılanla başla */ }
  return { ...base, design: null };
}

const state = load();
const history = [JSON.stringify(state.doc)];
let selection = [];      // seçili ögelerin kimlikleri
let enteredGroup = null; // içine girilen grup: üyeleri tek tek seçilir
let multiMode = false;   // çoklu seçim düğmesi açık mı
let rendered = null;
let busy = false;
let activeTab = 'edit';

const printer = new Printer();
const canvas = $('label');
const overlay = $('overlay');
const sel = $('sel');
const handle = $('handle');

// Yakınlaştırma ve kaydırma (kaydedilmez; her açılışta etiket ekrana sığar).
const view = { zoom: 1, panX: 0, panY: 0, padLeft: 12, padTop: 12, availW: 0, availH: 0 };

const future = []; // geri alınan adımlar; yeni bir değişiklik yapılınca boşalır

function syncEditButtons() {
  $('btnUndo').disabled = history.length < 2;
  $('btnRedo').disabled = !future.length;
  $('btnCopy').disabled = !selection.length;
  $('btnPaste').disabled = !clipboard;
}

function store() {
  try {
    localStorage.setItem(STORE_KEY, JSON.stringify(state));
  } catch { /* depolama dolu ya da kapalı: tasarım yalnızca bu sekmede kalır */ }
}

// Bekleyen değişikliği geçmişe işler ve kaydeder.
let saveTimer = 0;
function commit() {
  clearTimeout(saveTimer);
  saveTimer = 0;
  const json = JSON.stringify(state.doc);
  if (json !== history.at(-1)) {
    history.push(json);
    if (history.length > 60) history.shift();
    future.length = 0;
  }
  syncEditButtons();
  store();
}

function persist() {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(commit, 300);
}

function restore(json) {
  if (editingId) {
    editingId = null;
    editor.hidden = true;
    document.body.classList.remove('editing-text');
  }
  state.doc = JSON.parse(json);
  selection = selection.filter((id) => state.doc.elements.some((e) => e.id === id));
  if (enteredGroup && !state.doc.elements.some((e) => e.group === enteredGroup)) enteredGroup = null;
  syncDocInputs();
  refreshAll();
  syncEditButtons();
  store();
}

function undo() {
  if (saveTimer) commit(); // son değişiklik henüz işlenmediyse önce onu işle
  if (history.length < 2) return;
  future.push(history.pop());
  restore(history.at(-1));
}

function redo() {
  if (saveTimer) commit();
  if (!future.length) return;
  history.push(future.pop());
  restore(history.at(-1));
}

// ---------- Kopyala, yapıştır ----------

let clipboard = null; // kopyalanan ögelerin JSON'u (yalnızca bu oturumda)
let pasteCount = 0;

function copySelected() {
  const els = selectedEls();
  if (!els.length) return;
  clipboard = JSON.stringify(els);
  pasteCount = 0;
  syncEditButtons();
}

// Ögelerin kopyalarını biraz kaydırarak ekler ve seçer. Kopyalar asıllarının grubuna
// katılmaz; birlikte kopyalanan grup üyeleri kendi aralarında yeni bir grup olur.
function insertCopies(list, offset) {
  const { width, height } = state.doc;
  // Kopya etiketin dışına taşmasın: genişliği ya da boyu bilinen ögeler kenarda durur.
  const room = (el, pos, size, limit) => Math.max(0, limit - (el[size] || el.size || 3) - el[pos]);
  const dx = Math.min(offset, ...list.map((el) => room(el, 'x', 'w', width)));
  const dy = Math.min(offset, ...list.map((el) => room(el, 'y', 'h', height)));
  const counts = {};
  for (const el of list) if (el.group) counts[el.group] = (counts[el.group] || 0) + 1;
  const groups = new Map();
  const copies = list.map((src) => {
    const el = structuredClone(src);
    el.id = newId();
    el.x = r3(el.x + dx);
    el.y = r3(el.y + dy);
    if (el.group && counts[el.group] > 1) {
      if (!groups.has(el.group)) groups.set(el.group, newId());
      el.group = groups.get(el.group);
    } else {
      delete el.group;
    }
    return el;
  });
  state.doc.elements.push(...copies);
  enteredGroup = null;
  selection = copies.map((el) => el.id);
  draw();
  renderProps();
  persist();
}

function pasteElement() {
  if (!clipboard) return;
  pasteCount += 1;
  insertCopies(JSON.parse(clipboard), 2 * pasteCount);
}

// ---------- Seçim yardımcıları ----------

const isSelected = (id) => selection.includes(id);
const selectedEls = () => state.doc.elements.filter((e) => selection.includes(e.id));
// Tek öge seçiliyse o öge; hiç ya da birden çok öge seçiliyse null.
const selected = () => (selection.length === 1
  ? state.doc.elements.find((e) => e.id === selection[0]) || null
  : null);
const groupMembers = (gid) => state.doc.elements.filter((e) => e.group === gid);
// Birlikte seçilen birim: öge bir gruptaysa grubun tamamı.
const unitOf = (el) => (el.group ? groupMembers(el.group) : [el]);
const idsOf = (els) => els.map((e) => e.id);

// Seçim tek bir grubun tamamıysa o grubun kimliği, değilse null.
function selectedGroup() {
  const els = selectedEls();
  const gid = els[0]?.group;
  return gid && els.length > 1 && els.every((e) => e.group === gid) && groupMembers(gid).length === els.length
    ? gid
    : null;
}

// ---------- Sekmeler ve alt panel ----------

function updateSheetTitle() {
  const el = selected();
  let title = TAB_TITLES[activeTab];
  if (activeTab === 'edit' && el) title = TYPE_NAMES[el.type];
  else if (activeTab === 'edit' && selection.length > 1) title = selectedGroup() ? 'Grup' : `${selection.length} öge seçili`;
  $('sheetTitle').textContent = title;
}

function setTab(name, { toggle = false, keepCollapsed = false } = {}) {
  const dock = $('dock');
  const previous = activeTab;
  if (toggle && name === activeTab && !wide.matches) {
    dock.classList.toggle('collapsed');
  } else {
    activeTab = name;
    if (!keepCollapsed) dock.classList.remove('collapsed');
  }
  const open = !dock.classList.contains('collapsed') || wide.matches;
  document.querySelectorAll('#tabs [data-tab]').forEach((btn) => {
    btn.setAttribute('aria-selected', String(open && btn.dataset.tab === activeTab));
  });
  for (const key of Object.keys(TAB_TITLES)) $(`pane-${key}`).hidden = key !== activeTab;
  if (previous !== activeTab) $('sheetBody').scrollTop = 0;
  updateSheetTitle();
}

document.querySelectorAll('#tabs [data-tab]').forEach((btn) => {
  btn.addEventListener('click', () => setTab(btn.dataset.tab, { toggle: true }));
});
$('btnCollapse').addEventListener('click', () => setTab(activeTab, { toggle: true }));

// Klavye açıldığında (ekran belirgin biçimde kısaldığında) sade "yazma" görünümüne geç.
let fullHeight = window.innerHeight;
let lastWidth = window.innerWidth;
function updateTyping() {
  if (window.innerWidth !== lastWidth) {
    lastWidth = window.innerWidth;
    fullHeight = window.innerHeight;
  }
  fullHeight = Math.max(fullHeight, window.innerHeight);
  const a = document.activeElement;
  const editing = a && (a.tagName === 'TEXTAREA' || (a.tagName === 'INPUT' && !['range', 'checkbox', 'file'].includes(a.type)));
  const typing = !!editing && window.innerHeight < fullHeight - 140;
  if (document.body.classList.contains('typing') !== typing) {
    document.body.classList.toggle('typing', typing);
    if (typing) a.scrollIntoView({ block: 'nearest' });
  }
}
window.addEventListener('resize', updateTyping);
document.addEventListener('focusin', updateTyping);
document.addEventListener('focusout', () => setTimeout(updateTyping, 50));

// ---------- Çizim ----------

let drawQueued = false;
function scheduleDraw() {
  if (drawQueued) return;
  drawQueued = true;
  requestAnimationFrame(() => {
    drawQueued = false;
    draw();
  });
}

function draw() {
  rendered = renderLabel(canvas, state.doc, scheduleDraw);
  syncSaveButtons();
  // Eski biçimli bir yazı dönüştürüldüyse bu kullanıcının yaptığı bir değişiklik değildir:
  // geri al adımı oluşturmasın diye geçmişin son hâli sessizce güncellenir.
  if (rendered.migrated && !saveTimer) {
    history[history.length - 1] = JSON.stringify(state.doc);
    if (localStorage.getItem(STORE_KEY)) store(); // hiç kayıt yoksa (ilk açılış) yazmaya gerek yok
  }
  if (holdPositions()) rendered = renderLabel(canvas, state.doc, scheduleDraw);
  if (drag?.mode === 'resize' && anchorResize()) rendered = renderLabel(canvas, state.doc, scheduleDraw);
  if (state.settings.smooth) {
    renderPreview($('preview'), state.doc, overlay.clientWidth, window.devicePixelRatio || 1);
  }
  positionSelection();
  updateDeadZones();
  scheduleTiles();
}

// ---------- Öteki parçalar ----------
// Her parçaya aynı tasarımda etiketin tamamı görünür: düzenlenen parça sol üstte, ötekiler biraz
// soluk kopyalar (sıra numarası varsa her biri kendi numarasıyla), aralarında kesim çizgileri.
// Kopyalara dokunmak boş yere dokunmak sayılır. Sürüklerken kopyalar her karede güncellenir.
let tilesTimer = 0;
let tilesQueued = false;
const tileScratch = document.createElement('canvas');
function scheduleTiles() {
  if (!cutsOf(state.doc)?.repeat) {
    const t = $('tiles');
    if (t.width > 1) { t.width = 1; t.height = 1; }
    return;
  }
  if (!drag) { cancelAnimationFrame(tilesTimer); tilesQueued = false; drawTiles(); return; }
  // sürüklerken her karede (kopyalar ögeyi anında izler)
  if (tilesQueued) return;
  tilesQueued = true;
  tilesTimer = requestAnimationFrame(() => { tilesQueued = false; drawTiles(); });
}

function drawTiles() {
  const c = cutsOf(state.doc);
  const tiles = $('tiles');
  if (!c?.repeat || !rendered) return;
  const dpr = Math.min(3, window.devicePixelRatio || 1);
  const cw = overlay.clientWidth;
  const ch = overlay.clientHeight;
  if (!cw || !ch) return;
  const W = Math.round(cw * c.cols * dpr);
  const H = Math.round(ch * c.rows * dpr);
  if (tiles.width !== W) tiles.width = W;
  if (tiles.height !== H) tiles.height = H;
  const ctx = tiles.getContext('2d');
  ctx.clearRect(0, 0, W, H);
  const pw = W / c.cols;
  const ph = H / c.rows;
  const nums = hasSerial(state.doc) ? seriesNumbers(serialOf(state.doc)) : null;
  const smooth = !!state.settings.smooth;
  const paintCopy = (doc) => {
    if (smooth) renderPreview(tileScratch, doc, cw, dpr);
    else renderLabel(tileScratch, doc);
    return tileScratch;
  };
  let same = null; // numara yoksa bütün kopyalar aynı: bir kez çizilir
  for (let i = 1; i < c.cols * c.rows; i++) {
    const x = (i % c.cols) * pw;
    const y = Math.floor(i / c.cols) * ph;
    ctx.globalAlpha = 1;
    ctx.fillStyle = '#fff';
    ctx.fillRect(x, y, pw, ph);
    if (nums && nums[i] === undefined) continue; // numaralar bitti: bu parça boş basılır
    let img;
    if (nums) img = paintCopy({ ...state.doc, no: nums[i] });
    else {
      if (!same) {
        same = document.createElement('canvas');
        const src = paintCopy(state.doc);
        same.width = src.width;
        same.height = src.height;
        same.getContext('2d').drawImage(src, 0, 0);
      }
      img = same;
    }
    ctx.imageSmoothingEnabled = smooth;
    ctx.globalAlpha = 0.6; // kopya: düzenlenen parçadan ayırt edilsin
    ctx.drawImage(img, x, y, pw, ph);
  }
  // kesim çizgileri, baskıdaki desenle
  ctx.globalAlpha = 1;
  ctx.fillStyle = '#000';
  const fw = Math.round(state.doc.width * DPMM) * c.cols;
  const fh = Math.round(state.doc.height * DPMM) * c.rows;
  const k = W / fw;
  for (const [x, y, w, hh] of cutRects(fw, fh, c.cols, c.rows, c.style)) {
    ctx.fillRect(x * k, y * (H / fh), Math.max(1, w * k), Math.max(1, hh * (H / fh)));
  }
}

function changed() {
  scheduleDraw();
  persist();
}

function refreshAll() {
  layoutStage();
  draw();
  renderProps();
}

// Etiketi sahneye sığacak en büyük ölçekte yerleştirir. Cetvel açıksa üstte ve
// solda ona yer bırakılır; kapalıyken alanın tamamı etikete kalır.
// Ekranda gösterilen etiketin tamamı (tasarım yönünde): her parçaya aynı tasarımda parçaların toplamı.
function designFull() {
  const c = cutsOf(state.doc);
  const tiled = !!c?.repeat;
  return {
    w: state.doc.width * (tiled ? c.cols : 1),
    h: state.doc.height * (tiled ? c.rows : 1),
    tiled, cols: tiled ? c.cols : 1, rows: tiled ? c.rows : 1,
  };
}

function layoutStage() {
  const stage = $('stage');
  const liner = $('liner');
  const { width: cellW, height: cellH, media } = state.doc;
  const full = designFull();
  const width = full.w;
  const height = full.h;
  const rulers = !!state.settings.rulers;
  const margin = 12;
  const padTop = margin + (rulers ? 20 : 0);
  const padLeft = margin + (rulers ? 24 : 0);
  const foot = stage.querySelector('.stage-foot').offsetHeight;
  // Alttan açılan kart etiket alanının bir kısmını örtüyorsa etiket kalan yere sığdırılır.
  const cover = sheetCover();
  liner.style.setProperty('--cover', `${cover}px`);
  const availW = stage.clientWidth - padLeft - margin;
  const availH = stage.clientHeight - foot - padTop - margin - cover;
  const fit = Math.max(cover ? 0.5 : 2, Math.min(14, availW / width, availH / height));
  Object.assign(view, { padLeft, padTop, availW, availH });
  if (view.zoom <= 1) Object.assign(view, { zoom: 1, panX: 0, panY: 0 });
  const mm = fit * view.zoom;
  // Yakınlaştırılmış etiket ekrandan tamamen kaçmasın.
  const maxX = Math.max(0, (width * mm - availW) / 2) + (view.zoom > 1 ? 24 : 0);
  const maxY = Math.max(0, (height * mm - availH) / 2) + (view.zoom > 1 ? 24 : 0);
  view.panX = Math.min(maxX, Math.max(-maxX, view.panX));
  view.panY = Math.min(maxY, Math.max(-maxY, view.panY));
  liner.style.setProperty('--pan-x', `${view.panX}px`);
  liner.style.setProperty('--pan-y', `${view.panY}px`);
  $('btnFit').hidden = view.zoom <= 1;
  stage.querySelector('.stage-foot').classList.toggle('tight', view.zoom > 1 && stage.clientWidth < 420);
  liner.classList.toggle('continuous', media === 'continuous');
  liner.classList.toggle('rulers', rulers);
  liner.style.setProperty('--mm', `${mm}px`);
  liner.style.setProperty('--label-w', `${width * mm}px`);
  liner.style.setProperty('--label-h', `${height * mm}px`);
  liner.style.setProperty('--cell-w', `${cellW * mm}px`);
  liner.style.setProperty('--cell-h', `${cellH * mm}px`);
  liner.style.setProperty('--extra-w', `${(width - cellW) * mm}px`);
  liner.classList.toggle('tiled', full.tiled);
  const rad = media === 'continuous' ? 0 : 1.5 * mm;
  liner.style.setProperty('--radius', `${rad}px`);
  // Parça etiketin sol üst köşesindedir: yalnızca etiketin köşesine denk gelen köşeleri yuvarlak
  const r = (on) => (on ? `${rad}px` : '0');
  liner.style.setProperty('--cell-radius', `${r(true)} ${r(full.cols === 1)} ${r(full.cols === 1 && full.rows === 1)} ${r(full.rows === 1)}`);
  liner.style.setProperty('--pad-top', `${padTop}px`);
  liner.style.setProperty('--pad-left', `${padLeft}px`);

  const marks = (len) => {
    const out = [];
    for (let v = 0; v <= len; v += 10) out.push(v);
    return out;
  };
  $('rulerX').replaceChildren(...marks(width).map((v) => h('span', { style: `left:${v * mm}px` }, String(v))));
  $('rulerY').replaceChildren(...marks(height).map((v) => h('span', { style: `top:${v * mm}px` }, String(v))));
  const btn = $('btnRulers');
  btn.setAttribute('aria-pressed', String(rulers));
  btn.setAttribute('aria-label', rulers ? 'Cetveli gizle' : 'Cetveli göster');
}

// ---------- Yazıcı modeli ----------

// Kullanılan model: elle seçilen; "otomatik"te bağlanılan yazıcının adından tanınan,
// o da yoksa M108.
function activeModelId() {
  const s = state.settings;
  if (s.model !== 'auto' && MODELS.some((m) => m.id === s.model)) return s.model;
  return s.detected || DEFAULT_MODEL;
}
const activeModel = () => getModel(activeModelId());

// Ayarlardaki kafa genişliği, hizalama ve çevirme o anki modele aittir. Model
// değişince bunlar saklanır ve yeni modelinkiler (ya da varsayılanları) yüklenir.
const CALIB_KEYS = ['headDots', 'align', 'offsetMm', 'flip'];
let currentModel = activeModelId();

function switchModel() {
  const next = activeModelId();
  if (next === currentModel) return false;
  const s = state.settings;
  s.calibs = { ...s.calibs, [currentModel]: Object.fromEntries(CALIB_KEYS.map((k) => [k, s[k]])) };
  Object.assign(s, modelCalib(getModel(next)), s.calibs[next] || {});
  currentModel = next;
  return true;
}

// Rulodaki etiketin gerçek boyutu. Etiket dik çevrildiyse (doc.turned) tasarım alanının
// eni ile boyu yer değiştirmiştir; baskıda tasarım saat yönünde 90° döndürülüp etikete oturur.
// Kesim çizgilerinde "her parçaya aynı tasarım" seçiliyse tasarım alanı tek parçadır;
// rulodaki etiket parçaların toplamıdır.
function physicalSize() {
  const { turned } = state.doc;
  const c = cutsOf(state.doc);
  const width = c?.repeat ? state.doc.width * c.cols : state.doc.width;
  const height = c?.repeat ? state.doc.height * c.rows : state.doc.height;
  return turned ? { w: height, h: width } : { w: width, h: height };
}

// Rulodaki etiketin boyutundan tasarım alanı (dik çevrilmiş ve parçalara bölünmüş olabilir).
function designSizeFor(physW, physH, doc = state.doc) {
  const c = cutsOf(doc);
  let w = doc.turned ? physH : physW;
  let hh = doc.turned ? physW : physH;
  if (c?.repeat) { w /= c.cols; hh /= c.rows; }
  return { w: Math.round(w * 1000) / 1000, h: Math.round(hh * 1000) / 1000 };
}

// Ekranda gösterilen ölçü: tam sayıysa öyle, değilse bir ondalık (virgülle)
const fmtMm = (v) => String(Math.round(v * 10) / 10).replace('.', ',');

function printGeometry() {
  const m = activeModel();
  const { headDots, align, offsetMm } = state.settings;
  const phys = physicalSize();
  const labelDots = Math.round(phys.w * DPMM);
  const labelRows = Math.round(phys.h * DPMM);
  if (m.pack === 'label') {
    // Etiket genişliğinde gönderilir, yazıcı kendisi ortalar; kafadan geniş kısım basılmaz.
    const cross = m.rotate ? labelRows : labelDots;
    const over = Math.max(0, cross - m.head);
    const a = Math.floor(over / 2);
    const b = over - a;
    return {
      model: m, headDots: m.head, labelDots, labelRows, left: 0,
      cutLeft: m.rotate ? 0 : a, cutRight: m.rotate ? 0 : b,
      cutTop: m.rotate ? a : 0, cutBottom: m.rotate ? b : 0,
    };
  }
  const left = leftMargin(labelDots, headDots, align, Math.round(offsetMm * DPMM));
  return {
    model: m,
    headDots,
    labelDots,
    labelRows,
    left,
    cutLeft: Math.max(0, Math.min(labelDots, -left)),
    cutRight: Math.max(0, Math.min(labelDots, left + labelDots - headDots)),
    cutTop: 0,
    cutBottom: 0,
  };
}

function updateDeadZones() {
  const g = printGeometry();
  const set = (el, cut, total, side) => {
    el.hidden = cut <= 0;
    el.style[side] = `${(cut / total) * 100}%`;
  };
  // Taralı alan tasarım alanına göre: her parçaya aynı tasarım basılıyorsa kenardaki
  // parçalar için en kötü durum, yani tek parçanın kenarı gösterilir.
  const full = designFull();
  const dw = full.w * DPMM;
  const dh = full.h * DPMM;
  if (state.doc.turned) {
    // Saat yönünde döndürmede etiketin solu tasarımın altına, sağı üstüne, üstü soluna düşer.
    set($('deadBottom'), g.cutLeft, dh, 'height');
    set($('deadTop'), g.cutRight, dh, 'height');
    set($('deadLeft'), g.cutTop, dw, 'width');
    set($('deadRight'), g.cutBottom, dw, 'width');
  } else {
    set($('deadLeft'), g.cutLeft, dw, 'width');
    set($('deadRight'), g.cutRight, dw, 'width');
    set($('deadTop'), g.cutTop, dh, 'height');
    set($('deadBottom'), g.cutBottom, dh, 'height');
  }

  const { width, height, turned } = state.doc;
  const cuts = cutsOf(state.doc);
  $('stageInfo').textContent = `${fmtMm(width)} × ${fmtMm(height)} mm${cuts?.repeat ? ` ×${cuts.cols * cuts.rows}` : ''}`;
  $('btnTurn').setAttribute('aria-pressed', String(!!turned));
  $('btnTurn').querySelector('use').setAttribute('href', turned ? '#i-orient-port' : '#i-orient-land');
  $('btnTurn').setAttribute('aria-label', turned ? 'Etiketi yatay çevir' : 'Etiketi dik çevir');
  $('stageNote').textContent = g.cutLeft + g.cutRight + g.cutTop + g.cutBottom > 0
    ? `Yazıcı kafası ${(g.headDots / DPMM).toFixed(0)} mm: taralı kenar basılmaz`
    : '';
  syncCalib();
}

// ---------- Seçim ve sürükleme ----------

const outlines = $('outlines');

// Seçili ögelerin (döndürülmemiş) kutuları ve hepsini saran dikdörtgen, nokta cinsinden.
const selectionBoxes = () => (rendered ? selection.map((id) => rendered.boxes.get(id)).filter(Boolean) : []);
const selectionBounds = () => boundsOf(selectionBoxes());

function positionSelection() {
  const boxes = selectionBoxes();
  syncEditButtons();
  if (!boxes.length) {
    sel.hidden = true;
    outlines.replaceChildren();
    positionEditor();
    return;
  }
  const k = overlay.clientWidth / rendered.width;

  // Her ögenin kendi çerçevesi; döndürülmüşse çerçeve de döner.
  while (outlines.childElementCount > boxes.length) outlines.lastChild.remove();
  while (outlines.childElementCount < boxes.length) outlines.append(document.createElement('i'));
  boxes.forEach((b, i) => {
    const o = outlines.children[i].style;
    o.left = `${b.x * k - 4}px`;
    o.top = `${b.y * k - 4}px`;
    o.width = `${b.w * k + 8}px`;
    o.height = `${b.h * k + 8}px`;
    o.transform = b.rot ? `rotate(${b.rot}deg)` : '';
    o.transformOrigin = b.rot ? `${(b.px - b.x) * k + 4}px ${(b.py - b.y) * k + 4}px` : '';
  });

  // Hepsini saran dikdörtgen: rozetler ve boyut tutamacı bunun köşelerinde.
  const bb = boundsOf(boxes);
  sel.hidden = false;
  sel.classList.toggle('multi', boxes.length > 1);
  sel.style.left = `${bb.x * k - 4}px`;
  sel.style.top = `${bb.y * k - 4}px`;
  sel.style.width = `${bb.w * k + 8}px`;
  sel.style.height = `${bb.h * k + 8}px`;

  const grouped = !!selectedGroup();
  const groupBtn = $('btnGroup');
  groupBtn.hidden = boxes.length < 2;
  groupBtn.title = grouped ? 'Grubu çöz' : 'Grupla';
  groupBtn.setAttribute('aria-label', groupBtn.title);
  $('groupGlyph').setAttribute('href', grouped ? '#i-ungroup' : '#i-group');
  $('btnEditDone').hidden = !editingId;
  placeBadges();
  positionEditor();
}

// Rozetler seçim dikdörtgeninin köşelerinin hemen dışında durur: sol üst sil, sağ üst
// döndür, sol alt grupla; boyut tutamacı sağ alt köşededir. Köşe ekranın dışında ya da
// kenarına yakınsa rozet ve tutamaç görünür alanın içine kayar.
function placeBadges() {
  const area = liner.getBoundingClientRect();
  const r = sel.getBoundingClientRect();
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
  // half: ögenin yarı boyu. Merkezi (x, y) noktasına, görünür alanın içinde kalarak koyar.
  const put = (node, half, x, y) => {
    const cx = clamp(x, area.left + 16, area.right - 16);
    const cy = clamp(y, area.top + 16, area.bottom - 16);
    node.style.setProperty('--bx', `${cx - half - r.left - 1}px`); // 1: çerçeve kenarlığı
    node.style.setProperty('--by', `${cy - half - r.top - 1}px`);
  };
  put($('btnDelete'), 20, r.left - 10, r.top - 10);
  put($('btnRotate'), 20, r.right + 10, r.top - 10);
  put($('btnGroup'), 20, r.left - 10, r.bottom + 10);
  put($('btnEditDone'), 20, r.left - 10, r.bottom + 10);
  put(handle, 11, r.right - 1, r.bottom - 1);
}

function setSelection(ids) {
  selection = ids;
  positionSelection();
  renderProps();
}

// Tek bir ögeyi seçer; null seçimi bırakır.
function select(id) {
  if (id === null) enteredGroup = null;
  if (id ? selection.length === 1 && selection[0] === id : !selection.length) return;
  setSelection(id ? [id] : []);
}

function pointerDots(e) {
  const r = overlay.getBoundingClientRect();
  return {
    x: ((e.clientX - r.left) / r.width) * rendered.width,
    y: ((e.clientY - r.top) / r.height) * rendered.height,
    k: r.width / rendered.width,
  };
}

// only verilirse yalnızca o kimlikler arasında aranır.
function hitTest(pt, touch, only = null) {
  // Parmak fareden kaba olduğu için dokunmada pay daha geniş.
  const pad = (touch ? 12 : 5) / pt.k;
  for (let i = state.doc.elements.length - 1; i >= 0; i--) {
    const el = state.doc.elements[i];
    if (only && !only.includes(el.id)) continue;
    const b = rendered.boxes.get(el.id);
    if (!b || !boxContains(b, pt, pad)) continue;
    // Çerçevenin içi boştur: yalnızca kenarına dokunmak onu seçer, içindeki ögelere
    // ve boş alana dokunmak çerçeveyi tutmaz.
    if (b.band != null) {
      const inset = b.band + pad;
      const inner = { ...b, x: b.x + inset, y: b.y + inset, w: b.w - 2 * inset, h: b.h - 2 * inset };
      if (inner.w > 0 && inner.h > 0 && boxContains(inner, pt, 0)) continue;
    }
    return el;
  }
  return null;
}

// ---------- Etiketin üzerinde yazı düzenleme ----------
// Seçili bir yazıya yeniden dokununca imleç yazının içinde belirir ve klavye açılır.
// Yazı alanının metni görünmezdir; görünen yazı tuvaldeki gerçek baskı hâlidir.

const editor = $('inlineEdit');
let editingId = null;

function positionEditor() {
  const el = editingId && state.doc.elements.find((e) => e.id === editingId);
  const b = el && rendered?.boxes.get(el.id);
  if (!b) {
    editor.hidden = true;
    return;
  }
  const k = overlay.clientWidth / rendered.width;
  const size = Math.max(6, Math.round(el.size * DPMM));
  const st = editor.style;
  editor.hidden = false;
  // Alan, satırın alt satıra indiği genişlikte olmalı ki tarayıcı da aynı yerde kaydırsın;
  // yazıyla üst üste gelmesi için hizalamaya göre yerleştirilir.
  const wrap = Math.max(b.wrap || b.w, b.w);
  const left = b.x + (b.w - wrap) * (el.align === 'center' ? 0.5 : el.align === 'right' ? 1 : 0);
  st.left = `${left * k}px`;
  st.top = `${b.y * k}px`;
  st.width = `${wrap * k}px`;
  st.height = `${b.h * k}px`;
  st.font = `${el.bold ? 700 : 400} ${size * k}px ${fontOf(el.font).css}`;
  st.lineHeight = `${Math.round(size * 1.2) * k}px`;
  st.textAlign = el.align || 'left';
  st.transform = b.rot ? `rotate(${b.rot}deg)` : '';
  st.transformOrigin = b.rot ? `${(b.px - left) * k}px ${(b.py - b.y) * k}px` : '';
}

let lastElTap = null; // { id, t }: son dokunulan öge (çift dokunuşu tanımak için)

// selectAll: var olan yazı seçili gelir, yazmaya başlayınca yerini yenisi alır.
function startEditing(el, selectAll = false) {
  if (!el || el.type !== 'text' || !rendered) return;
  enteredGroup = el.group || null;
  editingId = el.id;
  document.body.classList.add('editing-text');
  if (selection.length === 1 && selection[0] === el.id) positionSelection();
  else setSelection([el.id]);
  setEditAnchor(el);
  editor.value = el.text;
  editor.focus({ preventScroll: true });
  if (selectAll) editor.select();
  else editor.setSelectionRange(editor.value.length, editor.value.length);
}

function stopEditing() {
  if (!editingId) return;
  const id = editingId;
  editingId = null;
  editAnchor = null;
  document.body.classList.remove('editing-text');
  editor.hidden = true;
  if (document.activeElement === editor) editor.blur();
  const el = state.doc.elements.find((e) => e.id === id);
  // Boş yazı kutusu etikette görünmez ve bir daha seçilemez; kaldırılır.
  if (el && !el.text.trim()) removeElements([id]);
  else positionSelection();
  persist();
}

// Yazı değişince kutusu da değişir. Düzenleme boyunca hizalamaya göre bir nokta sabit kalır:
// sola hizalı yazı sağa doğru, sağa hizalı sola doğru, ortalı yazı iki yana doğru uzar; üst
// kenar yerinde kalır. Yazı etikete sığıyorsa etiketin dışına taşmayacak biçimde içeri çekilir.
// Döndürülmüş yazı merkezinde kalır.
let editAnchor = null;
const alignShare = (el) => (el.align === 'center' ? 0.5 : el.align === 'right' ? 1 : 0);

function setEditAnchor(el) {
  const b = rendered?.boxes.get(el.id);
  if (!b) editAnchor = null;
  else if (b.rot) editAnchor = { center: centerOf(boundsOf([b])) };
  else editAnchor = { x: b.x + b.w * alignShare(el) };
}

function holdEditAnchor() {
  const el = editingId && state.doc.elements.find((e) => e.id === editingId);
  const b = el && rendered.boxes.get(el.id);
  if (!b || !editAnchor) return false;
  if (editAnchor.center) return recenter([el], editAnchor.center);
  let x = editAnchor.x - b.w * alignShare(el);
  if (b.w <= rendered.width) x = Math.max(0, Math.min(x, rendered.width - b.w));
  x = Math.round(x);
  if (x === b.x) return false;
  el.x = r3(x / DPMM);
  return true;
}

function setText(el, value) {
  el.text = value;
  draw(); // kutu ve yazı alanı yeni yazıya hemen otursun
}

editor.addEventListener('input', () => {
  const el = state.doc.elements.find((e) => e.id === editingId);
  if (!el) return;
  setText(el, editor.value);
  syncPropInputs();
  changed();
});
// Klavye kapanınca ya da başka yere dokununca düzenleme biter.
editor.addEventListener('blur', () => setTimeout(() => { if (document.activeElement !== editor) stopEditing(); }, 0));
// Yazarken kutuya çift dokunmak (çift tıklamak) yazının tümünü seçer; tarayıcının yalnızca
// kelimeyi seçmesinin ardından uygulanır.
let editorTap = 0;
editor.addEventListener('pointerup', (e) => {
  if (e.timeStamp - editorTap < 400) {
    editorTap = 0;
    setTimeout(() => editor.select(), 30);
  } else {
    editorTap = e.timeStamp;
  }
});
editor.addEventListener('dblclick', () => setTimeout(() => editor.select(), 0));

// Basılı tutma: parmağın altındaki kelime seçilir (telefonun kendi seçimi çalışsa da aynı kelimeyi
// seçer). Parmak kayarsa ya da erken kalkarsa sayılmaz; dokunmak imleci oraya koyar.
// Dokunulan karakter, yazı alanının birebir aynı yerleşimli görünmez bir kopyasından bulunur.
function caretIndexAt(x, y) {
  const m = document.createElement('div');
  m.className = 'inline-edit inline-mirror';
  m.style.cssText = editor.style.cssText;
  m.textContent = `${editor.value}\u200b`;
  editor.after(m);
  let index = null;
  try {
    if (document.caretPositionFromPoint) {
      const pos = document.caretPositionFromPoint(x, y);
      if (pos && m.contains(pos.offsetNode)) index = pos.offset;
    }
    if (index === null && document.caretRangeFromPoint) {
      const r = document.caretRangeFromPoint(x, y);
      if (r && m.contains(r.startContainer)) index = r.startOffset;
    }
  } finally {
    m.remove();
  }
  return index === null ? null : Math.min(index, editor.value.length);
}
const WORD_CHAR = /[\p{L}\p{N}_'’-]/u;
function selectWordAt(x, y) {
  const i = caretIndexAt(x, y);
  if (i === null) return false;
  const v = editor.value;
  let a = i;
  let b = i;
  while (a > 0 && WORD_CHAR.test(v[a - 1])) a--;
  while (b < v.length && WORD_CHAR.test(v[b])) b++;
  if (a === b) { // kelime arasındaki boşluk: soldaki kelime
    while (a > 0 && !WORD_CHAR.test(v[a - 1])) a--;
    b = a;
    while (a > 0 && WORD_CHAR.test(v[a - 1])) a--;
  }
  if (a === b) return false;
  editor.setSelectionRange(a, b);
  return true;
}
let pressTimer = 0;
let press = null;
editor.addEventListener('pointerdown', (e) => {
  if (e.pointerType === 'mouse') return; // farede çift tıklama ve sürükleme zaten seçer
  press = { id: e.pointerId, x: e.clientX, y: e.clientY };
  clearTimeout(pressTimer);
  pressTimer = setTimeout(() => {
    if (!press) return;
    if (selectWordAt(press.x, press.y)) {
      press.done = true;
      navigator.vibrate?.(8);
    }
  }, 500);
});
editor.addEventListener('pointermove', (e) => {
  if (press && e.pointerId === press.id && Math.hypot(e.clientX - press.x, e.clientY - press.y) > 8 && !press.done) {
    clearTimeout(pressTimer);
    press = null;
  }
});
const endPress = (e) => {
  if (!press || e.pointerId !== press.id) return;
  clearTimeout(pressTimer);
  const done = press.done;
  press = null;
  if (done) { // tarayıcı bırakınca imleci oraya koymasın: seçim kalsın
    const [a, b] = [editor.selectionStart, editor.selectionEnd];
    setTimeout(() => { if (editor.selectionStart === editor.selectionEnd) editor.setSelectionRange(a, b); }, 0);
    editorTap = 0; // çift dokunuş sayılmasın
  }
};
editor.addEventListener('pointerup', endPress);
editor.addEventListener('pointercancel', endPress);
editor.addEventListener('keydown', (e) => {
  e.stopPropagation(); // silme ve ok tuşları ögeyi değil yazıyı etkilesin
  if (e.key === 'Escape') stopEditing();
});
$('btnEditDone').addEventListener('pointerdown', (e) => e.stopPropagation());
$('btnEditDone').addEventListener('click', stopEditing);

// ---------- Gruplama ----------

// Tek üyesi kalan grup, grup olmaktan çıkar.
function normalizeGroups() {
  const counts = {};
  for (const el of state.doc.elements) if (el.group) counts[el.group] = (counts[el.group] || 0) + 1;
  for (const el of state.doc.elements) if (el.group && counts[el.group] < 2) delete el.group;
  if (enteredGroup && !(counts[enteredGroup] > 1)) enteredGroup = null;
}

function afterGroupChange(message) {
  enteredGroup = null;
  positionSelection();
  renderProps();
  persist();
  setStatus(message, 'ok');
}

function groupSelection() {
  const els = selectedEls();
  if (els.length < 2) return;
  const gid = newId();
  for (const el of els) el.group = gid;
  normalizeGroups(); // eski gruplardan geride tek kalan üyeler
  afterGroupChange(`${els.length} öge gruplandı`);
}

function ungroupSelection() {
  const gids = new Set(selectedEls().map((e) => e.group).filter(Boolean));
  if (!gids.size) return;
  for (const el of state.doc.elements) if (gids.has(el.group)) delete el.group;
  afterGroupChange('Grup çözüldü');
}

const toggleGroup = () => (selectedGroup() ? ungroupSelection() : groupSelection());

// ---------- Döndürme ----------

// Seçimi döndürmek için gereken başlangıç bilgisi: ögelerin ilk hâli, kutuları ve
// dönme merkezi. Tek öge kendi merkezinde, birden çok öge ortak merkezde döner.
function rotationOf(els) {
  const boxes = new Map(els.map((el) => [el.id, { ...rendered.boxes.get(el.id) }]));
  const bb = selectionBounds();
  const one = els.length === 1 ? boxes.get(els[0].id) : null;
  const pivot = one
    ? { x: one.x + one.w / 2, y: one.y + one.h / 2 }
    : { x: bb.x + bb.w / 2, y: bb.y + bb.h / 2 };
  const rots = els.map((el) => normAngle(el.rot || 0));
  // Hepsi aynı açıdaysa o açı üzerinden, değilse sıfırdan sayılır.
  const base = rots.every((r) => r === rots[0]) ? rots[0] : 0;
  return { snapshot: els.map((el) => [el, { ...el }]), boxes, pivot, bounds: bb, base };
}

function applyRotation(rot, delta) {
  const a = (delta * Math.PI) / 180;
  const cos = Math.cos(a);
  const sin = Math.sin(a);
  for (const [el, orig] of rot.snapshot) {
    const b = rot.boxes.get(el.id);
    if (!b) continue;
    const cx = b.x + b.w / 2;
    const cy = b.y + b.h / 2;
    const nx = rot.pivot.x + (cx - rot.pivot.x) * cos - (cy - rot.pivot.y) * sin;
    const ny = rot.pivot.y + (cx - rot.pivot.x) * sin + (cy - rot.pivot.y) * cos;
    el.x = r3(orig.x + (nx - cx) / DPMM);
    el.y = r3(orig.y + (ny - cy) / DPMM);
    el.rot = normAngle((orig.rot || 0) + delta);
  }
  showGuides(rot, normAngle(rot.base + delta));
}

// Açı göstergesi ve eksen çizgileri. Tam 90° katlarında yatay ve dikey eksen,
// 45°'lik ara açılarda çapraz çizgiler görünür; böylece tam açı yakalandığı anlaşılır.
let guideTimer = 0;
function showGuides(rot, angle) {
  clearTimeout(guideTimer);
  const k = overlay.clientWidth / rendered.width;
  const guides = $('guides');
  guides.hidden = angle % 45 !== 0;
  guides.classList.toggle('diag', angle % 90 !== 0);
  guides.style.setProperty('--gx', `${rot.pivot.x * k}px`);
  guides.style.setProperty('--gy', `${rot.pivot.y * k}px`);
  const chip = $('angleChip');
  chip.hidden = false;
  chip.textContent = `${angle}°`;
  chip.classList.toggle('exact', angle % 90 === 0);
  const top = rot.bounds.y * k - 14;
  chip.style.left = `${rot.pivot.x * k}px`;
  // Üstte yer yoksa gösterge seçimin altına iner.
  chip.style.top = `${top > 26 ? top : (rot.bounds.y + rot.bounds.h) * k + 44}px`;
}

function hideGuides(delay = 0) {
  clearTimeout(guideTimer);
  $('snapGuides').replaceChildren();
  const hide = () => {
    $('guides').hidden = true;
    $('angleChip').hidden = true;
  };
  if (delay) guideTimer = setTimeout(hide, delay);
  else hide();
}

// Seçimi bir sonraki tam çeyrek açıya (90°, 180°, 270°, 0°) getirir.
function rotateQuarter() {
  const els = selectedEls();
  if (!els.length || !rendered) return;
  const rot = rotationOf(els);
  applyRotation(rot, (Math.floor(rot.base / 90) + 1) * 90 - rot.base);
  hideGuides(900);
  syncPropInputs();
  changed();
}

// ---------- Sürükleme: taşıma, boyutlandırma, döndürme ----------

let drag = null;

// Sil ve grupla rozetlerine basmak sürükleme, seçim bırakma ya da kaydırma başlatmasın.
for (const id of ['btnDelete', 'btnGroup']) $(id).addEventListener('pointerdown', (e) => e.stopPropagation());
$('btnDelete').addEventListener('click', () => { if (selection.length) removeElements([...selection]); });
$('btnGroup').addEventListener('click', toggleGroup);
// Döndürme rozeti işaretçiyle sürüklenir ya da dokunulur; klavyeden Enter 90° döndürür.
$('btnRotate').addEventListener('click', (e) => { if (e.detail === 0) rotateQuarter(); });

overlay.addEventListener('pointerdown', (e) => {
  if (!rendered || e.button > 0) return;
  if (e.target === editor) return; // yazı düzenlenirken dokunuş imleci taşır
  stopEditing();
  pinned.clear(); // elle taşınan öge artık eski merkezine çekilmesin
  const pt = pointerDots(e);
  const touch = e.pointerType === 'touch';
  const els = selectedEls();
  const base = { start: pt, sx: e.clientX, sy: e.clientY, moved: false, tap: null };
  if (e.target.closest?.('#btnRotate') && els.length) {
    const rot = rotationOf(els);
    drag = {
      ...base, mode: 'rotate', els, snapshot: rot.snapshot, rot,
      angle0: Math.atan2(pt.y - rot.pivot.y, pt.x - rot.pivot.x),
      tap: rotateQuarter,
    };
  } else if (e.target === handle && els.length) {
    drag = {
      ...base, mode: 'resize', els, snapshot: els.map((el) => [el, { ...el }]),
      bounds: selectionBounds(),
      boxes: new Map(els.map((el) => [el.id, { ...rendered.boxes.get(el.id) }])),
    };
  } else {
    // Seçili öge üst üste binen başka bir ögenin altında kalsa bile onu taşımaya devam et.
    const el = hitTest(pt, touch, selection) || hitTest(pt, touch);
    const adding = multiMode || e.shiftKey || e.ctrlKey || e.metaKey;
    if (!el) return; // boş yer: dokunma ise seçim bırakılır, çift dokunma sığdırır (aşağıda)
    // Aynı ögeye hızlıca ikinci dokunuş (çift dokunuş): yazının tümü seçili açılır.
    const quick = !!lastElTap && lastElTap.id === el.id && e.timeStamp - lastElTap.t < 400;
    lastElTap = { id: el.id, t: e.timeStamp };
    const was = isSelected(el.id);
    if (adding) {
      // Çoklu seçim: dokunulan birim seçime eklenir; zaten seçiliyse dokunuş onu çıkarır.
      const unit = idsOf(unitOf(el));
      if (was) base.tap = () => setSelection(selection.filter((id) => !unit.includes(id)));
      else {
        enteredGroup = null;
        setSelection([...new Set([...selection, ...unit])]);
      }
    } else if (was && el.type === 'text') {
      // Seçili yazıya (tek başına ya da grubun içinde) yeniden dokunmak onu düzenlemeye açar;
      // çift dokunuşta yazının tümü seçili gelir (yazmaya başlayınca yerini yenisi alır).
      base.tap = () => startEditing(el, quick);
    } else if (was) {
      // Seçili grubun (ya da çoklu seçimin) bir üyesine ikinci dokunuş yalnızca onu seçer.
      if (selection.length > 1) {
        base.tap = () => {
          if (selectedGroup()) {
            enteredGroup = el.group;
            setSelection([el.id]);
          } else {
            enteredGroup = null;
            setSelection(idsOf(unitOf(el)));
          }
        };
      }
    } else if (el.group && el.group === enteredGroup) {
      setSelection([el.id]); // içine girilen grubun başka bir üyesi
    } else {
      enteredGroup = null;
      setSelection(idsOf(unitOf(el)));
    }
    const moving = selectedEls();
    drag = {
      ...base, mode: 'move', els: moving, ref: el,
      snapshot: moving.map((m) => [m, { ...m }]),
      bounds: selectionBounds(),
      targets: alignTargets(moving),
    };
  }
  overlay.setPointerCapture(e.pointerId);
  if (e.pointerType === 'mouse') overlay.focus({ preventScroll: true });
  e.preventDefault();
});

// ---------- Hizalama kılavuzları ----------
// Taşınan seçimin sol kenarı, ortası ve sağ kenarı (üst, orta, alt) öteki ögelerin aynı
// çizgileriyle, etiketin kenarları ve ortasıyla, kesim çizgisiyle bölünmüşse parçaların kenar ve
// ortalarıyla karşılaştırılır. Yakınsa (ekranda ~7 piksel) o hizaya oturur ve çizgi görünür.
// Alt tuşu basılıyken (bilgisayarda) hizalama yapılmaz.
function alignTargets(moving) {
  const W = rendered.width;
  const H = rendered.height;
  const xs = [0, W / 2, W];
  const ys = [0, H / 2, H];
  const cuts = cutsOf(state.doc);
  if (cuts && !cuts.repeat) {
    for (let i = 0; i < cuts.cols; i++) xs.push(((i + 0.5) * W) / cuts.cols, (i * W) / cuts.cols);
    for (let i = 0; i < cuts.rows; i++) ys.push(((i + 0.5) * H) / cuts.rows, (i * H) / cuts.rows);
  }
  const ids = new Set(moving.map((el) => el.id));
  for (const el of state.doc.elements) {
    if (ids.has(el.id)) continue;
    const box = rendered.boxes.get(el.id);
    if (!box) continue;
    const b = boundsOf([box]);
    xs.push(b.x, b.x + b.w / 2, b.x + b.w);
    ys.push(b.y, b.y + b.h / 2, b.y + b.h);
  }
  return { xs: [...new Set(xs.map((v) => Math.round(v * 2) / 2))], ys: [...new Set(ys.map((v) => Math.round(v * 2) / 2))] };
}

// start: seçimin başlangıç kenarı, size: boyu (nokta). Taşınmış konumdaki üç çizgiden hedefe en
// yakın olanın farkı; eşik içinde değilse null.
function nearestAlign(start, size, targets, limit) {
  let best = null;
  for (const c of [start, start + size / 2, start + size]) {
    for (const t of targets) {
      const d = t - c;
      if (Math.abs(d) <= limit && (best === null || Math.abs(d) < Math.abs(best))) best = d;
    }
  }
  return best;
}

function showSnapGuides(bx, by, bw, bh) {
  const box = $('snapGuides');
  const t = drag?.targets;
  if (!t) { box.replaceChildren(); return; }
  const k = overlay.clientWidth / rendered.width;
  const lines = [];
  const hit = (start, size, targets) => {
    const out = new Set();
    for (const c of [start, start + size / 2, start + size]) {
      for (const v of targets) if (Math.abs(v - c) < 0.75) out.add(v);
    }
    return out;
  };
  for (const v of hit(bx, bw, t.xs)) lines.push(h('i', { class: 'v', style: `left:${v * k}px` }));
  for (const v of hit(by, bh, t.ys)) lines.push(h('i', { class: 'h', style: `top:${v * k}px` }));
  box.replaceChildren(...lines);
}

function moveBy(dx, dy) {
  const { ref, snapshot, bounds } = drag;
  const o = snapshot.find(([el]) => el === ref)[1];
  let ax = snap(o.x + dx) - o.x;
  let ay = snap(o.y + dy) - o.y;
  if (drag.targets && !drag.free) {
    const limit = Math.max(2, 7 / (overlay.clientWidth / rendered.width)); // ~7 ekran pikseli, nokta
    const sx = nearestAlign(bounds.x + dx * DPMM, bounds.w, drag.targets.xs, limit);
    const sy = nearestAlign(bounds.y + dy * DPMM, bounds.h, drag.targets.ys, limit);
    if (sx !== null) ax = dx + sx / DPMM;
    if (sy !== null) ay = dy + sy / DPMM;
  }
  // Seçim etiketin dışına tamamen kaçmasın: en az 1 mm'si içeride kalır.
  const bx = bounds.x / DPMM;
  const by = bounds.y / DPMM;
  const mx = Math.min(state.doc.width - 1 - bx, Math.max(1 - bounds.w / DPMM - bx, ax));
  const my = Math.min(state.doc.height - 1 - by, Math.max(1 - bounds.h / DPMM - by, ay));
  for (const [el, orig] of snapshot) {
    el.x = r3(orig.x + mx);
    el.y = r3(orig.y + my);
  }
  showSnapGuides(bounds.x + mx * DPMM, bounds.y + my * DPMM, bounds.w, bounds.h);
}

// Orantılı boyutlanan ögelerde tutamacın hangi yöne çekildiği önemli değildir:
// yatay ve dikey değişimden büyük olanı (işaretiyle) esas alınır.
const dominant = (a, b) => (Math.abs(a) >= Math.abs(b) ? a : b);

// Tek ögeyi köşe tutamacıyla boyutlandırır. Öge döndürülmüşse parmağın hareketi
// ögenin kendi eksenlerine çevrilir. Öge merkezine göre büyüyüp küçüldüğü için boyut,
// parmağın kaydığı mesafenin iki katı değişir; böylece tutamaç parmağın altında kalır.
function resizeOne(el, orig, dx, dy) {
  const a = (-normAngle(el.rot || 0) * Math.PI) / 180;
  const lx = 2 * (dx * Math.cos(a) - dy * Math.sin(a));
  const ly = 2 * (dx * Math.sin(a) + dy * Math.cos(a));
  if (el.type === 'text') {
    // Yazının kutusu yazıyı sarar; tutamaç kutuyu değil yazı boyunu büyütüp küçültür.
    const b = drag.boxes.get(el.id);
    const f = dominant((b.w + lx * DPMM) / b.w - 1, (b.h + ly * DPMM) / b.h - 1) + 1;
    el.size = Math.min(60, Math.max(1, Math.round(orig.size * f * 4) / 4));
  } else if (el.type === 'qr' || el.type === 'icon') {
    el.size = Math.max(el.type === 'icon' ? 3 : 5, snap(orig.size + dominant(lx, ly)));
  } else if (el.type === 'barcode') {
    el.h = Math.max(3, snap(orig.h + ly));
  } else if (el.type === 'image') {
    el.w = Math.max(3, snap(orig.w + lx));
    el.h = Math.round(el.w * (orig.h / orig.w) * 8) / 8;
  } else if (el.type === 'border') {
    el.w = Math.max(3, snap(orig.w + lx));
    el.h = Math.max(3, snap(orig.h + ly));
  }
}

// Birden çok ögeyi (ya da grubu) seçimin merkezine göre orantılı büyütür, küçültür.
function scaleSelection(dx, dy) {
  const { snapshot, bounds, boxes } = drag;
  const w0 = bounds.w / DPMM;
  const h0 = bounds.h / DPMM;
  const f = Math.min(8, Math.max(0.2, 1 + dominant((2 * dx) / w0, (2 * dy) / h0)));
  const mx = bounds.x + bounds.w / 2;
  const my = bounds.y + bounds.h / 2;
  const q = (v, min) => Math.max(min, Math.round(v * f * 4) / 4);
  for (const [el, orig] of snapshot) {
    const b = boxes.get(el.id);
    if (!b) continue;
    if (el.type === 'text') {
      el.size = q(orig.size, 1);
    } else if (el.type === 'qr' || el.type === 'icon') {
      el.size = q(orig.size, el.type === 'icon' ? 3 : 5);
    } else if (el.type === 'barcode') {
      el.h = q(orig.h, 3);
    } else if (el.type === 'image') {
      el.w = q(orig.w, 3);
      el.h = Math.round(el.w * (orig.h / orig.w) * 8) / 8;
    } else if (el.type === 'border') {
      el.w = q(orig.w, 3);
      el.h = q(orig.h, 3);
    }
    // Ögenin merkezi, seçimin merkezine göre aynı oranda uzaklaşır ya da yaklaşır.
    const cx = mx + (b.x + b.w / 2 - mx) * f;
    const cy = my + (b.y + b.h / 2 - my) * f;
    el.x = r3((cx - (b.w * f) / 2) / DPMM);
    el.y = r3((cy - (b.h * f) / 2) / DPMM);
  }
}

// Ögeler merkezine göre büyür, küçülür: boyut değişince kutunun sol üst köşesi sabit
// kaldığı için merkez kayar; çizimden sonra aradaki fark geri alınır. target: merkezin
// kalması gereken yer (nokta). Kaydırma yapıldıysa true döner (yeniden çizmek gerekir).
function recenter(els, target) {
  const boxes = els.map((el) => rendered.boxes.get(el.id)).filter(Boolean);
  if (!boxes.length) return false;
  const b = boundsOf(boxes);
  const dx = Math.round(target.x - (b.x + b.w / 2));
  const dy = Math.round(target.y - (b.y + b.h / 2));
  if (!dx && !dy) return false;
  for (const el of els) {
    el.x = r3(el.x + dx / DPMM);
    el.y = r3(el.y + dy / DPMM);
  }
  return true;
}

const centerOf = (b) => ({ x: b.x + b.w / 2, y: b.y + b.h / 2 });

// Tutamaçla boyutlandırırken seçimin merkezi sürüklemenin başındaki yerinde kalır.
const anchorResize = () => recenter(drag.els, centerOf(drag.bounds));

// Bir ögenin boyutu değişirken merkezinin kalması gereken yer (nokta), öge kimliğine göre.
// Yazının genişliği yazı tipi dosyası inince bir kez daha değişebildiği için merkez, yazı
// tipleri hazır olana kadar her çizimde yeniden yerine çekilir.
const pinned = new Map();

// Çizimden sonra çağrılır: boyutu değişen ögeleri merkezinde, düzenlenen yazıyı sabit
// kenarında tutar. Bir şey kaydıysa true döner (yeniden çizmek gerekir).
function holdPositions() {
  let moved = false;
  for (const [id, target] of pinned) {
    const el = state.doc.elements.find((e) => e.id === id);
    if (!el) pinned.delete(id);
    else if (recenter([el], target)) moved = true;
  }
  if (holdEditAnchor()) moved = true;
  return moved;
}

// Bir boyut ayarı (yazı boyu, kalınlık, yazı tipi, simge boyutu...) değişince ögeyi
// merkezinde tutar: değişikliği uygular, yeni boyutuyla çizer ve merkezi eski yerine çeker.
function resizeAroundCenter(el, mutate) {
  const before = rendered?.boxes.get(el.id);
  const target = pinned.get(el.id) || (before && centerOf(boundsOf([before])));
  mutate();
  if (!target) return;
  pinned.set(el.id, target);
  draw();
  ensureFonts(state.doc).then(() => {
    if (pinned.get(el.id) !== target) return;
    draw();
    pinned.delete(el.id);
    syncPropInputs();
    persist();
  });
}

overlay.addEventListener('pointermove', (e) => {
  if (!drag || pinch) return;
  // Küçük oynamalar dokunma sayılır; öge ancak parmak belirgin kayınca oynar.
  if (!drag.moved && Math.hypot(e.clientX - drag.sx, e.clientY - drag.sy) < 4) return;
  drag.moved = true;
  const pt = pointerDots(e);
  if (drag.mode === 'rotate') {
    const { rot, angle0 } = drag;
    sel.classList.add('rotating');
    const turned = ((Math.atan2(pt.y - rot.pivot.y, pt.x - rot.pivot.x) - angle0) * 180) / Math.PI;
    // Tam 45° katlarına 4° kala yakalar; arada tam dereceye yuvarlar.
    let target = rot.base + turned;
    const near = Math.round(target / 45) * 45;
    target = Math.abs(target - near) <= 4 ? near : Math.round(target);
    applyRotation(rot, target - rot.base);
  } else {
    const dx = (pt.x - drag.start.x) / DPMM;
    const dy = (pt.y - drag.start.y) / DPMM;
    drag.free = e.altKey;
    if (drag.mode === 'move') moveBy(dx, dy);
    else if (drag.els.length === 1) resizeOne(drag.els[0], drag.snapshot[0][1], dx, dy);
    else scaleSelection(dx, dy);
  }
  syncPropInputs();
  scheduleDraw();
});

const endDrag = () => {
  if (!drag) return;
  const { moved, tap } = drag;
  drag = null;
  sel.classList.remove('rotating');
  if (!moved && tap) tap();
  else hideGuides();
  persist();
  // Parmak kalkınca seçili ögenin ayarlarını göster (sürükleme sırasında ekran oynamasın).
  // Kullanıcı paneli kapattıysa kapalı kalır; büyük önizlemede rahatça sürükleyebilsin.
  if (selection.length) setTab('edit', { keepCollapsed: true });
};
overlay.addEventListener('pointerup', endDrag);
overlay.addEventListener('pointercancel', endDrag);

// ---------- İki parmakla yakınlaştırma, kaydırma ----------

const liner = $('liner');
const fingers = new Map();
let pinch = null;
let panDrag = null;

function stageCenter() {
  const r = liner.getBoundingClientRect();
  return { x: r.left + view.padLeft + view.availW / 2, y: r.top + view.padTop + view.availH / 2 };
}

// "from" anındaki parmak noktasının altındaki yer, yeni ölçekte "point" altında kalır.
function zoomAt(point, zoom, from = { zoom: view.zoom, panX: view.panX, panY: view.panY, point }) {
  const c = stageCenter();
  const z = Math.min(6, Math.max(1, zoom));
  const ratio = z / from.zoom;
  view.panX = point.x - c.x - (from.point.x - c.x - from.panX) * ratio;
  view.panY = point.y - c.y - (from.point.y - c.y - from.panY) * ratio;
  view.zoom = z;
  layoutStage();
  positionSelection();
}

function resetView() {
  Object.assign(view, { zoom: 1, panX: 0, panY: 0 });
  layoutStage();
  scheduleDraw();
}

function cancelDrag() {
  if (!drag) return;
  for (const [el, orig] of drag.snapshot) Object.assign(el, orig);
  drag = null;
  sel.classList.remove('rotating');
  hideGuides();
  syncPropInputs();
}

const midpoint = (a, b) => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });
const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y) || 1;

// Yakalama aşamasında dinlenir: ikinci parmak inince öge sürükleme başlamadan araya girer.
liner.addEventListener('pointerdown', (e) => {
  if (e.pointerType === 'mouse') return;
  fingers.set(e.pointerId, { x: e.clientX, y: e.clientY });
  if (fingers.size < 2) return;
  e.stopPropagation();
  e.preventDefault();
  if (fingers.size > 2 || pinch) return;
  cancelDrag(); // ilk parmak bir ögeyi oynattıysa geri al
  panDrag = null;
  emptyTap = null; // iki parmak: dokunma değil
  lastEmptyTap = null;
  const [a, b] = [...fingers.values()];
  pinch = { dist: distance(a, b), zoom: view.zoom, panX: view.panX, panY: view.panY, point: midpoint(a, b) };
  scheduleDraw();
}, true);

// Boş yere (etiketin boş kısmına ya da dışındaki gri alana) dokunmak seçimi bırakır; iki kez
// hızlıca dokunmak etiketi ekrana sığdırır. Yakınlaştırılmışken boş yerden sürüklemek kaydırır;
// parmak kaydıysa dokunma sayılmaz.
let emptyTap = null; // { id, x, y }: boş yere basılan parmak
let lastEmptyTap = null; // { x, y, t }: önceki boş dokunuş (çift dokunuş için)
liner.addEventListener('pointerdown', (e) => {
  if (e.target === editor) return;
  if (e.target === liner) stopEditing(); // etiketin dışındaki boşluğa dokunmak yazmayı bitirir
  if (drag || pinch || e.button > 0 || e.target.closest?.('button')) return;
  emptyTap = { id: e.pointerId, x: e.clientX, y: e.clientY, keep: e.shiftKey || e.ctrlKey || e.metaKey };
  if (view.zoom <= 1) return;
  panDrag = { id: e.pointerId, x: e.clientX, y: e.clientY, panX: view.panX, panY: view.panY, moved: false };
});

function emptyTapped(e) {
  const now = performance.now();
  const prev = lastEmptyTap;
  if (prev && now - prev.t < 350 && Math.hypot(e.clientX - prev.x, e.clientY - prev.y) < 40) {
    lastEmptyTap = null;
    resetView(); // çift dokunuş: etiketi ekrana sığdır
    return;
  }
  lastEmptyTap = { x: e.clientX, y: e.clientY, t: now };
  if (!emptyTap.keep && selection.length) select(null);
}

window.addEventListener('pointermove', (e) => {
  if (fingers.has(e.pointerId)) fingers.set(e.pointerId, { x: e.clientX, y: e.clientY });
  if (pinch && fingers.size >= 2) {
    const [a, b] = [...fingers.values()];
    zoomAt(midpoint(a, b), (pinch.zoom * distance(a, b)) / pinch.dist, pinch);
  } else if (panDrag && e.pointerId === panDrag.id) {
    const dx = e.clientX - panDrag.x;
    const dy = e.clientY - panDrag.y;
    if (!panDrag.moved && Math.hypot(dx, dy) < 6) return;
    panDrag.moved = true;
    view.panX = panDrag.panX + dx;
    view.panY = panDrag.panY + dy;
    layoutStage();
    positionSelection();
  }
});

function liftFinger(e) {
  fingers.delete(e.pointerId);
  if (pinch && fingers.size < 2) {
    pinch = null;
    if (view.zoom < 1.06) Object.assign(view, { zoom: 1, panX: 0, panY: 0 });
    layoutStage();
    scheduleDraw(); // önizlemeyi yeni ölçekte keskin çiz
  }
  if (emptyTap && e.pointerId === emptyTap.id) {
    const still = Math.hypot(e.clientX - emptyTap.x, e.clientY - emptyTap.y) < 6 && !panDrag?.moved;
    if (still && e.type === 'pointerup' && !pinch && fingers.size === 0) emptyTapped(e);
    emptyTap = null;
  }
  if (panDrag && e.pointerId === panDrag.id) panDrag = null;
}
window.addEventListener('pointerup', liftFinger);
window.addEventListener('pointercancel', liftFinger);

// Bilgisayar: izleme dörtgeninde iki parmakla sıkıştırma ya da Ctrl/⌘ + tekerlek.
liner.addEventListener('wheel', (e) => {
  if (e.ctrlKey || e.metaKey) {
    zoomAt({ x: e.clientX, y: e.clientY }, view.zoom * Math.exp(-e.deltaY * 0.01));
    scheduleDraw();
  } else if (view.zoom > 1) {
    view.panX -= e.deltaX;
    view.panY -= e.deltaY;
    layoutStage();
    positionSelection();
  } else {
    return;
  }
  e.preventDefault();
}, { passive: false });

$('btnFit').addEventListener('click', resetView);

overlay.addEventListener('keydown', (e) => {
  const els = selectedEls();
  if (!els.length) return;
  const step = e.shiftKey ? 2 : 0.5;
  const moves = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] };
  if (moves[e.key]) {
    for (const el of els) {
      el.x = r3(el.x + moves[e.key][0]);
      el.y = r3(el.y + moves[e.key][1]);
    }
    syncPropInputs();
    changed();
    e.preventDefault();
  } else if (e.key === 'Delete' || e.key === 'Backspace') {
    removeElements([...selection]);
    e.preventDefault();
  } else if (e.key === 'Escape') {
    select(null);
  }
});

document.addEventListener('keydown', (e) => {
  if (!(e.metaKey || e.ctrlKey)) return;
  if (/^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement?.tagName)) return;
  if (document.querySelector('dialog[open]')) return;
  const key = e.key.toLowerCase();
  if (key === 'z' || key === 'y') {
    if (key === 'y' || e.shiftKey) redo(); else undo();
  } else if (key === 'c' && selection.length && !String(window.getSelection()).length) {
    copySelected();
  } else if (key === 'v' && clipboard) {
    pasteElement();
  } else if (key === 'g' && selection.length > 1) {
    if (e.shiftKey) ungroupSelection(); else groupSelection();
  } else if (key === 'a' && state.doc.elements.length) {
    enteredGroup = null;
    setSelection(idsOf(state.doc.elements));
  } else {
    return;
  }
  e.preventDefault();
});

// ---------- Öge ekleme, silme ----------

// Yeni eklenen ögeleri yerleştirir. Etiket boşsa ilk öge tam ortaya gelir. Başka ögeler
// varsa yenisi onların altına, yatayda ortalı eklenir; öncekiler yerinden oynamaz.
// Çerçeveler sayılmaz.
function centerStack(list) {
  const boxOf = (el) => rendered.boxes.get(el.id);
  const fresh = list.filter(boxOf);
  if (!fresh.length) return;
  const others = state.doc.elements.filter((el) => el.type !== 'border' && !list.includes(el) && boxOf(el));
  const W = state.doc.width * DPMM;
  const H = state.doc.height * DPMM;
  const nb = boundsOf(fresh.map(boxOf));
  let top = (H - nb.h) / 2;
  if (others.length) {
    const ob = boundsOf(others.map(boxOf));
    // En alttaki ögenin 1 mm altı; etiketin dışına tamamen düşmesin diye en az 3 mm'si içeride kalır.
    top = Math.min(ob.y + ob.h + DPMM, H - Math.min(nb.h, 3 * DPMM));
  }
  // Tam nokta kadar kaydır: çizim nokta ızgarasından çıkmasın.
  const dx = Math.round((W - nb.w) / 2 - nb.x) / DPMM;
  const dy = Math.round(top - nb.y) / DPMM;
  for (const el of fresh) {
    el.x = r3(el.x + dx);
    el.y = r3(el.y + dy);
  }
}

// Ögeleri ekler ve seçer (birden çoksa hepsi birlikte seçilir).
// back: en arkaya ekler (çerçeveler diğer ögelerin altında kalsın diye).
// center: ilk ögeyi etiketin ortasına, sonrakileri var olanların altına yerleştirir.
function addElements(list, { back = false, center = true } = {}) {
  stopEditing();
  for (const el of list) {
    el.id = newId();
    el.rot ??= 0;
  }
  if (back) state.doc.elements.unshift(...list);
  else state.doc.elements.push(...list);
  enteredGroup = null;
  selection = idsOf(list);
  draw();
  if (center) {
    centerStack(list); // yerleşim ögelerin çizilmiş boyutuna göre hesaplanır
    draw();
  }
  renderProps();
  setTab('edit');
  persist();
}

const addElement = (el) => addElements([el]);

function removeElements(ids) {
  if (editingId && ids.includes(editingId)) {
    editingId = null;
    editor.hidden = true;
    document.body.classList.remove('editing-text');
  }
  const hadSelection = selection.some((id) => ids.includes(id));
  state.doc.elements = state.doc.elements.filter((e) => !ids.includes(e.id));
  normalizeGroups();
  selection = selection.filter((id) => !ids.includes(id));
  draw();
  renderProps();
  persist();
}

const removeElement = (id) => removeElements([id]);

function addByType(type) {
  if (type === 'cuts') return openCutsDialog();
  if (type === 'serial') return addSerial();
  if (type === 'datetime') return addDateTime();
  const { width, height } = state.doc;
  const n = state.doc.elements.length;
  const y = Math.min(height - 6, 3 + (n % 4) * 4);
  if (type === 'text') {
    const el = { type, x: 3, y, size: 4, bold: false, align: 'center', font: 'inter', text: 'Yeni metin' };
    addElement(el);
    // Hemen yazılabilsin: "Yeni metin" seçili gelir, ilk harfle yerini yazılan alır.
    startEditing(el, true);
  } else if (type === 'qr') {
    const size = Math.min(20, height - 6, width - 6);
    addElement({ type, x: snap((width - size) / 2), y: snap((height - size) / 2), size, text: 'https://example.com' });
  } else if (type === 'barcode') {
    addElement({ type, x: 3, y, h: Math.min(10, height - 8), module: 2, format: 'CODE128', showText: true, text: '12345678' });
  } else if (type === 'template') {
    openTemplates();
  } else if (type === 'image') {
    $('fileImage').click();
  } else if (type === 'icon') {
    openIconPicker();
  } else if (type === 'border') {
    openIconPicker(null, true);
  }
}

// Ekle menüsü: alt çubuktaki düğmeden açılır; seçilen öge sayfa değişmeden eklenir.
function openAddMenu() {
  const menu = $('addDialog');
  if (menu.open) return;
  menu.showModal();
  // Menü düğmenin üstünde açılır; üstte yer yoksa (geniş ekran) altında.
  const btn = $('btnAdd').getBoundingClientRect();
  const { width, height } = menu.getBoundingClientRect();
  const above = btn.top >= height + 14;
  const left = Math.max(8, Math.min(btn.left + 6, window.innerWidth - width - 8));
  menu.style.left = `${left}px`;
  menu.style.top = above ? `${btn.top - height - 9}px` : `${btn.bottom + 9}px`;
  // Menünün oku düğmenin ortasını gösterir; düğme de açıkken vurgulanır.
  menu.classList.toggle('below', !above);
  menu.style.setProperty('--caret-x', `${Math.max(16, Math.min(width - 16, btn.left + btn.width / 2 - left))}px`);
  $('btnAdd').setAttribute('aria-expanded', 'true');
}
$('btnAdd').addEventListener('click', openAddMenu);
$('addDialog').addEventListener('close', () => $('btnAdd').setAttribute('aria-expanded', 'false'));
$('addDialog').addEventListener('click', (e) => { if (e.target === e.currentTarget) e.currentTarget.close(); });
document.querySelectorAll('[data-add]').forEach((btn) => {
  btn.addEventListener('click', () => {
    $('addDialog').close();
    addByType(btn.dataset.add);
  });
});

// ---------- Şablonlar ----------
// Şablon, seçili etiket boyutuna göre yerleştirilir; küçük resimler de o boyutta çizilir.

const tpl = { icons: null, cat: TEMPLATE_CATS[0][0], token: 0, built: new Map() };

async function templateIcons() {
  if (!tpl.icons) tpl.icons = await (await fetch('icons/lib/sablon.json')).json();
  return tpl.icons;
}

// Aynı şablon aynı boyut için bir kez yerleştirilir (tarih içerdiği için gün de anahtardadır).
async function builtTemplate(t) {
  const { width, height } = state.doc;
  const key = `${t.id}|${width}x${height}|${new Date().toDateString()}`;
  if (!tpl.built.has(key)) tpl.built.set(key, await buildTemplate(t, width, height, await templateIcons()));
  return tpl.built.get(key);
}

function templateNote() {
  return state.doc.elements.length
    ? 'Şablon etiketteki ögelerin yerine geçer; geri al ile eski etikete dönersiniz.'
    : '';
}

// Şablon listesini gösterir; similarFrom verilirse o sıradan sonrası "Benzer şablonlar" başlığı
// altında gelir. Küçük resimler sırayla çizilir ve her birinden sonra ekrana nefes aldırılır:
// uzun bir listede bile pencere hemen açılır, kaydırma takılmaz.
async function showTemplateList(list, similarFrom = -1) {
  const token = ++tpl.token;
  const { width, height } = state.doc;
  const cells = list.map((t) => {
    const thumb = h('canvas', { width: Math.round(width * DPMM), height: Math.round(height * DPMM), 'aria-hidden': 'true' });
    return h('button', { type: 'button', 'data-tpl': t.id, onclick: () => applyTemplate(t) }, thumb, h('span', {}, t.name));
  });
  const items = [...cells];
  if (similarFrom >= 0 && similarFrom < cells.length) items.splice(similarFrom, 0, h('p', { class: 'tpl-sep' }, 'Benzer şablonlar'));
  $('tplGrid').replaceChildren(...items);
  $('tplGrid').scrollTop = 0;
  fitSheet($('tplDialog'));
  for (let i = 0; i < list.length; i++) {
    if (token !== tpl.token || !$('tplDialog').open) return;
    const cell = cells[i];
    const thumb = cell.firstChild;
    try {
      const doc = { width, height, elements: await builtTemplate(list[i]) };
      renderLabel(thumb, doc, () => renderLabel(thumb, doc, null));
      cell.dataset.ready = '1';
    } catch {
      cell.dataset.ready = '0';
    }
    await new Promise((resolve) => setTimeout(resolve, 0));
  }
}

function showTemplates(cat) {
  tpl.cat = cat;
  document.querySelectorAll('#tplCats button')
    .forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.cat === cat)));
  $('tplInfo').textContent = templateNote();
  return showTemplateList(TEMPLATES.filter((t) => t.cat === cat));
}

// Arama: adda, türde, şablonun yazılarında ve simge adlarında; yazım hatalarını, ekleri ve
// ilgili sözcükleri de tanır. Tam eşleşenler önce, benzerleri (en çok 30) ayrı başlık altında.
const SIMILAR_LIMIT = 30;
async function searchTemplateList(query) {
  const q = query.trim();
  if (q.length < 2) return showTemplates(tpl.cat);
  if (!tpl.index) {
    let labels = {};
    try {
      labels = Object.fromEntries(Object.entries(await templateIcons()).map(([k, e]) => [k, e.l || '']));
    } catch { /* simge adları olmadan da aranır */ }
    tpl.index = templateIndex(TEMPLATES, TEMPLATE_CATS, labels);
  }
  document.querySelectorAll('#tplCats button').forEach((b) => b.setAttribute('aria-pressed', 'false'));
  const hits = searchTemplates(q, tpl.index);
  const strong = hits.filter((x) => x.strong).map((x) => x.t);
  const similar = hits.filter((x) => !x.strong).slice(0, SIMILAR_LIMIT).map((x) => x.t);
  $('tplInfo').textContent = hits.length
    ? (strong.length ? templateNote() : `"${q}" için tam eşleşen şablon yok; benzerleri gösteriliyor.`)
    : `"${q}" için şablon bulunamadı. Başka bir sözcük deneyin ya da türlere göz atın.`;
  return showTemplateList([...strong, ...similar], strong.length && similar.length ? strong.length : -1);
}

let tplSearchTimer = 0;
$('tplSearch').addEventListener('input', () => {
  clearTimeout(tplSearchTimer);
  tplSearchTimer = setTimeout(() => searchTemplateList($('tplSearch').value), 160);
});

// ---------- Alttan açılan kartların yüksekliği ----------
// Simge, şablon ve yazı tipi kartları üst kenarlarındaki tutamaçtan sürüklenerek uzatılıp
// kısaltılır; etiket alanı kartın üstünde kalan yere sığacak şekilde küçülüp büyür. Kart
// açılırken içeriği kısa ise boş alt kısım gösterilmez, uzunsa ekranın %60'ı ile başlar.

const SHEET_START = 0.6;
const SHEET_MIN = 170;
// Kart ne kadar uzatılırsa uzatılsın üstte etiket için en az 140 px kalır.
const sheetMax = () => Math.max(SHEET_MIN, window.innerHeight - Math.max(96, $('liner').getBoundingClientRect().top + 140));
let relayoutFrame = 0;
function relayoutStage() {
  cancelAnimationFrame(relayoutFrame);
  relayoutFrame = requestAnimationFrame(() => { layoutStage(); positionSelection(); scheduleDraw(); });
}

// Açık kartın etiket alanını alttan ne kadar örttüğü (yan panel olarak açıldıysa 0).
function sheetCover() {
  const d = document.querySelector('dialog.sizable[open]');
  if (!d) return 0;
  const lr = $('liner').getBoundingClientRect();
  const sr = d.getBoundingClientRect();
  if (sr.left >= lr.right - 1 || sr.right <= lr.left + 1) return 0;
  return Math.max(0, Math.min(lr.height - 100, lr.bottom - sr.top));
}

function setSheetHeight(d, px) {
  d.style.height = `${Math.round(Math.min(sheetMax(), Math.max(SHEET_MIN, px)))}px`;
  relayoutStage();
}

// İçeriğe göre yükseklik: kullanıcı kartı elle boyutlandırdıysa ya da aramaya yazıyorsa dokunulmaz.
function fitSheet(d) {
  if (!d.open || d.dataset.sized) return;
  const typing = d.contains(document.activeElement) && document.activeElement.matches('input');
  if (typing && d.dataset.fitted) return;
  const start = window.innerHeight * SHEET_START;
  d.style.height = 'auto';
  const natural = d.offsetHeight;
  d.dataset.fitted = '1';
  setSheetHeight(d, Math.min(natural, start));
}

function openSheet(d) {
  delete d.dataset.sized;
  delete d.dataset.fitted;
  d.style.height = `${Math.round(window.innerHeight * SHEET_START)}px`;
  d.showModal();
  relayoutStage();
}

// Kartın üst kenarına tutamaç ekler; tutamaç ve üst kısım (başlık, arama, kategori şeridi)
// sürüklenerek kart uzatılır, kısaltılır, aşağı çekilince kapanır.
//   setHeight(px): yüksekliği uygula   minH: en kısa boy   close(): kapat
//   slideBelow: en kısa boyun altında kart parmağı izleyerek aşağı kaysın mı
//   zones: tutamaç dışında tutulabilen bölgeler (seçici)   onEnd: sürükleme bitince
function attachSheetDrag(d, {
  setHeight = (px) => setSheetHeight(d, px), minH = SHEET_MIN, close = () => d.close(),
  slideBelow = true, zones: zoneSel = ':scope > .icon-top, :scope > .chips, :scope > .hint, :scope > header',
  onEnd = () => {},
} = {}) {
  const grip = h('div', {
    class: 'grip', role: 'separator', tabindex: '0', 'aria-orientation': 'horizontal',
    'aria-label': 'Kartın yüksekliği: yukarı ya da aşağı sürükleyin, kapatmak için aşağı çekin',
    title: 'Sürükleyerek uzatın ya da kısaltın; aşağı çekerek kapatın',
  });
  d.prepend(grip);
  // Kart en kısa boyunun altına çekilirse parmağı izleyerek aşağı kayar; yeterince aşağıda
  // ya da hızlıca aşağı fırlatılarak bırakılırsa kapanır, değilse yerine döner.
  //
  // Tutmak için yalnızca tutamaç değil kartın üst kısmının tamamı (başlık, arama kutusu,
  // kategori düğmeleri, açıklama satırı) kullanılabilir. Orada sürükleme ancak parmak belirgin
  // biçimde dikey gidince başlar: dokunmak yine düğmeye basar ya da kutuya yazdırır, yatay
  // kaydırmak kategori şeridini kaydırır.
  let startY = 0;
  let startH = 0;
  let raw = 0;
  let track = [];
  let dragging = null; // sürüklemeyi yürüten bölge
  let pending = null; // bölgede başlayıp henüz sürüklemeye dönmemiş dokunuş
  const slide = (px, animate) => {
    if (!slideBelow) return;
    d.style.transition = animate ? 'transform 0.16s ease-out' : '';
    d.style.transform = px > 0 ? `translateY(${px}px)` : '';
  };
  const begin = (zone, pointerId, y, t) => {
    try { zone.setPointerCapture(pointerId); } catch { /* işaretçi çoktan kalktı */ }
    startY = y;
    startH = d.offsetHeight;
    raw = startH;
    track = [[t, y]];
    dragging = zone;
    d.dataset.sized = '1';
    d.classList.add('dragging');
    grip.classList.add('active');
  };
  const move = (e) => {
    raw = startH + startY - e.clientY;
    track.push([e.timeStamp, e.clientY]);
    if (track.length > 6) track.shift();
    if (raw >= minH) {
      slide(0);
      setHeight(raw);
    } else {
      if (d.offsetHeight !== minH) setHeight(minH);
      slide(minH - raw);
      relayoutStage();
    }
  };
  const end = (e) => {
    dragging = null;
    d.classList.remove('dragging');
    grip.classList.remove('active');
    const [t0, y0] = track[0] || [0, 0];
    const dt = e.timeStamp - t0;
    const speed = dt > 0 ? (e.clientY - y0) / dt : 0; // px/ms, aşağı doğru artı
    const flick = e.type === 'pointerup' && speed > 1 && e.clientY - startY > 40;
    // kayarak inmeyen kart (Düzenle paneli) en kısa boyunun altına çekilince kapanır
    if (e.type === 'pointerup' && (raw < minH - (slideBelow ? 60 : 20) || flick)) {
      slide(window.innerHeight, true);
      setTimeout(close, slideBelow ? 160 : 0);
    } else if (raw < minH) {
      slide(0, true);
      setTimeout(relayoutStage, 170);
    }
    onEnd();
  };
  // Sürüklemenin bittiği yerdeki düğmeye basılmış sayılmasın.
  const swallowClick = () => {
    const stop = (ev) => { ev.stopPropagation(); ev.preventDefault(); };
    d.addEventListener('click', stop, { capture: true, once: true });
    setTimeout(() => d.removeEventListener('click', stop, { capture: true }), 400);
  };

  const zones = [grip, ...d.querySelectorAll(zoneSel)];
  for (const zone of zones) {
    zone.classList.add('drag-zone');
    zone.addEventListener('pointerdown', (e) => {
      if (e.button > 0 || dragging) return;
      if (zone === grip) {
        e.preventDefault();
        begin(zone, e.pointerId, e.clientY, e.timeStamp);
      } else {
        pending = { id: e.pointerId, x: e.clientX, y: e.clientY, t: e.timeStamp };
      }
    });
    zone.addEventListener('pointermove', (e) => {
      if (!dragging && pending?.id === e.pointerId) {
        const dx = e.clientX - pending.x;
        const dy = e.clientY - pending.y;
        if (Math.abs(dy) > 10 && Math.abs(dy) > Math.abs(dx) * 1.5) {
          begin(zone, e.pointerId, pending.y, pending.t);
          pending = null;
          swallowClick();
          window.getSelection()?.removeAllRanges();
        } else if (Math.abs(dx) > 10) {
          pending = null; // yatay hareket: kategori şeridi kaysın
          return;
        } else {
          return;
        }
      }
      if (dragging === zone) move(e);
    });
    const finish = (e) => {
      if (pending?.id === e.pointerId) pending = null;
      if (dragging === zone) end(e);
    };
    zone.addEventListener('pointerup', finish);
    zone.addEventListener('pointercancel', finish);
  }
  grip.addEventListener('keydown', (e) => {
    if (e.key !== 'ArrowUp' && e.key !== 'ArrowDown') return;
    e.preventDefault();
    d.dataset.sized = '1';
    setHeight(d.offsetHeight + (e.key === 'ArrowUp' ? 48 : -48));
    onEnd();
  });
  return grip;
}

for (const d of [$('iconDialog'), $('tplDialog'), $('fontDialog'), $('cutsDialog')]) {
  d.classList.add('sizable');
  attachSheetDrag(d);
  d.addEventListener('close', () => {
    d.style.height = '';
    d.style.transform = '';
    d.style.transition = '';
    relayoutStage();
  });
}

// Düzenle paneli (telefonda alttaki panel): tutamaçtan ya da başlığından sürüklenerek uzatılıp
// kısaltılır, aşağı çekilince kapanır; seçilen yükseklik hatırlanır. Geniş ekranda panel yandadır.
const PANEL_KEY = 'etiket-yazici.panel';
const PANEL_MIN = 140;
function setPanelHeight(px) {
  const tabs = $('tabs').offsetHeight;
  const max = Math.max(PANEL_MIN, window.innerHeight - $('liner').getBoundingClientRect().top - 150 - tabs);
  const hgt = Math.round(Math.min(max, Math.max(PANEL_MIN, px)));
  $('sheet').style.setProperty('--sheet-h', `${hgt}px`);
  relayoutStage();
  return hgt;
}
attachSheetDrag($('sheet'), {
  setHeight: setPanelHeight,
  minH: PANEL_MIN,
  slideBelow: false,
  zones: ':scope > .sheet-head',
  close: () => { if (!$('dock').classList.contains('collapsed')) setTab(activeTab, { toggle: true }); relayoutStage(); },
  onEnd: () => {
    const v = parseInt($('sheet').style.getPropertyValue('--sheet-h'), 10);
    try { if (v) localStorage.setItem(PANEL_KEY, String(v)); } catch { /* saklanamadı */ }
  },
});
try {
  const saved = parseInt(localStorage.getItem(PANEL_KEY), 10);
  if (saved) $('sheet').style.setProperty('--sheet-h', `${saved}px`);
} catch { /* yok */ }
window.addEventListener('resize', () => {
  const d = document.querySelector('dialog.sizable[open]');
  if (d && d.offsetHeight > sheetMax()) setSheetHeight(d, sheetMax());
});

// ---------- Listeleri iki parmakla büyütme ----------
// Simge ve şablon listelerinde iki parmağı açmak hücreleri büyütür (satırdaki sayı azalır),
// kapatmak küçültür. Bilgisayarda dokunmatik yüzeyle kıstırmak ya da Ctrl + tekerlek aynı işi
// yapar. Seçilen büyüklük hatırlanır.

const GRID_ZOOM_KEY = 'etiket-yazici.izgara';
const gridZoom = (() => {
  try { return JSON.parse(localStorage.getItem(GRID_ZOOM_KEY)) || {}; } catch { return {}; }
})();
let iconSize = 44; // simge küçük resminin ekrandaki boyu (px)

function pinchColumns(grid, { name, min, max, fallback, onChange }) {
  const current = () => Number(grid.dataset.cols) || fallback();
  const apply = (cols) => {
    grid.dataset.cols = String(cols);
    grid.style.setProperty('--cols', cols);
    onChange?.(cols);
  };
  if (gridZoom[name]) {
    grid.dataset.cols = String(gridZoom[name]);
    grid.style.setProperty('--cols', gridZoom[name]);
  }

  const step = (dir, x, y) => {
    const cols = Math.min(max, Math.max(min, current() + dir));
    if (cols === current()) return;
    // Parmakların altındaki hücre yerinde kalsın.
    const hit = document.elementFromPoint(x, y);
    const anchor = hit && grid.contains(hit) ? hit.closest('#iconGrid .cell, #tplGrid button') : null;
    const before = anchor?.getBoundingClientRect().top;
    apply(cols);
    if (anchor) grid.scrollTop += anchor.getBoundingClientRect().top - before;
    gridZoom[name] = cols;
    try { localStorage.setItem(GRID_ZOOM_KEY, JSON.stringify(gridZoom)); } catch { /* özel kipte kayıt yok */ }
  };

  let start = 0;
  const dist = (t) => Math.hypot(t[0].clientX - t[1].clientX, t[0].clientY - t[1].clientY);
  grid.addEventListener('touchstart', (e) => { if (e.touches.length === 2) start = dist(e.touches); }, { passive: true });
  grid.addEventListener('touchmove', (e) => {
    if (e.touches.length !== 2 || !start) return;
    e.preventDefault();
    const d = dist(e.touches);
    const r = d / start;
    if (r > 1.3 || r < 0.77) {
      const [a, b] = e.touches;
      step(r > 1 ? -1 : 1, (a.clientX + b.clientX) / 2, (a.clientY + b.clientY) / 2);
      start = d;
    }
  }, { passive: false });
  grid.addEventListener('touchend', (e) => { if (e.touches.length < 2) start = 0; });
  let wheel = 0;
  grid.addEventListener('wheel', (e) => {
    if (!e.ctrlKey) return;
    e.preventDefault();
    wheel += e.deltaY;
    if (Math.abs(wheel) >= 40) {
      step(wheel < 0 ? -1 : 1, e.clientX, e.clientY);
      wheel = 0;
    }
  }, { passive: false });
  return { refresh: () => onChange?.(current()) };
}

// Simgeler: hücre genişliğine göre küçük resim boyu hesaplanır, resimler o boyda yeniden çizilir.
const iconZoom = pinchColumns($('iconGrid'), {
  name: 'simge', min: 2, max: 7,
  fallback: () => getComputedStyle($('iconGrid')).gridTemplateColumns.split(' ').length || 4,
  onChange: (cols) => {
    const grid = $('iconGrid');
    const inner = grid.clientWidth - 24 - 6 * (cols - 1);
    iconSize = grid.dataset.cols && inner > 0 ? Math.round(Math.min(120, Math.max(28, (inner / cols) * 0.58))) : 44;
    grid.style.setProperty('--icon', `${iconSize}px`);
    grid.querySelectorAll('canvas').forEach(drawIconThumb);
  },
});

// Şablonlar: küçük resimler etiketin kendi çözünürlüğünde, yalnızca CSS ile büyür.
pinchColumns($('tplGrid'), { name: 'sablon', min: 1, max: 5, fallback: () => 3 });

function openTemplates() {
  if (!$('tplCats').childElementCount) {
    $('tplCats').replaceChildren(...TEMPLATE_CATS.map(([id, name]) =>
      h('button', { type: 'button', 'data-cat': id, onclick: () => showTemplates(id) }, name)));
  }
  $('tplSearch').value = '';
  openSheet($('tplDialog'));
  showTemplates(tpl.cat);
}

async function applyTemplate(t) {
  let elements;
  try {
    elements = await builtTemplate(t);
  } catch {
    setStatus('Şablon yüklenemedi. İnternet bağlantınızı kontrol edip yeniden deneyin.', 'error');
    return;
  }
  $('tplDialog').close();
  stopEditing();
  state.doc.elements = elements.map((el) => ({ ...structuredClone(el), id: newId() }));
  state.design = null; // kayıtlı bir tasarımın üzerine yanlışlıkla kaydedilmesin
  selection = [];
  enteredGroup = null;
  Object.assign(view, { zoom: 1, panX: 0, panY: 0 });
  refreshAll();
  commit(); // geri al ile önceki etiket geri gelir
  syncDesigns();
  setStatus(`"${t.name}" şablonu hazır; yazılara dokunup kendinize göre değiştirin`, 'ok');
}

$('tplClose').addEventListener('click', () => $('tplDialog').close());
$('tplDialog').addEventListener('click', (e) => { if (e.target === e.currentTarget) e.currentTarget.close(); });

// ---------- Görsel ekleme ve kırpma ----------

// Kaynak görseli en uzun kenarı "max" olacak biçimde beyaz zeminli bir canvas'a çizer.
function toCanvas(source, sw, sh, max, sx = 0, sy = 0) {
  const scale = Math.min(1, max / Math.max(sw, sh));
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(sw * scale));
  c.height = Math.max(1, Math.round(sh * scale));
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, c.width, c.height);
  ctx.drawImage(source, sx, sy, sw, sh, 0, 0, c.width, c.height);
  return c;
}

$('fileImage').addEventListener('change', async (e) => {
  const file = e.target.files[0];
  e.target.value = '';
  if (!file) return;
  try {
    const bitmap = await createImageBitmap(file);
    // Kırpılacak bölüm net kalsın diye kaynak, etikete konacak görselden büyük tutulur.
    openCrop(toCanvas(bitmap, bitmap.width, bitmap.height, 1600), null);
  } catch {
    setStatus('Bu dosya görsel olarak açılamadı. PNG ya da JPEG deneyin.', 'error');
  }
});

// Kırpma penceresi. crop.rect kaynağın piksellerindedir; crop.k ekrandaki ölçektir.
const crop = { source: null, rect: null, target: null, k: 1, drag: null };
const CROP_MIN = 24; // kutunun ekrandaki en küçük kenarı (px)

function layoutCrop() {
  if (!crop.source) return;
  const stage = $('cropStage');
  const availW = stage.clientWidth - 28;
  const availH = stage.clientHeight - 28;
  crop.k = Math.min(availW / crop.source.width, availH / crop.source.height);
  const frame = $('cropFrame');
  frame.style.width = `${crop.source.width * crop.k}px`;
  frame.style.height = `${crop.source.height * crop.k}px`;
  const { x, y, w, h: hh } = crop.rect;
  Object.assign($('cropBox').style, {
    left: `${x * crop.k}px`, top: `${y * crop.k}px`, width: `${w * crop.k}px`, height: `${hh * crop.k}px`,
  });
}

function openCrop(source, target) {
  crop.source = source;
  crop.target = target;
  crop.rect = { x: 0, y: 0, w: source.width, h: source.height };
  const view = $('cropCanvas');
  view.width = source.width;
  view.height = source.height;
  view.getContext('2d').drawImage(source, 0, 0);
  $('cropApply').textContent = target ? 'Kırp' : 'Ekle';
  $('cropDialog').showModal();
  layoutCrop();
}

// Seçili görseli yeniden kırpmak için pencereyi ögenin kendi görseliyle açar.
async function cropElement(el) {
  const img = new Image();
  img.src = el.src;
  try {
    await img.decode();
  } catch {
    setStatus('Görsel açılamadı.', 'error');
    return;
  }
  openCrop(toCanvas(img, img.naturalWidth, img.naturalHeight, 1600), el);
}

$('cropFrame').addEventListener('pointerdown', (e) => {
  const corner = e.target.dataset?.corner;
  if (!corner && e.target !== $('cropBox')) return;
  e.preventDefault();
  $('cropFrame').setPointerCapture(e.pointerId);
  crop.drag = { corner, x: e.clientX, y: e.clientY, rect: { ...crop.rect } };
});
$('cropFrame').addEventListener('pointermove', (e) => {
  const d = crop.drag;
  if (!d) return;
  const dx = (e.clientX - d.x) / crop.k;
  const dy = (e.clientY - d.y) / crop.k;
  const W = crop.source.width;
  const H = crop.source.height;
  const min = Math.min(CROP_MIN / crop.k, W, H);
  let { x, y, w, h: hh } = d.rect;
  if (!d.corner) {
    x = Math.max(0, Math.min(W - w, x + dx));
    y = Math.max(0, Math.min(H - hh, y + dy));
  } else {
    let x1 = x + w;
    let y1 = y + hh;
    if (d.corner.includes('w')) x = Math.max(0, Math.min(x1 - min, x + dx));
    else x1 = Math.min(W, Math.max(x + min, x1 + dx));
    if (d.corner.includes('n')) y = Math.max(0, Math.min(y1 - min, y + dy));
    else y1 = Math.min(H, Math.max(y + min, y1 + dy));
    w = x1 - x;
    hh = y1 - y;
  }
  crop.rect = { x, y, w, h: hh };
  layoutCrop();
});
for (const type of ['pointerup', 'pointercancel']) {
  $('cropFrame').addEventListener(type, () => { crop.drag = null; });
}
window.addEventListener('resize', () => { if ($('cropDialog').open) layoutCrop(); });
$('cropAll').addEventListener('click', () => {
  crop.rect = { x: 0, y: 0, w: crop.source.width, h: crop.source.height };
  layoutCrop();
});
$('cropCancel').addEventListener('click', () => $('cropDialog').close());
$('cropDialog').addEventListener('close', () => { crop.source = null; crop.target = null; crop.drag = null; });

$('cropApply').addEventListener('click', () => {
  const { source, target } = crop;
  const r = {
    x: Math.round(crop.rect.x), y: Math.round(crop.rect.y),
    w: Math.max(1, Math.round(crop.rect.w)), h: Math.max(1, Math.round(crop.rect.h)),
  };
  // Büyük fotoğrafları küçült: etiket zaten en fazla birkaç yüz nokta genişliğinde.
  const src = toCanvas(source, r.w, r.h, 800, r.x, r.y).toDataURL('image/png');
  const ratio = r.h / r.w;
  $('cropDialog').close();
  if (target) {
    // Kalan bölüm etikette olduğu yerde ve boyutta kalır (döndürülmüş görsel merkezinde kalır).
    const mmPerPx = target.w / source.width;
    const before = rendered?.boxes.get(target.id);
    const pin = before && centerOf(boundsOf([before]));
    if (!target.rot) {
      target.x = r3(target.x + r.x * mmPerPx);
      target.y = r3(target.y + r.y * mmPerPx);
    }
    target.w = Math.max(3, Math.round(r.w * mmPerPx * 8) / 8);
    target.h = Math.max(1, Math.round(target.w * ratio * 8) / 8);
    target.src = src;
    draw();
    if (target.rot && pin && recenter([target], pin)) draw();
    renderProps();
    persist();
    setStatus('Görsel kırpıldı', 'ok');
    return;
  }
  const { width, height } = state.doc;
  let w = Math.min(width - 4, 30);
  if (w * ratio > height - 4) w = (height - 4) / ratio;
  w = Math.max(3, snap(w));
  addElement({
    type: 'image', x: snap((width - w) / 2), y: snap((height - w * ratio) / 2),
    w, h: Math.round(w * ratio * 8) / 8, mode: 'dither', level: 128, src,
  });
});

// ---------- Simge kütüphanesi ----------
// Simgeler icons/lib/ altında kategori başına bir JSON dosyasıdır; kategori açılınca indirilir.

const iconLib = { index: null, cats: new Map(), current: null, target: null, token: 0 };

const fold = (text) => String(text).toLocaleLowerCase('tr')
  .replace(/ç/g, 'c').replace(/ğ/g, 'g').replace(/ı/g, 'i').replace(/ö/g, 'o').replace(/ş/g, 's').replace(/ü/g, 'u');

async function loadIconIndex() {
  if (!iconLib.index) iconLib.index = await (await fetch('icons/lib/index.json')).json();
  return iconLib.index;
}

async function loadIconCategory(id) {
  if (!iconLib.cats.has(id)) {
    const data = await (await fetch(`icons/lib/${id}.json`)).json();
    for (const e of data.icons) {
      // Aynı çizimi paylaşan girdiler (karabiber, yenibahar...) çizimi "shapes"ten alır.
      if (e.r && data.shapes?.[e.r]) Object.assign(e, data.shapes[e.r]);
      e.s = fold(`${e.l} ${e.n}`); // arama metni
    }
    iconLib.cats.set(id, data.icons);
  }
  return iconLib.cats.get(id);
}

// Çerçeveler kütüphane dosyasında değil, uygulamanın içindedir. Simgelerle aynı pencerede
// ama ayrı bir kipte (yalnızca çerçeveler) listelenir.
const BORDER_ENTRIES = BORDER_STYLES.map((b) => ({ k: `border:${b.id}`, l: b.name, border: b.id }));

// Favoriler: yıldızlanan simgeler bu cihazda saklanır ve seçicinin başında listelenir.
const FAV_KEY = 'etiket-yazici.favoriler';
let favs = [];
try {
  const saved = JSON.parse(localStorage.getItem(FAV_KEY));
  if (Array.isArray(saved)) favs = saved.filter((e) => e && e.k && e.l && e.d);
} catch { /* kayıt bozuksa favoriler boş başlar */ }

const isFav = (k) => favs.some((e) => e.k === k);

function toggleFav(entry) {
  if (isFav(entry.k)) {
    favs = favs.filter((e) => e.k !== entry.k);
  } else {
    // Kategori dosyası inmeden de çizilebilsin diye simgenin çizimi de saklanır.
    const { k, l, n, v, d, f } = entry;
    favs.unshift({ k, l, n, v, d, f });
  }
  try {
    localStorage.setItem(FAV_KEY, JSON.stringify(favs));
  } catch { /* depolama doluysa favori yalnızca bu oturumda kalır */ }
}

// Simge küçük resmini o anki büyüklükte (iki parmakla değişebilir) çizer.
function drawIconThumb(c) {
  const entry = c.entry;
  const dpr = Math.min(3, window.devicePixelRatio || 1);
  const px = Math.round(iconSize * dpr);
  if (c.width === px && c.height === px && c.dataset.drawn) return;
  c.width = px;
  c.height = px;
  c.dataset.drawn = '1';
  const ctx = c.getContext('2d');
  const k = px / 44;
  // Çerçeve örneği: küçük bir etiket oranında.
  if (entry.border) paintBorder(ctx, entry.border, 2 * k, 7 * k, 40 * k, 30 * k, 1.6 * k);
  else paintIcon(ctx, entry, 0, 0, px, entry.f || 'none');
}

function iconCell(entry) {
  const c = h('canvas', {});
  c.entry = entry;
  drawIconThumb(c);
  const pick = h('button', { type: 'button', class: 'pick', title: entry.l, onclick: () => pickIcon(entry) }, c, h('span', {}, entry.l));
  // Çerçevelerde favori yıldızı yoktur.
  if (entry.border) return h('div', { class: 'cell' }, pick);
  const star = h('button', {
    type: 'button', class: 'fav', 'aria-pressed': String(isFav(entry.k)),
    'aria-label': `${entry.l}: favorilere ekle ya da çıkar`, title: 'Favori',
    onclick: () => {
      toggleFav(entry);
      star.setAttribute('aria-pressed', String(isFav(entry.k)));
      // Favoriler listesindeyken çıkarılan simge listeden de kalkar.
      if (iconLib.current === 'fav' && !$('iconSearch').value.trim()) showFavorites();
    },
  }, icon('i-shapes'));
  return h('div', { class: 'cell' }, pick, star);
}

function showIcons(entries, info) {
  $('iconInfo').textContent = info;
  $('iconGrid').replaceChildren(...entries.map(iconCell));
  $('iconGrid').scrollTop = 0;
  fitSheet($('iconDialog'));
}

const markCategory = (id) => document.querySelectorAll('#iconCats button')
  .forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.cat === id)));

function showFavorites() {
  iconLib.current = 'fav';
  iconLib.token += 1;
  markCategory('fav');
  showIcons(favs, favs.length
    ? ''
    : 'Henüz favori yok. Sık kullandığınız simgenin köşesindeki yıldıza dokunun; burada listelenir.');
}

function showBorders() {
  iconLib.token += 1;
  showIcons(BORDER_ENTRIES, '');
}

async function showIconCategory(id) {
  if (id === 'fav') return showFavorites();
  iconLib.current = id;
  const token = ++iconLib.token;
  markCategory(id);
  $('iconInfo').textContent = 'Yükleniyor…';
  try {
    const entries = await loadIconCategory(id);
    if (token === iconLib.token) showIcons(entries, '');
  } catch {
    if (token === iconLib.token) showIcons([], 'Simgeler yüklenemedi. İnternet bağlantınızı kontrol edip yeniden deneyin.');
  }
}

async function searchIcons(query) {
  const q = fold(query.trim());
  if (q.length < 2) return showIconCategory(iconLib.current || iconLib.index[0].id);
  const token = ++iconLib.token;
  markCategory('');
  $('iconInfo').textContent = 'Aranıyor…';
  try {
    const lists = await Promise.all(iconLib.index.map((c) => loadIconCategory(c.id)));
    if (token !== iconLib.token) return;
    const words = q.split(/\s+/);
    const seen = new Set();
    const hits = [];
    for (const list of lists) {
      for (const e of list) {
        if (seen.has(e.k) || !words.every((w) => e.s.includes(w))) continue;
        seen.add(e.k);
        hits.push(e);
      }
    }
    // Sayı yazılmaz, yer kazanılır; yalnızca sonuç yoksa ya da liste kırpıldıysa bilgi verilir.
    showIcons(hits.slice(0, 240), !hits.length
      ? `"${query.trim()}" için simge bulunamadı. Başka bir sözcük deneyin ya da kategorilere göz atın.`
      : hits.length > 240 ? `${hits.length} sonucun ilk 240'ı gösteriliyor; aramayı daraltın.` : '');
  } catch {
    if (token === iconLib.token) showIcons([], 'Arama yapılamadı. İnternet bağlantınızı kontrol edin.');
  }
}

// Simge ya da çerçeve seçme penceresi. target verilirse o öge değiştirilir, verilmezse
// etikete yenisi eklenir. borders: pencere yalnızca çerçeveleri gösterir.
async function openIconPicker(target = null, borders = target?.type === 'border') {
  iconLib.target = target;
  $('iconTitle').textContent = borders
    ? (target ? 'Çerçeveyi değiştir' : 'Çerçeve ekle')
    : (target ? 'Simgeyi değiştir' : 'Simge ekle');
  $('iconSearch').value = '';
  // Çerçeve kipinde arama, kategoriler ve "simge + yazı" seçeneği yoktur.
  document.querySelector('#iconDialog .icon-search').hidden = borders;
  $('iconDialog').classList.toggle('borders', borders);
  $('iconCats').hidden = borders;
  $('iconMode').hidden = borders || !!target; // değiştirirken yalnızca simge değişir
  syncIconMode();
  openSheet($('iconDialog'));
  iconZoom.refresh();
  if (borders) {
    showBorders();
    return;
  }
  try {
    const index = await loadIconIndex();
    if (!$('iconCats').childElementCount) {
      const chip = (id, name) => h('button', {
        type: 'button', 'data-cat': id, onclick: () => { $('iconSearch').value = ''; showIconCategory(id); },
      }, name);
      $('iconCats').replaceChildren(chip('fav', '★ Favoriler'), ...index.map((c) => chip(c.id, c.name)));
    }
    // İlk açılışta favori varsa onlar, yoksa ilk kategori gösterilir.
    showIconCategory(iconLib.current || (favs.length ? 'fav' : index[0].id));
  } catch {
    showIcons([], 'Simge kütüphanesi yüklenemedi. İnternet bağlantınızı kontrol edin.');
  }
}

// Çerçeveyi etiketin kenarlarına 1 mm payla oturtur.
function fitBorder(el) {
  const { width, height } = state.doc;
  Object.assign(el, { x: 1, y: 1, w: Math.max(3, width - 2), h: Math.max(3, height - 2), rot: 0 });
}

function pickIcon(entry) {
  const target = iconLib.target;
  $('iconDialog').close();
  if (entry.border) {
    if (target) {
      target.style = entry.border;
      renderProps();
      changed();
      return;
    }
    const el = { type: 'border', style: entry.border, thickness: 0.5 };
    fitBorder(el);
    addElements([el], { back: true, center: false });
    return;
  }
  const data = { key: entry.k, label: entry.l, v: entry.v, d: entry.d };
  if (target) {
    Object.assign(target, data);
    if (entry.f) target.frame = entry.f;
    renderProps();
    changed();
    return;
  }
  const { width, height } = state.doc;
  const iconEl = (size, y) => ({
    type: 'icon', x: snap((width - size) / 2), y, size, frame: entry.f || 'none', ...data,
  });
  if (!state.settings.iconText) {
    const size = Math.max(3, Math.min(14, width - 4, height - 4));
    addElement(iconEl(size, snap((height - size) / 2)));
    return;
  }
  // Simge + yazı: simgenin altına adı, sıradan bir metin kutusu olarak eklenir.
  // İkisi bir grup olur; birlikte taşınır, metin ayrıca düzenlenebilir.
  const textSize = 3;
  const lineH = textSize * 1.2;
  const boxW = Math.max(8, Math.min(width - 2, 30));
  const lines = Math.min(3, Math.max(1, Math.ceil((entry.l.length * textSize * 0.58) / boxW)));
  const size = Math.max(3, snap(Math.min(12, width - 4, height - 3 - lines * lineH)));
  const top = Math.max(0.5, snap((height - (size + 1 + lines * lineH)) / 2));
  const group = newId();
  addElements([
    { ...iconEl(size, top), group },
    {
      type: 'text', x: snap((width - boxW) / 2), y: top + size + 1, w: boxW, size: textSize,
      bold: true, align: 'center', font: 'inter', text: entry.l, group,
    },
  ]);
}

// "+ Yazı" düğmesi: açıkken simgeyle birlikte adı da metin kutusu olarak eklenir.
function syncIconMode() {
  $('iconMode').setAttribute('aria-pressed', String(!!state.settings.iconText));
}
$('iconMode').addEventListener('click', () => {
  state.settings.iconText = !state.settings.iconText;
  syncIconMode();
  store();
});

let iconSearchTimer = 0;
$('iconSearch').addEventListener('input', () => {
  clearTimeout(iconSearchTimer);
  iconSearchTimer = setTimeout(() => searchIcons($('iconSearch').value), 180);
});
$('iconClose').addEventListener('click', () => $('iconDialog').close());
$('iconDialog').addEventListener('click', (e) => { if (e.target === e.currentTarget) e.currentTarget.close(); });

// Kütüphaneyi arka planda önbelleğe al: sonraki açılışlarda internetsiz de çalışsın.
// Önbellekte eksik dosya varsa (ilk kurulum ya da sürüm yenilemesi) yalnızca onlar indirilir.
async function warmIconLibrary() {
  if (!navigator.onLine || !('caches' in window)) return;
  try {
    await navigator.serviceWorker.ready;
    if (!navigator.serviceWorker.controller) {
      // İlk açılış: istekler henüz servis çalışanından geçmiyor, geçmeye başlayınca yeniden dene.
      navigator.serviceWorker.addEventListener('controllerchange', warmIconLibrary, { once: true });
      return;
    }
    const index = await loadIconIndex();
    for (const c of index) {
      const url = `icons/lib/${c.id}.json`;
      if (!(await caches.match(url))) await fetch(url);
    }
  } catch { /* bir sonraki açılışta yeniden denenir */ }
}

// ---------- Kayıtlı tasarımlar ----------
// Bitmiş etiket bir adla bu cihazda saklanır ve sonra tek dokunuşla yeniden açılır.

const DESIGN_KEY = 'etiket-yazici.tasarimlar';
let designs = [];
try {
  const saved = JSON.parse(localStorage.getItem(DESIGN_KEY));
  if (Array.isArray(saved)) designs = saved.filter((d) => d && d.id && d.doc?.elements);
} catch { /* kayıt bozuksa liste boş başlar */ }

function writeDesigns(list) {
  try {
    localStorage.setItem(DESIGN_KEY, JSON.stringify(list));
    return true;
  } catch {
    return false; // depolama dolu
  }
}

// Açık olan etiket kayıtlı bir tasarıma bağlıysa o kayıt.
const linkedDesign = () => designs.find((d) => d.id === state.design?.id) || null;

function defaultDesignName() {
  const text = state.doc.elements.find((el) => el.type === 'text' && el.text.trim())?.text.trim().replace(/\s+/g, ' ');
  return (text || `Etiket ${state.doc.width} × ${state.doc.height}`).slice(0, 40);
}

// Listede göstermek için etiketin küçük bir resmi.
function designThumb() {
  draw();
  const scale = Math.min(1, 160 / canvas.width, 120 / canvas.height);
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(canvas.width * scale));
  c.height = Math.max(1, Math.round(canvas.height * scale));
  const ctx = c.getContext('2d');
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(canvas, 0, 0, c.width, c.height);
  return c.toDataURL('image/png');
}

function designNote(text) {
  $('designStatus').hidden = !text;
  $('designStatus').textContent = text;
}

// Boş etiketin kaydedilecek bir şeyi yoktur: kaydetme düğmeleri pasif durur.
function syncSaveButtons() {
  const empty = !state.doc.elements.length;
  for (const id of ['btnDesignSave', 'designSave', 'designSaveNew']) $(id).disabled = empty;
}

function syncDesigns() {
  const linked = linkedDesign();
  $('designsLabel').textContent = designs.length ? `Tasarımlarım (${designs.length})` : 'Tasarımlarım';
  // Yer kazanmak için açıklama yalnızca kayıtlı bir tasarım açıkken görünür.
  $('designCurrent').textContent = linked ? `Açık tasarım: ${linked.name}` : '';
  $('designSave').textContent = linked ? 'Üzerine kaydet' : 'Kaydet';
  syncSaveButtons();
  $('designSaveNew').hidden = !linked;
  $('designEmpty').hidden = designs.length > 0;
  $('designList').replaceChildren(...designs.map((d) => {
    const del = h('button', { type: 'button', class: 'del', 'aria-label': `${d.name} tasarımını sil` }, icon('i-trash'));
    // İki dokunuşla silinir: ilki onay ister, birkaç saniye içinde ikincisi gelmezse vazgeçilir.
    del.addEventListener('click', () => {
      if (del.classList.contains('armed')) {
        deleteDesign(d.id);
        return;
      }
      del.classList.add('armed');
      del.replaceChildren('Sil?');
      setTimeout(() => {
        del.classList.remove('armed');
        del.replaceChildren(icon('i-trash'));
      }, 3500);
    });
    const count = d.doc.elements.length;
    return h('li', {},
      h('button', {
        type: 'button', class: 'pick', 'aria-pressed': String(d.id === state.design?.id),
        onclick: () => openDesign(d),
      },
      h('img', { src: d.thumb || '', alt: '' }),
      h('span', {}, h('b', {}, d.name),
        h('small', {}, `${d.doc.width} × ${d.doc.height} mm · ${count} öge · ${new Date(d.updated).toLocaleDateString('tr-TR')}`))),
      del);
  }));
}

// Ekrandaki etiketi verilen adla saklar. Bağlı bir kayıt varsa onu günceller
// (asNew ise ayrı bir kopya oluşturur). Başarılıysa true döner.
function storeDesign(name, asNew = false) {
  const linked = asNew ? null : linkedDesign();
  const entry = {
    id: linked ? linked.id : newId(),
    name,
    doc: structuredClone(state.doc),
    thumb: designThumb(),
    updated: Date.now(),
  };
  const next = [entry, ...designs.filter((d) => d.id !== entry.id)];
  if (!writeDesigns(next)) return false;
  designs = next;
  state.design = { id: entry.id, name };
  store();
  syncDesigns();
  return true;
}

const STORAGE_FULL = 'Kaydedilemedi: bu cihazda tarayıcıya ayrılan depolama doldu. Eski tasarımlardan birini silip yeniden deneyin.';

function saveDesign(asNew) {
  const name = $('designName').value.trim() || defaultDesignName();
  if (!storeDesign(name, asNew)) {
    designNote(STORAGE_FULL);
    return;
  }
  $('designName').value = name;
  designNote(`"${name}" kaydedildi.`);
}

// Etiketi boşaltır (boyutu ve kağıt türü kalır) ve kayıtlı tasarımla bağını koparır.
function newBlankLabel(message) {
  stopEditing();
  state.doc.elements = [];
  state.design = null;
  selection = [];
  enteredGroup = null;
  Object.assign(view, { zoom: 1, panX: 0, panY: 0 });
  refreshAll();
  commit(); // geri al ile eski etiket geri gelir
  syncDesigns();
  setStatus(message, 'ok');
  openAddMenu(); // boş etikette ilk iş bir şey eklemektir: menü açık gelir
}

// Etiketin köşesindeki çarpı: kaydedilmemiş değişiklik varsa önce kaydetmeyi sorar.
function closeLabel() {
  stopEditing();
  if (!state.doc.elements.length) {
    newBlankLabel('Etiket zaten boş');
    return;
  }
  const linked = linkedDesign();
  if (linked && JSON.stringify(linked.doc) === JSON.stringify(state.doc)) {
    newBlankLabel(`"${linked.name}" kapatıldı; boş etiketle başlandı`);
    return;
  }
  $('closeName').value = linked?.name || defaultDesignName();
  $('closeStatus').hidden = true;
  $('closeDialog').showModal();
}

$('btnCloseLabel').addEventListener('pointerdown', (e) => e.stopPropagation());
$('btnCloseLabel').addEventListener('click', closeLabel);
$('closeCancel').addEventListener('click', () => $('closeDialog').close());
$('closeDialog').addEventListener('click', (e) => { if (e.target === e.currentTarget) e.currentTarget.close(); });
$('closeDiscard').addEventListener('click', () => {
  $('closeDialog').close();
  newBlankLabel('Etiket kaydedilmeden kapatıldı; geri al ile dönebilirsiniz');
});
function saveAndClose() {
  const name = $('closeName').value.trim() || defaultDesignName();
  if (!storeDesign(name)) {
    $('closeStatus').hidden = false;
    $('closeStatus').textContent = STORAGE_FULL;
    return;
  }
  $('closeDialog').close();
  newBlankLabel(`"${name}" kaydedildi; boş etiketle başlandı`);
}
$('closeSave').addEventListener('click', saveAndClose);
$('closeName').addEventListener('keydown', (e) => { if (e.key === 'Enter') saveAndClose(); });

function openDesign(d) {
  state.doc = structuredClone(d.doc);
  for (const el of state.doc.elements) el.rot ??= 0;
  state.design = { id: d.id, name: d.name };
  selection = [];
  enteredGroup = null;
  Object.assign(view, { zoom: 1, panX: 0, panY: 0 });
  syncDocInputs();
  refreshAll();
  commit(); // açılan tasarım tek adımda geri alınabilir
  syncDesigns();
  $('designDialog').close();
  setStatus(`"${d.name}" açıldı`, 'ok');
}

function deleteDesign(id) {
  const next = designs.filter((d) => d.id !== id);
  if (!writeDesigns(next)) return;
  designs = next;
  if (state.design?.id === id) {
    state.design = null;
    store();
  }
  syncDesigns();
  designNote('Tasarım silindi. Ekrandaki etiket değişmedi.');
}

function openDesigns(focusName) {
  $('designName').value = linkedDesign()?.name || defaultDesignName();
  designNote('');
  syncDesigns();
  $('designDialog').showModal();
  if (focusName) $('designName').select();
}

$('btnDesignSave').addEventListener('click', () => openDesigns(true));
$('btnDesigns').addEventListener('click', () => openDesigns(false));
$('designClose').addEventListener('click', () => $('designDialog').close());
$('designDialog').addEventListener('click', (e) => { if (e.target === e.currentTarget) e.currentTarget.close(); });
$('designSave').addEventListener('click', () => saveDesign(false));
$('designSaveNew').addEventListener('click', () => saveDesign(true));
$('designName').addEventListener('keydown', (e) => { if (e.key === 'Enter' && !$('designSave').disabled) saveDesign(false); });
confirmable($('designNew'), () => {
  $('designDialog').close();
  newBlankLabel('Boş etiketle başlandı');
});

// ---------- Öge listesi ----------

function summary(el) {
  if (el.type === 'image') return `${el.w} × ${el.h} mm`;
  if (el.type === 'icon') return el.label || 'Simge';
  if (el.type === 'border') return `${borderName(el.style)}, ${el.w} × ${el.h} mm`;
  return (el.text || '(boş)').replace(/\s+/g, ' ');
}

// Grup ve çoklu seçim panelindeki üye satırı: dokununca yalnızca o öge seçilir
// (gruptaysa grubun içine girilir).
function memberButton(el, note = '') {
  return h('button', {
    type: 'button', class: 'pick', 'aria-pressed': String(isSelected(el.id)),
    onclick: () => {
      enteredGroup = el.group || null;
      setSelection([el.id]);
      setTab('edit');
    },
  }, icon(TYPE_ICONS[el.type]), h('span', {}, TYPE_NAMES[el.type] + note, h('small', {}, summary(el))));
}

// ---------- Seçili öge paneli ----------

let propInputs = {};

function syncPropInputs() {
  const el = selected();
  if (!el) return;
  for (const [key, input] of Object.entries(propInputs)) {
    if (document.activeElement !== input && key in el) input.value = shown(el[key]);
  }
}

// label: alanın üstünde görünen kısa ad. aria: ekran okuyucular için tam ad (verilmezse label).
// centered: alan ögenin boyutunu değiştiriyorsa öge merkezine göre büyür, küçülür.
// also: aynı anda değişmesi gereken başka bir alan varsa (görselin yüksekliği gibi) onu ayarlar.
const shown = (v) => (typeof v === 'number' ? Math.round(v * 10) / 10 : v);

function numField(el, key, label, { min = 0, max = 500, step = 0.5, aria = label, centered = false, also = null } = {}) {
  const input = h('input', {
    type: 'number', min, max, step, value: shown(el[key]), inputMode: 'decimal', 'aria-label': aria,
    oninput: () => {
      const v = parseFloat(input.value);
      if (Number.isNaN(v)) return;
      const apply = () => {
        el[key] = Math.min(max, Math.max(min, v));
        also?.();
      };
      if (centered) {
        resizeAroundCenter(el, apply);
        syncPropInputs(); // soldan / üstten değerleri de değişti
      } else {
        apply();
      }
      changed();
    },
  });
  propInputs[key] = input;
  return h('div', { class: 'field' }, h('span', {}, label), stepper(input));
}

function selectField(el, key, label, options) {
  const input = h('select', {
    onchange: () => { el[key] = input.value; changed(); },
  }, Object.entries(options).map(([value, text]) => h('option', { value, selected: el[key] === value }, text)));
  return h('label', { class: 'field' }, h('span', {}, label), input);
}

function checkField(el, key, label) {
  const input = h('input', { type: 'checkbox', checked: !!el[key], onchange: () => { el[key] = input.checked; changed(); } });
  return h('label', { class: 'check' }, input, h('span', {}, label));
}

function textField(el, key, label, multiline) {
  const input = h(multiline ? 'textarea' : 'input', {
    value: el[key] ?? '', 'aria-label': label, enterKeyHint: multiline ? 'enter' : 'done',
    oninput: () => { el[key] = input.value; changed(); },
  });
  if (!multiline) input.type = 'text';
  return h('label', { class: 'field' }, h('span', {}, label), input);
}

function fontField(el) {
  const f = fontOf(el.font);
  return h('div', { class: 'field' }, h('span', {}, 'Yazı tipi'),
    h('button', {
      type: 'button', class: 'font-btn', 'aria-haspopup': 'dialog', 'aria-label': `Yazı tipi: ${f.name}`,
      onclick: () => openFontPicker(el),
    }, h('span', { style: `font-family:${f.css}` }, f.name), icon('i-down')));
}

// Yazı tipleri, kullanıcının kendi metniyle örneklenir. Seçim etikete hemen uygulanır;
// pencere açık kaldığı için birkaçını art arda denemek kolaydır.
function openFontPicker(el) {
  const dialog = $('fontDialog');
  const sample = (el.text || '').split('\n')[0].trim().slice(0, 28) || 'Örnek yazı 123';
  const rows = FONT_LIST.map((f) => h('li', {},
    h('button', {
      type: 'button', 'data-font': f.id, 'aria-pressed': String(fontOf(el.font).id === f.id),
      onclick: () => {
        // Her yazı tipinin genişliği farklıdır; yazı merkezinde kalır.
        resizeAroundCenter(el, () => { el.font = f.id; });
        rows.forEach((li) => li.firstChild.setAttribute('aria-pressed', String(li.firstChild.dataset.font === f.id)));
        syncPropInputs();
        changed();
        renderProps();
      },
    },
    h('span', { class: 'sample', style: `font-family:${f.css};font-weight:${el.bold ? 700 : 400}` }, sample),
    h('small', {}, f.name))));
  $('fontList').replaceChildren(...rows);
  openSheet(dialog);
  fitSheet(dialog);
  rows.find((li) => li.firstChild.getAttribute('aria-pressed') === 'true')?.scrollIntoView({ block: 'center' });
}
$('fontDone').addEventListener('click', () => $('fontDialog').close());
$('fontDialog').addEventListener('click', (e) => { if (e.target === e.currentTarget) e.currentTarget.close(); });

function segField(label, names, get, set) {
  const group = h('div', { class: 'seg', role: 'group', 'aria-label': label });
  const paint = () => group.replaceChildren(...Object.entries(names).map(([value, text]) =>
    h('button', {
      type: 'button', 'aria-pressed': String(get() === value),
      onclick: () => { set(value); paint(); },
    }, text)));
  paint();
  return h('div', { class: 'field' }, h('span', {}, label), group);
}

// Görseli siyah-beyaza çevirme yöntemleri: [ad, ne işe yaradığı]
const IMAGE_MODES = {
  dither: ['Noktalı', 'Fotoğraflar için: gri tonlar ince, dağınık noktalara çevrilir'],
  atkinson: ['Net noktalı', 'Fotoğraflar için: daha seyrek nokta, daha temiz açık ve koyu alanlar'],
  bayer: ['Desenli', 'Gri tonlar düzenli, dokuma gibi bir desene çevrilir'],
  halftone: ['Gazete', 'Gazete baskısı gibi: koyulukla büyüyen yuvarlak noktalar'],
  sharp: ['Keskin', 'Logo ve yazılar için: her nokta ya siyah ya beyaz'],
  edge: ['Çizgi', 'Yalnızca kenar çizgileri: karakalem çizim gibi'],
};

// Üçerli düğme ızgarasıyla seçim. options: { değer: [ad, açıklama] }
function modeField(label, options, get, set) {
  const group = h('div', { class: 'modes', role: 'group', 'aria-label': label });
  const paint = () => group.replaceChildren(...Object.entries(options).map(([value, [name, title]]) =>
    h('button', {
      type: 'button', 'data-mode': value, title, 'aria-pressed': String(get() === value),
      onclick: () => { set(value); paint(); },
    }, name)));
  paint();
  return h('div', { class: 'field' }, h('span', {}, label), group);
}

// Bölmeli seçim, yazı yerine simgelerle. options: { değer: [simge adı, açıklama] }
function iconSegField(label, options, get, set) {
  const group = h('div', { class: 'seg icons', role: 'group', 'aria-label': label });
  const paint = () => group.replaceChildren(...Object.entries(options).map(([value, [name, title]]) =>
    h('button', {
      type: 'button', title, 'aria-label': title, 'aria-pressed': String(get() === value),
      onclick: () => { set(value); paint(); },
    }, icon(name))));
  paint();
  return h('div', { class: 'field' }, h('span', {}, label), group);
}

function centerElement(el, axis) {
  const box = rendered.boxes.get(el.id);
  if (!box) return;
  if (axis === 'x') el.x = Math.round(((state.doc.width - box.w / DPMM) / 2) * 8) / 8;
  else el.y = Math.round(((state.doc.height - box.h / DPMM) / 2) * 8) / 8;
  syncPropInputs();
  changed();
}

// Birden çok öge ya da bir grup seçiliyken gösterilen panel.
function multiPanel() {
  const els = selectedEls();
  const grouped = !!selectedGroup();
  const rows = [
    h('p', { class: 'hint' }, grouped
      ? 'Grup birlikte taşınır, döner ve boyutlanır. Tek bir üyeyi düzenlemek için aşağıdan seçin ya da etikette ona bir kez daha dokunun; yazıya dokununca doğrudan yazabilirsiniz.'
      : 'Seçili ögeler birlikte taşınır, döner ve boyutlanır. Hep birlikte kalsınlar diye gruplayabilirsiniz.'),
  ];
  rows.push(
    h('ul', { class: 'members' }, els.map((el) => h('li', {}, memberButton(el)))),
    h('div', { class: 'actions' },
      h('button', { type: 'button', onclick: toggleGroup }, grouped ? 'Grubu çöz' : 'Grupla'),
      h('button', { type: 'button', onclick: rotateQuarter }, '90° döndür'),
      h('button', { type: 'button', onclick: () => insertCopies(selectedEls(), 2) }, 'Çoğalt'),
      h('button', { type: 'button', class: 'danger', onclick: () => removeElements([...selection]) }, 'Sil')),
  );
  return rows;
}

function renderProps() {
  const root = $('props');
  propInputs = {};
  updateSheetTitle();
  if (selection.length > 1) {
    root.replaceChildren(...multiPanel());
    return;
  }
  const el = selected();
  if (!el) {
    root.replaceChildren(h('p', { class: 'hint' },
      state.doc.elements.length
        ? 'Düzenlemek için etiketteki bir ögeye dokunun. Sürükleyerek taşıyın; köşelerdeki rozetlerle silin, döndürün, boyutlandırın. Yeni öge için alttaki "Ekle"ye dokunun.'
        : 'Etiket boş. Alttaki "Ekle" düğmesiyle yazı, QR kod, barkod, görsel, simge ya da çerçeve ekleyin.'));
    return;
  }
  const rows = [];
  if (el.group) {
    rows.push(h('button', {
      type: 'button', class: 'back-link',
      onclick: () => { enteredGroup = null; setSelection(idsOf(groupMembers(el.group))); },
    }, icon('i-group'), h('span', {}, 'Gruba dön')));
  }
  const W = state.doc.width;
  const H = state.doc.height;

  // Sayı alanları tek tek satır kaplamaz: nums listesine toplanır ve sığdığı kadar yan yana dizilir.
  const nums = [];

  if (el.type === 'text') {
    const bold = h('button', {
      type: 'button', class: 'toggle bold', 'aria-pressed': String(!!el.bold), title: 'Kalın yazı',
      onclick: () => {
        resizeAroundCenter(el, () => { el.bold = !el.bold; }); // kalın yazı daha geniştir
        bold.setAttribute('aria-pressed', String(el.bold));
        syncPropInputs();
        changed();
      },
    }, 'Kalın');
    rows.push(h('div', { class: 'type-row' },
      numField(el, 'size', 'Yazı boyu (mm)', { min: 1, max: 60, centered: true }),
      fontField(el),
      bold));
    nums.push(
      iconSegField('Hizalama', {
        left: ['i-align-left', 'Sola hizala'], center: ['i-align-center', 'Ortaya hizala'], right: ['i-align-right', 'Sağa hizala'],
      }, () => el.align, (v) => { el.align = v; changed(); }),
    );
  }
  // Sıra numaralı yazı, QR ya da barkod: numara ayarlarına kısayol
  if (/\{no\}/i.test(el.text || '')) {
    const s = serialOf(state.doc);
    const last = s.start + (s.count - 1) * s.step;
    rows.push(h('button', { type: 'button', class: 'calib-open', onclick: openSerialDialog },
      icon('i-hash'), h('span', {}, `Sıra numarası: ${formatNo(s.start, s.digits)}–${formatNo(last, s.digits)}`)));
  }
  if (el.type === 'text') {
    // (yazı ayarları yukarıda)
  } else if (el.type === 'qr') {
    rows.push(textField(el, 'text', 'İçerik (bağlantı ya da metin)', true));
    nums.push(numField(el, 'size', 'Boyut (mm)', { min: 5, max: 100, centered: true }));
  } else if (el.type === 'barcode') {
    rows.push(
      textField(el, 'text', 'İçerik', false),
      selectField(el, 'format', 'Tür', { CODE128: 'Code 128', EAN13: 'EAN-13', CODE39: 'Code 39', ITF14: 'ITF-14' }),
      checkField(el, 'showText', 'Altına rakamları yaz'),
    );
    nums.push(
      numField(el, 'h', 'Yükseklik (mm)', { min: 3, max: 100, centered: true }),
      numField(el, 'module', 'Çizgi', { min: 1, max: 4, step: 1, aria: 'Çizgi kalınlığı', centered: true }),
    );
  } else if (el.type === 'icon') {
    rows.push(
      h('button', { type: 'button', class: 'font-btn', onclick: () => openIconPicker(el) },
        h('span', {}, el.label || 'Simge'), icon('i-down')),
      segField('İşaret çerçevesi', FRAME_NAMES, () => el.frame || 'none', (v) => { el.frame = v; changed(); }),
    );
    nums.push(numField(el, 'size', 'Boyut (mm)', { min: 3, max: 100, centered: true }));
  } else if (el.type === 'border') {
    rows.push(
      h('button', { type: 'button', class: 'font-btn', onclick: () => openIconPicker(el) },
        h('span', {}, borderName(el.style)), icon('i-down')),
      h('button', {
        type: 'button', class: 'calib-open',
        onclick: () => { fitBorder(el); renderProps(); changed(); },
      }, icon('i-fit'), h('span', {}, 'Etikete sığdır')),
      h('p', { class: 'hint' }, 'Çerçeveyi seçmek ya da taşımak için çizgisine dokunun; içi boş sayılır.'),
    );
    nums.push(
      numField(el, 'thickness', 'Çizgi (mm)', { min: 0.25, max: 4, step: 0.25, aria: 'Çizgi kalınlığı (mm)' }),
      numField(el, 'w', 'Genişlik (mm)', { min: 3, max: 300, centered: true }),
      numField(el, 'h', 'Yükseklik (mm)', { min: 3, max: 300, centered: true }),
    );
  } else if (el.type === 'image') {
    const ratio = el.h / el.w;
    const wField = numField(el, 'w', 'Genişlik (mm)', {
      min: 3, max: 300, centered: true,
      also: () => { el.h = Math.round(el.w * ratio * 8) / 8; },
    });
    rows.push(
      h('button', { type: 'button', class: 'calib-open', onclick: () => cropElement(el) }, icon('i-crop'), h('span', {}, 'Kırp')),
      modeField('Siyah-beyaza çevirme', IMAGE_MODES, () => el.mode, (v) => { el.mode = v; changed(); }),
      (() => {
        const input = h('input', { type: 'range', min: 40, max: 215, step: 5, value: el.level, oninput: () => { el.level = Number(input.value); changed(); } });
        return h('label', { class: 'field' }, h('span', {}, 'Koyuluk'), input);
      })(),
    );
    nums.push(wField);
  }

  nums.push(
    numField(el, 'x', 'Soldan (mm)', { min: -W, max: W }),
    numField(el, 'y', 'Üstten (mm)', { min: -H, max: H }),
    numField(el, 'rot', 'Açı (°)', { min: -360, max: 360, step: 15, aria: 'Döndürme (°)' }),
  );
  rows.push(
    h('div', { class: 'fields' }, nums),
    h('div', { class: 'actions' },
      h('button', { type: 'button', onclick: () => centerElement(el, 'x') }, 'Yatayda ortala'),
      h('button', { type: 'button', onclick: () => centerElement(el, 'y') }, 'Dikeyde ortala'),
      h('button', {
        type: 'button',
        onclick: () => insertCopies([el], 2),
      }, 'Çoğalt'),
      h('button', { type: 'button', class: 'danger', onclick: () => removeElement(el.id) }, 'Sil')),
    confirmable(
      h('button', { type: 'button', class: 'reset' }, icon('i-reset'), h('span', {}, 'Biçimi sıfırla')),
      () => resetElementStyle(el)),
  );
  root.replaceChildren(...rows);
}

// ---------- Etiket ve baskı ayarları ----------

// w × hh rulodaki etiketin boyutudur; etiket dik çevrildiyse tasarım alanı hh × w olur.
function setDocSize(w, hh) {
  Object.assign(view, { zoom: 1, panX: 0, panY: 0 });
  const d = designSizeFor(w, hh);
  state.doc.width = d.w;
  state.doc.height = d.h;
  syncDocInputs();
  refreshAll();
  persist();
}

function syncDocInputs() {
  const { media } = state.doc;
  const { w: width, h: height } = physicalSize();
  $('docWidth').value = width;
  $('docHeight').value = height;
  document.querySelectorAll('#presets button').forEach((btn) => {
    btn.setAttribute('aria-pressed', String(btn.dataset.size === `${width}x${height}`));
  });
  document.querySelectorAll('#mediaSeg button').forEach((btn) => {
    btn.setAttribute('aria-pressed', String(btn.dataset.media === media));
  });
}

// ---------- Tarih ve saat ----------
// Ekle › Tarih ve saat: o anki tarih (üstte) ve saat (altta, biraz küçük) iki ayrı yazı olarak
// eklenir (ör. 20.12.2026 / 23:14). İkisi alt alta ortalanır ve birlikte seçili gelir.
const pad2 = (n) => String(n).padStart(2, '0');
const dateText = (d) => `${pad2(d.getDate())}.${pad2(d.getMonth() + 1)}.${d.getFullYear()}`;
const timeText = (d) => `${pad2(d.getHours())}:${pad2(d.getMinutes())}`;
function addDateTime() {
  const now = new Date();
  const size = Math.max(2.5, Math.min(4, Math.round(state.doc.height * 0.16 * 4) / 4));
  const small = Math.max(2, Math.round(size * 0.8 * 4) / 4);
  const base = { type: 'text', x: 2, bold: false, align: 'center', font: 'inter' };
  const list = [
    { ...base, y: 2, size, text: dateText(now) },
    { ...base, y: 2 + size * 1.3, size: small, text: timeText(now) },
  ];
  addElements(list);
  // ikisi de kendi ortasından etiketin ortasına (grup olarak ortalanınca kısa olan sola kayar)
  const cx = rendered.width / 2;
  let moved = false;
  for (const el of list) {
    const b = rendered.boxes.get(el.id);
    if (b && recenter([el], { x: cx, y: b.y + b.h / 2 })) moved = true;
  }
  if (moved) draw();
  // Etiketin dışına taşmasın: altta yer yoksa ikisi birlikte yukarı alınır (öteki yazıların
  // üstüne binse bile görünür kalır).
  const all = boundsOf(list.map((el) => rendered.boxes.get(el.id)).filter(Boolean));
  const pad = DPMM; // 1 mm
  const over = all.y + all.h - (rendered.height - pad);
  if (over > 0) {
    const dy = Math.min(over, Math.max(0, all.y - pad)) / DPMM;
    for (const el of list) el.y = r3(el.y - dy);
    moved = true;
    draw();
  }
  if (moved) persist();
}

// ---------- Sıra numarası ----------
// Ekle › Sıra numarası: etikete {no} içeren bir yazı eklenir (zaten varsa yalnızca ayarlar açılır).
// Yazdırınca her etikete sıradaki numara basılır; kesim çizgili "her parçaya aynı tasarım"da her
// parça sıradaki numarayı alır. Ayarlar belgede saklanır (doc.serial).
let serialBase = null;

function addSerial() {
  if (!hasSerial(state.doc)) {
    const { height } = state.doc;
    addElement({
      type: 'text', x: 2, y: 2, size: Math.max(3, Math.min(10, Math.round(height * 0.35 * 4) / 4)),
      bold: true, align: 'center', font: 'inter', text: SERIAL_TOKEN,
    });
  }
  openSerialDialog();
}

// Numara ayarı (başlangıç, basamak) yazının genişliğini değiştirir: numaralı yazılar
// ortalıysa ortasında, sağa yaslıysa sağ kenarında kalsın.
function keepSerialAnchors(mutate) {
  const els = state.doc.elements.filter((el) => el.type === 'text' && /\{no\}/i.test(el.text || ''));
  const before = new Map(els.map((el) => [el, rendered?.boxes.get(el.id)]).filter(([, b]) => b));
  mutate();
  draw();
  let moved = false;
  for (const [el, b] of before) {
    const a = rendered.boxes.get(el.id);
    if (!a || el.align === 'left') continue;
    const k = el.align === 'right' ? 1 : 0.5;
    const dx = Math.round((b.x + b.w * k) - (a.x + a.w * k));
    if (dx) { el.x = r3(el.x + dx / DPMM); moved = true; }
  }
  if (moved) draw();
}

function openSerialDialog() {
  serialBase = JSON.stringify(state.doc.serial || null);
  state.doc.serial = serialOf(state.doc);
  syncSerialDialog();
  $('serialDialog').showModal();
}

function syncSerialDialog() {
  const s = serialOf(state.doc);
  for (const [id, key] of [['serialStart', 'start'], ['serialStep', 'step'], ['serialCount', 'count']]) {
    if (document.activeElement !== $(id)) $(id).value = s[key];
  }
  for (const b of $('serialDigits').children) b.setAttribute('aria-pressed', String(+b.dataset.d === s.digits));
  const nums = seriesNumbers(s);
  const fmt = (n) => formatNo(n, s.digits);
  const cuts = cutsOf(state.doc);
  const per = cuts?.repeat ? cuts.cols * cuts.rows : 1;
  const labels = Math.ceil(nums.length / per);
  const range = nums.length > 1 ? `${fmt(nums[0])}, ${fmt(nums[1])} … ${fmt(nums.at(-1))}` : fmt(nums[0]);
  let info = `${range}: ${nums.length} numara, `;
  if (per > 1) {
    const empty = labels * per - nums.length;
    info += `her etikette ${per} numara, ${labels} etiket basılır`
      + (empty ? ` (sonuncuda ${empty} parça boş kalır).` : '.');
  } else {
    info += `${labels} etiket basılır.`;
  }
  if (!hasSerial(state.doc)) info += ' Etikette {no} yok: Ekle › Sıra numarası ile ekleyin.';
  $('serialInfo').textContent = info;
}

for (const [id, key] of [['serialStart', 'start'], ['serialStep', 'step'], ['serialCount', 'count']]) {
  $(id).addEventListener('input', () => {
    if ($(id).value === '' || $(id).value === '-') return;
    keepSerialAnchors(() => {
      state.doc.serial = serialOf({ serial: { ...serialOf(state.doc), [key]: Number($(id).value) } });
    });
    syncSerialDialog();
  });
  $(id).addEventListener('change', syncSerialDialog);
}
$('serialDigits').addEventListener('click', (e) => {
  const b = e.target.closest('button');
  if (!b) return;
  keepSerialAnchors(() => { state.doc.serial = { ...serialOf(state.doc), digits: +b.dataset.d }; });
  syncSerialDialog();
});
$('serialDone').addEventListener('click', () => $('serialDialog').close());
$('serialClose').addEventListener('click', () => $('serialDialog').close());
$('serialDialog').addEventListener('close', () => {
  if (serialBase === null) return;
  const changed = JSON.stringify(state.doc.serial || null) !== serialBase;
  serialBase = null;
  draw();
  renderProps(); // düzenleme panelindeki "Sıra numarası: …" düğmesi güncellensin
  if (changed) commit(); else persist();
  const s = serialOf(state.doc);
  if (hasSerial(state.doc)) {
    const nums = seriesNumbers(s);
    setStatus(`Sıra numarası: ${formatNo(nums[0], s.digits)}–${formatNo(nums.at(-1), s.digits)}. Yazdırınca her etikete sıradaki numara basılır.`, 'ok');
  }
});

// ---------- Kesim çizgileri ----------
// Ekle › Kesim çizgisi: etiket eşit parçalara bölünür, aralarına basılan noktalı çizgilerden
// makasla kesilir. "Aynı tasarımı her parçaya bas" seçilirse tasarım alanı tek parça olur ve
// baskıda parça yan yana / alt alta çoğaltılır. Pencere açıkken her seçim, pencere açıldığındaki
// hâlden yeniden hesaplanır: deneyip vazgeçmek ögeleri bozmaz. Kapanınca tek geri alma adımı olur.
let cutsBase = null; // pencere açıldığındaki belge: { json, width, height, cuts, elements }
let cutsDraft = null;
// Son boyut değişikliği: ögeler küçülüp sonra eski alana dönülürse tam eski hâlleri geri gelir.
let lastCutsFit = null; // { from, fromW, fromH, to, toW, toH }

function openCutsDialog() {
  if (editingId) stopEditing();
  const d = state.doc;
  cutsBase = {
    json: JSON.stringify({ e: d.elements, w: d.width, h: d.height, c: d.cuts }),
    elements: JSON.stringify(d.elements),
    width: d.width,
    height: d.height,
    cuts: d.cuts ? { ...d.cuts } : null,
  };
  // Bölme yoksa 2 × 2 ile başla: 40 × 30 etiketten 20 × 15 dört parça
  cutsDraft = cutsOf(d) ? { ...cutsOf(d) } : { cols: 2, rows: 2, style: 'dot', repeat: false };
  // Kart ekranı kapatmaz: açıkken etiketteki ögeler taşınıp düzenlenebilir, kopyalar hemen izler.
  const dlg = $('cutsDialog');
  delete dlg.dataset.sized;
  delete dlg.dataset.fitted;
  dlg.show();
  applyCuts();
  fitSheet(dlg);
}

// Kart açıkken etikette yapılan düzenlemeler korunur: bir seçim değişince hesap, kartın
// açıldığı hâlden değil son hâlden yapılır.
let cutsApplied = null;
function rebaseCuts() {
  const d = state.doc;
  if (cutsApplied === null || JSON.stringify(d.elements) === cutsApplied) return;
  Object.assign(cutsBase, {
    elements: JSON.stringify(d.elements), width: d.width, height: d.height, cuts: d.cuts ? { ...d.cuts } : null,
  });
  lastCutsFit = null;
}

document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && $('cutsDialog').open && !document.querySelector('dialog:modal')) $('cutsDialog').close();
});

function applyCuts() {
  rebaseCuts();
  const d = state.doc;
  const base = cutsBase;
  // pencere açıldığındaki hâle dön
  d.elements = JSON.parse(base.elements);
  d.width = base.width;
  d.height = base.height;
  if (base.cuts) d.cuts = { ...base.cuts }; else delete d.cuts;
  const old = cutsOf(d);
  const fullW = old?.repeat ? base.width * old.cols : base.width;
  const fullH = old?.repeat ? base.height * old.rows : base.height;
  const next = cutsOf({ cuts: cutsDraft });
  const r3m = (v) => Math.round(v * 1000) / 1000;
  const w = r3m(next?.repeat ? fullW / next.cols : fullW);
  const hh = r3m(next?.repeat ? fullH / next.rows : fullH);
  if (w !== d.width || hh !== d.height) {
    const f = lastCutsFit;
    if (f && f.to === base.elements && f.toW === d.width && f.toH === d.height && f.fromW === w && f.fromH === hh) {
      d.elements = JSON.parse(f.from); // az önceki küçültmeyi geri al
    } else {
      draw(); // kutular eski alana göre
      fitElements(d.elements, d.width, d.height, w, hh);
    }
    d.width = w;
    d.height = hh;
    Object.assign(view, { zoom: 1, panX: 0, panY: 0 });
  }
  if (next) d.cuts = { cols: next.cols, rows: next.rows, style: next.style, repeat: next.repeat };
  else delete d.cuts;
  selection = selection.filter((id) => d.elements.some((el) => el.id === id));
  syncDocInputs();
  refreshAll();
  cutsApplied = JSON.stringify(d.elements);
  syncCutsDialog();
}

function syncCutsDialog() {
  const c = cutsDraft;
  for (const b of $('cutsCols').children) b.setAttribute('aria-pressed', String(+b.dataset.n === c.cols));
  for (const b of $('cutsRows').children) b.setAttribute('aria-pressed', String(+b.dataset.n === c.rows));
  for (const b of $('cutsStyle').children) b.setAttribute('aria-pressed', String(b.dataset.style === c.style));
  const on = c.cols * c.rows > 1;
  $('cutsRepeat').checked = !!c.repeat;
  $('cutsRepeat').disabled = !on;
  for (const b of $('cutsStyle').children) b.disabled = !on;
  const phys = physicalSize();
  const n = c.cols * c.rows;
  const full = state.doc.turned ? { w: phys.h, h: phys.w } : phys;
  const pw = fmtMm(full.w / c.cols);
  const ph = fmtMm(full.h / c.rows);
  $('cutsInfo').textContent = !on
    ? 'Bölme yok: etiket tek parça basılır.'
    : `${n} parça, her biri ${pw} × ${ph} mm. ` + (c.repeat
      ? 'Tek parçayı tasarlayın; baskıda her parçaya aynısı basılır.'
      : 'Her parçaya istediğiniz ögeleri yerleştirin.');
}

for (const [id, key] of [['cutsCols', 'cols'], ['cutsRows', 'rows']]) {
  $(id).addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    cutsDraft[key] = Math.min(CUT_MAX, +b.dataset.n);
    applyCuts();
  });
}
$('cutsStyle').addEventListener('click', (e) => {
  const b = e.target.closest('button');
  if (!b) return;
  cutsDraft.style = b.dataset.style;
  applyCuts();
});
$('cutsRepeat').addEventListener('change', () => {
  cutsDraft.repeat = $('cutsRepeat').checked;
  applyCuts();
});
$('cutsDone').addEventListener('click', () => $('cutsDialog').close());
$('cutsClose').addEventListener('click', () => $('cutsDialog').close());
$('cutsDialog').addEventListener('close', () => {
  if (!cutsBase) return;
  const d = state.doc;
  const changed = JSON.stringify({ e: d.elements, w: d.width, h: d.height, c: d.cuts }) !== cutsBase.json;
  const base = cutsBase;
  cutsBase = null;
  cutsApplied = null;
  if (!changed) return;
  if (base.width !== d.width || base.height !== d.height) {
    lastCutsFit = { from: base.elements, fromW: base.width, fromH: base.height,
      to: JSON.stringify(d.elements), toW: d.width, toH: d.height };
  }
  commit();
  const c = cutsOf(d);
  setStatus(c
    ? `Kesim çizgileri eklendi: ${c.cols * c.rows} parça${c.repeat ? ', her birine aynı tasarım' : ''}.`
    : 'Kesim çizgileri kaldırıldı.', 'ok');
});

// ---------- Dik / yatay ----------
// Rulodaki etiket aynı kalır; tasarım alanının eni ile boyu yer değiştirir ve baskıda tasarım
// 90° çevrilerek etikete oturtulur. Ögeler yeni alana orantılı yerleştirilir; sığmayan küçülür,
// çerçeveler yeni alana uzar. Hemen geri çevrilirse ögeler tam eski yerlerine döner.
// Ögeleri W × H alandan W2 × H2 alana taşır: merkezler orantılı kayar, sığmayan küçülür,
// çerçeveler yeni alana uzar. Kutular son çizimden (rendered.boxes) alınır.
function fitElements(elements, W, H, W2, H2) {
  const sx = W2 / W;
  const sy = H2 / H;
  const q = (v, min) => Math.max(min, Math.round(v * 4) / 4);
  const qd = (v, min) => Math.max(min, Math.floor(v * 4) / 4); // küçültürken aşağı yuvarla
  for (const el of elements) {
    const b = rendered.boxes.get(el.id);
    if (!b) continue;
    const bw = b.w / DPMM;
    const bh = b.h / DPMM;
    const cx = ((b.x + b.w / 2) / DPMM) * sx;
    const cy = ((b.y + b.h / 2) / DPMM) * sy;
    let nw = bw;
    let nh = bh;
    if (el.type === 'border') {
      el.w = q(el.w * sx, 3);
      el.h = q(el.h * sy, 3);
      nw = bw * sx;
      nh = bh * sy;
    } else {
      const side = Math.abs(Math.round((el.rot || 0) / 90)) % 2 === 1;
      const fw = side ? bh : bw;
      const fh = side ? bw : bh;
      // yazı, etiketin iki yanında 1 mm pay kalınca alt satıra iner: biraz daha pay bırak
      const pad = el.type === 'text' ? 2.6 : 1;
      const f = Math.min(1, (W2 - pad) / fw, (H2 - pad) / fh);
      if (f < 1) {
        if (el.type === 'text') el.size = qd(el.size * f, 1);
        else if (el.type === 'qr' || el.type === 'icon') el.size = qd(el.size * f, el.type === 'icon' ? 3 : 5);
        else if (el.type === 'barcode') { el.h = qd(el.h * f, 3); if (el.w) el.w = qd(el.w * f, 5); }
        else if (el.type === 'image') { const r = el.h / el.w; el.w = qd(el.w * f, 3); el.h = Math.round(el.w * r * 8) / 8; }
        nw = bw * f;
        nh = bh * f;
      }
    }
    el.x = r3(cx - nw / 2);
    el.y = r3(cy - nh / 2);
  }
}

let lastTurn = null; // { from, to }: son çevirmeden önceki ve sonraki ögeler (JSON)

function turnLabel() {
  if (editingId) stopEditing();
  draw();
  const d = state.doc;
  const now = JSON.stringify(d.elements);
  const W = d.width;
  const H = d.height;
  const W2 = H;
  const H2 = W;
  if (lastTurn && lastTurn.to === now && lastTurn.turned === !!d.turned) {
    d.elements = JSON.parse(lastTurn.from);
    lastTurn = { from: now, to: lastTurn.from, turned: !d.turned };
  } else {
    fitElements(d.elements, W, H, W2, H2);
    lastTurn = { from: now, to: JSON.stringify(d.elements), turned: !d.turned };
  }
  d.width = W2;
  d.height = H2;
  d.turned = !d.turned;
  // bölme de etiketle birlikte döner: yan yana parçalar alt alta olur
  if (d.cuts) [d.cuts.cols, d.cuts.rows] = [d.cuts.rows, d.cuts.cols];
  if (!d.turned) delete d.turned;
  Object.assign(view, { zoom: 1, panX: 0, panY: 0 });
  syncDocInputs();
  refreshAll();
  lastTurn.to = JSON.stringify(d.elements); // çizim sırasında yapılan küçük düzeltmeler dahil
  commit();
  const phys = physicalSize();
  setStatus(d.turned
    ? `Etiket dik: ${fmtMm(W2)} × ${fmtMm(H2)} mm. Yazdırırken rulodaki ${fmtMm(phys.w)} × ${fmtMm(phys.h)} mm etikete çevrilerek basılır.`
    : `Etiket yatay: ${fmtMm(W2)} × ${fmtMm(H2)} mm.`, 'ok');
}

// Ayarlar'daki model listesi, markalara göre gruplu.
function buildModelSelect() {
  const select = $('printerModel');
  const brands = [...new Set(MODELS.map((m) => m.brand))];
  select.replaceChildren(
    h('option', { value: 'auto' }, 'Otomatik (Bluetooth adından)'),
    ...brands.map((brand) => h('optgroup', { label: brand },
      ...MODELS.filter((m) => m.brand === brand).map((m) =>
        h('option', { value: m.id }, m.tested ? modelTitle(m) : `${modelTitle(m)} (deneysel)`)))),
  );
  select.addEventListener('change', () => {
    state.settings.model = select.value;
    switchModel();
    syncSettingsInputs();
    syncModelUI();
    refreshAll();
    updateConnection();
    persist();
  });
}

// Seçili modele göre hazır boyutları, kağıt türlerini ve ilgili ayarları gösterir.
function syncModelUI() {
  const s = state.settings;
  const m = activeModel();
  $('printerModel').value = MODELS.some((x) => x.id === s.model) ? s.model : 'auto';
  const parts = [];
  if (s.model === 'auto') {
    parts.push(s.detected
      ? `Bağlanan yazıcı ${modelTitle(m)} olarak tanındı.`
      : `Model tanınmazsa ${modelTitle(m)} ayarları kullanılır. Yazıcınız farklıysa listeden seçin.`);
  }
  if (!m.tested) parts.push('Deneysel: bu model gerçek yazıcıyla denenmedi. Sorun olursa bağlantı günlüğüne bakın.');
  $('modelNote').textContent = parts.join(' ');
  $('modelNote').hidden = !parts.length;

  // Hazır boyutlar gerçek en-boy oranında küçük etiketler olarak gösterilir.
  $('presets').replaceChildren(...m.presets.map(([w, hh]) =>
    h('button', { type: 'button', 'data-size': `${w}x${hh}`, onclick: () => setDocSize(w, hh) },
      h('i', { style: `width:${(w * 20) / Math.max(w, hh)}px;height:${(hh * 20) / Math.max(w, hh)}px` }),
      `${w} × ${hh}`)));

  if (!m.media.includes(state.doc.media)) state.doc.media = m.media[0];
  for (const btn of $('mediaSeg').children) btn.disabled = !m.media.includes(btn.dataset.media);

  const head = m.pack === 'head';
  $('rowSpeed').hidden = !m.speed;
  $('rowHeadDots').hidden = !head;
  $('btnCalibrate').hidden = !head;
  syncDocInputs();
}

function initSettings() {
  buildModelSelect();

  $('mediaSeg').replaceChildren(...Object.entries(MEDIA_NAMES).map(([value, text]) =>
    h('button', {
      type: 'button', 'data-media': value,
      'aria-label': text, title: text,
      onclick: () => { state.doc.media = value; syncDocInputs(); refreshAll(); persist(); },
    }, MEDIA_SHORT[value])));
  syncModelUI();

  const bindDoc = (id, key, min, max) => {
    stepper($(id));
    $(id).addEventListener('change', () => {
      const v = Math.min(max, Math.max(min, parseFloat($(id).value) || min));
      if (key === 'width') setDocSize(v, state.doc.height);
      else setDocSize(state.doc.width, v);
    });
  };
  bindDoc('docWidth', 'width', 10, 110);
  bindDoc('docHeight', 'height', 8, 300);

  const s = state.settings;
  const bind = (id, key, parse = Number) => {
    const input = $(id);
    const out = $(`${id}Out`);
    settingBinds.push({ input, out, key });
    if (input.type === 'number') stepper(input);
    input.addEventListener('input', () => {
      const v = input.type === 'checkbox' ? input.checked : parse(input.value);
      if (typeof v === 'number' && Number.isNaN(v)) return;
      s[key] = v;
      if (out) out.textContent = v;
      updateDeadZones();
      persist();
    });
  };
  bind('density', 'density');
  bind('speed', 'speed');
  bind('copies', 'copies');
  bind('headDots', 'headDots');
  bind('chunk', 'chunk');
  bind('delay', 'delay');
  bind('withResponse', 'withResponse');
  bind('flip', 'flip');
  bind('smooth', 'smooth');
  stepper($('calibLeft'));
  $('printerNick').value = s.printerNick;
  $('smooth').addEventListener('input', applySmooth);
  syncSettingsInputs();
  applySmooth();
  syncDocInputs();

  confirmable($('resetPrint'), () => resetSettings(['density', 'speed', 'copies'], 'Baskı ayarları varsayılana döndü'));
  confirmable($('resetPrinter'), () => {
    Object.assign(state.settings, modelCalib(activeModel()));
    resetSettings(['chunk', 'delay', 'withResponse'], 'Yazıcı ayarları varsayılana döndü');
  });
  confirmable($('resetLabel'), () => {
    const base = defaults();
    state.doc.media = base.doc.media;
    Object.assign(state.settings, { smooth: base.settings.smooth, rulers: base.settings.rulers });
    syncSettingsInputs();
    applySmooth();
    setDocSize(base.doc.width, base.doc.height); // ekranı ve kaydı da günceller
    setStatus('Etiket ayarları varsayılana döndü', 'ok');
  });
}

// ---------- Sıfırlama ----------

const settingBinds = [];

function syncSettingsInputs() {
  for (const { input, out, key } of settingBinds) {
    const v = state.settings[key];
    if (input.type === 'checkbox') input.checked = !!v;
    else input.value = v;
    if (out) out.textContent = v;
  }
}

function applySmooth() {
  $('liner').classList.toggle('smooth', !!state.settings.smooth);
  scheduleDraw();
}

function resetSettings(keys, message) {
  const base = defaults().settings;
  for (const key of keys) state.settings[key] = base[key];
  syncSettingsInputs();
  updateDeadZones();
  persist();
  setStatus(message, 'ok');
}

// Yanlışlıkla dokunmaya karşı: ilk dokunuş düğmeyi "emin misiniz" durumuna alır,
// birkaç saniye içinde ikinci dokunuş işlemi yapar.
function confirmable(btn, action) {
  const text = btn.querySelector('span');
  const label = text.textContent;
  let timer = 0;
  const disarm = () => {
    clearTimeout(timer);
    delete btn.dataset.armed;
    text.textContent = label;
  };
  btn.addEventListener('click', () => {
    if (btn.dataset.armed) {
      disarm();
      action();
      return;
    }
    btn.dataset.armed = '1';
    text.textContent = 'Sıfırlamak için tekrar dokunun';
    timer = setTimeout(disarm, 4000);
  });
  return btn;
}

// Öge türlerinin başlangıç biçimi (içerik ve konum sıfırlanmaz).
const STYLE_DEFAULTS = {
  text: { size: 4, bold: false, align: 'center', font: 'inter' },
  qr: { size: 20 },
  barcode: { h: 10, module: 2, format: 'CODE128', showText: true },
  image: { mode: 'dither', level: 128 },
  icon: { size: 12, frame: 'none' },
  border: { thickness: 0.5 },
};

function resetElementStyle(el) {
  Object.assign(el, STYLE_DEFAULTS[el.type], { rot: 0 });
  if (el.type === 'qr') el.size = Math.min(20, state.doc.width - 6, state.doc.height - 6);
  renderProps();
  changed();
  setStatus(`${TYPE_NAMES[el.type]} biçimi varsayılana döndü`, 'ok');
}

// ---------- Yazıcı ----------

let statusTimer = 0;
function setStatus(text, kind = '', ttl = kind === 'ok' ? 4000 : 0) {
  const el = $('status');
  clearTimeout(statusTimer);
  el.textContent = text;
  el.dataset.kind = kind;
  layoutStage();
  positionSelection();
  // Başarı iletisi ve ipuçları birkaç saniye sonra kalkar; hata, yenisi gelene kadar durur.
  if (text && ttl) statusTimer = setTimeout(() => setStatus(''), ttl);
}

function log(text) {
  const pre = $('log');
  const time = new Date().toLocaleTimeString('tr-TR');
  pre.textContent += `${time}  ${text}\n`;
  pre.scrollTop = pre.scrollHeight;
}

function updateConnection() {
  const on = printer.connected;
  const ledState = busy ? 'busy' : on ? 'on' : 'off';
  $('led').dataset.state = ledState;
  $('led2').dataset.state = ledState;
  const nick = state.settings.printerNick.trim() || 'Yazıcı';
  $('connText').textContent = on ? `${nick} bağlı` : 'Yazıcıya bağlan';
  $('connText2').textContent = on ? `${nick} bağlı` : 'Yazıcı bağlı değil';
  // Yazıcı Bluetooth listesinde model adıyla değil seri numarasıyla görünür; bunu açıkla.
  const saved = state.settings.printerName;
  $('savedPrinter').hidden = !saved;
  $('btnOtherPrinter').hidden = !saved;
  $('printerInfo').textContent = saved
    ? `Bluetooth adı: ${saved}. Bağlanırken listede yalnızca bu yazıcı görünür.`
    : activeModel().hint;
  $('btnConnect2').textContent = on ? 'Bağlantıyı kes' : 'Bağlan';
  const blocked = busy || !Printer.supported;
  $('btnConnect').disabled = blocked;
  $('btnConnect2').disabled = blocked;
  // Yazdır seçenekleri açar (PDF yazıcısız da çalışır); yalnızca gönderim sürerken kapalı.
  $('btnPrint').disabled = busy;
  $('btnPrintTop').disabled = busy;
  $('menuPrint').disabled = blocked;
}

// Brave, Web Bluetooth'u varsayılan olarak kapalı tutar; "Bluetooth kapalı" gibi görünür.
const isBrave = !!navigator.brave;
const BRAVE_HELP = 'Brave\'de tarayıcıdan Bluetooth kullanımı kapalı gelir. Sayfayı Chrome ile açın '
  + 'ya da brave://flags sayfasında "Web Bluetooth API"yi etkinleştirip Brave\'i yeniden başlatın.';

// Üstteki uyarı şeridi; × ile kapatılır.
let noticeKind = '';
function showNotice(text, kind = 'info') {
  noticeKind = kind;
  $('noticeText').textContent = text;
  $('notice').hidden = false;
  layoutStage();
  positionSelection();
}
function hideNotice() {
  noticeKind = '';
  $('notice').hidden = true;
  layoutStage();
  positionSelection();
}
$('noticeClose').addEventListener('click', hideNotice);

// Brave'de bağlantı, tarayıcıdaki Bluetooth kapalı olduğu için mi kurulamadı?
const braveBlocked = (err) => isBrave
  && (/globally disabled/i.test(err?.message || '') || err?.name === 'BluetoothOffError');

// ---------- PDF olarak kaydetme ----------
// Etiket tek başına ya da A4/A5/A6 kağıda döşenmiş olarak PDF'e çıkar. Tarayıcıda dosya
// indirilir; Android uygulamasında paylaşma penceresi açılır (Drive'a, Dosyalar'a kaydet, yazdır…).

const PDF_PX_PER_MM = 12; // ≈ 300 dpi
// boşluk kutuları: [kimlik, okuma, yazma]
const PDF_NUMS = [
  ['pdfMt', (o) => o.margins.top, (o, v) => { o.margins.top = v; }],
  ['pdfMb', (o) => o.margins.bottom, (o, v) => { o.margins.bottom = v; }],
  ['pdfMl', (o) => o.margins.left, (o, v) => { o.margins.left = v; }],
  ['pdfMr', (o) => o.margins.right, (o, v) => { o.margins.right = v; }],
  ['pdfGx', (o) => o.gapX, (o, v) => { o.gapX = v; }],
  ['pdfGy', (o) => o.gapY, (o, v) => { o.gapY = v; }],
];
const pdfOpts = () => {
  const base = defaults().settings.pdf;
  const old = state.settings.pdf || {};
  // eski ayar: tek kenar boşluğu (margin) ve tek ara (gap)
  if (!old.margins && old.margin != null) old.margins = { top: old.margin, right: old.margin, bottom: old.margin, left: old.margin };
  if (old.gapX == null && old.gap != null) { old.gapX = old.gap; old.gapY = old.gap; }
  delete old.margin;
  delete old.gap;
  state.settings.pdf = { ...base, ...old, margins: { ...base.margins, ...(old.margins || {}) } };
  return state.settings.pdf;
};

function pdfLayout() {
  const o = pdfOpts();
  const clampNum = (v, lo, hi, d) => (Number.isFinite(+v) ? Math.min(hi, Math.max(lo, +v)) : d);
  const margin = {
    top: clampNum(o.margins.top, 0, 80, 8), right: clampNum(o.margins.right, 0, 80, 8),
    bottom: clampNum(o.margins.bottom, 0, 80, 8), left: clampNum(o.margins.left, 0, 80, 8),
  };
  const gap = { x: clampNum(o.gapX, 0, 40, 2), y: clampNum(o.gapY, 0, 40, 2) };
  const serial = hasSerial(state.doc) ? serialOf(state.doc) : null;
  // Sıra numarası varsa her numara bir etiket: adet numara sayısıdır.
  const count = serial ? serial.count : Math.round(clampNum(o.count, 1, 999, 1));
  const layout = sheetLayout({ paper: o.paper, label: [state.doc.width, state.doc.height], margin, gap, orientation: o.orient, align: o.align });
  const pages = o.paper === 'label' ? Array(count).fill(1) : pagesFor(layout, serial || o.mode === 'count' ? count : 0);
  return { o, layout, pages, count, serial, numbers: serial ? seriesNumbers(serial) : null };
}

function syncPdfDialog() {
  const { o, layout, pages } = pdfLayout();
  const sheet = o.paper !== 'label';
  for (const b of $('pdfPaper').children) b.setAttribute('aria-pressed', String(b.dataset.paper === o.paper));
  for (const b of $('pdfOrient').children) b.setAttribute('aria-pressed', String(b.dataset.orient === o.orient));
  for (const b of $('pdfMode').children) b.setAttribute('aria-pressed', String(b.dataset.mode === o.mode));
  const { serial } = pdfLayout();
  // Renkli çıktı yalnızca resim varken anlamlı: fotoğraf kendi renkleriyle, yazılar siyah
  const hasImage = state.doc.elements.some((el) => el.type === 'image');
  $('pdfColorRow').hidden = !hasImage;
  for (const b of $('pdfColor').children) b.setAttribute('aria-pressed', String((b.dataset.color === 'color') === !!o.color));
  $('pdfOrientRow').hidden = !sheet;
  $('pdfModeRow').hidden = !sheet || !!serial;
  $('pdfSpaceRow').hidden = !sheet;
  $('pdfCountRow').hidden = !!serial || (sheet && o.mode !== 'count');
  $('pdfCountLabel').textContent = sheet ? 'Sayı' : 'Sayfa';
  $('pdfCount').setAttribute('aria-label', sheet ? 'Etiket sayısı' : 'Sayfa sayısı (her sayfada bir etiket)');
  if (document.activeElement !== $('pdfCount')) $('pdfCount').value = o.count;
  for (const [id, v] of PDF_NUMS.map(([i, get]) => [i, get(o)])) if (document.activeElement !== $(id)) $(id).value = v;
  for (const b of $('pdfAlign').children) b.setAttribute('aria-pressed', String(b.dataset.align === o.align));
  $('pdfCut').checked = !!o.cut;

  const total = pages.reduce((a, b) => a + b, 0);
  const { width: w, height: hgt } = state.doc;
  if (!pages.length) {
    $('pdfInfo').textContent = `${w} × ${hgt} mm etiket ${PAPERS[o.paper].name} kağıda sığmıyor. Kenar boşluğunu azaltın ya da daha büyük bir kağıt seçin.`;
  } else if (!sheet) {
    $('pdfInfo').textContent = `${w} × ${hgt} mm boyutunda ${total} sayfa.`;
  } else {
    const dir = layout.orientation === 'landscape' ? 'yatay' : 'dikey';
    $('pdfInfo').textContent = `${PAPERS[o.paper].name} ${dir}: ${layout.cols} sütun × ${layout.rows} satır, sayfada ${layout.perPage} etiket.`
      + (pages.length > 1 ? ` ${pages.length} sayfa, toplam ${total} etiket.` : '');
  }
  if (serial && pages.length) {
    const nums = seriesNumbers(serial);
    $('pdfInfo').textContent = `No ${formatNo(nums[0], serial.digits)}–${formatNo(nums.at(-1), serial.digits)} (${nums.length} etiket). `
      + $('pdfInfo').textContent;
  }
  if (hasImage && o.color && pages.length) $('pdfInfo').textContent += ' Fotoğraflar renkli basılır.';
  $('pdfSave').disabled = !pages.length;
  // Pencere kaydırmadan sığsın: ayarlar sığmıyorsa önizleme kalan yere göre küçülür.
  pdfZoom.limitH = null;
  drawPdfPreview(layout, pages[0] || 0, o.cut);
  const body = $('pdfDialog').querySelector('.pdf-body');
  const over = body.scrollHeight - body.clientHeight;
  if ($('pdfDialog').open && over > 1) {
    pdfZoom.limitH = $('pdfPreviewBox').offsetHeight - 20 - over;
    drawPdfPreview(layout, pages[0] || 0, o.cut);
  }
}

// İlk sayfanın önizlemesi: etiketler gerçek görünümleriyle. Kağıt, kutuya en-boy oranı
// bozulmadan sığdırılır. İki parmakla (bilgisayarda Ctrl + tekerlek) yakınlaşır, yakınken tek
// parmakla kaydırılır; çift dokunuş ya da "Sığdır" baştaki görünüme döner.
const pdfZoom = { s: 1, x: 0, y: 0, page: '', args: null, timer: 0, res: 1 };

function pdfPreviewBox() {
  const box = $('pdfPreviewBox');
  const base = Math.round(Math.min(280, Math.max(170, window.innerHeight * 0.3)));
  const maxH = Math.max(130, Math.min(base, pdfZoom.limitH ?? base));
  box.style.height = `${maxH + 20}px`;
  return { w: Math.max(120, box.clientWidth - 20), h: maxH };
}

function drawPdfPreview(layout, n, cut) {
  pdfZoom.args = [layout, n, cut];
  const page = `${layout.pageW}x${layout.pageH}`;
  if (page !== pdfZoom.page) { // kağıt ya da yön değişti: baştaki görünüm
    pdfZoom.page = page;
    Object.assign(pdfZoom, { s: 1, x: 0, y: 0 });
  }
  const canvas = $('pdfPreview');
  const room = pdfPreviewBox();
  const k = Math.min(room.w / layout.pageW, room.h / layout.pageH); // CSS px / mm
  const cssW = Math.round(layout.pageW * k);
  const cssH = Math.round(layout.pageH * k);
  canvas.style.width = `${cssW}px`;
  canvas.style.height = `${cssH}px`;
  // Yakınken daha ayrıntılı çizilir (tuval en çok 4096 nokta)
  const dpr = Math.min(3, window.devicePixelRatio || 1);
  const res = Math.max(1, Math.min(pdfZoom.s, 4096 / (Math.max(cssW, cssH) * dpr)));
  pdfZoom.res = pdfZoom.s;
  const px = dpr * res;
  canvas.width = Math.round(cssW * px);
  canvas.height = Math.round(cssH * px);
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  const s = (canvas.width / layout.pageW); // tuval noktası / mm
  const thumbW = Math.min(4096, state.doc.width * s * 1.5);
  const thumb = document.createElement('canvas');
  const colorDoc = pdfUsesColor() ? { ...state.doc, color: true } : state.doc;
  renderPreview(thumb, colorDoc, thumbW, 1);
  // Sıra numarasında her etiket kendi numarasıyla görünür (ilk sayfa)
  const nums = hasSerial(state.doc) ? seriesNumbers(serialOf(state.doc)) : null;
  ctx.imageSmoothingQuality = 'high';
  for (let i = 0; i < n; i++) {
    const { x, y } = layout.cells[i];
    if (nums && i > 0) renderPreview(thumb, { ...colorDoc, no: nums[i] }, thumbW, 1);
    ctx.drawImage(thumb, x * s, y * s, state.doc.width * s, state.doc.height * s);
    if (cut) {
      ctx.save();
      ctx.strokeStyle = '#8a959c';
      ctx.lineWidth = Math.max(1, px * 0.6);
      ctx.setLineDash([3 * px, 2 * px]);
      ctx.strokeRect(x * s, y * s, state.doc.width * s, state.doc.height * s);
      ctx.restore();
    }
  }
  applyPdfZoom();
}

function applyPdfZoom() {
  const c = $('pdfPreview');
  const z = pdfZoom;
  z.s = Math.min(8, Math.max(1, z.s));
  // kağıt kutunun dışına kaçmasın: kenarı en çok kutunun kenarına kadar gelir
  const box = $('pdfPreviewBox');
  const mx = Math.max(0, (c.offsetWidth * z.s - (box.clientWidth - 20)) / 2);
  const my = Math.max(0, (c.offsetHeight * z.s - (box.clientHeight - 20)) / 2);
  z.x = Math.max(-mx, Math.min(mx, z.x));
  z.y = Math.max(-my, Math.min(my, z.y));
  if (z.s === 1) { z.x = 0; z.y = 0; }
  c.style.transform = `translate(${z.x}px, ${z.y}px) scale(${z.s})`;
  box.classList.toggle('zoomed', z.s > 1.01);
  $('pdfZoomReset').hidden = z.s <= 1.01;
  // Ölçek oturunca keskin çiz
  clearTimeout(z.timer);
  if (Math.abs(z.s - z.res) > 0.25 && z.args) z.timer = setTimeout(() => drawPdfPreview(...z.args), 180);
}

// Kutunun ortasına göre bir noktayı (m) sabit tutarak ölçeği değiştirir.
function zoomPdfAt(s, m, from = pdfZoom) {
  const box = $('pdfPreviewBox').getBoundingClientRect();
  const cx = box.left + box.width / 2;
  const cy = box.top + box.height / 2;
  const ux = (m.x - cx - from.x) / from.s;
  const uy = (m.y - cy - from.y) / from.s;
  pdfZoom.s = Math.min(8, Math.max(1, s));
  pdfZoom.x = m.x - cx - pdfZoom.s * ux;
  pdfZoom.y = m.y - cy - pdfZoom.s * uy;
  applyPdfZoom();
}

{
  const box = $('pdfPreviewBox');
  let g = null; // süren hareket
  let lastTap = 0;
  const mid = (t) => ({ x: (t[0].clientX + t[1].clientX) / 2, y: (t[0].clientY + t[1].clientY) / 2 });
  const dist = (t) => Math.hypot(t[0].clientX - t[1].clientX, t[0].clientY - t[1].clientY);
  box.addEventListener('touchstart', (e) => {
    const t = e.touches;
    if (t.length >= 2) {
      e.preventDefault();
      g = { kind: 'pinch', d: dist(t) || 1, m: mid(t), from: { ...pdfZoom } };
    } else if (t.length === 1) {
      const now = Date.now();
      if (now - lastTap < 300) { // çift dokunuş: sığdır
        e.preventDefault();
        Object.assign(pdfZoom, { s: 1, x: 0, y: 0 });
        applyPdfZoom();
        g = null;
        lastTap = 0;
        return;
      }
      lastTap = now;
      g = pdfZoom.s > 1.01 ? { kind: 'pan', p: { x: t[0].clientX, y: t[0].clientY }, from: { ...pdfZoom } } : null;
    }
  }, { passive: false });
  box.addEventListener('touchmove', (e) => {
    if (!g) return;
    const t = e.touches;
    if (g.kind === 'pinch' && t.length >= 2) {
      e.preventDefault();
      const m = mid(t);
      zoomPdfAt(g.from.s * (dist(t) / g.d), g.m, g.from);
      pdfZoom.x += m.x - g.m.x; // iki parmak birlikte kayarsa kağıt da kayar
      pdfZoom.y += m.y - g.m.y;
      applyPdfZoom();
    } else if (g.kind === 'pan' && t.length === 1) {
      e.preventDefault();
      pdfZoom.x = g.from.x + t[0].clientX - g.p.x;
      pdfZoom.y = g.from.y + t[0].clientY - g.p.y;
      applyPdfZoom();
    }
  }, { passive: false });
  box.addEventListener('touchend', (e) => {
    if (!e.touches.length) g = null;
    else if (e.touches.length === 1 && pdfZoom.s > 1.01) { // bir parmak kaldı: kaydırmaya geç
      const t = e.touches[0];
      g = { kind: 'pan', p: { x: t.clientX, y: t.clientY }, from: { ...pdfZoom } };
    }
  });
  box.addEventListener('wheel', (e) => {
    if (!e.ctrlKey && pdfZoom.s <= 1.01) return;
    e.preventDefault();
    if (e.ctrlKey) zoomPdfAt(pdfZoom.s * Math.exp(-e.deltaY * 0.01), { x: e.clientX, y: e.clientY });
    else { pdfZoom.x -= e.deltaX; pdfZoom.y -= e.deltaY; applyPdfZoom(); }
  }, { passive: false });
  // fareyle sürükleyerek kaydırma (yakınken)
  box.addEventListener('mousedown', (e) => {
    if (pdfZoom.s <= 1.01 || e.button !== 0) return;
    const p = { x: e.clientX, y: e.clientY };
    const from = { ...pdfZoom };
    const move = (ev) => { pdfZoom.x = from.x + ev.clientX - p.x; pdfZoom.y = from.y + ev.clientY - p.y; applyPdfZoom(); };
    const up = () => { window.removeEventListener('mousemove', move); window.removeEventListener('mouseup', up); };
    window.addEventListener('mousemove', move);
    window.addEventListener('mouseup', up);
  });
  $('pdfZoomReset').addEventListener('click', () => {
    Object.assign(pdfZoom, { s: 1, x: 0, y: 0 });
    applyPdfZoom();
  });
  window.addEventListener('resize', () => { if ($('pdfDialog').open && pdfZoom.args) drawPdfPreview(...pdfZoom.args); });
}

// Renkli PDF: seçiliyse ve etikette resim varsa
function pdfUsesColor() {
  return !!pdfOpts().color && state.doc.elements.some((el) => el.type === 'image');
}

function pdfFileName() {
  const o = pdfOpts();
  const base = (linkedDesign()?.name || 'etiket').replace(/[^0-9A-Za-zÇĞİÖŞÜçğıöşü _-]+/g, '').trim().replace(/\s+/g, '-') || 'etiket';
  return `${base}-${state.doc.width}x${state.doc.height}${o.paper === 'label' ? '' : `-${PAPERS[o.paper].name}`}.pdf`;
}

async function buildPdf() {
  const { o, layout, pages, numbers } = pdfLayout();
  const canvas = document.createElement('canvas');
  const color = pdfUsesColor();
  const grab = async (doc) => {
    const img = renderExport(canvas, color ? { ...doc, color: true } : doc, PDF_PX_PER_MM);
    if (!color) return { width: img.width, height: img.height, gray: toGrayBytes(img.rgba, img.width, img.height) };
    // renkli: JPEG (yüksek kalite). Etiketin zemini zaten beyaz çizilir.
    const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.93));
    return { width: img.width, height: img.height, jpeg: new Uint8Array(await blob.arrayBuffer()) };
  };
  const images = [];
  if (numbers) for (const no of numbers) images.push(await grab({ ...state.doc, no }));
  return makePdf({
    image: numbers ? null : await grab(state.doc),
    images: numbers ? images : null,
    label: [state.doc.width, state.doc.height],
    layout,
    pages,
    cutLines: !!o.cut,
    title: linkedDesign()?.name || 'Etiket',
  });
}

const blobToBase64 = (blob) => new Promise((resolve, reject) => {
  const r = new FileReader();
  r.onload = () => resolve(String(r.result).split(',')[1] || '');
  r.onerror = () => reject(r.error);
  r.readAsDataURL(blob);
});

async function savePdf() {
  const btn = $('pdfSave');
  btn.disabled = true;
  try {
    const blob = await buildPdf();
    const name = pdfFileName();
    if (isNativeApp()) {
      // Android: dosya uygulamanın geçici klasörüne yazılır, paylaşma penceresi açılır.
      const cap = window.Capacitor;
      const plugin = (n) => (cap.registerPlugin ? cap.registerPlugin(n) : cap.Plugins[n]);
      const { uri } = await plugin('Filesystem').writeFile({ path: name, data: await blobToBase64(blob), directory: 'CACHE' });
      try {
        await plugin('Share').share({ title: name, files: [uri], dialogTitle: 'PDF\'i kaydet ya da paylaş' });
      } catch (err) {
        if (!/cancel/i.test(err?.message || '')) throw err; // vazgeçmek hata değil
      }
      $('pdfInfo').textContent = `${name} hazır.`;
    } else {
      const url = URL.createObjectURL(blob);
      const a = h('a', { href: url, download: name });
      document.body.append(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 30000);
      $('pdfInfo').textContent = `${name} indirildi (${Math.max(1, Math.round(blob.size / 1024))} KB).`;
    }
    setStatus('PDF kaydedildi', 'ok');
  } catch (err) {
    log(`PDF hatası: ${err?.message || err}`);
    $('pdfInfo').textContent = `PDF kaydedilemedi: ${err?.message || err}`;
  } finally {
    btn.disabled = false;
  }
}

function openPdfDialog() {
  if (!state.doc.elements.length) return;
  if (!$('pdfPaper').children.length) {
    $('pdfPaper').replaceChildren(...Object.entries(PAPERS).map(([id, p]) =>
      h('button', { type: 'button', 'data-paper': id }, p.name)));
  }
  Object.assign(pdfZoom, { s: 1, x: 0, y: 0, page: '' });
  $('pdfDialog').showModal();
  syncPdfDialog(); // önizleme kutunun genişliğini ölçer: pencere açıldıktan sonra çizilir
}

// Yazdır düğmesi (içinde küçük bir ok var) iki seçenek açar: Yazıcıya gönder / PDF olarak kaydet.
// PDF yazıcı olmadan da çalışır; yazıcıya gönderme desteklenmiyorsa yalnızca o seçenek kapalıdır.
let printMenuAnchor = null;
function closePrintMenu() {
  if (!$('printMenu').open) return;
  $('printMenu').close();
}
function openPrintMenu(anchor) {
  const menu = $('printMenu');
  if (menu.open && printMenuAnchor === anchor) return closePrintMenu();
  printMenuAnchor = anchor;
  $('menuPrint').disabled = busy || !Printer.supported;
  const plan = printPlan();
  $('menuPrintSub').hidden = !plan.serial;
  if (plan.serial) {
    const nums = plan.pages.flat().filter((v) => v != null);
    $('menuPrintSub').textContent = `No ${plan.fmt(nums[0])}–${plan.fmt(nums.at(-1))}, ${plan.pages.length} etiket`;
  }
  $('menuPdf').disabled = !state.doc.elements.length;
  menu.show();
  for (const b of [$('btnPrint'), $('btnPrintTop')]) b.setAttribute('aria-expanded', String(b === anchor));
  const r = anchor.getBoundingClientRect();
  const w = menu.offsetWidth;
  const left = Math.max(8, Math.min(window.innerWidth - w - 8, r.right - w));
  menu.style.left = `${left}px`;
  if (r.top > window.innerHeight / 2) { // alttaki düğme: menü üstüne açılır
    menu.style.top = 'auto';
    menu.style.bottom = `${window.innerHeight - r.top + 6}px`;
  } else {
    menu.style.bottom = 'auto';
    menu.style.top = `${r.bottom + 6}px`;
  }
  (menu.querySelector('button:not(:disabled)') || menu).focus();
}
$('printMenu').addEventListener('close', () => {
  for (const b of [$('btnPrint'), $('btnPrintTop')]) b.setAttribute('aria-expanded', 'false');
  printMenuAnchor = null;
});
for (const id of ['btnPrint', 'btnPrintTop']) {
  $(id).addEventListener('click', (e) => { e.stopPropagation(); openPrintMenu($(id)); });
}
document.addEventListener('pointerdown', (e) => {
  if ($('printMenu').open && !e.target.closest('#printMenu, #btnPrint, #btnPrintTop')) closePrintMenu();
});
$('printMenu').addEventListener('keydown', (e) => {
  if (e.key === 'Escape') { e.preventDefault(); const a = printMenuAnchor; closePrintMenu(); a?.focus(); }
});
window.addEventListener('resize', closePrintMenu);
$('menuPrint').addEventListener('click', () => { closePrintMenu(); print(); });
$('menuPdf').addEventListener('click', () => { closePrintMenu(); openPdfDialog(); });
$('pdfClose').addEventListener('click', () => $('pdfDialog').close());
$('pdfSave').addEventListener('click', savePdf);
$('pdfColor').addEventListener('click', (e) => {
  const b = e.target.closest('button');
  if (!b) return;
  pdfOpts().color = b.dataset.color === 'color';
  syncPdfDialog();
  persist();
});
for (const [seg, key, attr] of [['pdfPaper', 'paper', 'paper'], ['pdfOrient', 'orient', 'orient'], ['pdfMode', 'mode', 'mode']]) {
  $(seg).addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    pdfOpts()[key] = b.dataset[attr];
    syncPdfDialog();
    persist();
  });
}
$('pdfCount').addEventListener('input', () => {
  if ($('pdfCount').value === '') return;
  pdfOpts().count = Number($('pdfCount').value);
  syncPdfDialog();
  persist();
});
$('pdfCount').addEventListener('change', syncPdfDialog);
for (const [id, , set] of PDF_NUMS) {
  $(id).addEventListener('input', () => {
    if ($(id).value === '') return;
    set(pdfOpts(), Number($(id).value));
    syncPdfDialog();
    persist();
  });
  $(id).addEventListener('change', syncPdfDialog);
}
$('pdfAlign').addEventListener('click', (e) => {
  const b = e.target.closest('button');
  if (!b) return;
  pdfOpts().align = b.dataset.align;
  syncPdfDialog();
  persist();
});
$('pdfCut').addEventListener('change', () => {
  pdfOpts().cut = $('pdfCut').checked;
  syncPdfDialog();
  persist();
});

// ---------- Android uygulaması ----------
// Uygulamada Web Bluetooth yoktur; Android'in Bluetooth'u aynı biçimde kullanılır ve
// yazıcı seçme penceresini uygulama kendisi çizer.

const NATIVE = isNativeApp();

const devicePicker = {
  open({ wanted = '', delay = 0 } = {}) {
    const dialog = $('btPicker');
    let settled = false;
    let resolve;
    const result = new Promise((r) => { resolve = r; });
    const timers = [];
    const finish = (device) => {
      if (settled) return;
      settled = true;
      timers.forEach(clearTimeout);
      resolve(device);
    };
    const searching = wanted ? `"${wanted}" aranıyor…` : 'Yakındaki Bluetooth cihazları aranıyor…';
    $('btInfo').textContent = searching;
    $('btList').replaceChildren();
    timers.push(setTimeout(() => { if (!settled && !dialog.open) dialog.showModal(); }, delay));
    timers.push(setTimeout(() => {
      if (!settled && !$('btList').children.length) {
        $('btInfo').textContent = wanted
          ? `${searching} Yazıcının açık olduğundan emin olun. Başka bir yazıcı için Ayarlar'da "Başka yazıcı"ya dokunun.`
          : `${searching} Yazıcının açık olduğundan ve başka bir uygulamaya bağlı olmadığından emin olun.`;
      }
    }, delay + 8000));
    $('btCancel').onclick = () => finish(null);
    dialog.oncancel = (e) => { e.preventDefault(); finish(null); };
    return {
      result,
      choose: finish,
      update(devices) {
        // Adından tanınan yazıcılar önce, sonra sinyali güçlü olanlar.
        const rows = devices
          .map((d) => ({ ...d, model: detectModel(d.name) }))
          .sort((a, b) => (!!b.model - !!a.model) || ((b.rssi ?? -999) - (a.rssi ?? -999)));
        $('btInfo').textContent = 'Listeden yazıcınızı seçin.';
        $('btList').replaceChildren(...rows.map((d) => h('li', {},
          h('button', { type: 'button', onclick: () => finish(d) },
            h('b', {}, d.name),
            h('small', {}, d.model ? modelTitle(getModel(d.model)) : 'Bluetooth cihazı')))));
      },
      close() {
        timers.forEach(clearTimeout);
        if (dialog.open) dialog.close();
      },
    };
  },
};

if (NATIVE) {
  document.documentElement.classList.add('native');
  // Android uygulamasının adı Label Maker; web sitesi "Etiket Yazıcı" adıyla kalır.
  document.title = 'Label Maker';
  const appTitle = document.querySelector('header h1');
  if (appTitle) appTitle.textContent = 'Label Maker';
  Printer.bluetooth = createNativeBluetooth(capacitorBluetoothPlugin(), devicePicker);

  // Android'in geri tuşu: önce açık pencereyi (kart, menü, soru) kapatır, yazı yazılıyorsa
  // klavyeyi kapatır; başka bir şey yoksa uygulamayı arka plana alır. Uygulama kapanmaz,
  // tasarım kaybolmaz.
  const appPlugin = window.Capacitor.registerPlugin?.('App') || window.Capacitor.Plugins?.App;
  appPlugin?.addListener('backButton', () => {
    const open = [...document.querySelectorAll('dialog[open]')].pop();
    if (open) {
      if (open.dispatchEvent(new Event('cancel', { cancelable: true }))) open.close();
      return;
    }
    if (document.activeElement?.matches?.('input, textarea, [contenteditable="true"]')) {
      document.activeElement.blur();
      return;
    }
    appPlugin.minimizeApp?.();
  });
}

function explain(err) {
  if (/globally disabled/i.test(err?.message || '')) return 'Bu tarayıcıda Bluetooth kullanımı kapalı. Chrome ile açın.';
  if (err?.name === 'BluetoothOffError') return 'Bluetooth kapalı. Telefonun Bluetooth\'unu açıp yeniden deneyin.';
  if (err?.name === 'NotFoundError') {
    return /cancel/i.test(err.message || '')
      ? 'Listeden yazıcı seçilmedi. Yazıcı listede yoksa aşağıdaki adımlara bakın.'
      : 'Yakında Bluetooth yazıcı bulunamadı. Aşağıdaki adımlara bakın.';
  }
  if (err?.name === 'NotAllowedError') {
    return NATIVE
      ? 'Bluetooth izni verilmedi. Telefonun Ayarlar › Uygulamalar › Label Maker › İzinler bölümünden "Yakındaki cihazlar"ı açın.'
      : 'Bluetooth izni verilmedi. Chrome\'un site ayarlarından Bluetooth iznini açın.';
  }
  if (err?.name === 'SecurityError') return 'Tarayıcı Bluetooth iznini vermedi. Sayfayı https ya da http://localhost üzerinden açın.';
  if (err?.name === 'NetworkError') return 'Yazıcıya ulaşılamadı. Açık ve yakında olduğundan, başka bir uygulamaya bağlı olmadığından emin olun.';
  return err?.message || String(err);
}

// Bağlantı ya da baskı hatasını bildirir. Brave uyarısı yalnızca burada, yani
// kullanıcı bağlanmayı deneyip bağlanamadığında görünür.
function reportError(err) {
  log(`hata: ${err?.name || ''} ${err?.message || err}`);
  if (braveBlocked(err)) {
    setStatus('Yazıcıya bağlanılamadı', 'error');
    showNotice(BRAVE_HELP, 'brave');
    return;
  }
  setStatus(explain(err), 'error');
  if (!printer.connected) showConnectHelp();
}

// Ayarlar sayfasını yazıcı bölümünden açar.
function showPrinterSettings() {
  setTab('settings');
  const body = $('sheetBody');
  body.scrollTop += $('setPrinter').getBoundingClientRect().top - body.getBoundingClientRect().top;
}

// Bağlanılamadığında Ayarlar'daki yardım adımlarını açar.
function showConnectHelp() {
  $('connectHelp').open = true;
  showPrinterSettings();
}

// Cihaz seçme penceresini açar. Daha önce bir yazıcıya bağlanıldıysa listede yalnızca
// o gösterilir (all = true ise yine bütün cihazlar). Bağlanınca yazıcı hatırlanır.
async function openPrinter(all = false) {
  await printer.connect({ name: all ? '' : state.settings.printerName });
  if (noticeKind === 'brave') hideNotice();
  if (printer.advertisedName && printer.advertisedName !== state.settings.printerName) {
    state.settings.printerName = printer.advertisedName;
    state.settings.printerNick = '';
    $('printerNick').value = '';
  }
  // Model adı Bluetooth adından tanınıyorsa "otomatik" seçimde o model kullanılır.
  state.settings.detected = detectModel(printer.advertisedName);
  if (switchModel()) {
    syncSettingsInputs();
    syncModelUI();
    refreshAll();
  } else {
    syncModelUI();
  }
  store();
}

async function connect(all = false) {
  busy = true;
  updateConnection();
  setStatus(!all && state.settings.printerName ? 'Listeden kayıtlı yazıcıyı seçin…' : 'Listeden yazıcıyı seçin…');
  try {
    await openPrinter(all);
    const found = state.settings.model === 'auto' && state.settings.detected;
    setStatus(`${state.settings.printerNick.trim() || 'Yazıcı'} bağlandı${found ? `: ${modelTitle(activeModel())}` : ''}`, 'ok');
    $('connectHelp').open = false;
  } catch (err) {
    reportError(err);
  } finally {
    busy = false;
    updateConnection();
  }
}

// Bir işi yazıcıya gönderir: gerekirse önce bağlanır, ilerlemeyi gösterir.
// makeJob: gönderilecek satır verisini ({ data, bytesPerLine, lines }) yazıcının
// beklediği biçimde (döndürülmüş, kafa ya da etiket genişliğinde) hazırlar.
// makeJob(i): i. etiketin işi. total > 1 ise etiketler sırayla, her biri ayrı iş olarak
// gönderilir (sıra numarası); Durdur'a basılırsa o anki etiket bitince durulur.
// Dönen değer: gönderilen etiket sayısı (hata olursa false).
let stopRequested = false;
async function sendToPrinter(makeJob, copies, doneText, total = 1) {
  busy = true;
  stopRequested = false;
  updateConnection();
  try {
    if (!printer.connected) {
      setStatus(state.settings.printerName ? 'Listeden kayıtlı yazıcıyı seçin…' : 'Listeden yazıcıyı seçin…');
      await openPrinter();
    }
    const s = state.settings;
    const model = activeModel();
    $('progress').hidden = false;
    $('btnStopPrint').hidden = total < 2;
    let sent = 0;
    for (let i = 0; i < total; i++) {
      if (stopRequested) break;
      const job = await makeJob(i);
      if (i === 0) log(`${modelTitle(model)}: ${job.bytesPerLine * 8} nokta × ${job.lines} satır`);
      await runJob(model, printer, job, {
        copies, density: s.density, speed: s.speed, media: state.doc.media,
        transport: { chunk: s.chunk, delay: s.delay, withResponse: s.withResponse },
        log,
        onProgress: (p) => {
          $('progressBar').style.width = `${((i + p) / total) * 100}%`;
          $('status').textContent = total > 1
            ? `Gönderiliyor: etiket ${i + 1}/${total}`
            : copies > 1
              ? `Gönderiliyor: ${Math.min(copies, Math.floor(p * copies) + 1)}/${copies}`
              : `Gönderiliyor: %${Math.round(p * 100)}`;
          $('status').dataset.kind = '';
        },
      });
      sent = i + 1;
    }
    setStatus(typeof doneText === 'function' ? doneText(sent) : doneText, 'ok');
    log('gönderim tamam');
    return sent;
  } catch (err) {
    reportError(err);
    return false;
  } finally {
    busy = false;
    $('btnStopPrint').hidden = true;
    $('progress').hidden = true;
    $('progressBar').style.width = '0';
    updateConnection();
  }
}

async function print() {
  draw();
  if (!countBlack(rendered.mono)) {
    setStatus('Etiket boş. Yazdırmadan önce bir öge ekleyin.', 'error');
    return;
  }
  const copies = Math.max(1, Math.min(50, Math.round(state.settings.copies) || 1));
  const plan = printPlan();
  const scratchCanvas = document.createElement('canvas');
  const cellMono = (n) => (n == null ? null : renderLabel(scratchCanvas, { ...state.doc, no: n }).mono);
  const sent = await sendToPrinter(async (i) => {
    // Yazı tipi dosyası henüz inmediyse bekle; yoksa yedek yazı tipiyle basılır.
    if (i === 0) await ensureFonts(state.doc);
    draw();
    const g = printGeometry();
    let img = { mono: rendered.mono, width: rendered.width, height: rendered.height };
    const page = plan.pages[i]; // bu etiketin numaraları (numara yoksa null)
    const cuts = cutsOf(state.doc);
    if (cuts?.repeat) {
      // Her parçaya aynı tasarım: parçalar yan yana / alt alta dizilir, aralarına kesim çizgisi
      // çizilir; sıra numarası varsa her parça sıradaki numarayı alır.
      img = page
        ? tileMonos(page.map(cellMono), img.width, img.height, cuts.cols, cuts.rows)
        : tileMono(img.mono, img.width, img.height, cuts.cols, cuts.rows);
      drawCutsMono(img.mono, img.width, img.height, cuts.cols, cuts.rows, cuts.style);
    } else if (page) {
      img.mono = cellMono(page[0]);
    }
    // Dik tasarım, rulodaki etikete oturması için saat yönünde çevrilir.
    if (state.doc.turned) img = rotateCW(img.mono, img.width, img.height);
    return prepareJob(g.model, img.mono, img.width, img.height, state.settings, g.left);
  }, copies, (n) => {
    if (!plan.serial) return copies > 1 ? `${copies} etiket yazıcıya gönderildi` : 'Etiket yazıcıya gönderildi';
    const nums = plan.pages.slice(0, n).flat().filter((v) => v != null);
    return `${n} etiket yazıcıya gönderildi (No ${plan.fmt(nums[0])}–${plan.fmt(nums.at(-1))}).`;
  }, plan.pages.length);
  // Sıra numarası kaldığı yerden devam eder: sonraki baskı basılmayan ilk numaradan başlar.
  if (plan.serial && sent) {
    const printed = plan.pages.slice(0, sent).flat().filter((v) => v != null);
    const s = serialOf(state.doc);
    keepSerialAnchors(() => { state.doc.serial = { ...s, start: printed.at(-1) + s.step }; });
    commit();
    refreshAll();
    $('status').textContent += ` Sonraki baskı ${plan.fmt(state.doc.serial.start)} numarasından başlar.`;
  }
}

// Yazdırılacak etiketler: sıra numarası varsa her etiketin numaraları, yoksa tek etiket.
function printPlan() {
  if (!hasSerial(state.doc)) return { serial: null, pages: [null], fmt: String };
  const serial = serialOf(state.doc);
  const cuts = cutsOf(state.doc);
  const per = cuts?.repeat ? cuts.cols * cuts.rows : 1;
  return { serial, per, pages: seriesPages(serial, per), fmt: (n) => formatNo(n, serial.digits) };
}

$('btnStopPrint').addEventListener('click', () => {
  stopRequested = true;
  $('btnStopPrint').hidden = true;
  $('status').textContent = 'Bu etiket bitince duracak…';
});

// ---------- Yatay hizalama testi ----------

// Yazıcı kafasının tamamına bir cetvel basar: her milimetrede bir çizgi, çift sayılar
// yazılı. Etiketin sol kenarına denk gelen değer, kağıdın kafanın neresinde durduğunu
// gösterir. Kesikli dikey çizgi, uygulamanın o an etiketin ortası saydığı yerdir.
async function calibrationJob() {
  const head = state.settings.headDots;
  const height = Math.max(96, Math.round(physicalSize().h * DPMM));
  const c = document.createElement('canvas');
  c.width = head;
  c.height = height;
  const ctx = c.getContext('2d', { willReadFrequently: true });
  const font = `700 17px ${fontOf('inter').css}`;
  await document.fonts.load(font, '0123456789').catch(() => {});
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, head, height);
  ctx.fillStyle = '#000';
  ctx.font = font;
  ctx.textBaseline = 'top';
  const top = 8;
  ctx.textAlign = 'center';
  for (let mm = 0; mm * DPMM < head; mm++) {
    const x = mm * DPMM;
    if (mm % 2) {
      ctx.fillRect(x, top, 2, 8); // tek sayılar: kısa çizgi
      continue;
    }
    // Çift sayılar çizginin altında, yan yana sığsın diye iki sıra hâlinde yazılır;
    // alt sıradaki sayının çizgisi sayıya kadar iner.
    const low = (mm / 2) % 2 === 1;
    ctx.fillRect(x, top, 2, low ? 36 : 15);
    const half = ctx.measureText(String(mm)).width / 2;
    ctx.fillText(String(mm), Math.max(half, Math.min(head - half, x + 1)), top + (low ? 38 : 17));
  }
  ctx.textAlign = 'left';
  const g = printGeometry();
  const mid = g.left + g.labelDots / 2;
  if (height > 150 && mid > 4 && mid < head - 4) {
    for (let y = top + 66; y < height - 8; y += 12) ctx.fillRect(Math.round(mid) - 1, y, 3, 7);
    ctx.fillText('orta', Math.round(mid) + 8, Math.min(height - 28, top + 72));
  }
  const image = ctx.getImageData(0, 0, head, height);
  const mono = threshold(toGray(image.data, head, height), 150);
  return prepareJob(activeModel(), mono, head, height, state.settings, 0);
}

// ---------- Kalibrasyon penceresi ----------

const mmText = (v) => String(Math.round(v * 10) / 10).replace('.', ',');

// Pencereyi o anki ayara göre günceller: rulo konumu, kaydırma ve küçük şema.
function syncCalib() {
  const s = state.settings;
  const g = printGeometry();
  const headMm = g.headDots / DPMM;
  const left = g.left / DPMM;
  const w = physicalSize().w;
  for (const btn of $('calibAlign').children) btn.setAttribute('aria-pressed', String(btn.dataset.align === s.align));
  $('calibValue').textContent = s.offsetMm === 0 ? '0 mm' : `${mmText(Math.abs(s.offsetMm))} mm ${s.offsetMm > 0 ? 'sağa' : 'sola'}`;
  $('calibRead').textContent = `Bu ayarla ${w} mm'lik etiketin sol kenarı test cetvelinde ${mmText(left)}, `
    + `ortası ${mmText(left + w / 2)} değerine denk gelir.`;
  if (document.activeElement !== $('calibLeft')) $('calibLeft').value = left;

  // Şema: üstte yazıcı kafasının cetveli, altında etiketin kafaya göre durduğu yer.
  const ticks = [];
  for (let mm = 0; mm <= headMm; mm += 2) {
    const major = mm % 10 === 0;
    ticks.push(`<path d="M${mm} 5v${major ? 2.6 : 1.4}"/>`);
    if (major) ticks.push(`<text x="${mm}" y="3.6">${mm}</text>`);
  }
  $('calibView').innerHTML = `<svg viewBox="-3 0 ${headMm + 6} 21" role="img">
    <g fill="none" stroke="var(--ink)" stroke-width="0.25" font-size="2.6" text-anchor="middle">
      <g fill="var(--muted)" stroke="none">${ticks.filter((t) => t.startsWith('<text')).join('')}</g>
      ${ticks.filter((t) => t.startsWith('<path')).join('')}
      <path d="M0 5h${headMm}"/>
    </g>
    <rect x="${left}" y="9" width="${w}" height="10.5" rx="1" fill="var(--paper)" stroke="var(--led)" stroke-width="0.4"/>
    <path d="M${left + w / 2} 8v12.5" stroke="var(--guide)" stroke-width="0.4" stroke-dasharray="1 0.8"/>
    <text x="${left + w / 2 + 1.2}" y="15.6" font-size="2.6" fill="var(--muted)">etiket ${w} mm</text>
  </svg>`;
}

function calibChanged() {
  updateDeadZones(); // şemayı ve taralı kenarları günceller
  store();
  $('calibStatus').hidden = true;
}

for (const btn of $('calibAlign').children) {
  btn.addEventListener('click', () => {
    state.settings.align = btn.dataset.align;
    calibChanged();
  });
}

function nudgeCalib(step) {
  const s = state.settings;
  s.offsetMm = Math.max(-20, Math.min(20, snap(s.offsetMm + step)));
  calibChanged();
}
$('calibNudgeLeft').addEventListener('click', () => nudgeCalib(-0.5));
$('calibNudgeRight').addEventListener('click', () => nudgeCalib(0.5));

$('btnCalibrate').addEventListener('click', () => {
  syncCalib();
  $('calibStatus').hidden = true;
  $('calibDialog').showModal();
});
$('calibClose').addEventListener('click', () => $('calibDialog').close());
$('calibDialog').addEventListener('click', (e) => { if (e.target === e.currentTarget) e.currentTarget.close(); });

$('btnCalibPrint').addEventListener('click', async () => {
  const note = $('calibStatus');
  note.hidden = false;
  note.textContent = 'Test etiketi gönderiliyor…';
  const ok = await sendToPrinter(calibrationJob, 1, 'Test etiketi yazıcıya gönderildi');
  // Durum satırı pencerenin arkasında kalır; sonucu burada da göster.
  note.textContent = ok
    ? 'Test etiketi gönderildi. Kesikli "orta" çizgisi etiketin ortasında değilse baskıyı kaydırıp yeniden yazdırın.'
    : `Yazdırılamadı: ${$('status').textContent}`;
});

// Cetvelden okunan sol kenar değerine göre kaydırmayı tek seferde ayarlar.
$('btnCalibApply').addEventListener('click', () => {
  const left = parseFloat($('calibLeft').value);
  if (Number.isNaN(left)) return;
  const s = state.settings;
  const g = printGeometry();
  s.offsetMm = Math.max(-20, Math.min(20, snap(left - leftMargin(g.labelDots, g.headDots, s.align, 0) / DPMM)));
  calibChanged();
  $('calibStatus').hidden = false;
  $('calibStatus').textContent = 'Ayarlandı. Testi yeniden yazdırıp "orta" çizgisinin etiketin ortasından geçtiğine bakın.';
});

confirmable($('calibReset'), () => {
  const base = modelCalib(activeModel());
  Object.assign(state.settings, { align: base.align, offsetMm: base.offsetMm });
  calibChanged();
});

$('printerNick').addEventListener('input', () => {
  state.settings.printerNick = $('printerNick').value;
  updateConnection();
  store();
});
$('btnOtherPrinter').addEventListener('click', () => connect(true));

printer.addEventListener('log', (e) => log(e.detail));
printer.addEventListener('state', () => {
  if (!printer.connected && !busy) setStatus('Yazıcı bağlantısı kesildi');
  updateConnection();
});

// Üstteki düğme: bağlı değilken bağlanır, bağlıyken baskı ayarlarını açar.
$('btnConnect').addEventListener('click', () => (printer.connected ? showPrinterSettings() : connect()));
$('btnConnect2').addEventListener('click', () => (printer.connected ? printer.disconnect() : connect()));
$('btnUndo').addEventListener('click', undo);
$('btnRedo').addEventListener('click', redo);
$('btnCopy').addEventListener('click', copySelected);
$('btnPaste').addEventListener('click', pasteElement);
$('btnMulti').addEventListener('click', () => {
  multiMode = !multiMode;
  $('btnMulti').setAttribute('aria-pressed', String(multiMode));
  setStatus(multiMode ? 'Çoklu seçim açık: seçmek istediğiniz ögelere tek tek dokunun' : '', '', 5000);
});
$('btnTurn').addEventListener('click', turnLabel);
$('btnRulers').addEventListener('click', () => {
  state.settings.rulers = !state.settings.rulers;
  layoutStage();
  scheduleDraw();
  persist();
});

// ---------- Başlangıç ----------

if (!Printer.supported) {
  showNotice(window.isSecureContext
    ? 'Bu tarayıcı Bluetooth ile yazdıramıyor. Tasarım yapabilirsiniz; yazdırmak için Android ya da bilgisayarda Chrome kullanın.'
    : 'Bluetooth yalnızca güvenli adreslerde çalışır. Sayfayı https ya da http://localhost üzerinden açın.');
}

initSettings();
syncDesigns();
syncEditButtons();
setTab('edit');
new ResizeObserver(() => { layoutStage(); positionSelection(); scheduleDraw(); }).observe($('stage'));
wide.addEventListener('change', () => setTab(activeTab));
refreshAll();
updateConnection();
// Yazı tipleri sonradan yüklenirse önizleme güncel kalsın.
document.fonts?.ready.then(scheduleDraw);

// Kurulabilir uygulama: dosyaları önbelleğe alıp çevrimdışı da açılmasını sağlar.
// Android uygulamasında dosyalar zaten telefonda; önbelleğe gerek yok.
if (!NATIVE && 'serviceWorker' in navigator && location.protocol.startsWith('http')) {
  navigator.serviceWorker.register('sw.js').then(() => {
    setTimeout(warmIconLibrary, 3000);
  }).catch(() => {});
}
