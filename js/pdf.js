// Etiketi PDF olarak kaydetme: tek etiket ya da A4/A5/A6 kağıda döşenmiş etiketler.
//
// Etiket bir kez yüksek çözünürlüklü gri tonlu resim olarak gömülür ve sayfadaki her
// yerde aynı resim kullanılır; bu yüzden dolu bir A4 sayfası bile küçük bir dosyadır.
// Dış kütüphane yok: PDF elle yazılır, resim tarayıcının kendi sıkıştırmasıyla (deflate) küçülür.

export const PAPERS = {
  label: { name: 'Tek etiket' },
  a4: { name: 'A4', size: [210, 297] },
  a5: { name: 'A5', size: [148, 210] },
  a6: { name: 'A6', size: [105, 148] },
};

// Etiketin kağıda dizilişi. Ölçüler mm; konumlar sayfanın sol üst köşesinden.
// orientation: 'auto' (daha çok etiket sığan yön, eşitse dikey), 'portrait', 'landscape'.
// margin: bütün kenarlar için tek sayı ya da { top, right, bottom, left } (mm, sayfanın son
// yönüne göre). gap: etiketler arası tek sayı ya da { x, y } (yatay, dikey).
// align: 'center' ızgarayı kenar boşluklarının içinde ortalar; 'start' sol üst köşeye dayar
// (hazır kesilmiş A4 etiket kâğıtlarında etiketler tam ölçüyle yerine oturur).
export function sheetLayout({ paper, label, margin = 8, gap = 2, orientation = 'auto', align = 'center' }) {
  const [lw, lh] = label;
  if (paper === 'label' || !PAPERS[paper]?.size) {
    return { pageW: lw, pageH: lh, cols: 1, rows: 1, perPage: 1, cells: [{ x: 0, y: 0 }], orientation: 'label' };
  }
  const m = typeof margin === 'number'
    ? { top: margin, right: margin, bottom: margin, left: margin }
    : { top: 8, right: 8, bottom: 8, left: 8, ...margin };
  const gx = typeof gap === 'number' ? gap : (gap?.x ?? 2);
  const gy = typeof gap === 'number' ? gap : (gap?.y ?? 2);
  const [a, b] = PAPERS[paper].size;
  const fit = (W, H) => {
    const cols = Math.max(0, Math.floor((W - m.left - m.right + gx) / (lw + gx) + 1e-9));
    const rows = Math.max(0, Math.floor((H - m.top - m.bottom + gy) / (lh + gy) + 1e-9));
    return { cols, rows, perPage: cols * rows };
  };
  const portrait = { pageW: a, pageH: b, orientation: 'portrait', ...fit(a, b) };
  const landscape = { pageW: b, pageH: a, orientation: 'landscape', ...fit(b, a) };
  const pick = orientation === 'portrait' ? portrait
    : orientation === 'landscape' ? landscape
      : (landscape.perPage > portrait.perPage ? landscape : portrait);
  const gridW = pick.cols * lw + Math.max(0, pick.cols - 1) * gx;
  const gridH = pick.rows * lh + Math.max(0, pick.rows - 1) * gy;
  const start = align === 'start';
  const x0 = m.left + (start ? 0 : Math.max(0, pick.pageW - m.left - m.right - gridW) / 2);
  const y0 = m.top + (start ? 0 : Math.max(0, pick.pageH - m.top - m.bottom - gridH) / 2);
  const cells = [];
  for (let r = 0; r < pick.rows; r++) {
    for (let c = 0; c < pick.cols; c++) cells.push({ x: x0 + c * (lw + gx), y: y0 + r * (lh + gy) });
  }
  return { ...pick, cells, margins: m, gapX: gx, gapY: gy };
}

// Kaç sayfa, her sayfada kaç etiket. count yoksa ya da 0 ise tek sayfa doldurulur.
export function pagesFor(layout, count) {
  const per = layout.perPage;
  if (!per) return [];
  if (!count) return [per];
  const pages = [];
  for (let left = count; left > 0; left -= per) pages.push(Math.min(per, left));
  return pages;
}

// ---------- PDF yazımı ----------

const PT = 72 / 25.4; // 1 mm = 2.8346 pt
const num = (v) => (Math.round(v * 1000) / 1000).toString();
const enc = new TextEncoder();

async function deflate(bytes) {
  const stream = new Blob([bytes]).stream().pipeThrough(new CompressionStream('deflate'));
  return new Uint8Array(await new Response(stream).arrayBuffer());
}

// RGBA piksellerini gri tona çevirir (etiketler siyah-beyaz ağırlıklıdır).
export function toGrayBytes(rgba, width, height) {
  const out = new Uint8Array(width * height);
  for (let i = 0, p = 0; i < out.length; i++, p += 4) {
    const a = rgba[p + 3] / 255;
    const y = 0.299 * rgba[p] + 0.587 * rgba[p + 1] + 0.114 * rgba[p + 2];
    out[i] = Math.round(y * a + 255 * (1 - a)); // saydam yerler beyaz
  }
  return out;
}

// image: { width, height, gray } etiket resmi; label: [w, h] mm; pages: her sayfadaki etiket sayısı.
// cutLines: her etiketin çevresine ince kesim çizgisi.
// images: her etiket ayrı resimse (ör. sıra numaralı) sırayla resimler; yoksa tek resim (image)
// bütün etiketlerde kullanılır. Resimler bir kez gömülür, sayfalar onlara başvurur.
export async function makePdf({ image, images, label, layout, pages, cutLines = false, title = 'Etiket' }) {
  const [lw, lh] = label;
  const H = layout.pageH;
  const objects = []; // her biri Uint8Array parçaları
  const add = (parts) => { objects.push(parts); return objects.length; };
  const str = (s) => enc.encode(s);
  const list = images && images.length ? images : [image];

  let next = 0; // sıradaki etiketin numarası (bütün sayfalarda)
  const imgFor = () => Math.min(list.length - 1, list.length > 1 ? next++ : 0);
  const pageIds = [];
  const contentFor = (n) => {
    const ops = [];
    const used = new Set();
    for (let i = 0; i < n; i++) {
      const { x, y } = layout.cells[i];
      const px = x * PT;
      const py = (H - y - lh) * PT;
      const k = imgFor();
      used.add(k);
      ops.push(`q ${num(lw * PT)} 0 0 ${num(lh * PT)} ${num(px)} ${num(py)} cm /Im${k} Do Q`);
    }
    if (cutLines) {
      ops.push('q 0.35 w 0.55 G [2.5 2] 0 d');
      for (let i = 0; i < n; i++) {
        const { x, y } = layout.cells[i];
        ops.push(`${num(x * PT)} ${num((H - y - lh) * PT)} ${num(lw * PT)} ${num(lh * PT)} re S`);
      }
      ops.push('Q');
    }
    return { bytes: str(ops.join('\n')), used };
  };

  // 1 katalog, 2 sayfalar, sonra resimler, sonra her sayfa için içerik + sayfa
  add(null);
  add(null);
  const imageIds = [];
  for (const img of list) {
    if (img.jpeg) { // renkli: JPEG olduğu gibi gömülür (fotoğrafta dosya küçük kalır)
      imageIds.push(add([str(`<< /Type /XObject /Subtype /Image /Width ${img.width} /Height ${img.height} `
        + `/ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${img.jpeg.length} >>\nstream\n`),
      img.jpeg, str('\nendstream')]));
      continue;
    }
    const data = await deflate(img.gray);
    imageIds.push(add([str(`<< /Type /XObject /Subtype /Image /Width ${img.width} /Height ${img.height} `
      + `/ColorSpace /DeviceGray /BitsPerComponent 8 /Filter /FlateDecode /Length ${data.length} >>\nstream\n`),
    data, str('\nendstream')]));
  }
  for (const n of pages) {
    const { bytes, used } = contentFor(n);
    const content = await deflate(bytes);
    const contentId = add([str(`<< /Length ${content.length} /Filter /FlateDecode >>\nstream\n`), content, str('\nendstream')]);
    const xobjects = [...used].map((k) => `/Im${k} ${imageIds[k]} 0 R`).join(' ');
    const pageId = add([str(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${num(layout.pageW * PT)} ${num(H * PT)}] `
      + `/Resources << /XObject << ${xobjects} >> >> /Contents ${contentId} 0 R >>`)]);
    pageIds.push(pageId);
  }
  objects[0] = [str('<< /Type /Catalog /Pages 2 0 R >>')];
  objects[1] = [str(`<< /Type /Pages /Kids [${pageIds.map((id) => `${id} 0 R`).join(' ')}] /Count ${pageIds.length} >>`)];
  // Başlık yalnızca ASCII olarak yazılır (Türkçe harfler sadeleştirilir).
  const ascii = String(title).normalize('NFKD').replace(/ı/g, 'i').replace(/İ/g, 'I')
    .replace(/[^\x20-\x7e]/g, '').replace(/[()\\]/g, '');
  const infoId = add([str(`<< /Title (${ascii}) /Producer (Etiket Yazici) >>`)]);

  const chunks = [str('%PDF-1.4\n%\xe2\xe3\xcf\xd3\n')];
  let offset = chunks[0].length;
  const offsets = [];
  objects.forEach((parts, i) => {
    offsets.push(offset);
    const head = str(`${i + 1} 0 obj\n`);
    const tail = str('\nendobj\n');
    for (const p of [head, ...parts, tail]) {
      chunks.push(p);
      offset += p.length;
    }
  });
  const xref = [`xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`,
    ...offsets.map((o) => `${String(o).padStart(10, '0')} 00000 n \n`),
    `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R /Info ${infoId} 0 R >>\nstartxref\n${offset}\n%%EOF\n`].join('');
  chunks.push(str(xref));
  return new Blob(chunks, { type: 'application/pdf' });
}
