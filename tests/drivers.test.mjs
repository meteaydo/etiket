// Yazıcı sürücülerinin ürettiği baytları ve Niimbot'un soru-cevap akışını sahte
// yazıcılarla dener. Çalıştırma: node tests/drivers.test.mjs
import assert from 'node:assert/strict';
import { MODELS, getModel, detectModel } from '../js/models.js';
import {
  scaleDensity, rotateCW, flipJob, prepareJob, runJob,
  catFrame, catStream, niimPacket, niimImagePackets, niimTask,
} from '../js/drivers.js';
import { buildJob } from '../js/protocol.js';

let passed = 0;
async function test(name, fn) {
  try {
    await fn();
    passed++;
    console.log(`ok  ${name}`);
  } catch (err) {
    console.error(`HATA  ${name}\n${err.stack}`);
    process.exitCode = 1;
  }
}

// Yazılanları kaydeden, istenirse yanıt veren sahte bağlantı.
function fakeLink(reply = () => []) {
  const listeners = new Set();
  const link = {
    writes: [],
    listen(fn) { listeners.add(fn); return () => listeners.delete(fn); },
    emit(bytes) { for (const fn of [...listeners]) fn(new Uint8Array(bytes)); },
    async write(bytes, { onProgress, gate } = {}) {
      if (gate) await gate();
      link.writes.push(Array.from(bytes));
      onProgress?.(1);
      for (const r of reply(Array.from(bytes), link)) setTimeout(() => link.emit(r), 1);
    },
  };
  return link;
}

const job = (bytesPerLine, lines, fill = 0) => ({ data: new Uint8Array(bytesPerLine * lines).fill(fill), bytesPerLine, lines });

// ---------- Modeller ----------

await test('her modelin gerekli alanları var', () => {
  const ids = new Set();
  for (const m of MODELS) {
    assert.ok(!ids.has(m.id), m.id);
    ids.add(m.id);
    for (const k of ['brand', 'name', 'proto', 'pack', 'head', 'media', 'presets', 'hint', 'match']) assert.ok(m[k] !== undefined, `${m.id}.${k}`);
    assert.ok(m.head % 8 === 0, m.id);
  }
  assert.equal(getModel('yok').id, 'm108');
});

await test('Bluetooth adından model tanınır', () => {
  const cases = {
    'B1-G925012345': 'niimbot-b', 'B21-C2B1234': 'niimbot-b', 'D110-A123': 'niimbot-d', 'D11-1234': 'niimbot-d',
    'GB01': 'cat', 'MX06': 'cat', 'M220': 'm220', 'M110': 'm110', 'M250-1': 'm221', 'D30_1234': 'd30',
    'Q30S': 'd30', 'P15_ABC': 'marklife-p', 'M108': 'm108',
    'Q199E52H0560003': '', 'B18-1': '', 'MXW01': '', 'D300': '', '': '',
  };
  for (const [name, id] of Object.entries(cases)) assert.equal(detectModel(name), id, name);
});

// ---------- Ortak yardımcılar ----------

await test('koyuluk ölçeği 10 → varsayılan, 1 → en açık, 15 → en koyu', () => {
  assert.equal(scaleDensity(10, 1, 3, 5), 3);
  assert.equal(scaleDensity(1, 1, 3, 5), 1);
  assert.equal(scaleDensity(15, 1, 3, 5), 5);
  assert.equal(scaleDensity(10, 1, 6, 8), 6);
  assert.equal(scaleDensity(15, 1, 2, 3), 3);
});

await test('saat yönünde döndürme', () => {
  // 3×2:  a b c / d e f  →  2×3:  d a / e b / f c
  const mono = Uint8Array.from([1, 0, 0, 0, 0, 1]); // a ve f dolu
  const r = rotateCW(mono, 3, 2);
  assert.equal(r.width, 2);
  assert.equal(r.height, 3);
  assert.deepEqual(Array.from(r.mono), [0, 1, 0, 0, 1, 0]);
});

await test('180° çevirme', () => {
  const j = { data: Uint8Array.from([0x80, 0x00, 0x00, 0x00]), bytesPerLine: 2, lines: 2 };
  assert.deepEqual(Array.from(flipJob(j).data), [0, 0, 0, 0x01]);
});

await test('kafa genişliğinde ve etiket genişliğinde paketleme', () => {
  const w = 16, hgt = 4;
  const mono = new Uint8Array(w * hgt).fill(1);
  const head = prepareJob(getModel('m108'), mono, w, hgt, { headDots: 384, flip: false }, 368);
  assert.equal(head.bytesPerLine, 48);
  assert.equal(head.data[46], 0xff);
  assert.equal(head.data[0], 0);
  const tape = prepareJob(getModel('d30'), mono, 20, 3, { headDots: 96, flip: false });
  assert.equal(tape.bytesPerLine, 1); // 3 nokta yükseklik → döndürülünce 3 nokta genişlik → 1 bayt
  assert.equal(tape.lines, 20);
  assert.equal(tape.data[0], 0xe0);
});

// ---------- Phomemo ----------

const opts = (extra = {}) => ({ copies: 1, density: 10, speed: 3, media: 'gap', transport: { chunk: 128, delay: 0 }, ...extra });

await test('M108 aynı baytları gönderir', async () => {
  const link = fakeLink();
  const j = job(48, 10, 0x0f);
  await runJob(getModel('m108'), link, j, opts());
  assert.deepEqual(link.writes, [Array.from(buildJob({ ...j, speed: 3, density: 10, media: 'gap' }))]);
});

await test('M220 ESC/POS sırası', async () => {
  const link = fakeLink();
  await runJob(getModel('m220'), link, job(72, 5), opts());
  const w = link.writes;
  assert.deepEqual(w[0], [0x1b, 0x40]);
  assert.deepEqual(w[1], [0x1b, 0x37, 7, 140, 2]);
  assert.deepEqual(w[2], [0x1d, 0x7c, 6]);
  assert.deepEqual(w[3], [0x1d, 0x76, 0x30, 0, 72, 0, 5, 0]);
  assert.equal(w[4].length, 360);
  assert.deepEqual(w[5], [0x1b, 0x4a, 32]);
});

await test('D30 sırası, sürekli şeritte kesici payı', async () => {
  const link = fakeLink();
  await runJob(getModel('d30'), link, job(12, 320), opts({ media: 'continuous' }));
  const w = link.writes;
  assert.deepEqual(w[0], [0x1b, 0x37, 7, 140, 2]);
  assert.deepEqual(w[1], [0x1f, 0x11, 0x0b]);
  assert.deepEqual(w[2], [0x1b, 0x40, 0x1d, 0x76, 0x30, 0, 12, 0, (320 + 88) & 0xff, (320 + 88) >> 8]);
  assert.equal(w[3].length, 12 * (320 + 88));
  assert.deepEqual(w[4], [0x1b, 0x64, 0]);
});

await test('desteklenmeyen kağıt türünde modelin ilk türü kullanılır', async () => {
  const link = fakeLink();
  await runJob(getModel('d30'), link, job(12, 8), opts({ media: 'mark' }));
  assert.deepEqual(link.writes[1], [0x1f, 0x11, 0x0a]);
});

// ---------- Marklife ----------

await test('Marklife P12/P15 sırası', async () => {
  const link = fakeLink((b) => (b[0] === 0x1f && b[2] !== 0x02 ? [[0x01, 0x01]] : []));
  await runJob(getModel('marklife-p'), link, job(12, 240), opts());
  const w = link.writes;
  assert.deepEqual(w[0], [0x1f, 0x11, 0x38]);
  assert.equal(w.length, 6 + 1 + 2 + 2);
  assert.deepEqual(w[6], [0x1f, 0x11, 0x02, 3]);
  assert.deepEqual(w[7], [0x1b, 0x40, 0x1d, 0x76, 0x30, 0, 12, 0, 240, 0]);
  assert.deepEqual(w[9], [0x1b, 0x64, 0x0d]);
  assert.deepEqual(w[10], [0x1b, 0x64, 0x0d]);
});

// ---------- Kedi yazıcılar ----------

await test('kedi yazıcı çerçeveleri rbaron/catprinter ile aynı', () => {
  assert.deepEqual(catFrame(0xa3, [0]), [0x51, 0x78, 0xa3, 0, 1, 0, 0, 0, 0xff]);
  assert.deepEqual(catFrame(0xa4, [0x32]), [0x51, 0x78, 0xa4, 0, 1, 0, 0x32, 0x9e, 0xff]);
  assert.deepEqual(catFrame(0xa6, [0xaa, 0x55, 0x17, 0x38, 0x44, 0x5f, 0x5f, 0x5f, 0x44, 0x38, 0x2c]),
    [0x51, 0x78, 0xa6, 0, 11, 0, 0xaa, 0x55, 0x17, 0x38, 0x44, 0x5f, 0x5f, 0x5f, 0x44, 0x38, 0x2c, 0xa1, 0xff]);
  assert.deepEqual(catFrame(0xa6, [0xaa, 0x55, 0x17, 0, 0, 0, 0, 0, 0, 0, 0x17]),
    [0x51, 0x78, 0xa6, 0, 11, 0, 0xaa, 0x55, 0x17, 0, 0, 0, 0, 0, 0, 0, 0x17, 0x11, 0xff]);
  assert.deepEqual(catFrame(0xa1, [0x30, 0]), [0x51, 0x78, 0xa1, 0, 2, 0, 0x30, 0, 0xf9, 0xff]);
});

await test('kedi yazıcı satırları ters bit sırasıyla gider', () => {
  const j = job(48, 1);
  j.data[0] = 0x80; // en soldaki nokta
  const s = Array.from(catStream(j, 0x6000));
  const at = s.findIndex((b, i) => b === 0x51 && s[i + 1] === 0x78 && s[i + 2] === 0xa2);
  assert.equal(s[at + 4], 48);
  assert.equal(s[at + 6], 0x01);
});

await test('kedi yazıcı "dur" bildiriminde bekler', async () => {
  // Gerçek bağlantı gibi her paketten önce gate'i bekleyen sahte bağlantı.
  const link = fakeLink();
  let chunks = 0;
  link.write = async (bytes, { gate } = {}) => {
    for (let i = 0; i < bytes.length; i += 128) {
      if (gate) await gate();
      chunks++;
      if (chunks === 1) {
        link.emit([0x51, 0x78, 0xae, 0x01, 0x01, 0x00, 0x10, 0x70, 0xff]); // dur
        setTimeout(() => link.emit([0x51, 0x78, 0xae, 0x01, 0x01, 0x00, 0x00, 0x00, 0xff]), 200); // devam
      }
    }
  };
  const t = Date.now();
  await runJob(getModel('cat'), link, job(48, 50), opts({ media: 'continuous' }));
  assert.ok(Date.now() - t >= 180, 'duraklamada beklemedi');
  assert.ok(chunks > 10);
});

// ---------- Niimbot ----------

await test('Niimbot paket biçimi', () => {
  assert.deepEqual(Array.from(niimPacket(0xc1, [1])), [0x03, 0x55, 0x55, 0xc1, 0x01, 0x01, 0xc1, 0xaa, 0xaa]);
  assert.deepEqual(Array.from(niimPacket(0x21, [3])), [0x55, 0x55, 0x21, 0x01, 0x03, 0x23, 0xaa, 0xaa]);
});

await test('Niimbot görüntü paketleri', () => {
  const j = job(48, 450);
  for (let y = 10; y < 20; y++) j.data[y * 48] = 0xff;      // 10 aynı satır, 8 nokta
  j.data[30 * 48 + 47] = 0x01;                              // tek noktalı satır
  const pk = niimImagePackets(j, { head: 384 });
  assert.deepEqual(pk[0], { cmd: 0x84, data: [0, 0, 10] }); // ilk 10 boş satır
  assert.deepEqual(pk[1].data.slice(0, 6), [0, 10, 8, 0, 0, 10]); // 8 nokta ilk üçte birde, 10 tekrar
  assert.equal(pk[1].cmd, 0x85);
  assert.equal(pk[1].data.length, 6 + 48);
  assert.deepEqual(pk[2], { cmd: 0x84, data: [0, 20, 10] });
  assert.deepEqual(pk[3], { cmd: 0x83, data: [0, 30, 0, 0, 1, 1, 0x01, 0x7f] }); // nokta 383
  // 200 satırda bir zincir kesilir, kontrol satırı istenmediği için paket yok
  assert.deepEqual(pk[4], { cmd: 0x84, data: [0, 31, 169] });
  assert.deepEqual(pk[5], { cmd: 0x84, data: [0, 200, 200] });
  assert.deepEqual(pk[6], { cmd: 0x84, data: [1, 144, 50] });
  const plain = niimImagePackets(j, { head: 384, countsMode: 'total', checkLines: true });
  assert.deepEqual(plain[1].data.slice(0, 6), [0, 10, 0, 8, 0, 10]);
  assert.ok(plain.some((p) => p.cmd === 0x86 && p.data[0] === 0 && p.data[1] === 199));
});

await test('Niimbot model kodundan baskı sırası', () => {
  assert.equal(niimTask(4096, 3).task, 'B1');
  assert.equal(niimTask(768, 0).task, 'B21_V1');
  assert.equal(niimTask(2304, 3).task, 'D110');
  assert.equal(niimTask(512, 0).task, 'D11_V1');
  assert.equal(niimTask(512, 1).task, 'D110');
  assert.equal(niimTask(4097, 4), null); // B1 Pro, 300 dpi
  assert.equal(niimTask(2320, 4), null);
});

// Sahte Niimbot: gelen paketi çözer, modeline göre yanıtlar.
function niimbot(id, { connect = 3, statusVersion = [2, 4], onPacket } = {}) {
  const log = [];
  let printed = 0;
  let copies = 1;
  let endPolls = 0;
  const pkt = (cmd, data) => Array.from(niimPacket(cmd, data));
  const link = fakeLink((b) => {
    const off = b[0] === 0x03 ? 1 : 0;
    const cmd = b[off + 2];
    const data = b.slice(off + 4, off + 4 + b[off + 3]);
    log.push(cmd);
    onPacket?.(cmd, data);
    switch (cmd) {
      case 0xc1: return [pkt(0xc2, [connect])];
      case 0xa5: return [pkt(0xb5, [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, ...statusVersion])];
      case 0x40: return [pkt(0x48, [id >> 8, id & 0xff])];
      case 0x21: return [pkt(0x31, [1])];
      case 0x23: return [pkt(0x33, [1])];
      case 0x01: if (data.length > 1) copies = (data[0] << 8) | data[1]; return [pkt(0x02, [1])];
      case 0x20: return [pkt(0x30, [1])];
      case 0x03: return [pkt(0x04, [1])];
      case 0x13: if (data.length >= 6) copies = (data[4] << 8) | data[5]; return [pkt(0x14, [1])];
      case 0x15: copies = (data[0] << 8) | data[1]; return [pkt(0x16, [1])];
      case 0x86: return [pkt(0xd3, [1])];
      case 0xe3:
        printed = copies;
        return id === 512 ? [pkt(0xe4, [1]), pkt(0xe0, [0, copies])] : [pkt(0xe4, [1])];
      case 0xa3: return [pkt(0xb3, [printed >> 8, printed & 0xff, 100, 100])];
      case 0xf3: endPolls++; return [pkt(0xf4, [id === 768 && endPolls < 2 ? 0 : 1])];
      default: return [];
    }
  });
  return { link, log };
}

const nOpts = (extra = {}) => opts({ copies: 2, ...extra });

await test('Niimbot B1 akışı', async () => {
  const { link, log } = niimbot(4096);
  let last = 0;
  await runJob(getModel('niimbot-b'), link, job(48, 240, 0x0f), nOpts({ onProgress: (p) => { last = p; } }));
  const head = log.filter((c) => ![0x83, 0x84, 0x85].includes(c));
  assert.deepEqual(head.slice(0, 9), [0xc1, 0xa5, 0x40, 0x21, 0x23, 0x01, 0x03, 0x13, 0xe3]);
  assert.equal(head.at(-1), 0xf3);
  assert.ok(head.includes(0xa3));
  const start = link.writes.find((w) => w[2] === 0x01);
  assert.deepEqual(start.slice(4, 11), [0, 2, 0, 0, 0, 0, 0]);
  const size = link.writes.find((w) => w[2] === 0x13);
  assert.deepEqual(size.slice(4, 10), [0, 240, 1, 128, 0, 2]); // 240 satır, 384 sütun, 2 adet
  assert.equal(last, 1);
});

await test('Niimbot D110 akışı', async () => {
  const { link, log } = niimbot(2304);
  await runJob(getModel('niimbot-d'), link, job(12, 320, 0x0f), nOpts());
  const head = log.filter((c) => ![0x83, 0x84, 0x85].includes(c));
  assert.deepEqual(head.slice(0, 10), [0xc1, 0xa5, 0x40, 0x21, 0x23, 0x01, 0x20, 0x03, 0x13, 0x15]);
  const density = link.writes.find((w) => w[2] === 0x21);
  assert.equal(density[4], 2);
});

await test('eski Niimbot D11 sayfa numarasını bekler', async () => {
  const { link, log } = niimbot(512, { connect: 1 });
  await runJob(getModel('niimbot-d'), link, job(12, 100, 0x0f), nOpts());
  const size = link.writes.find((w) => w[2] === 0x13);
  assert.equal(size[3], 2); // yalnızca satır sayısı
  assert.ok(!log.includes(0xa5));
  assert.equal(log.at(-1), 0xf3);
});

await test('Niimbot B21 (eski) her adedi ayrı sayfa basar, kontrol satırı yollar', async () => {
  const { link, log } = niimbot(768, { connect: 1 });
  await runJob(getModel('niimbot-b'), link, job(48, 450, 0x0f), nOpts());
  assert.equal(log.filter((c) => c === 0x03).length, 2);
  assert.ok(log.includes(0x86));
  assert.equal(log.filter((c) => c === 0xf3).length, 2); // bitene kadar yoklar
});

await test('Niimbot yanlış model seçiliyse anlaşılır hata', async () => {
  const { link } = niimbot(2304);
  await assert.rejects(runJob(getModel('niimbot-b'), link, job(12, 10), nOpts()), /D11 \/ D110/);
});

await test('Niimbot desteklenmeyen model', async () => {
  const { link } = niimbot(4097, { statusVersion: [3, 0] });
  await assert.rejects(runJob(getModel('niimbot-b'), link, job(48, 10), nOpts()), /desteklenmiyor/);
});

await test('Niimbot hata paketi Türkçe açıklanır', async () => {
  const pkt = (cmd, data) => Array.from(niimPacket(cmd, data));
  const { link } = niimbot(4096, {
    onPacket: (cmd) => { if (cmd === 0x23) setTimeout(() => link.emit(pkt(0xdb, [0x02])), 0); },
  });
  await assert.rejects(runJob(getModel('niimbot-b'), link, job(48, 10), nOpts()), /etiket bitti/);
});

console.log(`\n${passed} test geçti`);
