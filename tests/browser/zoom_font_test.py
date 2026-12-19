# Tarayıcı testi (Playwright). Çalıştırma: tests/browser/README.md
import os
ROOT = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..'))  # deponun kökü
HERE = os.path.dirname(os.path.abspath(__file__)) + os.sep  # ekran görüntüleri buraya yazılır
CHROME = os.environ.get('CHROME') or None  # boşsa Playwright'ın kendi Chromium'u kullanılır
import subprocess, sys, time, json
from playwright.sync_api import sync_playwright
srv = subprocess.Popen([sys.executable, '-m', 'http.server', '8773', '--bind', '127.0.0.1', '-d', ROOT], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
time.sleep(1); errors = []; T = HERE
EV = """(steps) => { for (const [type, id, x, y] of steps) {
  const o = document.getElementById('overlay'); o.setPointerCapture = () => {};
  const t = (type === 'pointerdown' ? document.elementFromPoint(x, y) : null) || window.__lastTarget || document.body;
  if (type === 'pointerdown') window.__lastTarget = t;
  t.dispatchEvent(new PointerEvent(type, {bubbles: true, cancelable: true, pointerId: id, pointerType: 'touch', clientX: x, clientY: y, button: 0, isPrimary: id === 1}));
} }"""
black = "(() => { const c = document.getElementById('label'); const d = c.getContext('2d').getImageData(0,0,c.width,c.height).data; let n = 0; for (let i = 0; i < d.length; i += 4) if (d[i] === 0) n++; return n; })()"
with sync_playwright() as p:
    b = p.chromium.launch(executable_path=CHROME, headless=True, args=['--no-sandbox'])
    ctx = b.new_context(viewport={'width': 384, 'height': 780}, device_scale_factor=2, has_touch=True, is_mobile=True, service_workers='block')
    pg = ctx.new_page(); pg.on('pageerror', lambda e: errors.append(str(e)))
    pg.on('console', lambda m: errors.append(m.text) if m.type == 'error' else None)
    pg.on('requestfailed', lambda r: errors.append('istek başarısız: ' + r.url))
    # eski kayıt: 'serif' adı yeni yazı tipine eşlenmeli
    pg.add_init_script("""if (!localStorage.getItem('etiket-yazici.v1')) localStorage.setItem('etiket-yazici.v1', JSON.stringify({doc: {width: 40, height: 30, media: 'gap', elements: [
      {id: 'a1', type: 'text', x: 3, y: 4, w: 34, size: 6, bold: true, align: 'center', font: 'serif', text: 'Çilek reçeli'},
      {id: 'a2', type: 'text', x: 3, y: 20, w: 34, size: 3.5, bold: false, align: 'center', font: 'sans', text: 'Ağustos 2026'}]}, settings: {}}));""")
    pg.goto('http://127.0.0.1:8773/index.html'); pg.wait_for_timeout(900)
    assert pg.evaluate("document.fonts.check('700 20px \"Roboto Slab\"', 'Çilek') && document.fonts.check('400 20px Inter', 'Ağ')"), 'yazı tipleri yüklenmedi'
    box = pg.locator('#overlay').bounding_box()
    ex, ey = box['x'] + box['width']*0.5, box['y'] + box['height']*(7.5/30)
    pg.touchscreen.tap(ex, ey); pg.wait_for_timeout(250)
    assert pg.inner_text('.font-btn span') == 'Roboto Slab', pg.inner_text('.font-btn span')
    n0 = pg.evaluate(black)
    pg.locator('.font-btn').tap(); pg.wait_for_timeout(700)
    assert pg.evaluate("document.getElementById('fontDialog').open")
    assert pg.locator('#fontList li').count() == 17
    assert pg.inner_text('#fontList .sample >> nth=0') == 'Çilek reçeli'
    assert pg.is_visible('#label'), 'seçici açıkken etiket görünür kalmalı'
    pg.screenshot(path=T+'f1_picker.png')
    pg.locator('#fontList button[data-font=pacifico]').scroll_into_view_if_needed()
    pg.locator('#fontList button[data-font=pacifico]').tap(); pg.wait_for_timeout(900)
    assert pg.evaluate("document.getElementById('fontDialog').open"), 'seçince kapanmamalı'
    assert pg.evaluate("document.fonts.check('700 20px Pacifico', 'Çilek')")
    n1 = pg.evaluate(black); assert n1 != n0, (n0, n1)
    pg.screenshot(path=T+'f2_pacifico.png')
    pg.locator('#fontDone').tap(); pg.wait_for_timeout(300)
    assert not pg.evaluate("document.getElementById('fontDialog').open")
    assert pg.inner_text('.font-btn span') == 'Pacifico'
    st = pg.evaluate("JSON.parse(localStorage.getItem('etiket-yazici.v1')).doc.elements[0]")
    assert st['font'] == 'pacifico'
    # --- iki parmakla yakınlaştırma ---
    w0 = pg.locator('#labelWrap').bounding_box()
    cx, cy = w0['x'] + w0['width']/2, w0['y'] + w0['height']*0.75   # boş alan
    assert not pg.is_visible('#btnFit')
    pg.evaluate(EV, [['pointerdown', 1, cx-30, cy], ['pointerdown', 2, cx+30, cy],
                     ['pointermove', 1, cx-60, cy], ['pointermove', 2, cx+60, cy], ['pointermove', 2, cx+75, cy]])
    pg.wait_for_timeout(200)
    w1 = pg.locator('#labelWrap').bounding_box()
    ratio = w1['width'] / w0['width']; assert 2.1 < ratio < 2.4, ratio
    pg.evaluate(EV, [['pointerup', 1, cx-60, cy], ['pointerup', 2, cx+75, cy]]); pg.wait_for_timeout(300)
    assert pg.is_visible('#btnFit')
    pv = pg.evaluate("document.getElementById('preview').width"); dpr = pg.evaluate("devicePixelRatio")
    print('durum:', repr(pg.inner_text('#status')), 'önizleme', pv, 'etiket', round(w1['width']), 'dpr', dpr)
    assert pv >= w1['width'] * dpr * 0.9, (pv, w1['width'], dpr)   # yeni ölçekte keskin çizildi
    pg.screenshot(path=T+'f3_zoomed.png')
    # tek parmakla boş yerden kaydırma
    st0 = pg.locator('#stage').bounding_box(); px, py = 60, w1['y'] + w1['height']*(16.5/30)   # iki metnin arasındaki boş şerit
    pg.evaluate(EV, [['pointerdown', 1, px, py], ['pointermove', 1, px+50, py-20], ['pointerup', 1, px+50, py-20]]); pg.wait_for_timeout(200)
    w2 = pg.locator('#labelWrap').bounding_box()
    assert abs((w2['x'] - w1['x']) - 50) < 2 and abs((w2['y'] - w1['y']) + 20) < 2, (w1, w2)
    # yakınlaştırılmışken öge hâlâ sürüklenebilir
    assert pg.is_visible('#sel'), 'kaydırma seçimi bırakmamalı'
    sb = pg.locator('#sel').bounding_box(); sx, sy = sb['x'] + sb['width']/2, sb['y'] + sb['height']/2
    x_before = pg.evaluate("JSON.parse(localStorage.getItem('etiket-yazici.v1')).doc.elements[1].x")
    if 0 < sx < 384 and st0['y'] < sy < st0['y'] + st0['height'] - 45:
        pg.evaluate(EV, [['pointerdown', 1, sx, sy], ['pointermove', 1, sx+40, sy], ['pointerup', 1, sx+40, sy]]); pg.wait_for_timeout(500)
        x_after = pg.evaluate("JSON.parse(localStorage.getItem('etiket-yazici.v1')).doc.elements[1].x")
        assert x_after > x_before, (x_before, x_after)
        # sürüklerken ikinci parmak inerse öge eski yerine döner
        sb = pg.locator('#sel').bounding_box(); sx, sy = sb['x'] + sb['width']/2, sb['y'] + sb['height']/2
        pg.evaluate(EV, [['pointerdown', 1, sx, sy], ['pointermove', 1, sx+30, sy], ['pointerdown', 2, sx+90, sy+20],
                         ['pointerup', 1, sx+30, sy], ['pointerup', 2, sx+90, sy+20]]); pg.wait_for_timeout(500)
        x_final = pg.evaluate("JSON.parse(localStorage.getItem('etiket-yazici.v1')).doc.elements[1].x")
        assert x_final == x_after, (x_after, x_final)
        print('yakınken sürükleme ve iptal: tamam')
    pg.locator('#btnFit').tap(); pg.wait_for_timeout(300)
    w3 = pg.locator('#labelWrap').bounding_box()
    assert abs(w3['width'] - w0['width']) < 1 and abs(w3['x'] - w0['x']) < 1 and not pg.is_visible('#btnFit')
    m = pg.evaluate("({sw: document.documentElement.scrollWidth, iw: innerWidth})"); assert m['sw'] <= m['iw']
    b.close()
srv.terminate(); print('hatalar:', errors); assert not errors; print('yakınlaştırma ve yazı tipi testi: geçti')
