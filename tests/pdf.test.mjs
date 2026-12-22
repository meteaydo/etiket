// PDF dışa aktarma: kağıda diziliş hesabı ve PDF dosyasının yapısı.
// Çalıştırma: node tests/pdf.test.mjs   (ilk argüman verilirse örnek PDF'ler o klasöre yazılır)
import assert from 'node:assert/strict';
import { writeFileSync, mkdirSync } from 'node:fs';
import { PAPERS, sheetLayout, pagesFor, makePdf, toGrayBytes } from '../js/pdf.js';

const outDir = process.argv[2];

// ---------- diziliş ----------
{
  // 50×30 etiket A4'te: dikey 3×8 = 24 (8 mm kenar, 2 mm ara), yatay 5×6 = 30 → otomatik yatay
  const p = sheetLayout({ paper: 'a4', label: [50, 30], margin: 8, gap: 2, orientation: 'portrait' });
  assert.deepEqual([p.cols, p.rows, p.perPage, p.pageW, p.pageH], [3, 8, 24, 210, 297]);
  const l = sheetLayout({ paper: 'a4', label: [50, 30], margin: 8, gap: 2, orientation: 'landscape' });
  assert.deepEqual([l.cols, l.rows, l.perPage], [5, 6, 30]);
  const a = sheetLayout({ paper: 'a4', label: [50, 30], margin: 8, gap: 2 });
  assert.equal(a.orientation, 'landscape');
  // ızgara ortalanır, etiketler kenar boşluğunun içinde ve üst üste binmez
  const gridW = 3 * 50 + 2 * 2;
  assert.equal(p.cells[0].x, (210 - gridW) / 2);
  for (const c of p.cells) {
    assert.ok(c.x >= 8 - 1e-9 && c.x + 50 <= 210 - 8 + 1e-9 && c.y >= 8 - 1e-9 && c.y + 30 <= 297 - 8 + 1e-9);
  }
  assert.equal(p.cells[1].x - p.cells[0].x, 52);
  assert.equal(p.cells[3].y - p.cells[0].y, 32);
  // eşitlikte dikey
  const sq = sheetLayout({ paper: 'a6', label: [40, 40], margin: 5, gap: 0 });
  assert.equal(sq.orientation, 'portrait');
  // tam sığan: 3 × 70 mm = 210 mm, kenar ve ara 0
  assert.equal(sheetLayout({ paper: 'a4', label: [70, 37], margin: 0, gap: 0, orientation: 'portrait' }).cols, 3);
  // sığmayan
  assert.equal(sheetLayout({ paper: 'a6', label: [150, 120], margin: 5, gap: 2 }).perPage, 0);
  // tek etiket: sayfa etiket boyunda
  const one = sheetLayout({ paper: 'label', label: [40, 12] });
  assert.deepEqual([one.pageW, one.pageH, one.perPage], [40, 12, 1]);
  assert.deepEqual(Object.keys(PAPERS), ['label', 'a4', 'a5', 'a6']);
}
{
  // her kenar ayrı, ara yatay/dikey ayrı; sol üst yerleşimde ilk etiket tam kenar boşluğunda
  const m = { top: 15, right: 5, bottom: 20, left: 10 };
  const p = sheetLayout({ paper: 'a4', label: [50, 30], margin: m, gap: { x: 4, y: 1 }, orientation: 'portrait', align: 'start' });
  assert.equal(p.cols, Math.floor((210 - 15 + 4) / 54));  // 3
  assert.equal(p.rows, Math.floor((297 - 35 + 1) / 31));  // 8
  assert.deepEqual(p.cells[0], { x: 10, y: 15 });
  assert.equal(p.cells[1].x - p.cells[0].x, 54);
  assert.equal(p.cells[p.cols].y - p.cells[0].y, 31);
  for (const c of p.cells) assert.ok(c.x + 50 <= 210 - 5 + 1e-9 && c.y + 30 <= 297 - 20 + 1e-9);
  // ortala: kenar boşluklarının içinde ortalanır (sol ile sağ arasındaki pay eşit)
  const q = sheetLayout({ paper: 'a4', label: [50, 30], margin: m, gap: { x: 4, y: 1 }, orientation: 'portrait' });
  const gridW = q.cols * 50 + (q.cols - 1) * 4;
  assert.ok(Math.abs((q.cells[0].x - 10) - (210 - 5 - (q.cells[0].x + gridW))) < 1e-9);
  // eski çağrı (tek sayı) aynı sonucu verir
  assert.deepEqual(sheetLayout({ paper: 'a5', label: [40, 30], margin: 6, gap: 3 }).cells,
    sheetLayout({ paper: 'a5', label: [40, 30], margin: { top: 6, right: 6, bottom: 6, left: 6 }, gap: { x: 3, y: 3 } }).cells);
}
{
  const p = sheetLayout({ paper: 'a4', label: [50, 30], orientation: 'portrait' });
  assert.deepEqual(pagesFor(p, 0), [24]);
  assert.deepEqual(pagesFor(p, 50), [24, 24, 2]);
  assert.deepEqual(pagesFor(p, 24), [24]);
  assert.deepEqual(pagesFor({ perPage: 0 }, 5), []);
}
{
  const g = toGrayBytes(Uint8ClampedArray.from([0, 0, 0, 255, 255, 255, 255, 255, 0, 0, 0, 0, 255, 0, 0, 255]), 4, 1);
  assert.deepEqual(Array.from(g), [0, 255, 255, 76]); // siyah, beyaz, saydam → beyaz, kırmızı → gri
}

// ---------- PDF ----------
function fakeImage(w, h) {
  const gray = new Uint8Array(w * h).fill(255);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    if (x < 6 || y < 6 || x >= w - 6 || y >= h - 6 || (x > w * 0.2 && x < w * 0.8 && y > h * 0.4 && y < h * 0.6)) gray[y * w + x] = 0;
  }
  return { width: w, height: h, gray };
}
const text = async (blob) => Buffer.from(await blob.arrayBuffer()).toString('latin1');

{
  const label = [50, 30];
  const layout = sheetLayout({ paper: 'a4', label, orientation: 'portrait' });
  const pages = pagesFor(layout, 30);
  const blob = await makePdf({ image: fakeImage(600, 360), label, layout, pages, cutLines: true, title: 'Baharat kavanozu (ılık)' });
  assert.equal(blob.type, 'application/pdf');
  const s = await text(blob);
  assert.ok(s.startsWith('%PDF-1.4'));
  assert.ok(s.trimEnd().endsWith('%%EOF'));
  assert.equal((s.match(/\/Type \/Page /g) || []).length, 2);
  assert.match(s, /\/Count 2 /);
  assert.match(s, /\/MediaBox \[0 0 595\.276 841\.89\]/);
  assert.equal((s.match(/\/Subtype \/Image/g) || []).length, 1, 'resim bir kez gömülmeli');
  assert.match(s, /\/Title \(Baharat kavanozu ilik\)/);
  // xref'teki konumlar gerçekten nesnelerin başını gösterir
  const start = Number(s.match(/startxref\n(\d+)/)[1]);
  assert.ok(s.slice(start).startsWith('xref'));
  const offs = [...s.slice(start).matchAll(/^(\d{10}) 00000 n $/gm)].map((m) => Number(m[1]));
  offs.forEach((o, i) => assert.ok(s.slice(o).startsWith(`${i + 1} 0 obj`), `nesne ${i + 1}`));
  // dolu bir A4 sayfası küçük kalır
  assert.ok(blob.size < 60000, `${blob.size} bayt`);
  if (outDir) {
    mkdirSync(outDir, { recursive: true });
    writeFileSync(`${outDir}/a4.pdf`, Buffer.from(await blob.arrayBuffer()));
    const one = sheetLayout({ paper: 'label', label: [40, 12] });
    const b2 = await makePdf({ image: fakeImage(480, 144), label: [40, 12], layout: one, pages: [1, 1, 1] });
    writeFileSync(`${outDir}/tek.pdf`, Buffer.from(await b2.arrayBuffer()));
  }
}

console.log('PDF testleri: hepsi geçti');
