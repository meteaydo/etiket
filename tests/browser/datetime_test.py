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
    d, t = els[-2], els[-1]
    assert d['type'] == t['type'] == 'text', (d, t)
    assert re.fullmatch(r'\d\d\.\d\d\.\d{4}', d['text']) and d['text'] == before[:10], (d, before)
    assert re.fullmatch(r'\d\d:\d\d', t['text']), t
    assert t['size'] < d['size'], (d['size'], t['size'])     # saat biraz küçük
    assert t['y'] > d['y'] + d['size'] * 0.9, (d, t)          # saat altta
    # ikisi de etiketin içinde, birlikte seçili ve ortalı
    assert pg.locator('#outlines i').count() == 2
    sb = pg.locator('#sel').bounding_box(); ob = pg.locator('#overlay').bounding_box()
    assert sb['x'] >= ob['x'] - 6 and sb['x'] + sb['width'] <= ob['x'] + ob['width'] + 6, (sb, ob)
    # ikisi de etiketin içinde (altta yer olmasa da)
    ins = pg.evaluate("[...document.querySelectorAll('#outlines i')].map(i => i.getBoundingClientRect().bottom)")
    assert max(ins) <= ob['y'] + ob['height'] + 1, (ins, ob)
    boxes = pg.evaluate("[...document.querySelectorAll('#outlines i')].map(i => { const r = i.getBoundingClientRect(); return r.left + r.width / 2; })")
    assert abs(boxes[0] - boxes[1]) < 2, boxes
    pg.screenshot(path=HERE + 'datetime_added.png')
    pg.locator('#btnUndo').tap(); pg.wait_for_timeout(300)
    assert len(pg.evaluate(DOC)['elements']) == len(els) - 2  # tek adımda ikisi birden geri alınır
    b.close()
finally:
    srv.terminate()
errors = [e for e in errors if 'favicon' not in e and 'Bluetooth' not in e]
assert not errors, errors
print('Tarih ve saat testi: hepsi geçti')
