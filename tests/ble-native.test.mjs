// Android Bluetooth katmanını (js/ble-native.js) sahte bir Capacitor eklentisiyle dener.
// Çalıştırma: node tests/ble-native.test.mjs
import assert from 'node:assert/strict';

// Tarayıcıdaki localStorage'ın yerine
const store = new Map();
globalThis.localStorage = {
  getItem: (k) => (store.has(k) ? store.get(k) : null),
  setItem: (k, v) => store.set(k, String(v)),
  removeItem: (k) => store.delete(k),
};

const { createNativeBluetooth } = await import('../js/ble-native.js');
const { Printer } = await import('../js/printer.js');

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
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const full = (s) => `0000${s}-0000-1000-8000-00805f9b34fb`;

// Gerçek eklenti gibi davranan sahte: değerler onaltılık metin, olaylar anahtarla.
function fakePlugin({ enabled = true, permission = true, devices = [], mtu = 247 } = {}) {
  const listeners = new Map();
  const calls = [];
  let busy = 0;
  let overlap = false;
  const op = async (name, args, result) => {
    calls.push([name, args]);
    if (busy) overlap = true;
    busy++;
    await sleep(2);
    busy--;
    return result;
  };
  const plugin = {
    calls, listeners, get overlap() { return overlap; }, state: { enabled },
    emit(key, data) { for (const fn of listeners.get(key) || []) fn(data); },
    async addListener(key, fn) {
      if (!listeners.has(key)) listeners.set(key, new Set());
      listeners.get(key).add(fn);
      return { remove: () => listeners.get(key).delete(fn) };
    },
    initialize: (a) => (permission ? op('initialize', a) : Promise.reject(new Error('Permission denied'))),
    isEnabled: () => op('isEnabled', {}, { value: plugin.state.enabled }),
    requestEnable: () => op('requestEnable', {}),
    async requestLEScan(a) {
      await op('requestLEScan', a);
      devices.forEach((d, i) => setTimeout(() => plugin.emit('onScanResult', { device: { deviceId: d.id, name: d.name }, rssi: d.rssi ?? -60 }), 10 + i * 10));
    },
    stopLEScan: () => op('stopLEScan', {}),
    connect: (a) => op('connect', a),
    disconnect: (a) => op('disconnect', a),
    getMtu: (a) => op('getMtu', a, { value: mtu }),
    getServices: (a) => op('getServices', a, {
      services: [{
        uuid: full('ff00'),
        characteristics: [
          { uuid: full('ff01'), properties: { read: true } },
          { uuid: full('ff02'), properties: { write: true, writeWithoutResponse: true } },
          { uuid: full('ff03'), properties: { notify: true } },
        ],
      }],
    }),
    writeWithoutResponse: (a) => op('writeWithoutResponse', a),
    write: (a) => op('write', a),
    startNotifications: (a) => op('startNotifications', a),
  };
  return plugin;
}

// Uygulamanın seçme penceresinin yerine: listeyi kaydeder, istenirse ilkini seçer.
function fakeUi({ pickFirst = true, cancel = false } = {}) {
  const ui = { opened: [], shown: 0 };
  ui.open = ({ wanted, delay }) => {
    let resolve;
    const result = new Promise((r) => { resolve = r; });
    const entry = { wanted, delay, lists: [], closed: false };
    ui.opened.push(entry);
    if (cancel) setTimeout(() => resolve(null), 30);
    return {
      result,
      update(list) {
        entry.lists.push(list.map((d) => d.name));
        if (pickFirst && !wanted) setTimeout(() => resolve(list[0]), 5);
      },
      choose: (d) => resolve(d),
      close: () => { entry.closed = true; },
    };
  };
  return ui;
}

await test('listeden seçilen yazıcıya bağlanır, adı hatırlanır', async () => {
  const plugin = fakePlugin({ devices: [{ id: 'AA:01', name: 'Q199E41B0530027' }, { id: 'AA:02', name: '' }] });
  const ui = fakeUi();
  const bt = createNativeBluetooth(plugin, ui);
  assert.equal(await bt.getAvailability(), true);
  const device = await bt.requestDevice({ acceptAllDevices: true });
  assert.equal(device.name, 'Q199E41B0530027');
  assert.equal(device.id, 'AA:01');
  assert.deepEqual(ui.opened[0].lists.at(-1), ['Q199E41B0530027']); // adsız cihaz listede yok
  assert.ok(ui.opened[0].closed);
  assert.ok(plugin.calls.some(([n]) => n === 'stopLEScan'));
  assert.equal(plugin.calls.find(([n]) => n === 'initialize')[1].androidNeverForLocation, true);
  assert.deepEqual(JSON.parse(store.get('etiket-yazici.cihazlar')), { Q199E41B0530027: 'AA:01' });
});

await test('kayıtlı yazıcı bulununca pencere açılmadan seçilir', async () => {
  const plugin = fakePlugin({ devices: [{ id: 'BB:01', name: 'Baska' }, { id: 'AA:01', name: 'Q199E41B0530027' }] });
  const ui = fakeUi({ pickFirst: false });
  const bt = createNativeBluetooth(plugin, ui);
  const device = await bt.requestDevice({ filters: [{ name: 'Q199E41B0530027' }] });
  assert.equal(device.id, 'AA:01');
  assert.ok(ui.opened[0].delay > 1000); // pencere gecikmeli açılır, yazıcı bulununca hiç açılmaz
  assert.deepEqual(ui.opened[0].lists.flat(), ['Q199E41B0530027']); // yalnızca o ad
});

await test('vazgeçilirse NotFoundError', async () => {
  const bt = createNativeBluetooth(fakePlugin(), fakeUi({ cancel: true }));
  await assert.rejects(bt.requestDevice({ acceptAllDevices: true }), (e) => e.name === 'NotFoundError' && /cancel/i.test(e.message));
});

await test('Bluetooth kapalıysa açması istenir, açılmazsa BluetoothOffError', async () => {
  const plugin = fakePlugin({ enabled: false });
  const bt = createNativeBluetooth(plugin, fakeUi());
  await assert.rejects(bt.requestDevice({ acceptAllDevices: true }), (e) => e.name === 'BluetoothOffError');
  assert.ok(plugin.calls.some(([n]) => n === 'requestEnable'));
  // kullanıcı açarsa devam eder
  const plugin2 = fakePlugin({ enabled: false, devices: [{ id: 'C1', name: 'GB01' }] });
  plugin2.requestEnable = async () => { plugin2.state.enabled = true; };
  const d = await createNativeBluetooth(plugin2, fakeUi()).requestDevice({ acceptAllDevices: true });
  assert.equal(d.name, 'GB01');
});

await test('izin verilmezse NotAllowedError, sonra yeniden sorulur', async () => {
  const plugin = fakePlugin({ permission: false });
  const bt = createNativeBluetooth(plugin, fakeUi());
  await assert.rejects(bt.getAvailability(), (e) => e.name === 'NotAllowedError');
  plugin.initialize = async () => {};
  assert.equal(await bt.getAvailability(), true);
});

await test('Printer bu katmanla bağlanır, onaltılık yazar, bildirim alır, kopunca haber verir', async () => {
  const plugin = fakePlugin({ devices: [{ id: 'AA:01', name: 'Q199E41B0530027' }], mtu: 100 });
  Printer.bluetooth = createNativeBluetooth(plugin, fakeUi());
  const printer = new Printer();
  const logs = [];
  printer.addEventListener('log', (e) => logs.push(e.detail));
  let states = 0;
  printer.addEventListener('state', () => states++);
  await printer.connect();
  assert.ok(printer.connected);
  assert.equal(printer.advertisedName, 'Q199E41B0530027');
  assert.ok(logs.includes('yazma ucu: ff02'));

  const got = [];
  printer.listen((b) => got.push(Array.from(b)));
  plugin.emit(`notification|AA:01|${full('ff00')}|${full('ff03')}`, { value: '01a2ff' });
  assert.deepEqual(got, [[0x01, 0xa2, 0xff]]);

  // 250 bayt, 128'lik paket isteği ama MTU 100 → en çok 97 baytlık paketler
  const data = Uint8Array.from({ length: 250 }, (_, i) => i);
  await printer.send(data, { chunk: 128, delay: 0 });
  const writes = plugin.calls.filter(([n]) => n === 'writeWithoutResponse').map(([, a]) => a);
  assert.deepEqual(writes.map((w) => w.value.length / 2), [97, 97, 56]);
  assert.equal(writes[0].characteristic, full('ff02'));
  assert.equal(writes[0].value.slice(0, 6), '000102');
  assert.equal(writes.map((w) => w.value).join(''), Array.from(data, (b) => b.toString(16).padStart(2, '0')).join(''));
  assert.equal(plugin.overlap, false, 'Bluetooth işlemleri üst üste bindi');

  // onaylı gönderim
  await printer.send(Uint8Array.of(1, 2), { withResponse: true, delay: 0 });
  assert.equal(plugin.calls.at(-1)[0], 'write');

  const before = states;
  plugin.emit('disconnected|AA:01', {});
  assert.equal(printer.connected, false);
  assert.ok(states > before);
  // yeniden bağlanma pencere açmadan; bildirimler bir kez gelir
  await printer.reconnect();
  assert.ok(printer.connected);
  got.length = 0;
  plugin.emit(`notification|AA:01|${full('ff00')}|${full('ff03')}`, { value: '05' });
  assert.deepEqual(got, [[5]]);
  assert.equal(plugin.listeners.get('disconnected|AA:01').size, 1);
  await printer.disconnect();
  assert.ok(plugin.calls.some(([n]) => n === 'disconnect'));
  Printer.bluetooth = null;
});

await test('bağlanamazsa NetworkError', async () => {
  const plugin = fakePlugin({ devices: [{ id: 'X', name: 'M220' }] });
  plugin.connect = async () => { throw new Error('Connection timeout'); };
  Printer.bluetooth = createNativeBluetooth(plugin, fakeUi());
  await assert.rejects(new Printer().connect(), (e) => e.name === 'NetworkError');
  Printer.bluetooth = null;
});

console.log(`\n${passed} test geçti`);
