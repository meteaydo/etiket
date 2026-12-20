// Kesim çizgileri: konumlar, desen, döşeme. Çalıştırma: node tests/cuts.test.mjs
import assert from 'node:assert/strict';
import { cutsOf, cutPositions, cutSegments, cutRects, drawCutsMono, tileMono, CUT_WIDTH } from '../js/cuts.js';

// bölme yok / geçersiz
assert.equal(cutsOf({}), null);
assert.equal(cutsOf({ cuts: { cols: 1, rows: 1 } }), null);
assert.deepEqual(cutsOf({ cuts: { cols: 2, rows: 2 } }), { cols: 2, rows: 2, style: 'dot', repeat: false });
assert.deepEqual(cutsOf({ cuts: { cols: 9, rows: 0, style: 'x', repeat: 1 } }), { cols: 6, rows: 1, style: 'dot', repeat: true });

// 40 mm (320 nokta) iki parçaya: çizgi 160. noktada ortalanır
assert.deepEqual(cutPositions(320, 2), [159]);
assert.deepEqual(cutPositions(320, 4), [79, 159, 239]);
assert.deepEqual(cutPositions(320, 1), []);

// desen ortalanır, kenarlardan taşmaz, aralar eşit
for (const style of ['dot', 'dash']) {
  for (const len of [96, 240, 241, 320]) {
    const seg = cutSegments(len, style);
    assert.ok(seg.length > 3);
    const first = seg[0][0];
    const last = seg.at(-1)[0] + seg.at(-1)[1];
    assert.ok(first >= 0 && last <= len, `${style} ${len}`);
    assert.ok(Math.abs(first - (len - last)) <= 1, `${style} ${len} ortalı değil: ${first} / ${len - last}`);
  }
}
assert.equal(cutSegments(240, 'dot')[0][1], 2);
assert.equal(cutSegments(240, 'dash')[0][1], 10);

// 2 × 2 bölme: bir dikey, bir yatay çizgi
const rects = cutRects(320, 240, 2, 2, 'dot');
assert.ok(rects.every(([x, y, w, h]) => x >= 0 && y >= 0 && x + w <= 320 && y + h <= 240));
assert.ok(rects.some(([x, , w]) => x === 159 && w === CUT_WIDTH));
assert.ok(rects.some(([, y, , h]) => y === 119 && h === CUT_WIDTH));

// tek renkli veriye çizim: çizgi sütununda siyah noktalar var, başka yerde yok
{
  const W = 320, H = 240;
  const m = drawCutsMono(new Uint8Array(W * H), W, H, 2, 1, 'dot');
  let inLine = 0, outside = 0;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    if (!m[y * W + x]) continue;
    if (x === 159 || x === 160) inLine++; else outside++;
  }
  assert.equal(outside, 0);
  assert.ok(inLine > H / 3 && inLine < H * 2 * 0.5, inLine); // noktalı: üçte biri dolu
}

// döşeme: 2 × 2 kopya, her kopya aynı
{
  const w = 4, h = 3;
  const cell = Uint8Array.from([1, 0, 0, 1, 0, 1, 0, 0, 0, 0, 1, 1]);
  const t = tileMono(cell, w, h, 2, 2);
  assert.equal(t.width, 8); assert.equal(t.height, 6);
  for (let y = 0; y < 6; y++) for (let x = 0; x < 8; x++) {
    assert.equal(t.mono[y * 8 + x], cell[(y % h) * w + (x % w)]);
  }
}

console.log('Kesim çizgisi testleri: hepsi geçti');
