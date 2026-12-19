// Web Bluetooth ile termal etiket yazıcısına bağlanır ve bayt gönderir.
// Phomemo M110 ailesi 0xff00 servisini kullanır: 0xff02 yazma, 0xff03 bildirim.
// Diğer yaygın BLE yazıcı servisleri de listede; bulunan ilk yazılabilir uç kullanılır.

import { toHex } from './protocol.js';

const KNOWN_SERVICES = [
  0xff00, // Phomemo M110 / M108 / M120 / M220
  0xae30, // küçük "kedi" yazıcılar
  0x18f0, // genel BLE fiş yazıcıları
  0xfee7,
  '49535343-fe7d-4ae5-8fa9-9fafd205e455', // ISSC seri köprü
  'e7810a71-73ae-499d-8c15-faa9aef0c3f2',
];

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const short = (uuid) =>
  /^0000[0-9a-f]{4}-0000-1000-8000-00805f9b34fb$/.test(uuid) ? uuid.slice(4, 8) : uuid;

export class Printer extends EventTarget {
  device = null;
  writeChar = null;
  notifyChar = null;

  static get supported() {
    return typeof navigator !== 'undefined' && !!navigator.bluetooth;
  }

  get connected() {
    return !!(this.device && this.device.gatt.connected && this.writeChar);
  }

  get name() {
    return this.device?.name || 'Adsız yazıcı';
  }

  // Cihazın yayınladığı Bluetooth adı; ad yayınlamıyorsa boş.
  get advertisedName() {
    return this.device?.name || '';
  }

  #log(text) {
    this.dispatchEvent(new CustomEvent('log', { detail: text }));
  }

  #state() {
    this.dispatchEvent(new Event('state'));
  }

  // Tarayıcının cihaz seçme penceresini açar. Bir tıklama içinden çağrılmalıdır.
  // name verilirse listede yalnızca o Bluetooth adını yayınlayan cihaz gösterilir;
  // verilmezse yakındaki bütün cihazlar listelenir.
  async connect({ name = '' } = {}) {
    if (!Printer.supported) throw new Error('Bu tarayıcı Web Bluetooth desteklemiyor');
    // Bluetooth kapalıysa cihaz penceresi boş kalır; önceden anlaşılır bir hata ver.
    const available = await navigator.bluetooth.getAvailability?.().catch(() => true);
    if (available === false) {
      const err = new Error('Bluetooth kapalı ya da bu cihazda yok');
      err.name = 'BluetoothOffError';
      throw err;
    }
    const device = await navigator.bluetooth.requestDevice(name
      ? { filters: [{ name }], optionalServices: KNOWN_SERVICES }
      : { acceptAllDevices: true, optionalServices: KNOWN_SERVICES });
    if (this.device && this.device !== device) await this.disconnect();
    this.device = device;
    device.addEventListener('gattserverdisconnected', this.#onDisconnect);
    await this.#open();
  }

  // Daha önce seçilmiş cihaza, pencere açmadan yeniden bağlanır.
  async reconnect() {
    if (!this.device) throw new Error('Önce bir yazıcı seçin');
    await this.#open();
  }

  async #open() {
    this.writeChar = null;
    this.notifyChar = null;
    this.#log(`${this.name} cihazına bağlanılıyor…`);
    const server = await this.device.gatt.connect();
    const services = await server.getPrimaryServices();
    if (!services.length) {
      throw new Error('Cihazda tanınan bir yazıcı servisi bulunamadı. Bağlantı günlüğüne bakın.');
    }

    let best = null;
    for (const service of services) {
      const chars = await service.getCharacteristics();
      for (const c of chars) {
        const p = c.properties;
        const flags = [
          p.write && 'yazma',
          p.writeWithoutResponse && 'yanıtsız yazma',
          p.notify && 'bildirim',
          p.read && 'okuma',
        ].filter(Boolean);
        this.#log(`servis ${short(service.uuid)}, uç ${short(c.uuid)}: ${flags.join(', ') || 'yok'}`);
      }
      const writable = chars.filter((c) => c.properties.write || c.properties.writeWithoutResponse);
      if (!writable.length) continue;
      const preferred = writable.find((c) => short(c.uuid) === 'ff02');
      const candidate = {
        write: preferred || writable[0],
        notify:
          chars.find((c) => short(c.uuid) === 'ff03' && c.properties.notify) ||
          chars.find((c) => c.properties.notify) ||
          null,
        score: preferred ? 2 : 1,
      };
      if (!best || candidate.score > best.score) best = candidate;
    }
    if (!best) throw new Error('Yazıcıda yazılabilir bir Bluetooth ucu bulunamadı');

    this.writeChar = best.write;
    this.notifyChar = best.notify;
    this.#log(`yazma ucu: ${short(this.writeChar.uuid)}`);

    if (this.notifyChar) {
      try {
        await this.notifyChar.startNotifications();
        this.notifyChar.addEventListener('characteristicvaluechanged', this.#onNotify);
      } catch (err) {
        this.#log(`bildirimler açılamadı: ${err.message}`);
      }
    }
    this.#log(`${this.name} bağlandı`);
    this.#state();
  }

  #onNotify = (event) => {
    const v = event.target.value;
    this.#log(`yazıcıdan: ${toHex(new Uint8Array(v.buffer, v.byteOffset, v.byteLength))}`);
  };

  #onDisconnect = () => {
    this.writeChar = null;
    this.notifyChar = null;
    this.#log('bağlantı kesildi');
    this.#state();
  };

  async disconnect() {
    if (this.device?.gatt.connected) this.device.gatt.disconnect();
    this.writeChar = null;
    this.notifyChar = null;
    this.#state();
  }

  // Veriyi küçük paketler halinde gönderir. Yazıcının tamponu taşmasın diye
  // paketler arasında kısa bir bekleme vardır.
  async send(bytes, { chunk = 128, delay = 20, withResponse = false, onProgress } = {}) {
    if (!this.connected) throw new Error('Yazıcı bağlı değil');
    const c = this.writeChar;
    const noResponse = c.properties.writeWithoutResponse && !(withResponse && c.properties.write);
    let size = Math.max(1, Math.min(512, Math.floor(chunk)));

    for (let i = 0; i < bytes.length; ) {
      const part = bytes.subarray(i, i + size);
      try {
        await this.#writeWithRetry(c, part, noResponse);
      } catch (err) {
        // İlk paket reddedildiyse bağlantı büyük paket taşıyamıyordur (bazı telefonlarda
        // olur). Henüz hiçbir şey gitmedi; en küçük boyutla baştan başla.
        if (i === 0 && size > 20 && this.connected) {
          size = 20;
          this.#log('büyük paket reddedildi, 20 baytlık paketlerle deneniyor');
          continue;
        }
        throw err;
      }
      i += part.length;
      onProgress?.(Math.min(1, i / bytes.length));
      if (delay > 0) await sleep(delay);
    }
  }

  async #writeWithRetry(c, part, noResponse) {
    for (let attempt = 0; ; attempt++) {
      try {
        if (noResponse) await c.writeValueWithoutResponse(part);
        else await c.writeValueWithResponse(part);
        return;
      } catch (err) {
        // "GATT operation already in progress" geçicidir; kısa bekleyip yeniden dene.
        if (attempt >= 3 || !this.connected) throw err;
        await sleep(60 * (attempt + 1));
      }
    }
  }
}
