import assert from 'node:assert/strict';
import { buildJob, toHex, MEDIA } from '../js/protocol.js';
import { TEMPLATES, TEMPLATE_CATS, templateIndex, searchTemplates } from '../js/templates.js';
import { toGray, threshold, ditherFloydSteinberg, ditherAtkinson, ditherOrdered, halftone, edges, toMono, packRows, leftMargin, countBlack } from '../js/raster.js';

// 1) phomemo-tools M110 dökümündeki başlıkla aynı mı? (hız 5, koyuluk 15, aralıklı, 43 bayt x 240 satır)
{
  const data = new Uint8Array(43 * 240);
  const job = buildJob({ data, bytesPerLine: 43, lines: 240, speed: 5, density: 15, media: 'gap' });
  assert.equal(toHex(job.subarray(0, 19)), '1b 4e 0d 05 1b 4e 04 0f 1f 11 0a 1d 76 30 00 2b 00 f0 00');
  assert.equal(toHex(job.subarray(-8)), '1f f0 05 00 1f f0 03 00');
  assert.equal(job.length, 19 + 43 * 240 + 8);
}
// 2) 16 bit satır sayısı (50x80 mm = 640 satır) ve kağıt türleri
{
  const job = buildJob({ data: new Uint8Array(48 * 640), bytesPerLine: 48, lines: 640, media: 'continuous' });
  assert.equal(toHex(job.subarray(8, 19)), '1f 11 0b 1d 76 30 00 30 00 80 02');
  assert.equal(MEDIA.mark, 0x26);
  assert.throws(() => buildJob({ data: new Uint8Array(5), bytesPerLine: 48, lines: 1 }));
  // sınır dışı hız/koyuluk kırpılır
  const j2 = buildJob({ data: new Uint8Array(48), bytesPerLine: 48, lines: 1, speed: 99, density: 0 });
  assert.equal(j2[3], 5); assert.equal(j2[7], 1);
}
// 3) paketleme: 40 mm etiket (320 nokta) 384 noktalık kafada ortalanır -> soldan 32 nokta = 4 bayt
{
  const w = 320, hgt = 2;
  const mono = new Uint8Array(w * hgt);
  mono[0] = 1;            // satır 0, en soldaki nokta
  mono[w + 319] = 1;      // satır 1, en sağdaki nokta
  mono[9] = 1;            // satır 0, 10. nokta
  const left = leftMargin(w, 384, 'center', 0);
  assert.equal(left, 32);
  const p = packRows(mono, w, hgt, 384, left);
  assert.equal(p.bytesPerLine, 48); assert.equal(p.lines, 2); assert.equal(p.data.length, 96);
  assert.equal(p.data[4], 0x80);           // nokta 32 -> bayt 4, en yüksek bit
  assert.equal(p.data[5], 0x40);           // nokta 41 -> bayt 5, bit 6
  assert.equal(p.data[48 + 43], 0x01);     // nokta 351 -> bayt 43, en düşük bit
  assert.equal(p.data.reduce((a, b) => a + b, 0), 0x80 + 0x40 + 0x01);
}
// 4) 50 mm etiket (400 nokta) kafadan geniş: taşan noktalar atılır, bellek dışına yazılmaz
{
  const w = 400;
  const mono = new Uint8Array(w).fill(1);
  const left = leftMargin(w, 384, 'center', 0);
  assert.equal(left, -8);
  const p = packRows(mono, w, 1, 384, left);
  assert.equal(p.data.length, 48);
  assert.ok(p.data.every((b) => b === 0xff));
  assert.equal(leftMargin(320, 384, 'left', 3), 3);
  assert.equal(leftMargin(320, 384, 'right', 0), 64);
}
// 5) gri ton, eşik, dither
{
  const rgba = new Uint8ClampedArray([0,0,0,255, 255,255,255,255, 0,0,0,0, 128,128,128,255]);
  const g = toGray(rgba, 4, 1);
  assert.deepEqual(Array.from(g).map(Math.round), [0, 255, 255, 128]);   // saydam = beyaz
  assert.deepEqual(Array.from(threshold(g, 128)), [1, 0, 0, 0]);
  // %50 gri alan dither ile yaklaşık yarı yarıya siyah olmalı
  const gray = new Float32Array(64 * 64).fill(127.5);
  const d = ditherFloydSteinberg(gray, 64, 64);
  const ratio = countBlack(d) / d.length;
  assert.ok(ratio > 0.45 && ratio < 0.55, `oran ${ratio}`);
  assert.equal(countBlack(ditherFloydSteinberg(new Float32Array(100).fill(255), 10, 10)), 0);
  assert.equal(countBlack(ditherFloydSteinberg(new Float32Array(100).fill(0), 10, 10)), 100);
}
// 6) diğer siyah-beyaza çevirme yöntemleri
{
  const flat = (v) => new Float32Array(64 * 64).fill(v);
  for (const [name, fn] of [['atkinson', ditherAtkinson], ['bayer', ditherOrdered], ['gazete', halftone]]) {
    assert.equal(countBlack(fn(flat(255), 64, 64)), 0, `${name}: beyaz alan boş kalmalı`);
    assert.equal(countBlack(fn(flat(0), 64, 64)), 64 * 64, `${name}: siyah alan dolu olmalı`);
    const mid = countBlack(fn(flat(127.5), 64, 64)) / 4096;
    assert.ok(mid > 0.4 && mid < 0.6, `${name}: %50 gri için oran ${mid}`);
    const dark = countBlack(fn(flat(64), 64, 64)) / 4096;
    const light = countBlack(fn(flat(190), 64, 64)) / 4096;
    assert.ok(dark > mid && mid > light, `${name}: koyu alan daha çok nokta almalı (${dark}, ${mid}, ${light})`);
    // eşik yükseldikçe görüntü koyulaşır
    assert.ok(countBlack(fn(flat(127.5), 64, 64, 180)) > countBlack(fn(flat(127.5), 64, 64, 80)), `${name}: eşik`);
  }
  // çizgi: düz alanda hiçbir şey, ton geçişinde ince bir çizgi
  assert.equal(countBlack(edges(flat(100), 64, 64)), 0);
  const step = new Float32Array(64 * 64).map((_, i) => (i % 64 < 32 ? 0 : 255));
  const e = edges(step, 64, 64);
  const cols = new Set(); e.forEach((v, i) => { if (v) cols.add(i % 64); });
  assert.ok(cols.size >= 2 && cols.size <= 6 && [...cols].every((c) => c >= 28 && c <= 35), `kenar sütunları ${[...cols]}`);
  // toMono yöntemi adına göre seçer; bilinmeyen ad noktalıya düşer
  assert.deepEqual(Array.from(toMono(step, 64, 64, 'sharp', 128)), Array.from(threshold(step, 128)));
  assert.deepEqual(Array.from(toMono(flat(127.5), 64, 64, 'yok')), Array.from(ditherFloydSteinberg(flat(127.5), 64, 64)));
  assert.deepEqual(Array.from(toMono(flat(127.5), 64, 64, 'halftone')), Array.from(halftone(flat(127.5), 64, 64)));
}
// Şablon araması: yazım hatası, ek, Türkçe harfsiz yazım ve ilgili sözcükler
{
  const idx = templateIndex(TEMPLATES, TEMPLATE_CATS);
  const top = (q, n = 5) => searchTemplates(q, idx).slice(0, n).map((x) => x.t.name);
  const strong = (q) => searchTemplates(q, idx).filter((x) => x.strong).map((x) => x.t.name);
  assert.ok(top('baharat').every((n) => n.startsWith('Baharat')), top('baharat'));
  assert.deepEqual(top('bahrat'), top('baharat'));                        // bir harf eksik
  assert.ok(strong('baharatlar').length >= 5);                            // çoğul eki
  assert.equal(top('kedi mamasi', 1)[0], 'Kedi maması');                  // ı yerine i
  assert.ok(strong('koli').every((n) => /koli/i.test(n)), strong('koli'));
  assert.ok(!strong('koli').includes('Kalibrasyon'));
  // doğrudan eşleşme yoksa ilgili sözcükler benzer sonuç getirir, tam eşleşenler hep önde
  const hits = searchTemplates('hap', idx);
  assert.ok(hits.length > 0 && hits.some((x) => x.t.cat === 'saglik'));
  const s = searchTemplates('koli', idx);
  assert.ok(s.findIndex((x) => !x.strong) > s.findLastIndex((x) => x.strong));
  assert.equal(searchTemplates('xyzqw', idx).length, 0);
  assert.equal(searchTemplates(' ', idx).length, 0);
}
console.log('mantık testleri: hepsi geçti');
