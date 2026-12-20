// Desteklenen yazıcı modelleri.
//
// Her model şunları tanımlar:
//   proto   hangi sürücünün kullanılacağı (js/drivers.js)
//   pack    'head': satırlar kafanın tam genişliğinde gönderilir, etiket kafada
//                   hizalanır (align + offsetMm, kalibre edilebilir);
//           'label': satırlar etiket genişliğinde gönderilir, yazıcı kendisi yerleştirir
//   rotate  true ise etiket yatay tasarlanır ama yazıcıya 90° döndürülerek gider
//           (dar şerit basan el tipi yazıcılar)
//   head    kafa genişliği, nokta (203 dpi'da 8 nokta = 1 mm)
//   media   desteklenen kağıt türleri
//   tested  gerçek yazıcıyla denendi mi
//   match   Bluetooth adına göre otomatik tanıma
//
// Protokoller açık kaynak projelerin yazıcı trafiğini dinleyerek belgelediği bayt
// dizilerinden yeniden yazıldı; kaynaklar README'de.

const P48 = [[40, 30], [50, 30], [50, 80], [30, 20], [40, 20], [50, 50]];
const P72 = [[40, 30], [50, 30], [60, 40], [70, 50], [75, 50], [75, 100]];
const TAPE12 = [[40, 12], [30, 12], [22, 12], [12, 12], [30, 14], [40, 15]];
const NIIM_B = [[50, 30], [40, 30], [40, 20], [30, 20], [50, 50], [30, 15]];
const NIIM_D = [[40, 12], [30, 12], [22, 12], [30, 14], [30, 15], [50, 14]];
const CAT = [[48, 30], [48, 48], [48, 80], [48, 20]];

const ALL_MEDIA = ['gap', 'continuous', 'mark'];

export const MODELS = [
  {
    id: 'm108', brand: 'Phomemo', name: 'M108', proto: 'phomemo-m110',
    pack: 'head', head: 384, align: 'right', offsetMm: -0.5,
    speed: true, media: ALL_MEDIA, presets: P48, tested: true,
    hint: 'Listede yazıcı "M108" diye değil, seri numarasıyla (uzun bir kod) görünür.',
    match: /^M108\b/i,
  },
  {
    id: 'm110', brand: 'Phomemo', name: 'M110 / M120 / M150', proto: 'phomemo-m110',
    pack: 'head', head: 384, align: 'center', offsetMm: 0,
    speed: true, media: ALL_MEDIA, presets: P48,
    hint: 'Listede model adıyla ya da seri numarasıyla görünebilir.',
    match: /^M1[25]0\b|^M110S?\b/i,
  },
  {
    id: 'm200', brand: 'Phomemo', name: 'M200', proto: 'phomemo-escpos',
    pack: 'head', head: 608, align: 'center', offsetMm: 0,
    media: ALL_MEDIA, presets: P72,
    hint: 'Listede model adıyla ya da seri numarasıyla görünebilir.',
    match: /^M200\b/i,
  },
  {
    id: 'm220', brand: 'Phomemo', name: 'M220', proto: 'phomemo-escpos',
    pack: 'head', head: 576, align: 'right', offsetMm: 0,
    media: ALL_MEDIA, presets: P72,
    hint: 'Listede model adıyla ya da seri numarasıyla görünebilir.',
    match: /^M220\b/i,
  },
  {
    id: 'm221', brand: 'Phomemo', name: 'M221 / M250', proto: 'phomemo-escpos',
    pack: 'head', head: 576, align: 'center', offsetMm: 0,
    media: ALL_MEDIA, presets: P72,
    hint: 'Listede model adıyla ya da seri numarasıyla görünebilir.',
    match: /^M221\b|^M250\b/i,
  },
  {
    id: 'd30', brand: 'Phomemo', name: 'D30 / D35 / Q30 / Q30S', proto: 'phomemo-d',
    pack: 'label', rotate: true, head: 96,
    media: ['gap', 'continuous'], presets: TAPE12,
    hint: 'Etiketi yatay tasarlayın; yazıcı şeridi uzunlamasına basar.',
    match: /^(D30|D35|Q30S?)(?![0-9A-Z])/i,
  },
  {
    id: 'niimbot-b', brand: 'Niimbot', name: 'B1 / B21', proto: 'niimbot',
    pack: 'label', head: 384,
    media: ALL_MEDIA, presets: NIIM_B,
    hint: 'Listede "B1-" ya da "B21-" ile başlayan adla görünür. Niimbot\'un kendi etiketleri gerekir.',
    match: /^B(1|21)(?![0-9])/i,
  },
  {
    id: 'niimbot-d', brand: 'Niimbot', name: 'D11 / D110', proto: 'niimbot',
    pack: 'label', rotate: true, head: 96,
    media: ['gap'], presets: NIIM_D,
    hint: 'Listede "D11-" ya da "D110-" ile başlayan adla görünür. Niimbot\'un kendi etiketleri gerekir.',
    match: /^D11(0)?(?![0-9])/i,
  },
  {
    id: 'marklife-p', brand: 'Marklife', name: 'P12 / P15', proto: 'p12',
    pack: 'label', rotate: true, head: 96,
    media: ['gap', 'continuous'], presets: TAPE12,
    hint: 'Etiketi yatay tasarlayın; yazıcı şeridi uzunlamasına basar.',
    match: /^P1[25](?![0-9])/i,
  },
  {
    id: 'cat', brand: 'Kedi yazıcı', name: 'GB01 / GB02 / GB03 / MX05–MX11 / YT01', proto: 'cat',
    pack: 'head', head: 384, align: 'center', offsetMm: 0,
    media: ['continuous'], presets: CAT,
    hint: 'Düz termal kağıda basar; etiket değil sürekli rulo kullanır.',
    match: /^(GB0[1-3]|GT0[12]|MX0[5-9]|MX1[01]|YT01)(?![0-9])/i,
  },
];

export const DEFAULT_MODEL = 'm108';

const byId = new Map(MODELS.map((m) => [m.id, m]));

export const getModel = (id) => byId.get(id) || byId.get(DEFAULT_MODEL);

export const modelTitle = (m) => (m.brand === 'Kedi yazıcı' ? `Kedi yazıcı ${m.name}` : `${m.brand} ${m.name}`);

// Bluetooth adından modeli tahmin eder; tanınmazsa boş döner.
export function detectModel(name = '') {
  const n = String(name).trim();
  if (!n) return '';
  return MODELS.find((m) => m.match.test(n))?.id || '';
}

// Etiketin kafaya göre konumu belirleyen ayarlar; her model kendi değerlerini saklar.
export const modelCalib = (m) => ({ headDots: m.head, align: m.align || 'center', offsetMm: m.offsetMm || 0, flip: false });
