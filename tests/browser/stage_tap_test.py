# Tarayıcı testi (Playwright). Çalıştırma: tests/browser/README.md
# Boş yere dokunmak seçimi bırakır (etiketin boş kısmı ya da dışındaki gri alan); boş yere iki
# kez dokunmak etiketi ekrana sığdırır; yakınken boş yerden kaydırmak seçimi bozmaz.
import os
ROOT = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..'))  # deponun kökü
HERE = os.path.dirname(os.path.abspath(__file__)) + os.sep  # ekran görüntüleri buraya yazılır
CHROME = os.environ.get('CHROME') or None  # boşsa Playwright'ın kendi Chromium'u kullanılır
import subprocess, sys, time
from playwright.sync_api import sync_playwright
srv = subprocess.Popen([sys.executable, '-m', 'http.server', '8827', '--bind', '127.0.0.1', '-d', ROOT], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL); time.sleep(1); errors = []

def selected(pg):
    return pg.locator('#sel').is_visible()

def pinch(cdp, cx, cy, d0, d1):
    pts = lambda d: [{'x': cx - d, 'y': cy, 'id': 1}, {'x': cx + d, 'y': cy, 'id': 2}]
    cdp.send('Input.dispatchTouchEvent', {'type': 'touchStart', 'touchPoints': pts(d0)})
    for i in range(1, 11):
        cdp.send('Input.dispatchTouchEvent', {'type': 'touchMove', 'touchPoints': pts(d0 + (d1 - d0) * i / 10)})
        time.sleep(0.016)
    cdp.send('Input.dispatchTouchEvent', {'type': 'touchEnd', 'touchPoints': []})

def swipe(cdp, x0, y0, x1, y1):
    cdp.send('Input.dispatchTouchEvent', {'type': 'touchStart', 'touchPoints': [{'x': x0, 'y': y0, 'id': 1}]})
    for i in range(1, 9):
        cdp.send('Input.dispatchTouchEvent', {'type': 'touchMove', 'touchPoints': [{'x': x0 + (x1 - x0) * i / 8, 'y': y0 + (y1 - y0) * i / 8, 'id': 1}]})
        time.sleep(0.016)
    cdp.send('Input.dispatchTouchEvent', {'type': 'touchEnd', 'touchPoints': []})

try:
  with sync_playwright() as p:
    b = p.chromium.launch(executable_path=CHROME, headless=True, args=['--no-sandbox'])
    ctx = b.new_context(viewport={'width': 384, 'height': 800}, device_scale_factor=2, has_touch=True, is_mobile=True, service_workers='block')
    pg = ctx.new_page(); pg.on('pageerror', lambda e: errors.append(str(e))); pg.on('console', lambda m: errors.append(m.text) if m.type == 'error' else None)
    pg.goto('http://127.0.0.1:8827/index.html'); pg.wait_for_timeout(700)
    if pg.locator('#noticeClose').is_visible(): pg.locator('#noticeClose').tap(); pg.wait_for_timeout(200)
    cdp = ctx.new_cdp_session(pg)
    ov = pg.locator('#overlay').bounding_box()
    word = (ov['x'] + ov['width'] / 2, ov['y'] + ov['height'] * 0.3)  # "Merhaba"
    blank_in = (ov['x'] + 14, ov['y'] + ov['height'] - 14)  # etiketin boş sol alt köşesi
    lb = pg.locator('#liner').bounding_box()
    blank_out = (lb['x'] + lb['width'] / 2, lb['y'] + 8)  # etiketin üstündeki gri alan
    assert blank_out[1] < ov['y'], (blank_out, ov)

    # etiketin boş kısmına dokunmak seçimi bırakır
    pg.touchscreen.tap(*word); pg.wait_for_timeout(500)
    assert selected(pg)
    pg.touchscreen.tap(*blank_in); pg.wait_for_timeout(500)
    assert not selected(pg)

    # etiketin dışındaki gri alana dokunmak da bırakır
    pg.touchscreen.tap(*word); pg.wait_for_timeout(500)
    assert selected(pg)
    pg.touchscreen.tap(*blank_out); pg.wait_for_timeout(500)
    assert not selected(pg)

    # çoklu seçim (iki öge) de bırakılır
    pg.locator('#btnMulti').tap(); pg.wait_for_timeout(200)
    pg.touchscreen.tap(*word); pg.wait_for_timeout(400)
    pg.touchscreen.tap(ov['x'] + ov['width'] / 2, ov['y'] + ov['height'] * 0.6); pg.wait_for_timeout(500)
    n = pg.evaluate("document.querySelectorAll('#outlines > *').length")
    assert selected(pg) and n >= 2, n
    pg.touchscreen.tap(*blank_out); pg.wait_for_timeout(500)
    assert not selected(pg)
    if pg.get_attribute('#btnMulti', 'aria-pressed') == 'true': pg.locator('#btnMulti').tap(); pg.wait_for_timeout(200)

    # yakınlaştır, boş yerden kaydır: seçim kalır
    pg.touchscreen.tap(*word); pg.wait_for_timeout(500)
    assert selected(pg)
    ov = pg.locator('#overlay').bounding_box()  # düzenleme paneli açılınca etiket yer değiştirir
    blank_in = (ov['x'] + ov['width'] * 0.12, ov['y'] + ov['height'] * 0.85)  # boş köşeye yakın
    w0 = pg.locator('#label').bounding_box()['width']
    # etiketin boş sol alt köşesinin çevresinde yakınlaştır: o köşe parmağın altında kalır
    pinch(cdp, blank_in[0], blank_in[1], 15, 45); pg.wait_for_timeout(500)
    w1 = pg.locator('#label').bounding_box()['width']
    assert w1 > w0 * 1.8, (w0, w1)
    assert pg.locator('#btnFit').is_visible()
    swipe(cdp, blank_in[0], blank_in[1], blank_in[0] + 30, blank_in[1] - 20); pg.wait_for_timeout(400)
    assert selected(pg), 'kaydırmak seçimi bırakmamalı'
    spot = (blank_in[0] + 30, blank_in[1] - 20)  # aynı boş köşe, kaydırılmış yerinde

    # yavaş iki dokunuş çift sayılmaz: yakın görünüm korunur, ilk dokunuş seçimi bırakır
    pg.touchscreen.tap(*spot); pg.wait_for_timeout(600)
    assert not selected(pg)
    pg.touchscreen.tap(*spot); pg.wait_for_timeout(400)
    assert pg.locator('#label').bounding_box()['width'] > w0 * 1.8

    # boş yere çift dokunuş: etiket ekrana sığar
    pg.wait_for_timeout(400)
    pg.touchscreen.tap(*spot); pg.wait_for_timeout(90); pg.touchscreen.tap(*spot); pg.wait_for_timeout(500)
    w2 = pg.locator('#label').bounding_box()['width']
    assert abs(w2 - w0) < 1, (w0, w2)
    assert not pg.locator('#btnFit').is_visible()

    # bilgisayarda: etiketin dışında çift tıklama da sığdırır
    pinch(cdp, blank_in[0], blank_in[1], 15, 45); pg.wait_for_timeout(500)
    assert pg.locator('#label').bounding_box()['width'] > w0 * 1.8
    pg.mouse.dblclick(*blank_in); pg.wait_for_timeout(500)
    assert abs(pg.locator('#label').bounding_box()['width'] - w0) < 1
    b.close()
finally:
    srv.terminate()

errors = [e for e in errors if 'favicon' not in e and 'Bluetooth' not in e]
assert not errors, errors
print('Boş yere dokunma testi: hepsi geçti')
