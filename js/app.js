// Arayüz: etiket tasarımı, önizleme, yazıcı bağlantısı ve yazdırma.

import { Printer } from './printer.js';
import { buildJob } from './protocol.js';
import { packRows, leftMargin, countBlack } from './raster.js';
import { renderLabel, DPMM, FONTS } from './render.js';

const STORE_KEY = 'etiket-yazici.v1';
const PRESETS = [[40, 30], [50, 30], [50, 80], [30, 20], [40, 20], [50, 50]];
const TYPE_NAMES = { text: 'Metin', qr: 'QR kod', barcode: 'Barkod', image: 'Görsel' };
const FONT_NAMES = { sans: 'Düz', narrow: 'Dar', serif: 'Tırnaklı', mono: 'Eş aralıklı' };

const $ = (id) => document.getElementById(id);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const snap = (mm, step = 0.5) => Math.round(mm / step) * step;
const newId = () => Math.random().toString(36).slice(2, 10);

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

// ---------- Durum ----------

function defaults() {
  return {
    doc: {
      width: 40,
      height: 30,
      media: 'gap',
      elements: [
        { id: newId(), type: 'text', x: 3, y: 5, w: 34, size: 7, bold: true, align: 'center', font: 'sans', text: 'Merhaba' },
        { id: newId(), type: 'text', x: 3, y: 16, w: 34, size: 3, bold: false, align: 'center', font: 'sans', text: 'Metne tıklayın, sağdaki panelden düzenleyin' },
      ],
    },
    settings: {
      density: 10, speed: 3, copies: 1,
      headDots: 384, align: 'center', offsetMm: 0,
      chunk: 128, delay: 20, withResponse: false,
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

const printer = new Printer();
const canvas = $('label');
const overlay = $('overlay');
const sel = $('sel');
const handle = $('handle');

let saveTimer = 0;
function persist() {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => {
    const json = JSON.stringify(state.doc);
    if (json !== history.at(-1)) {
      history.push(json);
      if (history.length > 60) history.shift();
    }
    $('btnUndo').disabled = history.length < 2;
    try {
      localStorage.setItem(STORE_KEY, JSON.stringify(state));
    } catch { /* depolama dolu ya da kapalı: tasarım yalnızca bu sekmede kalır */ }
  }, 300);
}

function undo() {
  if (history.length < 2) return;
  history.pop();
  state.doc = JSON.parse(history.at(-1));
  if (!state.doc.elements.some((e) => e.id === selectedId)) selectedId = null;
  syncDocInputs();
  refreshAll();
  $('btnUndo').disabled = history.length < 2;
  try { localStorage.setItem(STORE_KEY, JSON.stringify(state)); } catch { /* yok say */ }
}

const selected = () => state.doc.elements.find((e) => e.id === selectedId) || null;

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

// Etiketi sahneye sığacak en büyük ölçekte yerleştirir.
function layoutStage() {
  const stage = $('stage');
  const liner = $('liner');
  const { width, height, media } = state.doc;
  const availW = stage.clientWidth - 120;
  const availH = stage.clientHeight - 130;
  const mm = Math.max(2.5, Math.min(14, availW / width, availH / height));
  const continuous = media === 'continuous';
  liner.classList.toggle('continuous', continuous);
  liner.style.setProperty('--mm', `${mm}px`);
  liner.style.setProperty('--label-w', `${width * mm}px`);
  liner.style.setProperty('--label-h', `${height * mm}px`);
  liner.style.setProperty('--radius', continuous ? '0px' : `${1.5 * mm}px`);
  liner.style.setProperty('--gap', continuous ? '0px' : `${Math.max(3 * mm, 24)}px`);
  liner.style.setProperty('--side', continuous ? '0px' : `${Math.max(3 * mm, 30)}px`);

  const marks = (len) => {
    const out = [];
    for (let v = 0; v <= len; v += 10) out.push(v);
    return out;
  };
  $('rulerX').replaceChildren(...marks(width).map((v) => h('span', { style: `left:${v * mm}px` }, String(v))));
  $('rulerY').replaceChildren(...marks(height).map((v) => h('span', { style: `top:${v * mm}px` }, String(v))));
  $('rulerY').hidden = continuous;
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
  let info = `${width} × ${height} mm, ${g.labelDots} × ${Math.round(height * DPMM)} nokta`;
  const cut = g.cutLeft + g.cutRight;
  if (cut > 0) {
    info += `. Yazıcı kafası ${(g.headDots / DPMM).toFixed(0)} mm: taralı kenar basılmaz`;
  }
  $('stageInfo').textContent = info;
}

// ---------- Seçim ve sürükleme ----------

function positionSelection() {
  const box = rendered?.boxes.get(selectedId);
  if (!box) {
    sel.hidden = true;
    return;
  }
  const k = overlay.clientWidth / rendered.width;
  sel.hidden = false;
  sel.style.left = `${box.x * k - 3}px`;
  sel.style.top = `${box.y * k - 3}px`;
  sel.style.width = `${box.w * k + 6}px`;
  sel.style.height = `${box.h * k + 6}px`;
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
  };
}

function hitTest(pt) {
  const pad = 5;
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

overlay.addEventListener('pointerdown', (e) => {
  if (!rendered || e.button > 0) return;
  const pt = pointerDots(e);
  if (e.target === handle && selected()) {
    drag = { mode: 'resize', el: selected(), start: pt, orig: { ...selected() } };
  } else {
    const el = hitTest(pt);
    select(el ? el.id : null);
    if (!el) return;
    drag = { mode: 'move', el, start: pt, orig: { x: el.x, y: el.y } };
  }
  overlay.setPointerCapture(e.pointerId);
  overlay.focus({ preventScroll: true });
  e.preventDefault();
});

overlay.addEventListener('pointermove', (e) => {
  if (!drag) return;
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
  } else if (el.type === 'qr') {
    el.size = Math.max(5, snap(orig.size + Math.max(dx, dy)));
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
};
overlay.addEventListener('pointerup', endDrag);
overlay.addEventListener('pointercancel', endDrag);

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
  if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z' && !e.shiftKey) {
    if (/^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement?.tagName)) return;
    undo();
    e.preventDefault();
  }
});

// ---------- Öge ekleme, silme ----------

function addElement(el) {
  el.id = newId();
  state.doc.elements.push(el);
  selectedId = el.id;
  draw();
  renderLayers();
  renderProps();
  persist();
}

function removeElement(id) {
  state.doc.elements = state.doc.elements.filter((e) => e.id !== id);
  if (selectedId === id) selectedId = null;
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
    addElement({ type, x: 3, y, w: Math.max(8, width - 6), size: 4, bold: false, align: 'left', font: 'sans', text: 'Yeni metin' });
  } else if (type === 'qr') {
    const size = Math.min(20, height - 6, width - 6);
    addElement({ type, x: snap((width - size) / 2), y: snap((height - size) / 2), size, text: 'https://example.com' });
  } else if (type === 'barcode') {
    addElement({ type, x: 3, y, h: Math.min(10, height - 8), module: 2, format: 'CODE128', showText: true, text: '12345678' });
  } else if (type === 'image') {
    $('fileImage').click();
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

// ---------- Öge listesi ----------

function summary(el) {
  if (el.type === 'image') return `${el.w} × ${el.h} mm`;
  return (el.text || '(boş)').replace(/\s+/g, ' ');
}

function renderLayers() {
  const items = state.doc.elements.map((el) =>
    h('li', {},
      h('button', {
        type: 'button', class: 'pick', 'aria-pressed': String(el.id === selectedId),
        onclick: () => { select(el.id); overlay.focus({ preventScroll: true }); },
      }, h('span', {}, TYPE_NAMES[el.type]), h('small', {}, summary(el))),
      h('button', {
        type: 'button', class: 'del', title: 'Sil', 'aria-label': `${TYPE_NAMES[el.type]} ögesini sil`,
        onclick: () => removeElement(el.id),
      }, '×'),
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
    type: 'number', min, max, step, value: el[key],
    oninput: () => {
      const v = parseFloat(input.value);
      if (Number.isNaN(v)) return;
      el[key] = Math.min(max, Math.max(min, v));
      changed();
    },
  });
  propInputs[key] = input;
  return h('label', { class: 'field' }, h('span', {}, label), input);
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
    value: el[key] ?? '',
    oninput: () => { el[key] = input.value; changed(); },
  });
  if (!multiline) input.type = 'text';
  return h('label', { class: 'field' }, h('span', {}, label), input);
}

function alignField(el) {
  const names = { left: 'Sola', center: 'Ortaya', right: 'Sağa' };
  const group = h('div', { class: 'seg', role: 'group', 'aria-label': 'Metin hizası' });
  const paint = () => group.replaceChildren(...Object.entries(names).map(([value, text]) =>
    h('button', {
      type: 'button', 'aria-pressed': String(el.align === value),
      onclick: () => { el.align = value; paint(); changed(); },
    }, text)));
  paint();
  return h('div', { class: 'field' }, h('span', {}, 'Hizalama'), group);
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
  if (!el) {
    $('propsTitle').textContent = 'Seçili öge';
    root.replaceChildren(h('p', { class: 'hint' }, 'Düzenlemek için etiketteki bir ögeye tıklayın. Sürükleyerek taşıyın, köşesinden boyutlandırın.'));
    return;
  }
  $('propsTitle').textContent = TYPE_NAMES[el.type];
  const rows = [];
  const W = state.doc.width;
  const H = state.doc.height;

  if (el.type === 'text') {
    rows.push(
      textField(el, 'text', 'Metin', true),
      h('div', { class: 'row' },
        numField(el, 'size', 'Yazı boyu (mm)', { min: 1, max: 60 }),
        selectField(el, 'font', 'Yazı tipi', Object.fromEntries(Object.keys(FONTS).map((k) => [k, FONT_NAMES[k]])))),
      alignField(el),
      checkField(el, 'bold', 'Kalın'),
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
  } else if (el.type === 'image') {
    const ratio = el.h / el.w;
    const wField = numField(el, 'w', 'Genişlik (mm)', { min: 3, max: 300 });
    wField.querySelector('input').addEventListener('input', () => {
      el.h = Math.round(el.w * ratio * 8) / 8;
    });
    rows.push(
      wField,
      selectField(el, 'mode', 'Siyah-beyaza çevirme', { dither: 'Noktalı (fotoğraf için)', sharp: 'Keskin (logo için)' }),
      (() => {
        const input = h('input', { type: 'range', min: 40, max: 215, step: 5, value: el.level, oninput: () => { el.level = Number(input.value); changed(); } });
        return h('label', { class: 'field' }, h('span', {}, 'Koyuluk eşiği'), input);
      })(),
    );
  }

  rows.push(
    h('div', { class: 'row' },
      numField(el, 'x', 'Soldan (mm)', { min: -W, max: W }),
      numField(el, 'y', 'Üstten (mm)', { min: -H, max: H })),
    h('div', { class: 'actions' },
      h('button', { type: 'button', onclick: () => centerElement(el, 'x') }, 'Yatayda ortala'),
      h('button', { type: 'button', onclick: () => centerElement(el, 'y') }, 'Dikeyde ortala'),
      h('button', {
        type: 'button',
        onclick: () => addElement({ ...structuredClone(el), x: el.x + 2, y: el.y + 2 }),
      }, 'Çoğalt'),
      h('button', { type: 'button', class: 'danger', onclick: () => removeElement(el.id) }, 'Sil')),
  );
  root.replaceChildren(...rows);
}

// ---------- Etiket ve baskı ayarları ----------

function syncDocInputs() {
  const { width, height, media } = state.doc;
  $('docWidth').value = width;
  $('docHeight').value = height;
  $('docMedia').value = media;
  const key = `${width}x${height}`;
  $('preset').value = PRESETS.some(([w, hh]) => `${w}x${hh}` === key) ? key : 'custom';
}

function initSettings() {
  $('preset').replaceChildren(
    ...PRESETS.map(([w, hh]) => h('option', { value: `${w}x${hh}` }, `${w} × ${hh} mm`)),
    h('option', { value: 'custom' }, 'Özel boyut'),
  );
  $('preset').addEventListener('change', () => {
    if ($('preset').value === 'custom') return;
    const [w, hh] = $('preset').value.split('x').map(Number);
    state.doc.width = w;
    state.doc.height = hh;
    syncDocInputs();
    refreshAll();
    persist();
  });

  const bindDoc = (id, key, min, max) => $(id).addEventListener('change', () => {
    const v = Math.min(max, Math.max(min, parseFloat($(id).value) || min));
    state.doc[key] = v;
    syncDocInputs();
    refreshAll();
    persist();
  });
  bindDoc('docWidth', 'width', 10, 110);
  bindDoc('docHeight', 'height', 8, 300);
  $('docMedia').addEventListener('change', () => {
    state.doc.media = $('docMedia').value;
    refreshAll();
    persist();
  });

  const s = state.settings;
  const bind = (id, key, parse = Number) => {
    const input = $(id);
    const out = $(`${id}Out`);
    if (input.type === 'checkbox') input.checked = !!s[key];
    else input.value = s[key];
    if (out) out.textContent = s[key];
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
  syncDocInputs();
}

// ---------- Yazıcı ----------

function setStatus(text, kind = '') {
  const el = $('status');
  el.textContent = text;
  el.dataset.kind = kind;
}

function log(text) {
  const pre = $('log');
  const time = new Date().toLocaleTimeString('tr-TR');
  pre.textContent += `${time}  ${text}\n`;
  pre.scrollTop = pre.scrollHeight;
}

function updateConnection() {
  const on = printer.connected;
  $('led').dataset.state = busy ? 'busy' : on ? 'on' : 'off';
  $('connText').textContent = on ? `${printer.name} bağlı` : 'Yazıcı bağlı değil';
  $('btnConnect').textContent = on ? 'Bağlantıyı kes' : 'Yazıcıya bağlan';
  $('btnConnect').disabled = busy || !Printer.supported;
  $('btnPrint').disabled = busy || !Printer.supported;
}

function explain(err) {
  if (err?.name === 'NotFoundError') return 'Yazıcı seçilmedi.';
  if (err?.name === 'SecurityError') return 'Tarayıcı Bluetooth iznini vermedi. Sayfayı http://localhost ya da https üzerinden açın.';
  if (err?.name === 'NetworkError') return 'Yazıcıya ulaşılamadı. Açık ve yakında olduğundan, telefondaki uygulamaya bağlı olmadığından emin olun.';
  return err?.message || String(err);
}

async function connect() {
  busy = true;
  updateConnection();
  setStatus('Yazıcı seçin…');
  try {
    await printer.connect();
    setStatus(`${printer.name} bağlandı`, 'ok');
  } catch (err) {
    log(`hata: ${err?.name || ''} ${err?.message || err}`);
    setStatus(explain(err), 'error');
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
      setStatus('Yazıcı seçin…');
      await printer.connect();
    }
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
          setStatus(copies > 1 ? `Gönderiliyor: ${i + 1}/${copies}` : `Gönderiliyor: %${Math.round(p * 100)}`);
        },
      });
      if (i < copies - 1) await sleep(600);
    }
    setStatus(copies > 1 ? `${copies} etiket yazıcıya gönderildi` : 'Etiket yazıcıya gönderildi', 'ok');
    log('gönderim tamam');
  } catch (err) {
    log(`hata: ${err?.name || ''} ${err?.message || err}`);
    setStatus(explain(err), 'error');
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

$('btnConnect').addEventListener('click', () => (printer.connected ? printer.disconnect() : connect()));
$('btnPrint').addEventListener('click', print);
$('btnUndo').addEventListener('click', undo);

// ---------- Başlangıç ----------

if (!Printer.supported) {
  const notice = $('notice');
  notice.hidden = false;
  notice.textContent = window.isSecureContext
    ? 'Bu tarayıcı Web Bluetooth desteklemiyor. Tasarım yapabilirsiniz ama yazdırmak için Chrome ya da Edge kullanın (Safari ve Firefox desteklemez).'
    : 'Bluetooth yalnızca güvenli adreslerde çalışır. Sayfayı http://localhost ya da https üzerinden açın.';
}

initSettings();
$('btnUndo').disabled = true;
new ResizeObserver(() => { layoutStage(); positionSelection(); }).observe($('stage'));
refreshAll();
updateConnection();
// Yazı tipleri sonradan yüklenirse önizleme güncel kalsın.
document.fonts?.ready.then(scheduleDraw);

// Kurulabilir uygulama: dosyaları önbelleğe alıp çevrimdışı da açılmasını sağlar.
if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
  navigator.serviceWorker.register('sw.js').catch(() => {});
}
