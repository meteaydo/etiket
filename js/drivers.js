// Yazıcı sürücüleri: hazır satır verisini her markanın kendi komutlarıyla gönderir.
//
// Bir sürücü şu bağlantı nesnesiyle çalışır (js/printer.js'teki Printer):
//   link.write(bytes, { chunk, delay, withResponse, onProgress, gate })
//   link.listen(fn)  yazıcıdan gelen her bildirim için fn(Uint8Array); kaldırma işlevi döner
//
// Komut dizileri şu açık kaynak projelerin belgelerinden alındı (README'de bağlantılar):
//   Phomemo M110 ailesi   vivier/phomemo-tools
//   Phomemo M200/M220, D30, P12 türevleri   transcriptionstream/phomymo
//   Niimbot               MultiMote/niimbluelib
//   Kedi yazıcılar        rbaron/catprinter

import { buildJob } from './protocol.js';
import { packRows } from './raster.js';

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const u8 = (...bytes) => new Uint8Array(bytes);
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

// Uygulamadaki 1-15 koyuluk ölçeğini (varsayılan 10) yazıcının kendi ölçeğine çevirir:
// 10 yazıcının varsayılanına, 1 en açığına, 15 en koyusuna denk gelir.
export function scaleDensity(v, min, def, max) {
  const x = clamp(Math.round(Number(v) || 10), 1, 15);
  const out = x <= 10 ? min + ((x - 1) * (def - min)) / 9 : def + ((x - 10) * (max - def)) / 5;
  return clamp(Math.round(out), min, max);
}

// ---------- Görüntüyü yazıcıya göre hazırlama ----------

// Etiketin 0/1 nokta dizisini saat yönünde 90° döndürür (yeni genişlik = eski yükseklik).
export function rotateCW(mono, width, height) {
  const out = new Uint8Array(mono.length);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (mono[y * width + x]) out[x * height + (height - 1 - y)] = 1;
    }
  }
  return { mono: out, width: height, height: width };
}

// Paketlenmiş satırları 180° çevirir (baskı ters çıkıyorsa).
export function flipJob({ data, bytesPerLine, lines }) {
  const dots = bytesPerLine * 8;
  const out = new Uint8Array(data.length);
  for (let y = 0; y < lines; y++) {
    for (let x = 0; x < dots; x++) {
      if (data[y * bytesPerLine + (x >> 3)] & (0x80 >> (x & 7))) {
        const nx = dots - 1 - x;
        out[(lines - 1 - y) * bytesPerLine + (nx >> 3)] |= 0x80 >> (nx & 7);
      }
    }
  }
  return { data: out, bytesPerLine, lines };
}

// Etiket görüntüsünü modelin beklediği satırlara çevirir.
// calib: { headDots, align, offsetMm, flip }; left: kafada etiketin sol kenarı (nokta).
export function prepareJob(model, mono, width, height, calib, left = 0) {
  let job;
  if (model.pack === 'head') {
    job = packRows(mono, width, height, calib.headDots, left);
  } else {
    const img = model.rotate ? rotateCW(mono, width, height) : { mono, width, height };
    const cols = Math.ceil(img.width / 8) * 8;
    job = packRows(img.mono, img.width, img.height, cols, 0);
  }
  return calib.flip ? flipJob(job) : job;
}

// ---------- Phomemo M110 ailesi (M108, M110, M120, M150) ----------

async function phomemoM110(link, job, o) {
  const bytes = buildJob({ ...job, speed: o.speed, density: o.density, media: o.media });
  o.log?.(`iş: ${job.bytesPerLine} bayt × ${job.lines} satır, toplam ${bytes.length} bayt, ${o.copies} adet`);
  for (let i = 0; i < o.copies; i++) {
    await link.write(bytes, { ...o.transport, onProgress: (p) => o.onProgress((i + p) / o.copies) });
    if (i < o.copies - 1) await sleep(600);
  }
}

// ---------- Phomemo ESC/POS türevi (M200, M220, M221, M250) ----------

// Isıtma süresi: büyük değer daha koyu baskı (ESC 7 komutu).
const HEAT = [40, 60, 80, 100, 120, 140, 160, 200];
const rasterHeader = (bytesPerLine, lines) =>
  u8(0x1d, 0x76, 0x30, 0x00, bytesPerLine & 0xff, bytesPerLine >> 8, lines & 0xff, lines >> 8);

async function phomemoEscPos(link, job, o) {
  const level = scaleDensity(o.density, 1, 6, 8);
  for (let i = 0; i < o.copies; i++) {
    await link.write(u8(0x1b, 0x40)); // yazıcıyı sıfırla
    await sleep(100);
    await link.write(u8(0x1b, 0x37, 7, HEAT[level - 1], 2));
    await sleep(30);
    await link.write(u8(0x1d, 0x7c, level));
    await sleep(50);
    await link.write(rasterHeader(job.bytesPerLine, job.lines));
    await link.write(job.data, { ...o.transport, onProgress: (p) => o.onProgress((i + p) / o.copies) });
    await sleep(300);
    await link.write(u8(0x1b, 0x4a, 32)); // etiketi biraz ileri sür
    await sleep(800);
    if (i < o.copies - 1) await sleep(500);
  }
}

// ---------- Phomemo D30 / D35 / Q30 (dar şerit, döndürülmüş) ----------

// Sürekli şeritte kesme yerine kadar boş satır eklenir (kafa ile kesici arası ~7 mm).
const D_CUTTER_ROWS = 56;
const D_FEED_ROWS = 32;

async function phomemoD(link, job, o) {
  const level = scaleDensity(o.density, 1, 6, 8);
  const continuous = o.media === 'continuous';
  let { data, lines } = job;
  if (continuous) {
    lines += D_CUTTER_ROWS + D_FEED_ROWS;
    const padded = new Uint8Array(job.bytesPerLine * lines);
    padded.set(data);
    data = padded;
  }
  for (let i = 0; i < o.copies; i++) {
    await link.write(u8(0x1b, 0x37, 7, HEAT[level - 1], 2));
    await sleep(30);
    await link.write(u8(0x1f, 0x11, continuous ? 0x0b : 0x0a));
    await sleep(30);
    await link.write(new Uint8Array([0x1b, 0x40, ...rasterHeader(job.bytesPerLine, lines)]));
    await link.write(data, { ...o.transport, onProgress: (p) => o.onProgress((i + p) / o.copies) });
    await sleep(100);
    await link.write(u8(0x1b, 0x64, 0x00)); // yazdır, aralığa kadar sür
    if (i < o.copies - 1) await sleep(800 + lines * 3);
  }
}

// ---------- Marklife P12 / P15 (Phomemo P12 ile aynı komutlar) ----------

const P12_INIT = [
  [0x1f, 0x11, 0x38],
  [0x1f, 0x11, 0x11, 0x1f, 0x11, 0x12, 0x1f, 0x11, 0x09, 0x1f, 0x11, 0x13],
  [0x1f, 0x11, 0x09],
  [0x1f, 0x11, 0x19, 0x1f, 0x11, 0x11],
  [0x1f, 0x11, 0x19],
  [0x1f, 0x11, 0x07],
];

// Yazıcıdan bir yanıt gelene ya da süre dolana kadar bekler.
function waitAny(link, ms) {
  return new Promise((resolve) => {
    let off = () => {};
    const timer = setTimeout(() => { off(); resolve(null); }, ms);
    off = link.listen((v) => { clearTimeout(timer); off(); resolve(v); });
  });
}

async function marklifeP(link, job, o) {
  const level = scaleDensity(o.density, 1, 3, 4);
  for (let i = 0; i < o.copies; i++) {
    for (const cmd of P12_INIT) {
      const answer = waitAny(link, 500);
      await link.write(new Uint8Array(cmd));
      await answer;
    }
    await link.write(u8(0x1f, 0x11, 0x02, level));
    await sleep(50);
    await link.write(new Uint8Array([0x1b, 0x40, ...rasterHeader(job.bytesPerLine, job.lines)]));
    await link.write(job.data, { ...o.transport, onProgress: (p) => o.onProgress((i + p) / o.copies) });
    await sleep(100);
    await link.write(u8(0x1b, 0x64, 0x0d));
    await sleep(50);
    await link.write(u8(0x1b, 0x64, 0x0d));
    if (i < o.copies - 1) await sleep(800 + job.lines * 3);
  }
}

// ---------- Kedi yazıcılar (GB01, GB02, GB03, MX05-MX11, YT01) ----------

const CRC8 = (() => {
  const t = new Uint8Array(256);
  for (let i = 0; i < 256; i++) {
    let c = i;
    for (let b = 0; b < 8; b++) c = c & 0x80 ? ((c << 1) ^ 0x07) & 0xff : (c << 1) & 0xff;
    t[i] = c;
  }
  return t;
})();

export function catFrame(cmd, data) {
  let crc = 0;
  for (const b of data) crc = CRC8[(crc ^ b) & 0xff];
  return [0x51, 0x78, cmd, 0x00, data.length & 0xff, data.length >> 8, ...data, crc, 0xff];
}

// Bu yazıcılar baytın en düşük bitini soldaki nokta sayar.
const REVERSED = (() => {
  const t = new Uint8Array(256);
  for (let i = 0; i < 256; i++) {
    let r = 0;
    for (let b = 0; b < 8; b++) if (i & (1 << b)) r |= 0x80 >> b;
    t[i] = r;
  }
  return t;
})();

export function catStream(job, energy) {
  const out = [];
  out.push(...catFrame(0xa3, [0x00]));             // durum sor
  out.push(...catFrame(0xa4, [0x32]));             // 200 dpi kalite
  out.push(...catFrame(0xaf, [energy >> 8, energy & 0xff])); // ısı
  out.push(...catFrame(0xbe, [0x01]));             // ısıyı uygula
  out.push(...catFrame(0xa6, [0xaa, 0x55, 0x17, 0x38, 0x44, 0x5f, 0x5f, 0x5f, 0x44, 0x38, 0x2c])); // baskı başı
  for (let y = 0; y < job.lines; y++) {
    const row = [];
    for (let x = 0; x < job.bytesPerLine; x++) row.push(REVERSED[job.data[y * job.bytesPerLine + x]]);
    out.push(...catFrame(0xa2, row));
  }
  out.push(...catFrame(0xbd, [0x19]));
  for (let i = 0; i < 3; i++) out.push(...catFrame(0xa1, [0x30, 0x00])); // kağıdı ilerlet
  out.push(...catFrame(0xa6, [0xaa, 0x55, 0x17, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x17])); // baskı sonu
  out.push(...catFrame(0xa3, [0x00]));
  return new Uint8Array(out);
}

async function catPrinter(link, job, o) {
  const level = clamp(Math.round(Number(o.density) || 10), 1, 15);
  const energy = level <= 10
    ? Math.round(0x1000 + ((level - 1) * (0x6000 - 0x1000)) / 9)
    : Math.round(0x6000 + ((level - 10) * (0xffff - 0x6000)) / 5);
  const bytes = catStream(job, energy);
  // Yazıcı tamponu dolunca "dur" (…ae 01 01 00 10…), boşalınca "devam" bildirimi yollar.
  let paused = false;
  const off = link.listen((v) => {
    if (v[0] === 0x51 && v[1] === 0x78 && v[2] === 0xae && v.length > 6) paused = v[6] === 0x10;
  });
  const gate = async () => {
    for (let waited = 0; paused && waited < 10000; waited += 50) await sleep(50);
  };
  try {
    for (let i = 0; i < o.copies; i++) {
      await link.write(bytes, { ...o.transport, gate, onProgress: (p) => o.onProgress((i + p) / o.copies) });
      if (i < o.copies - 1) await sleep(500 + job.lines * 4);
    }
  } finally {
    off();
  }
}

// ---------- Niimbot (B1, B21, D11, D110) ----------

const NIIM_ERRORS = {
  0x01: 'yazıcının kapağı açık', 0x02: 'etiket bitti', 0x03: 'pil zayıf', 0x07: 'yazıcı çok ısındı',
  0x08: 'etiket sıkıştı', 0x09: 'yazıcı meşgul', 0x0b: 'ortam çok soğuk', 0x10: 'etiket tanınmadı',
  0x11: 'etiket türü ayarlanamadı', 0x13: 'koyuluk ayarlanamadı', 0x18: 'etiket boyutu yazıcıya uymuyor',
};

// Model kodu → baskı sırası, baskı yönü, kafa genişliği ve koyuluk ölçeği (en az, varsayılan, en çok).
// Kodlar ve eşleşmeler niimbluelib'in model listesinden.
const NIIM_MODELS = {
  512: { name: 'D11', task: 'D11_V1', rotate: true, head: 96, dens: [1, 2, 3] },
  514: { name: 'D11S', task: 'D11_V1', rotate: true, head: 96, dens: [1, 2, 3] },
  768: { name: 'B21', task: 'B21_V1', rotate: false, head: 384, dens: [1, 3, 5] },
  769: { name: 'B21', task: 'B21_L2B', rotate: false, head: 384, dens: [1, 3, 5] },
  771: { name: 'B21', task: 'B1', rotate: false, head: 384, dens: [1, 3, 5] },
  775: { name: 'B21', task: 'B1', rotate: false, head: 384, dens: [1, 3, 5] },
  776: { name: 'B21S', task: 'D110', rotate: false, head: 384, dens: [1, 3, 5] },
  777: { name: 'B21S', task: 'D110', rotate: false, head: 384, dens: [1, 3, 5] },
  2304: { name: 'D110', task: 'D110', rotate: true, head: 96, dens: [1, 2, 3] },
  2305: { name: 'D110', task: 'D110', rotate: true, head: 96, dens: [1, 2, 3] },
  2320: { name: 'D110 M', task: 'B1', rotate: true, head: 96, dens: [1, 3, 5] },
  4096: { name: 'B1', task: 'B1', rotate: false, head: 384, dens: [1, 3, 5] },
};

const NIIM_LABEL = { gap: 1, mark: 2, continuous: 3 };
const be16 = (v) => [(v >> 8) & 0xff, v & 0xff];

export function niimPacket(cmd, data = [1]) {
  let chk = cmd ^ data.length;
  for (const b of data) chk ^= b;
  const bytes = [0x55, 0x55, cmd, data.length, ...data, chk, 0xaa, 0xaa];
  // Bağlantı paketinin önüne 0x03 eklenir.
  return new Uint8Array(cmd === 0xc1 ? [0x03, ...bytes] : bytes);
}

// Satır verisini Niimbot görüntü paketlerine çevirir: boş satırlar ve art arda aynı
// satırlar tek pakette tekrar sayısıyla gider, az noktalı satırlar nokta konumlarıyla.
// Her 200 satırda bir tekrar zinciri kesilir (yazıcı tekrar sayısını tek baytta tutar).
export function niimImagePackets(job, { head, countsMode = 'auto', checkLines = false }) {
  const { data, bytesPerLine: bpl, lines } = job;
  const rows = [];
  const same = (a, b) => a.length === b.length && a.every((v, i) => v === b[i]);
  for (let y = 0; y < lines; y++) {
    const row = data.subarray(y * bpl, (y + 1) * bpl);
    let black = 0;
    for (const b of row) for (let k = 0; k < 8; k++) if (b & (1 << k)) black++;
    const entry = { type: black ? 'pixels' : 'void', row: y, repeat: 1, black, bytes: black ? Array.from(row) : null };
    const last = rows[rows.length - 1];
    if (last && last.type === entry.type && (entry.type === 'void' || same(last.bytes, entry.bytes))) last.repeat++;
    else rows.push(entry);
    if (y > 0 && y % 200 === 199) rows.push({ type: 'check', row: y });
  }

  const counts = (bytes) => {
    const chunk = Math.floor(head / 8 / 3);
    const split = countsMode === 'total' ? false : bytes.length <= chunk * 3;
    const parts = [0, 0, 0];
    let total = 0;
    bytes.forEach((b, i) => {
      for (let k = 0; k < 8; k++) {
        if (!(b & (1 << k))) continue;
        total++;
        if (split) parts[Math.min(2, Math.floor(i / chunk))]++;
      }
    });
    return split ? parts : [0, total & 0xff, (total >> 8) & 0xff];
  };

  const out = [];
  for (const r of rows) {
    if (r.type === 'void') {
      out.push({ cmd: 0x84, data: [...be16(r.row), r.repeat] });
    } else if (r.type === 'check') {
      if (checkLines) out.push({ cmd: 0x86, data: [...be16(r.row), 0x01], reply: [0xd3] });
    } else if (r.black <= 6) {
      const idx = [];
      r.bytes.forEach((b, i) => { for (let k = 0; k < 8; k++) if (b & (0x80 >> k)) idx.push(...be16(i * 8 + k)); });
      out.push({ cmd: 0x83, data: [...be16(r.row), ...counts(r.bytes), r.repeat, ...idx] });
    } else {
      out.push({ cmd: 0x85, data: [...be16(r.row), ...counts(r.bytes), r.repeat, ...r.bytes] });
    }
  }
  return out;
}

class NiimbotLink {
  constructor(link, log) {
    this.link = link;
    this.log = log;
    this.buf = [];
    this.waiters = [];
    this.pending = []; // bekleyeni olmayan son paketler; yanıt bazen beklemeden önce gelir
    this.off = link.listen((v) => this.#receive(v));
  }

  close() {
    this.off();
    for (const w of this.waiters) w.reject(new Error('Bağlantı kapandı'));
    this.waiters = [];
  }

  #receive(v) {
    this.buf.push(...v);
    for (;;) {
      while (this.buf.length >= 2 && !(this.buf[0] === 0x55 && this.buf[1] === 0x55)) this.buf.shift();
      if (this.buf.length < 4) return;
      const len = this.buf[3];
      if (this.buf.length < len + 7) return;
      if (this.buf[len + 5] !== 0xaa || this.buf[len + 6] !== 0xaa) {
        this.buf.shift(); // bozuk paket: bir sonraki başlığı ara
        continue;
      }
      const pkt = this.buf.splice(0, len + 7);
      const cmd = pkt[2];
      const data = pkt.slice(4, 4 + len);
      const w = this.waiters.find((x) => x.ids.includes(cmd) || cmd === 0xdb || cmd === 0x00);
      if (!w) {
        this.pending.push({ cmd, data });
        if (this.pending.length > 32) this.pending.shift();
        continue;
      }
      this.waiters.splice(this.waiters.indexOf(w), 1);
      clearTimeout(w.timer);
      if (cmd === 0xdb) {
        const code = data[0];
        w.reject(new Error(`Niimbot: ${NIIM_ERRORS[code] || `yazıcı hatası ${code}`}`));
      } else if (cmd === 0x00 && !w.ids.includes(0x00)) {
        w.reject(new Error('Niimbot: yazıcı bu komutu desteklemiyor'));
      } else {
        w.resolve({ cmd, data });
      }
    }
  }

  wait(ids, timeout) {
    for (let i = this.pending.length - 1; i >= 0; i--) {
      if (ids.includes(this.pending[i].cmd)) return Promise.resolve(this.pending.splice(i, 1)[0]);
    }
    return new Promise((resolve, reject) => {
      const w = { ids, resolve, reject };
      w.timer = setTimeout(() => {
        this.waiters.splice(this.waiters.indexOf(w), 1);
        reject(new Error('Niimbot yazıcısı yanıt vermedi'));
      }, timeout);
      this.waiters.push(w);
    });
  }

  async send(cmd, data, reply, timeout = 1000) {
    const answer = reply ? this.wait(reply, timeout) : null;
    answer?.catch(() => {});
    await sleep(10);
    await this.link.write(niimPacket(cmd, data), { chunk: 512, delay: 0 });
    return answer ? answer : null;
  }

  // Bağlanır, protokol sürümünü ve model kodunu öğrenir.
  async hello() {
    // Uyanmakta olan yazıcı ilk paketi kaçırabilir; bir kez daha denenir.
    const res = await this.send(0xc1, [1], [0xc2]).catch(() => this.send(0xc1, [1], [0xc2], 2000));
    let proto = 0;
    if (res.data[0] === 2) proto = 1;
    if (res.data[0] === 3) {
      const st = await this.send(0xa5, [1], [0xb5]);
      if (st.data.length >= 13) {
        const n = st.data[11] * 100 + st.data[12];
        proto = n >= 302 ? 5 : n >= 300 ? 4 : n >= 204 ? 3 : 0;
      }
    }
    const info = await this.send(0x40, [8], [0x41, 0x42, 0x43, 0x46, 0x47, 0x48, 0x49, 0x4a, 0x4b, 0x4c, 0x4d, 0x4e, 0x4f]);
    const id = info.data.length === 1 ? info.data[0] << 8 : (info.data[0] << 8) | info.data[1];
    return { proto, id };
  }

  async poll(fn, interval, limitMs, what) {
    const start = Date.now();
    for (;;) {
      if (await fn()) return;
      if (Date.now() - start > limitMs) throw new Error(`Niimbot: ${what} beklenirken süre doldu`);
      await sleep(interval);
    }
  }
}

// Model koduna göre baskı sırasını seçer (niimbluelib'deki print task'lar).
export function niimTask(id, proto) {
  const m = NIIM_MODELS[id];
  if (!m) return null;
  if (id === 2320 && proto >= 4) return null; // D110 M'nin yeni sürümü farklı bir baskı sırası ister
  if ((id === 512) && (proto === 1 || proto === 2)) return { ...m, task: 'D110' };
  return m;
}

async function niimbot(link, job, o, model) {
  const n = new NiimbotLink(link, o.log);
  try {
    const { proto, id } = await n.hello();
    const m = niimTask(id, proto);
    o.log?.(`Niimbot model kodu ${id}, protokol ${proto}${m ? `: ${m.name}, ${m.task}` : ''}`);
    if (!m) throw new Error(`Bu Niimbot modeli (kod ${id}) henüz desteklenmiyor`);
    if (m.rotate !== !!model.rotate) {
      throw new Error(`Bağlanan yazıcı Niimbot ${m.name}. Ayarlar'da Niimbot ${m.rotate ? 'D11 / D110' : 'B1 / B21'} modelini seçin.`);
    }

    const rows = job.lines;
    const cols = job.bytesPerLine * 8;
    const copies = o.copies;
    const density = scaleDensity(o.density, ...m.dens);
    const label = NIIM_LABEL[o.media] || 1;
    const page = 10000;
    const plain = m.task === 'B21_V1' || m.task === 'B21_L2B';
    const images = niimImagePackets(job, { head: m.head, countsMode: plain ? 'total' : 'auto', checkLines: plain });
    const total = images.length;

    const sendImage = async (copyIndex) => {
      for (let i = 0; i < total; i++) {
        const p = images[i];
        await n.send(p.cmd, p.data, p.reply, page);
        if (i % 8 === 0) o.onProgress(Math.min(0.95, (copyIndex + i / total) / (plain ? copies : 1)));
      }
    };

    await n.send(0x21, [density], [0x31]);
    await n.send(0x23, [label], [0x33]);

    if (m.task === 'B1') {
      await n.send(0x01, [...be16(copies), 0, 0, 0, 0, 0], [0x02]);
      await n.send(0x03, [1], [0x04], page);
      await n.send(0x13, [...be16(rows), ...be16(cols), ...be16(copies)], [0x14], page);
      await sendImage(0);
      await n.send(0xe3, [1], [0xe4], page);
      await waitStatus(n, copies);
    } else if (m.task === 'D110' || m.task === 'D11_V1') {
      await n.send(0x01, [1], [0x02]);
      await n.send(0x20, [1], [0x30], page);
      await n.send(0x03, [1], [0x04], page);
      if (m.task === 'D110') await n.send(0x13, [...be16(rows), ...be16(cols)], [0x14], page);
      else await n.send(0x13, be16(rows), [0x14], page);
      await n.send(0x15, be16(copies), [0x16], page);
      await sendImage(0);
      await n.send(0xe3, [1], [0xe4], page);
      if (m.task === 'D110') await waitStatus(n, copies);
      else await waitPageIndex(n, copies);
    } else {
      await n.send(0x01, [1], [0x02]);
      for (let c = 0; c < copies; c++) {
        if (m.task === 'B21_L2B') {
          await n.poll(async () => (await n.send(0x03, [1], [0x04], page)).data[0] === 1, 500, 2500, 'sayfa başı');
        } else {
          await n.send(0x03, [1], [0x04], page);
        }
        await n.send(0x13, [...be16(rows), ...be16(cols)], [0x14], page);
        await sendImage(c);
        await n.send(0xe3, [1], [0xe4], page);
      }
      if (m.task === 'B21_L2B') {
        await n.poll(async () => (await n.send(0xe3, [1], [0xe4], page)).data[0] === 1, 500, 10000, 'sayfa sonu');
      }
      if (m.task === 'B21_V1') {
        await n.poll(async () => (await n.send(0xf3, [1], [0xf4], 5000)).data[0] === 1, 500, 60000, 'baskının bitmesi');
        o.onProgress(1);
        return;
      }
    }
    await n.send(0xf3, [1], [0xf4]);
    o.onProgress(1);
  } finally {
    n.close();
  }
}

// Yazıcı basılan sayfa sayısını bildirene kadar durumu sorar.
async function waitStatus(n, pages) {
  await n.poll(async () => {
    const st = await n.send(0xa3, [1], [0xb3], 5000);
    if (st.data.length === 10 && st.data[6]) {
      throw new Error(`Niimbot: ${NIIM_ERRORS[st.data[6]] || `yazıcı hatası ${st.data[6]}`}`);
    }
    return ((st.data[0] << 8) | st.data[1]) >= pages;
  }, 300, 60000, 'baskının bitmesi');
}

// Eski D11'ler her sayfadan sonra kendiliğinden sayfa numarası yollar.
async function waitPageIndex(n, pages) {
  for (;;) {
    const { data } = await n.wait([0xe0], 5000);
    if (((data[0] << 8) | data[1]) >= pages) return;
  }
}

// ---------- Ortak giriş ----------

const DRIVERS = {
  'phomemo-m110': phomemoM110,
  'phomemo-escpos': phomemoEscPos,
  'phomemo-d': phomemoD,
  p12: marklifeP,
  cat: catPrinter,
  niimbot,
};

// o: { copies, density (1-15), speed (1-5), media, transport: { chunk, delay, withResponse },
//      onProgress(0..1), log(text) }
export async function runJob(model, link, job, o) {
  const driver = DRIVERS[model.proto];
  if (!driver) throw new Error(`Bu yazıcı için sürücü yok: ${model.proto}`);
  const media = model.media.includes(o.media) ? o.media : model.media[0];
  await driver(link, job, { onProgress: () => {}, ...o, media, copies: Math.max(1, o.copies | 0) }, model);
}
