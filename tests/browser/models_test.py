# Tarayıcı testi (Playwright). Çalıştırma: tests/browser/README.md
# Yazıcı modeli seçimi, adından tanıma ve farklı markalarla baskı (sahte yazıcılarla).
import os
ROOT = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..'))  # deponun kökü
HERE = os.path.dirname(os.path.abspath(__file__)) + os.sep  # ekran görüntüleri buraya yazılır
CHROME = os.environ.get('CHROME') or None  # boşsa Playwright'ın kendi Chromium'u kullanılır
import subprocess, sys, time
from playwright.sync_api import sync_playwright
srv = subprocess.Popen([sys.executable, '-m', 'http.server', '8811', '--bind', '127.0.0.1', '-d', ROOT], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL); time.sleep(1); errors = []
T = HERE; S = "JSON.parse(localStorage.getItem('etiket-yazici.v1')).settings"

# Üç çeşit sahte yazıcı: Phomemo (ff00), Niimbot B1 (soru-cevaplı) ve kedi yazıcı (ae30).
# Hangisinin kullanılacağı localStorage'daki __profile ile seçilir.
MOCK = r"""
(() => {
  window.__writes = [];
  const profile = localStorage.getItem('__profile') || 'phomemo';
  const names = { phomemo: 'Q199E41B0530027', niimbot: 'B1-G925012345', cat: 'GB01' };
  const full = (s) => s.length === 4 ? `0000${s}-0000-1000-8000-00805f9b34fb` : s;
  const listeners = [];
  const emit = (bytes) => setTimeout(() => {
    const value = new DataView(new Uint8Array(bytes).buffer);
    for (const fn of listeners) fn({ target: { value } });
  }, 2);
  const niimPkt = (cmd, data) => {
    let c = cmd ^ data.length; for (const b of data) c ^= b;
    return [0x55, 0x55, cmd, data.length, ...data, c, 0xaa, 0xaa];
  };
  let copies = 1, printed = 0;
  const niimReply = (b) => {
    const o = b[0] === 0x03 ? 1 : 0, cmd = b[o + 2], data = b.slice(o + 4, o + 4 + b[o + 3]);
    const r = { 0xc1: [0xc2, [3]], 0xa5: [0xb5, [0,0,0,0,0,0,0,0,0,0,0,2,4]], 0x40: [0x48, [0x10, 0x00]],
      0x21: [0x31, [1]], 0x23: [0x33, [1]], 0x03: [0x04, [1]], 0xf3: [0xf4, [1]] };
    if (cmd === 0x01) { copies = (data[0] << 8) | data[1]; emit(niimPkt(0x02, [1])); return; }
    if (cmd === 0x13) { emit(niimPkt(0x14, [1])); return; }
    if (cmd === 0xe3) { printed = copies; emit(niimPkt(0xe4, [1])); return; }
    if (cmd === 0xa3) { emit(niimPkt(0xb3, [printed >> 8, printed & 255, 100, 100])); return; }
    if (r[cmd]) emit(niimPkt(r[cmd][0], r[cmd][1]));
  };
  const mkChar = (uuid, props, onWrite) => ({
    uuid: full(uuid), properties: props,
    writeValueWithoutResponse: async (v) => { const a = Array.from(new Uint8Array(v.buffer, v.byteOffset, v.byteLength)); window.__writes.push(a); onWrite?.(a); },
    writeValueWithResponse: async (v) => { window.__writes.push(Array.from(new Uint8Array(v.buffer, v.byteOffset, v.byteLength))); },
    startNotifications: async () => {}, addEventListener: (t, fn) => listeners.push(fn),
  });
  const services = {
    phomemo: [{ uuid: full('ff00'), getCharacteristics: async () => [
      mkChar('ff01', { read: true }), mkChar('ff02', { write: true, writeWithoutResponse: true }), mkChar('ff03', { notify: true })] }],
    niimbot: [{ uuid: 'e7810a71-73ae-499d-8c15-faa9aef0c3f2', getCharacteristics: async () => [
      mkChar('bef8d6c9-9c21-4c9e-b632-bd58c1009f9f', { writeWithoutResponse: true, notify: true }, niimReply)] }],
    cat: [{ uuid: full('ae30'), getCharacteristics: async () => [
      mkChar('ae01', { writeWithoutResponse: true }), mkChar('ae02', { notify: true }), mkChar('ae03', { notify: true })] }],
  };
  const device = { name: names[profile], addEventListener: () => {},
    gatt: { connected: false, connect: async function () { this.connected = true; return this; },
      disconnect: function () { this.connected = false; }, getPrimaryServices: async () => services[profile] } };
  Object.defineProperty(navigator, 'bluetooth', { value: { requestDevice: async () => device }, configurable: true });
})();
"""

def flat(pg):
    out = [x for w in pg.evaluate('window.__writes') for x in w]; pg.evaluate('window.__writes = []'); return out
open_settings = lambda pg: pg.get_attribute('#tabs [data-tab=settings]', 'aria-selected') == 'true' or pg.locator('#tabs [data-tab=settings]').tap()
presets = lambda pg: pg.eval_on_selector_all('#presets button', 'bs => bs.map(b => b.dataset.size)')
wait_ok = lambda pg: pg.wait_for_function("document.getElementById('status').dataset.kind === 'ok'", timeout=20000)

def connect(pg):
    pg.locator('#btnConnect2').tap(); wait_ok(pg)

def print_label(pg):
    pg.evaluate("document.getElementById('status').dataset.kind = ''")
    pg.locator('#btnPrint').tap(); pg.locator('#menuPrint').tap()
    pg.wait_for_function("['ok','error'].includes(document.getElementById('status').dataset.kind)", timeout=30000)
    assert pg.evaluate("document.getElementById('status').dataset.kind") == 'ok', pg.inner_text('#status')

with sync_playwright() as p:
    b = p.chromium.launch(executable_path=CHROME, headless=True, args=['--no-sandbox'])
    ctx = b.new_context(viewport={'width': 384, 'height': 780}, device_scale_factor=2, has_touch=True, is_mobile=True, service_workers='block')
    pg = ctx.new_page(); pg.on('pageerror', lambda e: errors.append(str(e))); pg.on('console', lambda m: errors.append(m.text) if m.type == 'error' else None)
    pg.add_init_script(MOCK); pg.goto('http://127.0.0.1:8811/index.html'); pg.wait_for_timeout(600)
    open_settings(pg); pg.wait_for_timeout(300)

    # ---- varsayılan: otomatik, M108 ayarlarıyla ----
    assert pg.input_value('#printerModel') == 'auto'
    assert 'Phomemo M108' in pg.inner_text('#modelNote') and 'Deneysel' not in pg.inner_text('#modelNote')
    groups = pg.eval_on_selector_all('#printerModel optgroup', 'gs => gs.map(g => g.label)')
    assert groups == ['Phomemo', 'Niimbot', 'Marklife', 'Kedi yazıcı'], groups
    assert pg.locator('#rowSpeed').is_visible() and pg.locator('#btnCalibrate').is_visible()
    assert presets(pg)[0] == '40x30'
    pg.screenshot(path=T+'q0_model_auto.png')

    # ---- M108'de kalibrasyon değeri, model değişip geri gelince korunur ----
    pg.select_option('#printerModel', 'm220'); pg.wait_for_timeout(400)
    st = pg.evaluate(S); assert st['model'] == 'm220' and st['headDots'] == 576 and st['align'] == 'right', st
    assert presets(pg)[-1] == '75x100' and pg.locator('#rowSpeed').is_hidden()
    assert 'Deneysel' in pg.inner_text('#modelNote')
    pg.select_option('#printerModel', 'auto'); pg.wait_for_timeout(400)
    st = pg.evaluate(S); assert st['headDots'] == 384 and st['align'] == 'right' and st['offsetMm'] == -0.5, st

    # ---- D30: döndürülmüş şerit, dikey taralı kenar ----
    pg.select_option('#printerModel', 'd30'); pg.wait_for_timeout(400)
    assert presets(pg)[0] == '40x12' and pg.locator('#btnCalibrate').is_hidden() and pg.locator('#rowHeadDots').is_hidden()
    assert pg.is_disabled('#mediaSeg [data-media=mark]') and not pg.is_disabled('#mediaSeg [data-media=continuous]')
    pg.locator('#presets [data-size="40x15"]').tap(); pg.wait_for_timeout(300)
    assert pg.locator('#deadTop').is_visible() and pg.locator('#deadBottom').is_visible() and pg.locator('#deadLeft').is_hidden()
    assert '12 mm' in pg.inner_text('#stageNote')
    pg.screenshot(path=T+'q1_d30.png')
    pg.locator('#presets [data-size="40x12"]').tap(); pg.wait_for_timeout(300)
    assert pg.locator('#deadTop').is_hidden()
    connect(pg)
    assert pg.input_value('#printerModel') == 'd30'                                # elle seçilen model değişmez
    flat(pg); print_label(pg); w = flat(pg)
    # ısı, kağıt türü, ESC @ + raster başlığı: 12 bayt genişlik (12 mm), 320 satır (40 mm)
    assert w[:5] == [0x1b, 0x37, 7, 140, 2] and w[5:8] == [0x1f, 0x11, 0x0a], w[:12]
    assert w[8:18] == [0x1b, 0x40, 0x1d, 0x76, 0x30, 0, 12, 0, 0x40, 0x01], w[8:18]
    assert w[-3:] == [0x1b, 0x64, 0] and len(w) == 18 + 12 * 320 + 3
    assert any(w[18:18 + 12 * 320]), 'boş baskı'
    # ters çevirme modele özgüdür
    pg.locator('summary', has_text='Gelişmiş').tap(); pg.check('#flip'); pg.wait_for_timeout(350)
    assert pg.evaluate(S)['flip'] is True
    pg.select_option('#printerModel', 'auto'); pg.wait_for_timeout(400)
    assert pg.evaluate(S)['flip'] is False and not pg.is_checked('#flip')
    pg.select_option('#printerModel', 'd30'); pg.wait_for_timeout(400)
    assert pg.is_checked('#flip')
    pg.uncheck('#flip'); pg.select_option('#printerModel', 'auto'); pg.wait_for_timeout(400)

    # ---- Niimbot B1: adından tanınır, soru-cevaplı baskı ----
    pg.evaluate("localStorage.setItem('__profile', 'niimbot')")
    pg.reload(); pg.wait_for_timeout(600); open_settings(pg); pg.wait_for_timeout(200)
    pg.locator('#btnOtherPrinter').tap(); wait_ok(pg)
    assert pg.inner_text('#status').endswith(': Niimbot B1 / B21'), pg.inner_text('#status')
    assert 'Niimbot B1 / B21 olarak tanındı' in pg.inner_text('#modelNote')
    st = pg.evaluate(S); assert st['detected'] == 'niimbot-b' and st['model'] == 'auto', st
    assert presets(pg)[0] == '50x30' and pg.locator('#btnCalibrate').is_hidden()
    pg.screenshot(path=T+'q2_niimbot.png')
    pg.locator('#presets [data-size="40x30"]').tap(); pg.wait_for_timeout(300)
    pg.fill('#copies', '2'); pg.dispatch_event('#copies', 'input'); pg.wait_for_timeout(100)
    flat(pg); print_label(pg)
    pk = pg.evaluate('window.__writes'); pg.evaluate('window.__writes = []')
    cmds = [x[3] if x[0] == 3 else x[2] for x in pk]
    head = [c for c in cmds if c not in (0x83, 0x84, 0x85)]
    assert head[:9] == [0xc1, 0xa5, 0x40, 0x21, 0x23, 0x01, 0x03, 0x13, 0xe3], [hex(c) for c in head]
    assert head[-1] == 0xf3 and 0xa3 in head
    size = next(x for x in pk if x[2] == 0x13); assert size[4:10] == [0, 240, 1, 64, 0, 2], size   # 240 satır, 320 sütun, 2 adet
    assert any(c in (0x83, 0x85) for c in cmds)
    assert '2 etiket' in pg.inner_text('#status')
    pg.fill('#copies', '1'); pg.dispatch_event('#copies', 'input')

    # ---- kedi yazıcı ----
    pg.evaluate("localStorage.setItem('__profile', 'cat')")
    pg.reload(); pg.wait_for_timeout(600); open_settings(pg); pg.wait_for_timeout(200)
    pg.locator('#btnOtherPrinter').tap(); wait_ok(pg)
    st = pg.evaluate(S); assert st['detected'] == 'cat', st
    assert pg.is_disabled('#mediaSeg [data-media=gap]') and pg.get_attribute('#mediaSeg [data-media=continuous]', 'aria-pressed') == 'true'
    pg.locator('#presets [data-size="48x30"]').tap(); pg.wait_for_timeout(300)
    assert pg.locator('#deadLeft').is_hidden() and pg.locator('#deadRight').is_hidden()
    flat(pg); print_label(pg); w = flat(pg)
    assert w[:9] == [0x51, 0x78, 0xa3, 0, 1, 0, 0, 0, 0xff], w[:9]
    assert w.count(0xa2) >= 240                                                      # her satır bir çerçeve
    assert w[-9:] == [0x51, 0x78, 0xa3, 0, 1, 0, 0, 0, 0xff]

    # ---- adı tanınmayan yazıcıya geçince yine M108 ----
    pg.evaluate("localStorage.setItem('__profile', 'phomemo')")
    pg.reload(); pg.wait_for_timeout(600); open_settings(pg); pg.wait_for_timeout(200)
    pg.locator('#btnOtherPrinter').tap(); wait_ok(pg)
    st = pg.evaluate(S); assert st['detected'] == '' and st['headDots'] == 384 and st['offsetMm'] == -0.5, st
    assert pg.inner_text('#status') == 'Yazıcı bağlandı'
    pg.locator('#presets [data-size="40x30"]').tap(); pg.wait_for_timeout(300)
    flat(pg); print_label(pg); w = flat(pg)
    assert w[:4] == [0x1b, 0x4e, 0x0d, 3], w[:4]                                     # M110 komutları

    b.close()
srv.terminate()
print('hatalar:', errors)
assert not errors
print('yazıcı modeli testi: geçti')
