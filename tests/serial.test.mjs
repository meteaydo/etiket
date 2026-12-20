// Sıra numarası: biçim, numara listesi, etiketlere bölme. Çalıştırma: node tests/serial.test.mjs
import assert from 'node:assert/strict';
import { hasSerial, serialOf, formatNo, fillSerial, seriesNumbers, seriesPages, SERIAL_TOKEN } from '../js/serial.js';

assert.equal(SERIAL_TOKEN, '{no}');
assert.equal(hasSerial({ elements: [{ text: 'Masa {no}' }] }), true);
assert.equal(hasSerial({ elements: [{ text: 'Masa {NO}' }, { text: 'x' }] }), true);
assert.equal(hasSerial({ elements: [{ text: 'Masa' }, { type: 'icon' }] }), false);
assert.equal(hasSerial({ elements: [] }), false);
// art arda çağrılar aynı sonucu verir (düzenli ifade durumu kalmaz)
const d = { elements: [{ text: '{no}' }] };
assert.ok([1, 2, 3].every(() => hasSerial(d)));

assert.deepEqual(serialOf({}), { start: 1, step: 1, digits: 0, count: 10 });
assert.deepEqual(serialOf({ serial: { start: '5', step: 0, digits: 12, count: 5000 } }), { start: 5, step: 1, digits: 8, count: 999 });

assert.equal(formatNo(7, 3), '007');
assert.equal(formatNo(1234, 3), '1234');
assert.equal(formatNo(-4, 2), '-04');
assert.equal(fillSerial('Masa {no} / {no}', 9, 2), 'Masa 09 / 09');
assert.equal(fillSerial('', 3), '');

assert.deepEqual(seriesNumbers({ start: 10, step: 5, count: 4 }), [10, 15, 20, 25]);
assert.deepEqual(seriesPages({ start: 1, step: 1, count: 6 }, 4), [[1, 2, 3, 4], [5, 6, null, null]]);
assert.deepEqual(seriesPages({ start: 1, step: 1, count: 3 }), [[1], [2], [3]]);
console.log('Sıra numarası testleri: hepsi geçti');
