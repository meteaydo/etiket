
window.__writes = [];
const mkChar = (uuid, props) => ({
  uuid, properties: props,
  writeValueWithoutResponse: async (v) => { window.__writes.push(Array.from(new Uint8Array(v.buffer, v.byteOffset, v.byteLength))); },
  writeValueWithResponse: async (v) => { window.__writes.push(Array.from(new Uint8Array(v.buffer, v.byteOffset, v.byteLength))); },
  startNotifications: async () => {}, addEventListener: () => {},
});
const full = (s) => `0000${s}-0000-1000-8000-00805f9b34fb`;
const device = {
  name: 'M108_TEST', addEventListener: () => {},
  gatt: { connected: false,
    connect: async function () { this.connected = true; return this; },
    disconnect: function () { this.connected = false; },
    getPrimaryServices: async () => [{ uuid: full('ff00'), getCharacteristics: async () => [
      mkChar(full('ff01'), { read: true }),
      mkChar(full('ff02'), { write: true, writeWithoutResponse: true }),
      mkChar(full('ff03'), { notify: true }),
    ] }] },
};
Object.defineProperty(navigator, 'bluetooth', { value: { requestDevice: async () => device }, configurable: true });
