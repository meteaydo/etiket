// Arayüz: etiket tasarımı, önizleme, yazıcı bağlantısı ve yazdırma.

import { Printer } from './printer.js';
import { buildJob } from './protocol.js';
import { packRows, leftMargin, countBlack } from './raster.js';
import { renderLabel, renderPreview, ensureFonts, paintIcon, DPMM, FONT_LIST, fontOf } from './render.js';

const STORE_KEY = 'etiket-yazici.v1';
const PRESETS = [[40, 30], [50, 30], [50, 80], [30, 20], [40, 20], [50, 50]];
const TYPE_NAMES = { text: 'Metin', qr: 'QR kod', barcode: 'Barkod', image: 'Görsel', icon: 'Simge' };
const TYPE_ICONS = { text: 'i-text', qr: 'i-qr', barcode: 'i-barcode', image: 'i-image', icon: 'i-shapes' };
const FRAME_NAMES = { none: 'Yok', ban: 'Yasak', tri: 'Uyarı', disc: 'Zorunlu', dia: 'Karo' };
const TAB_TITLES = { items: 'Ögeler', edit: 'Düzenle', label: 'Etiket', print: 'Baskı' };
const MEDIA_NAMES = { gap: 'Aralıklı', continuous: 'Sürekli rulo', mark: 'Siyah işaretli' };

const $ = (id) => document.getElementById(id);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const snap = (mm, step = 0.5) => Math.round(mm / step) * step;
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
        { id: newId(), type: 'text', x: 3, y: 5, w: 34, size: 7, bold: true, align: 'center', font: 'inter', text: 'Merhaba' },
        { id: newId(), type: 'text', x: 3, y: 16, w: 34, size: 3, bold: false, align: 'center', font: 'inter', text: 'Bu yazıya dokunup düzenleyin' },
      ],
    },
    settings: {
      density: 10, speed: 3, copies: 1,
      headDots: 384, align: 'center', offsetMm: 0,
      chunk: 128, delay: 20, withResponse: false,
      smooth: true, // yalnızca ekrandaki önizlemeyi etkiler
      rulers: false, // milimetre cetvelleri
    },
  };
}

function load() {
  const base = defaults();
  try {
    const saved = JSON.parse(localStorage.getItem(STORE_KEY));
    if (saved?.doc?.elements) {
      return { doc: { ...base.doc, ...saved.doc }, settings: { ...base.settings, ...saved.settings } };
    }
  } catch { /* kayıt yoksa ya da bozuksa varsayılanla başla */ }
  return base;
}

const state = load();
const history = [JSON.stringify(state.doc)];
let selectedId = null;
let rendered = null;
let busy = false;
let activeTab = 'items';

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
  $('btnCopy').disabled = !selectedId;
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
  state.doc = JSON.parse(json);
  if (!state.doc.elements.some((e) => e.id === selectedId)) selectedId = null;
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

let clipboard = null; // kopyalanan ögenin JSON'u (yalnızca bu oturumda)
let pasteCount = 0;

function copySelected() {
  const el = selected();
  if (!el) return;
  clipboard = JSON.stringify(el);
  pasteCount = 0;
  syncEditButtons();
}

// Kopyayı her seferinde biraz daha kaydırarak ekler; üst üste binip gözden kaçmasın.
function pasteElement() {
  if (!clipboard) return;
  const el = JSON.parse(clipboard);
  pasteCount += 1;
  const { width, height } = state.doc;
  el.id = newId();
  // Kopya etiketin dışına taşmasın: genişliği ya da boyu bilinen ögeler kenarda durur.
  const maxX = Math.max(0, width - (el.w || el.size || 3));
  const maxY = Math.max(0, height - (el.h || el.size || 3));
  el.x = snap(Math.max(0, Math.min(el.x + 2 * pasteCount, Math.max(el.x, maxX))));
  el.y = snap(Math.max(0, Math.min(el.y + 2 * pasteCount, Math.max(el.y, maxY))));
  state.doc.elements.push(el);
  selectedId = el.id;
  draw();
  renderLayers();
  renderProps();
  persist();
}

const selected =() => state.doc.elements.find((e) => e.id === selectedId) || null;

// ---------- Sekmeler ve alt panel ----------

function updateSheetTitle() {
  const el = selected();
  $('sheetTitle').textContent = activeTab === 'edit' && el ? TYPE_NAMES[el.type] : TAB_TITLES[activeTab];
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
  if (state.settings.smooth) {
    renderPreview($('preview'), state.doc, overlay.clientWidth, window.devicePixelRatio || 1);
  }
  positionSelection();
  updateDeadZones();
}

function changed() {
  scheduleDraw();
  renderLayers();
  persist();
}

function refreshAll() {
  layoutStage();
  draw();
  renderLayers();
  renderProps();
}

// Etiketi sahneye sığacak en büyük ölçekte yerleştirir. Cetvel açıksa üstte ve
// solda ona yer bırakılır; kapalıyken alanın tamamı etikete kalır.
function layoutStage() {
  const stage = $('stage');
  const liner = $('liner');
  const { width, height, media } = state.doc;
  const rulers = !!state.settings.rulers;
  const margin = 12;
  const padTop = margin + (rulers ? 20 : 0);
  const padLeft = margin + (rulers ? 24 : 0);
  const foot = stage.querySelector('.stage-foot').offsetHeight;
  const availW = stage.clientWidth - padLeft - margin;
  const availH = stage.clientHeight - foot - padTop - margin;
  const fit = Math.max(2, Math.min(14, availW / width, availH / height));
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
  liner.classList.toggle('continuous', media === 'continuous');
  liner.classList.toggle('rulers', rulers);
  liner.style.setProperty('--mm', `${mm}px`);
  liner.style.setProperty('--label-w', `${width * mm}px`);
  liner.style.setProperty('--label-h', `${height * mm}px`);
  liner.style.setProperty('--radius', media === 'continuous' ? '0px' : `${1.5 * mm}px`);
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

function printGeometry() {
  const { headDots, align, offsetMm } = state.settings;
  const labelDots = Math.round(state.doc.width * DPMM);
  const left = leftMargin(labelDots, headDots, align, Math.round(offsetMm * DPMM));
  return {
    headDots,
    labelDots,
    left,
    cutLeft: Math.max(0, Math.min(labelDots, -left)),
    cutRight: Math.max(0, Math.min(labelDots, left + labelDots - headDots)),
  };
}

function updateDeadZones() {
  const g = printGeometry();
  const set = (el, cut) => {
    el.hidden = cut <= 0;
    el.style.width = `${(cut / g.labelDots) * 100}%`;
  };
  set($('deadLeft'), g.cutLeft);
  set($('deadRight'), g.cutRight);

  const { width, height } = state.doc;
  $('stageInfo').textContent = `${width} × ${height} mm`;
  $('stageNote').textContent = g.cutLeft + g.cutRight > 0
    ? `Yazıcı kafası ${(g.headDots / DPMM).toFixed(0)} mm: taralı kenar basılmaz`
    : '';
}

// ---------- Seçim ve sürükleme ----------

function positionSelection() {
  const box = rendered?.boxes.get(selectedId);
  $('btnCopy').disabled = !box;
  if (!box) {
    sel.hidden = true;
    return;
  }
  const k = overlay.clientWidth / rendered.width;
  sel.hidden = false;
  sel.style.left = `${box.x * k - 4}px`;
  sel.style.top = `${box.y * k - 4}px`;
  sel.style.width = `${box.w * k + 8}px`;
  sel.style.height = `${box.h * k + 8}px`;
  placeDeleteButton();
}

// Silme rozeti seçim kutusunun sol üst köşesinin hemen dışında durur; kutu kenara
// yakınsa görünür alanın içinde kalacak kadar içeri kayar.
function placeDeleteButton() {
  const HALF = 20; // düğmenin yarısı
  const area = liner.getBoundingClientRect();
  const r = sel.getBoundingClientRect();
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
  const cx = clamp(r.left - 10, area.left + HALF - 4, area.right - HALF + 4);
  const cy = clamp(r.top - 10, area.top + HALF - 4, area.bottom - HALF + 4);
  sel.style.setProperty('--dx', `${cx - HALF - r.left - 2}px`); // 2: kutu kenarlığı
  sel.style.setProperty('--dy', `${cy - HALF - r.top - 2}px`);
}

function select(id) {
  if (selectedId === id) return;
  selectedId = id;
  positionSelection();
  renderLayers();
  renderProps();
}

function pointerDots(e) {
  const r = overlay.getBoundingClientRect();
  return {
    x: ((e.clientX - r.left) / r.width) * rendered.width,
    y: ((e.clientY - r.top) / r.height) * rendered.height,
    k: r.width / rendered.width,
  };
}

function hitTest(pt, touch) {
  // Parmak fareden kaba olduğu için dokunmada pay daha geniş.
  const pad = (touch ? 12 : 5) / pt.k;
  for (let i = state.doc.elements.length - 1; i >= 0; i--) {
    const el = state.doc.elements[i];
    const b = rendered.boxes.get(el.id);
    if (b && pt.x >= b.x - pad && pt.x <= b.x + b.w + pad && pt.y >= b.y - pad && pt.y <= b.y + b.h + pad) {
      return el;
    }
  }
  return null;
}

let drag = null;

// Silme rozetine basmak sürükleme, seçim bırakma ya da kaydırma başlatmasın.
$('btnDelete').addEventListener('pointerdown', (e) => e.stopPropagation());
$('btnDelete').addEventListener('click', () => { if (selectedId) removeElement(selectedId); });

overlay.addEventListener('pointerdown', (e) => {
  if (!rendered || e.button > 0) return;
  const pt = pointerDots(e);
  if (e.target === handle && selected()) {
    drag = { mode: 'resize', el: selected(), start: pt, orig: { ...selected() } };
  } else {
    // Seçili öge üst üste binen başka bir ögenin altında kalsa bile onu taşımaya devam et.
    const current = selected();
    const box = current && rendered.boxes.get(current.id);
    const pad = (e.pointerType === 'touch' ? 12 : 5) / pt.k;
    const onCurrent = box && pt.x >= box.x - pad && pt.x <= box.x + box.w + pad
      && pt.y >= box.y - pad && pt.y <= box.y + box.h + pad;
    const el = onCurrent ? current : hitTest(pt, e.pointerType === 'touch');
    // Yakınlaştırılmışken boş yere basmak kaydırma başlatır; seçim ancak parmak
    // kaymadan kalkarsa (dokunma) bırakılır.
    if (el || view.zoom <= 1) select(el ? el.id : null);
    if (!el) return;
    drag = { mode: 'move', el, start: pt, orig: { x: el.x, y: el.y } };
  }
  overlay.setPointerCapture(e.pointerId);
  if (e.pointerType === 'mouse') overlay.focus({ preventScroll: true });
  e.preventDefault();
});

overlay.addEventListener('pointermove', (e) => {
  if (!drag || pinch) return;
  const pt = pointerDots(e);
  const dx = (pt.x - drag.start.x) / DPMM;
  const dy = (pt.y - drag.start.y) / DPMM;
  const { el, orig } = drag;
  if (drag.mode === 'move') {
    // Öge etiketin dışına tamamen kaçmasın: en az 1 mm'si içeride kalır.
    const box = rendered.boxes.get(el.id) || { w: 8, h: 8 };
    el.x = Math.min(state.doc.width - 1, Math.max(1 - box.w / DPMM, snap(orig.x + dx)));
    el.y = Math.min(state.doc.height - 1, Math.max(1 - box.h / DPMM, snap(orig.y + dy)));
  } else if (el.type === 'text') {
    el.w = Math.max(4, snap(orig.w + dx));
  } else if (el.type === 'qr' || el.type === 'icon') {
    el.size = Math.max(el.type === 'icon' ? 3 : 5, snap(orig.size + Math.max(dx, dy)));
  } else if (el.type === 'barcode') {
    el.h = Math.max(3, snap(orig.h + dy));
  } else if (el.type === 'image') {
    el.w = Math.max(3, snap(orig.w + dx));
    el.h = Math.round(el.w * (orig.h / orig.w) * 8) / 8;
  }
  syncPropInputs();
  scheduleDraw();
});

const endDrag = () => {
  if (!drag) return;
  drag = null;
  persist();
  // Parmak kalkınca seçili ögenin ayarlarını göster (sürükleme sırasında ekran oynamasın).
  // Kullanıcı paneli kapattıysa kapalı kalır; büyük önizlemede rahatça sürükleyebilsin.
  if (selected()) setTab('edit', { keepCollapsed: true });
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
  Object.assign(drag.el, drag.orig);
  drag = null;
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
  const [a, b] = [...fingers.values()];
  pinch = { dist: distance(a, b), zoom: view.zoom, panX: view.panX, panY: view.panY, point: midpoint(a, b) };
  scheduleDraw();
}, true);

// Yakınlaştırılmışken boş yere basıp sürüklemek etiketi kaydırır.
liner.addEventListener('pointerdown', (e) => {
  if (drag || pinch || view.zoom <= 1 || e.button > 0) return;
  panDrag = { id: e.pointerId, x: e.clientX, y: e.clientY, panX: view.panX, panY: view.panY, moved: false };
});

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
  if (panDrag && e.pointerId === panDrag.id) {
    if (!panDrag.moved && e.type === 'pointerup') select(null);
    panDrag = null;
  }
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
  const el = selected();
  if (!el) return;
  const step = e.shiftKey ? 2 : 0.5;
  const moves = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] };
  if (moves[e.key]) {
    el.x = snap(el.x + moves[e.key][0]);
    el.y = snap(el.y + moves[e.key][1]);
    syncPropInputs();
    changed();
    e.preventDefault();
  } else if (e.key === 'Delete' || e.key === 'Backspace') {
    removeElement(el.id);
    e.preventDefault();
  } else if (e.key === 'Escape') {
    select(null);
  }
});

document.addEventListener('keydown', (e) => {
  if (!(e.metaKey || e.ctrlKey)) return;
  if (/^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement?.tagName)) return;
  const key = e.key.toLowerCase();
  if (key === 'z' || key === 'y') {
    if (key === 'y' || e.shiftKey) redo(); else undo();
  } else if (key === 'c' && selectedId && !String(window.getSelection()).length) {
    copySelected();
  } else if (key === 'v' && clipboard) {
    pasteElement();
  } else {
    return;
  }
  e.preventDefault();
});

// ---------- Öge ekleme, silme ----------

function addElement(el) {
  el.id = newId();
  state.doc.elements.push(el);
  selectedId = el.id;
  draw();
  renderLayers();
  renderProps();
  setTab('edit');
  persist();
}

function removeElement(id) {
  state.doc.elements = state.doc.elements.filter((e) => e.id !== id);
  if (selectedId === id) {
    selectedId = null;
    if (activeTab === 'edit') setTab('items');
  }
  draw();
  renderLayers();
  renderProps();
  persist();
}

function addByType(type) {
  const { width, height } = state.doc;
  const n = state.doc.elements.length;
  const y = Math.min(height - 6, 3 + (n % 4) * 4);
  if (type === 'text') {
    addElement({ type, x: 3, y, w: Math.max(8, width - 6), size: 4, bold: false, align: 'left', font: 'inter', text: 'Yeni metin' });
  } else if (type === 'qr') {
    const size = Math.min(20, height - 6, width - 6);
    addElement({ type, x: snap((width - size) / 2), y: snap((height - size) / 2), size, text: 'https://example.com' });
  } else if (type === 'barcode') {
    addElement({ type, x: 3, y, h: Math.min(10, height - 8), module: 2, format: 'CODE128', showText: true, text: '12345678' });
  } else if (type === 'image') {
    $('fileImage').click();
  } else if (type === 'icon') {
    openIconPicker();
  }
}

document.querySelectorAll('[data-add]').forEach((btn) => {
  btn.addEventListener('click', () => addByType(btn.dataset.add));
});

$('fileImage').addEventListener('change', async (e) => {
  const file = e.target.files[0];
  e.target.value = '';
  if (!file) return;
  try {
    const bitmap = await createImageBitmap(file);
    // Büyük fotoğrafları küçült: etiket zaten en fazla birkaç yüz nokta genişliğinde.
    const scale = Math.min(1, 800 / Math.max(bitmap.width, bitmap.height));
    const c = document.createElement('canvas');
    c.width = Math.max(1, Math.round(bitmap.width * scale));
    c.height = Math.max(1, Math.round(bitmap.height * scale));
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, c.width, c.height);
    ctx.drawImage(bitmap, 0, 0, c.width, c.height);
    const { width, height } = state.doc;
    const ratio = c.height / c.width;
    let w = Math.min(width - 4, 30);
    if (w * ratio > height - 4) w = (height - 4) / ratio;
    w = Math.max(3, snap(w));
    addElement({
      type: 'image', x: snap((width - w) / 2), y: snap((height - w * ratio) / 2),
      w, h: Math.round(w * ratio * 8) / 8, mode: 'dither', level: 128, src: c.toDataURL('image/png'),
    });
  } catch {
    setStatus('Bu dosya görsel olarak açılamadı. PNG ya da JPEG deneyin.', 'error');
  }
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
    for (const e of data.icons) e.s = fold(`${e.l} ${e.n}`); // arama metni
    iconLib.cats.set(id, data.icons);
  }
  return iconLib.cats.get(id);
}

function iconCell(entry) {
  const px = 44 * Math.min(3, window.devicePixelRatio || 1);
  const c = h('canvas', { width: px, height: px });
  paintIcon(c.getContext('2d'), entry, 0, 0, px, entry.f || 'none');
  return h('button', { type: 'button', title: entry.l, onclick: () => pickIcon(entry) }, c, h('span', {}, entry.l));
}

function showIcons(entries, info) {
  $('iconInfo').textContent = info;
  $('iconGrid').replaceChildren(...entries.map(iconCell));
  $('iconGrid').scrollTop = 0;
}

async function showIconCategory(id) {
  iconLib.current = id;
  const token = ++iconLib.token;
  document.querySelectorAll('#iconCats button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.cat === id)));
  $('iconInfo').textContent = 'Yükleniyor…';
  try {
    const entries = await loadIconCategory(id);
    if (token === iconLib.token) showIcons(entries, `${entries.length} simge`);
  } catch {
    if (token === iconLib.token) showIcons([], 'Simgeler yüklenemedi. İnternet bağlantınızı kontrol edip yeniden deneyin.');
  }
}

async function searchIcons(query) {
  const q = fold(query.trim());
  if (q.length < 2) return showIconCategory(iconLib.current || iconLib.index[0].id);
  const token = ++iconLib.token;
  document.querySelectorAll('#iconCats button').forEach((b) => b.setAttribute('aria-pressed', 'false'));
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
    showIcons(hits.slice(0, 240), hits.length
      ? `"${query.trim()}" için ${hits.length} simge${hits.length > 240 ? ' (ilk 240 gösteriliyor)' : ''}`
      : `"${query.trim()}" için simge bulunamadı. Başka bir sözcük deneyin ya da kategorilere göz atın.`);
  } catch {
    if (token === iconLib.token) showIcons([], 'Arama yapılamadı. İnternet bağlantınızı kontrol edin.');
  }
}

// target verilirse o simge ögesi değiştirilir; verilmezse etikete yeni simge eklenir.
async function openIconPicker(target = null) {
  iconLib.target = target;
  $('iconTitle').textContent = target ? 'Simgeyi değiştir' : 'Simge ekle';
  $('iconSearch').value = '';
  $('iconDialog').showModal();
  try {
    const index = await loadIconIndex();
    if (!$('iconCats').childElementCount) {
      $('iconCats').replaceChildren(...index.map((c) =>
        h('button', { type: 'button', 'data-cat': c.id, onclick: () => { $('iconSearch').value = ''; showIconCategory(c.id); } }, c.name)));
    }
    showIconCategory(iconLib.current || index[0].id);
  } catch {
    showIcons([], 'Simge kütüphanesi yüklenemedi. İnternet bağlantınızı kontrol edin.');
  }
}

function pickIcon(entry) {
  const data = { key: entry.k, label: entry.l, v: entry.v, d: entry.d };
  const target = iconLib.target;
  $('iconDialog').close();
  if (target) {
    Object.assign(target, data);
    if (entry.f) target.frame = entry.f;
    renderProps();
    changed();
    return;
  }
  const { width, height } = state.doc;
  const size = Math.max(3, Math.min(14, width - 4, height - 4));
  addElement({ type: 'icon', x: snap((width - size) / 2), y: snap((height - size) / 2), size, frame: entry.f || 'none', ...data });
}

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

// ---------- Öge listesi ----------

function summary(el) {
  if (el.type === 'image') return `${el.w} × ${el.h} mm`;
  if (el.type === 'icon') return el.label || 'Simge';
  return (el.text || '(boş)').replace(/\s+/g, ' ');
}

function renderLayers() {
  const items = state.doc.elements.map((el) =>
    h('li', {},
      h('button', {
        type: 'button', class: 'pick', 'aria-pressed': String(el.id === selectedId),
        onclick: () => { select(el.id); setTab('edit'); },
      }, icon(TYPE_ICONS[el.type]), h('span', {}, TYPE_NAMES[el.type], h('small', {}, summary(el)))),
      h('button', {
        type: 'button', class: 'del', 'aria-label': `${TYPE_NAMES[el.type]} ögesini sil`,
        onclick: () => removeElement(el.id),
      }, icon('i-close')),
    ));
  $('layers').replaceChildren(...items);
  $('layersEmpty').hidden = items.length > 0;
}

// ---------- Seçili öge paneli ----------

let propInputs = {};

function syncPropInputs() {
  const el = selected();
  if (!el) return;
  for (const [key, input] of Object.entries(propInputs)) {
    if (document.activeElement !== input && key in el) input.value = el[key];
  }
}

function numField(el, key, label, { min = 0, max = 500, step = 0.5 } = {}) {
  const input = h('input', {
    type: 'number', min, max, step, value: el[key], inputMode: 'decimal', 'aria-label': label,
    oninput: () => {
      const v = parseFloat(input.value);
      if (Number.isNaN(v)) return;
      el[key] = Math.min(max, Math.max(min, v));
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
        el.font = f.id;
        rows.forEach((li) => li.firstChild.setAttribute('aria-pressed', String(li.firstChild.dataset.font === f.id)));
        changed();
        renderProps();
      },
    },
    h('span', { class: 'sample', style: `font-family:${f.css};font-weight:${el.bold ? 700 : 400}` }, sample),
    h('small', {}, f.name))));
  $('fontList').replaceChildren(...rows);
  dialog.showModal();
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

function centerElement(el, axis) {
  const box = rendered.boxes.get(el.id);
  if (!box) return;
  if (axis === 'x') el.x = Math.round(((state.doc.width - box.w / DPMM) / 2) * 8) / 8;
  else el.y = Math.round(((state.doc.height - box.h / DPMM) / 2) * 8) / 8;
  syncPropInputs();
  changed();
}

function renderProps() {
  const el = selected();
  const root = $('props');
  propInputs = {};
  updateSheetTitle();
  if (!el) {
    root.replaceChildren(h('p', { class: 'hint' },
      'Düzenlemek için etiketteki bir ögeye dokunun. Sürükleyerek taşıyın, köşedeki yuvarlak tutamaçla boyutlandırın.'));
    return;
  }
  const rows = [];
  const W = state.doc.width;
  const H = state.doc.height;

  if (el.type === 'text') {
    rows.push(
      textField(el, 'text', 'Metin', true),
      h('div', { class: 'row' },
        numField(el, 'size', 'Yazı boyu (mm)', { min: 1, max: 60 }),
        fontField(el)),
      segField('Hizalama', { left: 'Sola', center: 'Ortaya', right: 'Sağa' }, () => el.align, (v) => { el.align = v; changed(); }),
      checkField(el, 'bold', 'Kalın yaz'),
      numField(el, 'w', 'Kutu genişliği (mm)', { min: 4, max: 300 }),
    );
  } else if (el.type === 'qr') {
    rows.push(
      textField(el, 'text', 'İçerik (bağlantı ya da metin)', true),
      numField(el, 'size', 'Boyut (mm)', { min: 5, max: 100 }),
    );
  } else if (el.type === 'barcode') {
    rows.push(
      textField(el, 'text', 'İçerik', false),
      selectField(el, 'format', 'Tür', { CODE128: 'Code 128', EAN13: 'EAN-13', CODE39: 'Code 39', ITF14: 'ITF-14' }),
      h('div', { class: 'row' },
        numField(el, 'h', 'Yükseklik (mm)', { min: 3, max: 100 }),
        numField(el, 'module', 'Çizgi kalınlığı', { min: 1, max: 4, step: 1 })),
      checkField(el, 'showText', 'Altına rakamları yaz'),
    );
  } else if (el.type === 'icon') {
    rows.push(
      h('button', { type: 'button', class: 'font-btn', onclick: () => openIconPicker(el) },
        h('span', {}, el.label || 'Simge'), icon('i-down')),
      numField(el, 'size', 'Boyut (mm)', { min: 3, max: 100 }),
      segField('İşaret çerçevesi', FRAME_NAMES, () => el.frame || 'none', (v) => { el.frame = v; changed(); }),
      h('p', { class: 'hint' }, 'Çerçeve, simgeyi yasak, uyarı ya da zorunluluk işaretine çevirir.'),
    );
  } else if (el.type === 'image') {
    const ratio = el.h / el.w;
    const wField = numField(el, 'w', 'Genişlik (mm)', { min: 3, max: 300 });
    wField.querySelector('input').addEventListener('input', () => {
      el.h = Math.round(el.w * ratio * 8) / 8;
    });
    rows.push(
      wField,
      segField('Siyah-beyaza çevirme', { dither: 'Noktalı (fotoğraf)', sharp: 'Keskin (logo)' },
        () => el.mode, (v) => { el.mode = v; changed(); }),
      (() => {
        const input = h('input', { type: 'range', min: 40, max: 215, step: 5, value: el.level, oninput: () => { el.level = Number(input.value); changed(); } });
        return h('label', { class: 'field' }, h('span', {}, 'Koyuluk eşiği'), input);
      })(),
    );
  }

  rows.push(
    h('div', { class: 'actions' },
      h('button', { type: 'button', onclick: () => centerElement(el, 'x') }, 'Yatayda ortala'),
      h('button', { type: 'button', onclick: () => centerElement(el, 'y') }, 'Dikeyde ortala'),
      h('button', {
        type: 'button',
        onclick: () => addElement({ ...structuredClone(el), x: el.x + 2, y: el.y + 2 }),
      }, 'Çoğalt'),
      h('button', { type: 'button', class: 'danger', onclick: () => removeElement(el.id) }, 'Sil')),
    h('div', { class: 'row' },
      numField(el, 'x', 'Soldan (mm)', { min: -W, max: W }),
      numField(el, 'y', 'Üstten (mm)', { min: -H, max: H })),
    confirmable(
      h('button', { type: 'button', class: 'reset' }, icon('i-reset'), h('span', {}, 'Biçimi sıfırla')),
      () => resetElementStyle(el)),
  );
  root.replaceChildren(...rows);
}

// ---------- Etiket ve baskı ayarları ----------

function setDocSize(w, hh) {
  Object.assign(view, { zoom: 1, panX: 0, panY: 0 });
  state.doc.width = w;
  state.doc.height = hh;
  syncDocInputs();
  refreshAll();
  persist();
}

function syncDocInputs() {
  const { width, height, media } = state.doc;
  $('docWidth').value = width;
  $('docHeight').value = height;
  document.querySelectorAll('#presets button').forEach((btn) => {
    btn.setAttribute('aria-pressed', String(btn.dataset.size === `${width}x${height}`));
  });
  document.querySelectorAll('#mediaSeg button').forEach((btn) => {
    btn.setAttribute('aria-pressed', String(btn.dataset.media === media));
  });
}

function initSettings() {
  // Hazır boyutlar gerçek en-boy oranında küçük etiketler olarak gösterilir.
  $('presets').replaceChildren(...PRESETS.map(([w, hh]) =>
    h('button', { type: 'button', 'data-size': `${w}x${hh}`, onclick: () => setDocSize(w, hh) },
      h('i', { style: `width:${w * 0.72}px;height:${hh * 0.72}px` }),
      `${w} × ${hh}`)));

  $('mediaSeg').replaceChildren(...Object.entries(MEDIA_NAMES).map(([value, text]) =>
    h('button', {
      type: 'button', 'data-media': value,
      onclick: () => { state.doc.media = value; syncDocInputs(); refreshAll(); persist(); },
    }, text)));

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
  bind('align', 'align', String);
  bind('offsetMm', 'offsetMm');
  bind('chunk', 'chunk');
  bind('delay', 'delay');
  bind('withResponse', 'withResponse');
  bind('smooth', 'smooth');
  $('smooth').addEventListener('input', applySmooth);
  syncSettingsInputs();
  applySmooth();
  syncDocInputs();

  confirmable($('resetPrint'), () => resetSettings(['density', 'speed', 'copies'], 'Baskı ayarları varsayılana döndü'));
  confirmable($('resetPrinter'), () => resetSettings(
    ['headDots', 'align', 'offsetMm', 'chunk', 'delay', 'withResponse'], 'Yazıcı ayarları varsayılana döndü'));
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
  text: { size: 4, bold: false, align: 'left', font: 'inter' },
  qr: { size: 20 },
  barcode: { h: 10, module: 2, format: 'CODE128', showText: true },
  image: { mode: 'dither', level: 128 },
  icon: { size: 12, frame: 'none' },
};

function resetElementStyle(el) {
  Object.assign(el, STYLE_DEFAULTS[el.type]);
  if (el.type === 'qr') el.size = Math.min(20, state.doc.width - 6, state.doc.height - 6);
  renderProps();
  changed();
  setStatus(`${TYPE_NAMES[el.type]} biçimi varsayılana döndü`, 'ok');
}

// ---------- Yazıcı ----------

let statusTimer = 0;
function setStatus(text, kind = '') {
  const el = $('status');
  clearTimeout(statusTimer);
  el.textContent = text;
  el.dataset.kind = kind;
  layoutStage();
  positionSelection();
  // Başarı iletisi birkaç saniye sonra kalkar; hata, yenisi gelene kadar durur.
  if (text && kind === 'ok') statusTimer = setTimeout(() => setStatus(''), 4000);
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
  $('connText').textContent = on ? printer.name : 'Yazıcıya bağlan';
  $('connText2').textContent = on ? `${printer.name} bağlı` : 'Yazıcı bağlı değil';
  $('btnConnect2').textContent = on ? 'Bağlantıyı kes' : 'Bağlan';
  const blocked = busy || !Printer.supported;
  $('btnConnect').disabled = blocked;
  $('btnConnect2').disabled = blocked;
  $('btnPrint').disabled = blocked;
  $('btnPrintTop').disabled = blocked;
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

function explain(err) {
  if (/globally disabled/i.test(err?.message || '')) return 'Bu tarayıcıda Bluetooth kullanımı kapalı. Chrome ile açın.';
  if (err?.name === 'BluetoothOffError') return 'Bluetooth kapalı. Telefonun Bluetooth\'unu açıp yeniden deneyin.';
  if (err?.name === 'NotFoundError') {
    return /cancel/i.test(err.message || '')
      ? 'Listeden yazıcı seçilmedi. Yazıcı listede yoksa aşağıdaki adımlara bakın.'
      : 'Yakında Bluetooth yazıcı bulunamadı. Aşağıdaki adımlara bakın.';
  }
  if (err?.name === 'NotAllowedError') return 'Bluetooth izni verilmedi. Chrome\'un site ayarlarından Bluetooth iznini açın.';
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

// Bağlanılamadığında Baskı sekmesindeki yardım adımlarını açar.
function showConnectHelp() {
  setTab('print');
  $('connectHelp').open = true;
  $('sheetBody').scrollTop = 0;
}

async function connect() {
  busy = true;
  updateConnection();
  setStatus('Listeden yazıcıyı seçin…');
  try {
    await printer.connect();
    if (noticeKind === 'brave') hideNotice();
    setStatus(`${printer.name} bağlandı`, 'ok');
    $('connectHelp').open = false;
  } catch (err) {
    reportError(err);
  } finally {
    busy = false;
    updateConnection();
  }
}

async function print() {
  draw();
  if (!countBlack(rendered.mono)) {
    setStatus('Etiket boş. Yazdırmadan önce bir öge ekleyin.', 'error');
    return;
  }
  busy = true;
  updateConnection();
  try {
    if (!printer.connected) {
      setStatus('Listeden yazıcıyı seçin…');
      await printer.connect();
      if (noticeKind === 'brave') hideNotice();
    }
    // Yazı tipi dosyası henüz inmediyse bekle; yoksa yedek yazı tipiyle basılır.
    await ensureFonts(state.doc);
    draw();
    const s = state.settings;
    const g = printGeometry();
    const packed = packRows(rendered.mono, rendered.width, rendered.height, g.headDots, g.left);
    const job = buildJob({ ...packed, speed: s.speed, density: s.density, media: state.doc.media });
    const copies = Math.max(1, Math.min(50, Math.round(s.copies) || 1));
    log(`iş: ${packed.bytesPerLine} bayt × ${packed.lines} satır, toplam ${job.length} bayt, ${copies} adet`);

    $('progress').hidden = false;
    for (let i = 0; i < copies; i++) {
      await printer.send(job, {
        chunk: s.chunk, delay: s.delay, withResponse: s.withResponse,
        onProgress: (p) => {
          const total = (i + p) / copies;
          $('progressBar').style.width = `${total * 100}%`;
          $('status').textContent = copies > 1 ? `Gönderiliyor: ${i + 1}/${copies}` : `Gönderiliyor: %${Math.round(p * 100)}`;
          $('status').dataset.kind = '';
        },
      });
      if (i < copies - 1) await sleep(600);
    }
    setStatus(copies > 1 ? `${copies} etiket yazıcıya gönderildi` : 'Etiket yazıcıya gönderildi', 'ok');
    log('gönderim tamam');
  } catch (err) {
    reportError(err);
  } finally {
    busy = false;
    $('progress').hidden = true;
    $('progressBar').style.width = '0';
    updateConnection();
  }
}

printer.addEventListener('log', (e) => log(e.detail));
printer.addEventListener('state', () => {
  if (!printer.connected && !busy) setStatus('Yazıcı bağlantısı kesildi');
  updateConnection();
});

// Üstteki düğme: bağlı değilken bağlanır, bağlıyken baskı ayarlarını açar.
$('btnConnect').addEventListener('click', () => (printer.connected ? setTab('print') : connect()));
$('btnConnect2').addEventListener('click', () => (printer.connected ? printer.disconnect() : connect()));
$('btnPrint').addEventListener('click', print);
$('btnPrintTop').addEventListener('click', print);
$('btnUndo').addEventListener('click', undo);
$('btnRedo').addEventListener('click', redo);
$('btnCopy').addEventListener('click', copySelected);
$('btnPaste').addEventListener('click', pasteElement);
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
syncEditButtons();
setTab('items');
new ResizeObserver(() => { layoutStage(); positionSelection(); scheduleDraw(); }).observe($('stage'));
wide.addEventListener('change', () => setTab(activeTab));
refreshAll();
updateConnection();
// Yazı tipleri sonradan yüklenirse önizleme güncel kalsın.
document.fonts?.ready.then(scheduleDraw);

// Kurulabilir uygulama: dosyaları önbelleğe alıp çevrimdışı da açılmasını sağlar.
if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
  navigator.serviceWorker.register('sw.js').then(() => {
    setTimeout(warmIconLibrary, 3000);
  }).catch(() => {});
}
