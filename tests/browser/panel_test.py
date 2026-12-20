# Tarayıcı testi (Playwright). Çalıştırma: tests/browser/README.md
# Düzenle paneli: tutamaçtan ya da başlığından sürüklenerek uzatılır, kısaltılır, aşağı çekilince
# kapanır; yükseklik hatırlanır; başlıktaki kapat düğmesine dokunmak çalışmaya devam eder.
import os
ROOT = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..'))  # deponun kökü
HERE = os.path.dirname(os.path.abspath(__file__)) + os.sep  # ekran görüntüleri buraya yazılır
CHROME = os.environ.get('CHROME') or None  # boşsa Playwright'ın kendi Chromium'u kullanılır
import subprocess, sys, time
from playwright.sync_api import sync_playwright
srv = subprocess.Popen([sys.executable, '-m', 'http.server', '8831', '--bind', '127.0.0.1', '-d', ROOT], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL); time.sleep(1); errors = []

def drag(cdp, pg, x, y0, y1, steps=10):
    cdp.send('Input.dispatchTouchEvent', {'type': 'touchStart', 'touchPoints': [{'x': x, 'y': y0, 'id': 1}]})
    for i in range(1, steps + 1):
        cdp.send('Input.dispatchTouchEvent', {'type': 'touchMove', 'touchPoints': [{'x': x, 'y': y0 + (y1 - y0) * i / steps, 'id': 1}]})
        pg.wait_for_timeout(20)
    cdp.send('Input.dispatchTouchEvent', {'type': 'touchEnd', 'touchPoints': []})
    pg.wait_for_timeout(400)

try:
  with sync_playwright() as p:
    b = p.chromium.launch(executable_path=CHROME, headless=True, args=['--no-sandbox'])
    ctx = b.new_context(viewport={'width': 384, 'height': 800}, device_scale_factor=2, has_touch=True, is_mobile=True, service_workers='block')
    pg = ctx.new_page(); pg.on('pageerror', lambda e: errors.append(str(e))); pg.on('console', lambda m: errors.append(m.text) if m.type == 'error' else None)
    pg.goto('http://127.0.0.1:8831/index.html'); pg.wait_for_timeout(700)
    if pg.locator('#noticeClose').is_visible(): pg.locator('#noticeClose').tap(); pg.wait_for_timeout(200)
    cdp = ctx.new_cdp_session(pg)
    if not pg.locator('#sheet').is_visible(): pg.locator('[data-tab=edit]').tap(); pg.wait_for_timeout(300)
    assert pg.locator('#sheet').is_visible() and pg.locator('#sheet > .grip').is_visible()
    h0 = pg.locator('#sheet').bounding_box()['height']
    l0 = pg.locator('#liner').bounding_box()['height']

    # tutamaçtan yukarı: panel uzar, etiket alanı kısalır
    g = pg.locator('#sheet > .grip').bounding_box()
    drag(cdp, pg, g['x'] + 60, g['y'] + 9, g['y'] + 9 - 100)
    h1 = pg.locator('#sheet').bounding_box()['height']
    l1 = pg.locator('#liner').bounding_box()['height']
    assert 85 < h1 - h0 < 115, (h0, h1)
    assert l1 < l0 - 80, (l0, l1)
    pg.screenshot(path=HERE + 'panel_tall.png')

    # başlıktan aşağı (biraz): kısalır
    hd = pg.locator('#sheet .sheet-head').bounding_box()
    drag(cdp, pg, hd['x'] + 120, hd['y'] + hd['height'] / 2, hd['y'] + hd['height'] / 2 + 60)
    h2 = pg.locator('#sheet').bounding_box()['height']
    assert 45 < h1 - h2 < 75, (h1, h2)

    # yükseklik hatırlanır
    pg.reload(); pg.wait_for_timeout(700)
    if pg.locator('#noticeClose').is_visible(): pg.locator('#noticeClose').tap(); pg.wait_for_timeout(200)
    if not pg.locator('#sheet').is_visible(): pg.locator('[data-tab=edit]').tap(); pg.wait_for_timeout(300)
    assert abs(pg.locator('#sheet').bounding_box()['height'] - h2) < 2

    # kapat düğmesine dokunmak hâlâ çalışır
    pg.locator('#btnCollapse').tap(); pg.wait_for_timeout(300)
    assert not pg.locator('#sheet').is_visible()
    pg.locator('[data-tab=edit]').tap(); pg.wait_for_timeout(300)
    assert pg.locator('#sheet').is_visible()

    # aşağı çekince kapanır, etiket alanı büyür
    g = pg.locator('#sheet > .grip').bounding_box()
    drag(cdp, pg, g['x'] + 60, g['y'] + 9, 795)
    assert not pg.locator('#sheet').is_visible()
    assert pg.locator('#liner').bounding_box()['height'] > l0
    b.close()
finally:
    srv.terminate()
errors = [e for e in errors if 'favicon' not in e and 'Bluetooth' not in e]
assert not errors, errors
print('Düzenle paneli testi: hepsi geçti')
