# Tarayıcı testi (Playwright). Çalıştırma: tests/browser/README.md
import os
ROOT = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..'))  # deponun kökü
HERE = os.path.dirname(os.path.abspath(__file__)) + os.sep  # ekran görüntüleri buraya yazılır
CHROME = os.environ.get('CHROME') or None  # boşsa Playwright'ın kendi Chromium'u kullanılır
import subprocess, sys, time, math
from playwright.sync_api import sync_playwright
srv = subprocess.Popen([sys.executable, '-m', 'http.server', '8804', '--bind', '127.0.0.1', '-d', ROOT], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL); time.sleep(1); errors = []
ELS = "JSON.parse(localStorage.getItem('etiket-yazici.v1')).doc.elements"
def rect(pg, sel): return pg.evaluate("s => { const r = document.querySelector(s).getBoundingClientRect(); return {x: r.left, y: r.top, w: r.width, h: r.height, cx: r.left + r.width/2, cy: r.top + r.height/2}; }", sel)
with sync_playwright() as p:
    b = p.chromium.launch(executable_path=CHROME, headless=True, args=['--no-sandbox'])
    ctx = b.new_context(viewport={'width': 384, 'height': 780}, device_scale_factor=2, has_touch=True, is_mobile=True, service_workers='block')
    pg = ctx.new_page(); pg.on('pageerror', lambda e: errors.append(str(e)))
    pg.add_init_script(open(HERE + 'mock_bt.js').read()); pg.goto('http://127.0.0.1:8804/index.html'); pg.wait_for_timeout(600)
    cdp = ctx.new_cdp_session(pg)
    def touch(kind, x=None, y=None):
        cdp.send('Input.dispatchTouchEvent', {'type': kind, 'touchPoints': [] if x is None else [{'x': x, 'y': y, 'id': 1}]})
    o = rect(pg, '#overlay'); pg.touchscreen.tap(o['x'] + o['w']*0.5, o['y'] + o['h']*19/30); pg.wait_for_timeout(400)   # ikinci yazı
    r = rect(pg, '#btnRotate'); c = rect(pg, '#outlines i'); cx, cy = c['cx'], c['cy']
    a0 = math.atan2(r['cy'] - cy, r['cx'] - cx); R = math.hypot(r['cx'] - cx, r['cy'] - cy)
    touch('touchStart', r['cx'], r['cy'])
    for d in range(3, 92, 3):
        touch('touchMove', cx + R*math.cos(a0 + math.radians(d)), cy + R*math.sin(a0 + math.radians(d))); pg.wait_for_timeout(15)
    pg.wait_for_timeout(150)
    chip = pg.inner_text('#angleChip'); vis = pg.locator('#guides').is_visible(); pg.screenshot(path=HERE + 't1_touch_rot.png')
    touch('touchEnd'); pg.wait_for_timeout(600)
    e = pg.evaluate(ELS)[1]; print('dokunmayla döndürme:', chip, vis, e['rot']); assert chip == '90°' and vis and e['rot'] == 90
    # döndürülmüş ögeyi boyutlandır: merkezi yerinde kalır, kutu iki yandan eşit küçülür
    s0 = rect(pg, '#sel'); h = rect(pg, '#handle'); w0 = e['size']
    touch('touchStart', h['cx'], h['cy'])
    for i in range(1, 9): touch('touchMove', h['cx'], h['cy'] - 5*i); pg.wait_for_timeout(15)
    pg.wait_for_timeout(200); touch('touchEnd'); pg.wait_for_timeout(600)
    e2 = pg.evaluate(ELS)[1]; s1 = rect(pg, '#sel'); h1 = rect(pg, '#handle')
    print('yazı boyu:', w0, '->', e2['size'], 'merkez kayması', round(s1['cx'] - s0['cx'], 1), round(s1['cy'] - s0['cy'], 1), 'yükseklik', round(s0['h']), '->', round(s1['h']), 'tutamaç', round(h1['cy'] - h['cy'], 1))
    assert e2['size'] < w0 and abs(s1['cx'] - s0['cx']) < 2.5 and abs(s1['cy'] - s0['cy']) < 2.5 and s1['h'] < s0['h'] - 20
    b.close()
srv.terminate(); print('hatalar:', errors); assert not errors; print('dokunmayla döndürme testi: geçti')
