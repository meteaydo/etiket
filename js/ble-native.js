// Android uygulamasında (Capacitor) Web Bluetooth yerine Android'in kendi Bluetooth'u.
//
// Android'in tarayıcı bileşeni (WebView) Web Bluetooth'u desteklemez. Bu dosya
// @capacitor-community/bluetooth-le eklentisinin üstüne Web Bluetooth'un uygulamada
// kullanılan kısmıyla aynı biçimde bir nesne kurar: cihaz seçme, bağlanma, servisler,
// uçlar, yazma ve bildirimler. Böylece printer.js ve yazıcı sürücüleri iki ortamda da
// aynı kalır.
//
// Cihaz seçme penceresini uygulamanın kendisi çizer (ui): eklentinin taradığı cihazlar
// listede belirir, kullanıcı seçer. Daha önce bağlanılan yazıcı yakındaysa pencere hiç
// açılmadan ona bağlanılır.

export const isNativeApp = () => !!(typeof window !== 'undefined' && window.Capacitor?.isNativePlatform?.());

// Eklenti değerleri onaltılık metin olarak taşır.
const toHex = (bytes) => Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
function fromHex(hex = '') {
  const out = new Uint8Array(Math.floor(hex.length / 2));
  for (let i = 0; i < out.length; i++) out[i] = parseInt(hex.substr(i * 2, 2), 16);
  return new DataView(out.buffer);
}

const named = (name, message) => Object.assign(new Error(message), { name });

const REMEMBER_KEY = 'etiket-yazici.cihazlar';
function remembered() {
  try { return JSON.parse(localStorage.getItem(REMEMBER_KEY)) || {}; } catch { return {}; }
}
function remember(name, id) {
  if (!name || !id) return;
  try { localStorage.setItem(REMEMBER_KEY, JSON.stringify({ ...remembered(), [name]: id })); } catch { /* kayıt yok */ }
}

// Kayıtlı yazıcı yakındaysa seçme penceresi bu süre içinde açılmaz.
export const QUICK_PICK_MS = 2500;

// plugin: Capacitor'ın BluetoothLe eklentisi (ya da testte sahtesi).
// ui.open({ wanted }) → { update(devices), result: Promise<{ id, name }>, choose(device), close() }
export function createNativeBluetooth(plugin, ui) {
  // Android aynı anda tek Bluetooth işlemi yürütebilir; işlemler sıraya girer.
  let chain = Promise.resolve();
  const q = (fn) => {
    const run = chain.then(fn, fn);
    chain = run.catch(() => {});
    return run;
  };

  let ready = null;
  const init = () => {
    ready ??= plugin.initialize({ androidNeverForLocation: true }).catch((err) => {
      ready = null;
      throw named('NotAllowedError', `Bluetooth izni verilmedi (${err?.message || err})`);
    });
    return ready;
  };

  const enabled = async () => !!(await plugin.isEnabled())?.value;

  function makeDevice({ id, name }) {
    const listeners = new Set();
    const handles = [];
    const fireDisconnect = () => {
      for (const fn of [...listeners]) fn({ type: 'gattserverdisconnected' });
    };
    const gatt = {
      connected: false,
      mtu: 0,
      device: null,
      async connect() {
        // Önceki bağlantının dinleyicileri kalkar; kalırsa her bildirim iki kez gelir.
        while (handles.length) handles.pop().remove?.();
        try {
          await q(() => plugin.connect({ deviceId: id, timeout: 12000 }));
        } catch (err) {
          throw named('NetworkError', `Yazıcıya bağlanılamadı (${err?.message || err})`);
        }
        handles.push(await plugin.addListener(`disconnected|${id}`, () => {
          gatt.connected = false;
          fireDisconnect();
        }));
        gatt.connected = true;
        try { gatt.mtu = (await q(() => plugin.getMtu({ deviceId: id })))?.value || 0; } catch { gatt.mtu = 0; }
        return gatt;
      },
      disconnect() {
        if (!gatt.connected) return;
        gatt.connected = false;
        q(() => plugin.disconnect({ deviceId: id })).catch(() => {});
        while (handles.length) handles.pop().remove?.();
        fireDisconnect();
      },
      async getPrimaryServices() {
        const res = await q(() => plugin.getServices({ deviceId: id }));
        return (res?.services || []).map((s) => ({
          uuid: s.uuid,
          getCharacteristics: async () => (s.characteristics || []).map((c) => makeChar(s.uuid, c)),
        }));
      },
    };

    function makeChar(service, c) {
      const subs = new Set();
      const where = { deviceId: id, service, characteristic: c.uuid };
      return {
        uuid: c.uuid,
        properties: c.properties || {},
        writeValueWithoutResponse: (bytes) => q(() => plugin.writeWithoutResponse({ ...where, value: toHex(bytes) })),
        writeValueWithResponse: (bytes) => q(() => plugin.write({ ...where, value: toHex(bytes) })),
        async startNotifications() {
          handles.push(await plugin.addListener(`notification|${id}|${service}|${c.uuid}`, (e) => {
            const event = { target: { value: fromHex(e?.value) } };
            for (const fn of [...subs]) fn(event);
          }));
          await q(() => plugin.startNotifications(where));
        },
        addEventListener: (type, fn) => { if (type === 'characteristicvaluechanged') subs.add(fn); },
        removeEventListener: (type, fn) => subs.delete(fn),
      };
    }

    const device = {
      id,
      name,
      gatt,
      addEventListener: (type, fn) => { if (type === 'gattserverdisconnected') listeners.add(fn); },
      removeEventListener: (type, fn) => listeners.delete(fn),
    };
    gatt.device = device;
    return device;
  }

  return {
    native: true,

    async getAvailability() {
      await init();
      return enabled();
    },

    // Web Bluetooth'taki gibi: { filters: [{ name }] } yalnızca o adı gösterir,
    // { acceptAllDevices: true } yakındaki bütün adı olan cihazları.
    async requestDevice(options = {}) {
      await init();
      if (!(await enabled())) {
        try { await plugin.requestEnable(); } catch { /* kullanıcı açmadı */ }
        if (!(await enabled())) throw named('BluetoothOffError', 'Bluetooth kapalı');
      }
      const wanted = options.filters?.[0]?.name || '';
      const found = new Map();
      const picker = ui.open({ wanted, delay: wanted ? QUICK_PICK_MS : 0 });
      const scan = await plugin.addListener('onScanResult', (r) => {
        const devId = r?.device?.deviceId;
        const devName = r?.device?.name || r?.localName || '';
        if (!devId || !devName) return; // ad yayınlamayan cihazlar yazıcı değildir
        if (wanted && devName !== wanted) return;
        found.set(devId, { id: devId, name: devName, rssi: r.rssi ?? null });
        picker.update([...found.values()]);
        // Kayıtlı yazıcı bulundu (adı seri numarasıdır, yani aynı cihaz): sormadan seç.
        if (wanted) picker.choose(found.get(devId));
      });
      let choice;
      try {
        await q(() => plugin.requestLEScan({ allowDuplicates: false }));
        choice = await picker.result;
      } finally {
        picker.close();
        scan.remove?.();
        await q(() => plugin.stopLEScan()).catch(() => {});
      }
      if (!choice) throw named('NotFoundError', 'User cancelled the requestDevice() chooser.');
      remember(choice.name, choice.id);
      return makeDevice(choice);
    },
  };
}

// Uygulamada Capacitor'ın kayıtlı eklentisini döndürür.
export function capacitorBluetoothPlugin() {
  const cap = window.Capacitor;
  return cap.registerPlugin ? cap.registerPlugin('BluetoothLe') : cap.Plugins.BluetoothLe;
}
