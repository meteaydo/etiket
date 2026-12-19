// Phomemo M110 ailesi (M108 / M110 / M120) yazdırma protokolü.
// Kaynak: phomemo-tools projesindeki M110 paket dökümü (ESC/POS türevi komutlar).
//
//   1b 4e 0d <hız 1-5>          baskı hızı
//   1b 4e 04 <yoğunluk 1-15>    baskı koyuluğu
//   1f 11 <kağıt türü>          0a aralıklı etiket, 0b sürekli rulo, 26 siyah işaretli
//   1d 76 30 00 wL wH hL hH     raster görüntü: satır başına bayt, satır sayısı
//   ...görüntü verisi (1 bit = 1 nokta, 1 = siyah, soldaki nokta en yüksek bit)
//   1f f0 05 00  1f f0 03 00    işi bitir, etiketi kesme hizasına sür

export const MEDIA = {
  gap: 0x0a,
  continuous: 0x0b,
  mark: 0x26,
};

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, Math.round(Number(v) || lo)));

export function buildJob({ data, bytesPerLine, lines, speed = 3, density = 10, media = 'gap' }) {
  if (data.length !== bytesPerLine * lines) {
    throw new Error(`Görüntü verisi ${bytesPerLine * lines} bayt olmalı, ${data.length} bayt geldi`);
  }
  if (lines < 1 || lines > 0xffff) throw new Error('Satır sayısı 1 ile 65535 arasında olmalı');
  if (!(media in MEDIA)) throw new Error(`Bilinmeyen kağıt türü: ${media}`);

  const header = [
    0x1b, 0x4e, 0x0d, clamp(speed, 1, 5),
    0x1b, 0x4e, 0x04, clamp(density, 1, 15),
    0x1f, 0x11, MEDIA[media],
    0x1d, 0x76, 0x30, 0x00,
    bytesPerLine & 0xff, bytesPerLine >> 8,
    lines & 0xff, lines >> 8,
  ];
  const footer = [0x1f, 0xf0, 0x05, 0x00, 0x1f, 0xf0, 0x03, 0x00];

  const job = new Uint8Array(header.length + data.length + footer.length);
  job.set(header, 0);
  job.set(data, header.length);
  job.set(footer, header.length + data.length);
  return job;
}

export const toHex = (bytes) =>
  Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join(' ');
