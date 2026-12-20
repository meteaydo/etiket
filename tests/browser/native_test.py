# Tarayıcı testi (Playwright). Çalıştırma: tests/browser/README.md
# Uygulamayı Android kabuğundaymış gibi (sahte Capacitor eklentileriyle) çalıştırır:
# yazıcı seçme penceresi, kayıtlı yazıcıya pencere açmadan bağlanma, baskı, izin ve
# vazgeçme durumları, geri tuşu, yalnızca tarayıcıya özgü yazıların gizlenmesi.
import os
ROOT = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..'))  # deponun kökü
HERE = os.path.dirname(os.path.abspath(__file__)) + os.sep  # ekran görüntüleri buraya yazılır
CHROME = os.environ.get('CHROME') or None  # boşsa Playwright'ın kendi Chromium'u kullanılır
import subprocess, sys, time
from playwright.sync_api import sync_playwright
srv = subprocess.Popen([sys.executable, '-m', 'http.server', '8817', '--bind', '127.0.0.1', '-d', ROOT], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL); time.sleep(1); errors = []
T = HERE

FAKE = r"""
(() => {
  const full = (s) => `0000${s}-0000-1000-8000-00805f9b34fb`;
  const listeners = new Map();
  const emit = (key, data) => (listeners.get(key) || []).forEach((fn) => fn(data));
  const add = async (key, fn) => {
    if (!listeners.has(key)) listeners.set(key, new Set());
    listeners.get(key).add(fn);
    return { remove: () => listeners.get(key).delete(fn) };
  };
  window.__ble = { writes: [], calls: [], emit, listeners };
  const op = (name, ret) => async (a) => { window.__ble.calls.push(name); await new Promise((r) => setTimeout(r, 2)); return ret; };
  const devices = [{ id: 'AA:01', name: 'Q199E41B0530027', rssi: -50 }, { id: 'BB:02', name: 'GB01', rssi: -70 }, { id: 'CC:03', name: '' }];
  const ble = {
    addListener: add,
    initialize: async (a) => {
      window.__ble.calls.push('initialize');
      if (localStorage.getItem('__noPermission')) throw new Error('Permission denied by user');
    },
    isEnabled: op('isEnabled', { value: true }),
    requestEnable: op('requestEnable'),
    requestLEScan: async () => {
      window.__ble.calls.push('requestLEScan');
      devices.forEach((d, i) => setTimeout(() => emit('onScanResult', { device: { deviceId: d.id, name: d.name }, rssi: d.rssi }), 150 + i * 60));
    },
    stopLEScan: op('stopLEScan'),
    connect: op('connect'),
    disconnect: op('disconnect'),
    getMtu: op('getMtu', { value: 185 }),
    getServices: op('getServices', { services: [{ uuid: full('ff00'), characteristics: [
      { uuid: full('ff02'), properties: { write: true, writeWithoutResponse: true } },
      { uuid: full('ff03'), properties: { notify: true } }] }] }),
    writeWithoutResponse: async (a) => { window.__ble.writes.push(a.value); },
    write: async (a) => { window.__ble.writes.push(a.value); },
    startNotifications: op('startNotifications'),
  };
  const app = { back: null, minimized: 0,
    addListener: async (name, fn) => { if (name === 'backButton') app.back = fn; return { remove() {} }; },
    minimizeApp: async () => { app.minimized++; } };
  window.__app = app;
  // PDF: dosya geçici klasöre yazılır, paylaşma penceresi açılır
  window.__files = { written: [], shared: [] };
  const fs = { writeFile: async (o) => { window.__files.written.push({ path: o.path, directory: o.directory, size: o.data.length, head: atob(o.data.slice(0, 12)) }); return { uri: 'file:///cache/' + o.path }; } };
  const share = { share: async (o) => { window.__files.shared.push(o); return {}; } };
  window.Capacitor = { isNativePlatform: () => true, getPlatform: () => 'android',
    registerPlugin: (name) => ({ BluetoothLe: ble, App: app, Filesystem: fs, Share: share })[name] };
})();
"""

st = lambda pg: pg.evaluate("JSON.parse(localStorage.getItem('etiket-yazici.v1') || '{}')")
status = lambda pg: (pg.inner_text('#status'), pg.evaluate("document.getElementById('status').dataset.kind"))
def wait_status(pg):
    pg.wait_for_function("['ok','error'].includes(document.getElementById('status').dataset.kind)", timeout=20000)
    return status(pg)
def reset_status(pg): pg.evaluate("document.getElementById('status').dataset.kind = ''")
open_settings = lambda pg: pg.get_attribute('#tabs [data-tab=settings]', 'aria-selected') == 'true' or pg.locator('#tabs [data-tab=settings]').tap()
def hexbytes(pg):
    out = []
    for hx in pg.evaluate('window.__ble.writes'): out += [int(hx[i:i + 2], 16) for i in range(0, len(hx), 2)]
    pg.evaluate('window.__ble.writes = []'); return out

with sync_playwright() as p:
    b = p.chromium.launch(executable_path=CHROME, headless=True, args=['--no-sandbox'])
    ctx = b.new_context(viewport={'width': 384, 'height': 780}, device_scale_factor=2, has_touch=True, is_mobile=True)
    pg = ctx.new_page(); pg.on('pageerror', lambda e: errors.append(str(e))); pg.on('console', lambda m: errors.append(m.text) if m.type == 'error' else None)
    pg.add_init_script(FAKE); pg.goto('http://127.0.0.1:8817/index.html'); pg.wait_for_timeout(800)

    # ---- Android kabuğu tanındı ----
    assert pg.evaluate("document.documentElement.classList.contains('native')")
    assert pg.inner_text('header h1') == 'Label Maker' and pg.title() == 'Label Maker'
    assert pg.locator('#notice').is_hidden(), 'tarayıcı uyarısı çıkmamalı'
    assert pg.evaluate("navigator.serviceWorker.getRegistrations().then(r => r.length)") == 0
    open_settings(pg); pg.wait_for_timeout(200)
    pg.locator('#connectHelp summary').tap(); pg.wait_for_timeout(150)
    assert pg.locator('#connectHelp li.web-only').first.is_hidden() and pg.locator('#connectHelp li.native-only').is_visible()
    pg.locator('#connectHelp summary').tap()

    # ---- ilk bağlantı: uygulamanın kendi seçme penceresi ----
    pg.locator('#btnConnect2').tap(); pg.wait_for_timeout(100)
    assert pg.evaluate("document.getElementById('btPicker').open")
    assert 'aranıyor' in pg.inner_text('#btInfo')
    pg.wait_for_function("document.querySelectorAll('#btList button').length === 2", timeout=5000)
    rows = pg.eval_on_selector_all('#btList button', 'bs => bs.map(b => b.innerText.replace(/\\n+/g, " | "))')
    assert rows[0].startswith('GB01 | Kedi yazıcı') and rows[1] == 'Q199E41B0530027 | Bluetooth cihazı', rows   # tanınan önce, adsız yok
    pg.screenshot(path=T+'n0_picker.png')
    pg.locator('#btList button', has_text='Q199E41B0530027').tap()
    assert wait_status(pg) == ('Yazıcı bağlandı', 'ok'), status(pg)
    assert not pg.evaluate("document.getElementById('btPicker').open")
    calls = pg.evaluate('window.__ble.calls')
    assert calls.index('initialize') < calls.index('requestLEScan') < calls.index('stopLEScan') < calls.index('connect') < calls.index('getServices')
    assert st(pg)['settings']['printerName'] == 'Q199E41B0530027'

    # ---- baskı: M108 komutları onaltılık metin olarak gider ----
    hexbytes(pg); reset_status(pg)
    pg.locator('#btnPrint').tap(); pg.locator('#menuPrint').tap(); assert wait_status(pg)[1] == 'ok', status(pg)
    w = hexbytes(pg)
    assert w[:4] == [0x1b, 0x4e, 0x0d, 3] and len(w) > 48 * 200, w[:8]
    # paketler MTU'ya (185 − 3) sığar
    pg.evaluate('window.__ble.writes = []'); reset_status(pg)
    pg.locator('#btnPrint').tap(); pg.locator('#menuPrint').tap(); wait_status(pg)
    sizes = pg.evaluate('window.__ble.writes.map(h => h.length / 2)')
    assert max(sizes) <= 182 and max(sizes) == 128, max(sizes)

    # ---- bağlantı kopunca yeniden bağlanma: kayıtlı yazıcı, pencere açılmaz ----
    pg.evaluate("window.__ble.emit('disconnected|AA:01', {})"); pg.wait_for_timeout(200)
    pg.evaluate("window.__pickerOpened = false; new MutationObserver(() => { if (document.getElementById('btPicker').open) window.__pickerOpened = true; }).observe(document.getElementById('btPicker'), { attributes: true })")
    reset_status(pg)
    pg.locator('#btnConnect2').tap()
    assert wait_status(pg) == ('Yazıcı bağlandı', 'ok'), status(pg)
    assert pg.evaluate('window.__pickerOpened') is False

    # ---- başka yazıcı seçerken vazgeçmek ----
    reset_status(pg)
    pg.locator('#btnOtherPrinter').tap(); pg.wait_for_timeout(300)
    assert pg.evaluate("document.getElementById('btPicker').open")
    pg.locator('#btCancel').tap()
    s = wait_status(pg); assert s[1] == 'error' and 'seçilmedi' in s[0], s
    assert not pg.evaluate("document.getElementById('btPicker').open")

    # ---- geri tuşu: önce açık pencere kapanır, sonra uygulama arka plana alınır ----
    pg.locator('#btnAdd').tap(); pg.wait_for_timeout(200)
    assert pg.evaluate("document.getElementById('addDialog').open")
    pg.evaluate('window.__app.back()'); pg.wait_for_timeout(150)
    assert not pg.evaluate("document.getElementById('addDialog').open") and pg.evaluate('window.__app.minimized') == 0
    pg.locator('#btnOtherPrinter').tap(); pg.wait_for_timeout(300)
    pg.evaluate('window.__app.back()'); pg.wait_for_timeout(200)                          # seçme penceresi de kapanır
    assert not pg.evaluate("document.getElementById('btPicker').open")
    pg.wait_for_timeout(300)
    pg.evaluate('window.__app.back()'); pg.wait_for_timeout(100)
    assert pg.evaluate('window.__app.minimized') == 1

    # ---- PDF: indirme yerine dosyaya yazılıp paylaşma penceresi açılır ----
    # Android'in alt gezinme çubuğu: SystemBars eklentisi yüksekliğini bu değişkenle verir
    pg.evaluate("document.documentElement.style.setProperty('--safe-area-inset-bottom', '48px')")
    pg.locator('#btnPrint').tap(); pg.wait_for_timeout(200)
    pg.locator('#menuPdf').tap(); pg.wait_for_timeout(300)
    # telefonun alt çubuğu (48 px) kaydet düğmesini örtmez
    sb = pg.locator('#pdfSave').bounding_box()
    vh = pg.evaluate('innerHeight')
    assert sb['y'] + sb['height'] <= vh - 48, (sb, vh)
    assert pg.locator('#pdfSave .native-only').is_visible() and pg.locator('#pdfSave .web-only').is_hidden()
    pg.locator('#pdfSave').tap()
    pg.wait_for_function('window.__files.shared.length === 1', timeout=10000)
    f = pg.evaluate('window.__files')
    w = f['written'][0]
    assert w['directory'] == 'CACHE' and w['path'].endswith('.pdf') and w['head'].startswith('%PDF-1.4'), w
    assert f['shared'][0]['files'] == ['file:///cache/' + w['path']], f['shared']
    assert 'hazır' in pg.locator('#pdfInfo').inner_text()
    pg.locator('#pdfClose').tap(); pg.wait_for_timeout(200)

    # ---- izin verilmezse ne yapılacağı söylenir ----
    pg.evaluate("localStorage.setItem('__noPermission', '1')"); pg.reload(); pg.wait_for_timeout(800)
    reset_status(pg)
    pg.locator('#btnConnect').tap() if pg.locator('#btnConnect').is_visible() else (open_settings(pg), pg.locator('#btnConnect2').tap())
    s = wait_status(pg); assert s[1] == 'error' and 'Label Maker' in s[0] and 'İzinler' in s[0], s
    pg.screenshot(path=T+'n1_permission.png')

    b.close()
srv.terminate()
print('hatalar:', errors)
assert not errors
print('Android kabuğu testi: geçti')
