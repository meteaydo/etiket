# Tarayıcı testi (Playwright). Çalıştırma: tests/browser/README.md
# Ekle › Tarih ve saat: o anki tarih ve saat yazı olarak eklenir.
import os
ROOT = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..'))  # deponun kökü
HERE = os.path.dirname(os.path.abspath(__file__)) + os.sep  # ekran görüntüleri buraya yazılır
CHROME = os.environ.get('CHROME') or None  # boşsa Playwright'ın kendi Chromium'u kullanılır
import subprocess, sys, time, re
from playwright.sync_api import sync_playwright
srv = subprocess.Popen([sys.executable, '-m', 'http.server', '8830', '--bind', '127.0.0.1', '-d', ROOT], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL); time.sleep(1); errors = []
DOC = "JSON.parse(localStorage.getItem('etiket-yazici.v1')).doc"
try:
  with sync_playwright() as p:
    b = p.chromium.launch(executable_path=CHROME, headless=True, args=['--no-sandbox'])
    ctx = b.new_context(viewport={'width': 384, 'height': 800}, device_scale_factor=2, has_touch=True, is_mobile=True, service_workers='block', timezone_id='Europe/Istanbul')
    pg = ctx.new_page(); pg.on('pageerror', lambda e: errors.append(str(e))); pg.on('console', lambda m: errors.append(m.text) if m.type == 'error' else None)
    pg.goto('http://127.0.0.1:8830/index.html'); pg.wait_for_timeout(700)
    if pg.locator('#noticeClose').is_visible(): pg.locator('#noticeClose').tap(); pg.wait_for_timeout(200)
    pg.locator('#btnAdd').tap(); pg.wait_for_timeout(250)
    # menü ekrana sığıyor
    mb = pg.locator('#addDialog').bounding_box()
    assert mb['y'] >= 0 and mb['y'] + mb['height'] <= 800, mb
    pg.screenshot(path=HERE + 'datetime_menu.png')
    before = pg.evaluate("(() => { const d = new Date(); const p = (n) => String(n).padStart(2, '0'); return `${p(d.getDate())}.${p(d.getMonth() + 1)}.${d.getFullYear()} ${p(d.getHours())}:${p(d.getMinutes())}`; })()")
    pg.locator('[data-add=datetime]').tap(); pg.wait_for_timeout(500)
    els = pg.evaluate(DOC)['elements']
    t = els[-1]
    assert t['type'] == 'text' and re.fullmatch(r'\d\d\.\d\d\.\d{4} \d\d:\d\d', t['text']), t
    assert t['text'][:10] == before[:10], (t['text'], before)
    assert pg.locator('#sel').is_visible()
    # etiketin içinde
    sb = pg.locator('#sel').bounding_box(); ob = pg.locator('#overlay').bounding_box()
    assert sb['x'] >= ob['x'] - 6 and sb['x'] + sb['width'] <= ob['x'] + ob['width'] + 6, (sb, ob)
    pg.screenshot(path=HERE + 'datetime_added.png')
    pg.locator('#btnUndo').tap(); pg.wait_for_timeout(300)
    assert len(pg.evaluate(DOC)['elements']) == len(els) - 1
    b.close()
finally:
    srv.terminate()
errors = [e for e in errors if 'favicon' not in e and 'Bluetooth' not in e]
assert not errors, errors
print('Tarih ve saat testi: hepsi geçti')
