# Tarayıcı testi (Playwright). Çalıştırma: tests/browser/README.md
# Şablon listesinde satırda üç şablon; şablon ve simge listelerinin iki parmakla büyütülmesi.
import os
ROOT = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..'))  # deponun kökü
HERE = os.path.dirname(os.path.abspath(__file__)) + os.sep  # ekran görüntüleri buraya yazılır
CHROME = os.environ.get('CHROME') or None  # boşsa Playwright'ın kendi Chromium'u kullanılır
import subprocess, sys, time
from playwright.sync_api import sync_playwright
srv = subprocess.Popen([sys.executable, '-m', 'http.server', '8813', '--bind', '127.0.0.1', '-d', ROOT], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL); time.sleep(1); errors = []
T = HERE

def pinch(pg, cdp, sel, spread):
    """İki parmağı listenin ortasında açar (spread > 0) ya da kapatır."""
    box = pg.locator(sel).bounding_box()
    cx, cy = box['x'] + box['width'] / 2, box['y'] + box['height'] / 2
    d0, d1 = (40, 40 + spread) if spread > 0 else (40 - spread, 40)
    pts = lambda d: [{'x': cx - d, 'y': cy, 'id': 1}, {'x': cx + d, 'y': cy, 'id': 2}]
    cdp.send('Input.dispatchTouchEvent', {'type': 'touchStart', 'touchPoints': pts(d0)})
    for i in range(1, 9):
        cdp.send('Input.dispatchTouchEvent', {'type': 'touchMove', 'touchPoints': pts(d0 + (d1 - d0) * i / 8)})
        pg.wait_for_timeout(16)
    cdp.send('Input.dispatchTouchEvent', {'type': 'touchEnd', 'touchPoints': []})
    pg.wait_for_timeout(250)

# Satırdaki hücre sayısı: ilk satırdaki hücrelerin farklı sol kenarları.
cols = lambda pg, sel: pg.evaluate(f"""(() => {{ const cs = [...document.querySelectorAll('{sel}')].slice(0, 12);
  const top = cs[0].getBoundingClientRect().top; return cs.filter(c => Math.abs(c.getBoundingClientRect().top - top) < 2).length; }})()""")
saved = lambda pg: pg.evaluate("JSON.parse(localStorage.getItem('etiket-yazici.izgara') || '{}')")
scale = lambda pg: pg.evaluate('visualViewport.scale')

with sync_playwright() as p:
    b = p.chromium.launch(executable_path=CHROME, headless=True, args=['--no-sandbox'])
    ctx = b.new_context(viewport={'width': 384, 'height': 780}, device_scale_factor=2, has_touch=True, is_mobile=True, service_workers='block')
    pg = ctx.new_page(); pg.on('pageerror', lambda e: errors.append(str(e))); pg.on('console', lambda m: errors.append(m.text) if m.type == 'error' else None)
    cdp = ctx.new_cdp_session(pg)
    pg.goto('http://127.0.0.1:8813/index.html'); pg.wait_for_timeout(600)

    # ---- şablonlar: satırda üç ----
    pg.locator('#btnAdd').tap(); pg.wait_for_timeout(200); pg.locator('[data-add=template]').tap()
    pg.wait_for_function("document.querySelectorAll('#tplGrid button[data-ready]').length >= 6", timeout=15000)
    assert cols(pg, '#tplGrid button') == 3
    fit = pg.evaluate("""[...document.querySelectorAll('#tplGrid button')].slice(0, 6).map(b => {
      const c = b.querySelector('canvas').getBoundingClientRect(), r = b.getBoundingClientRect();
      return c.left >= r.left - 0.5 && c.right <= r.right + 0.5 && c.width > 60; })""")
    assert all(fit), fit
    pg.screenshot(path=T+'z0_tpl3.png')

    # iki parmağı açınca büyür (iki sütun), kapatınca küçülür
    pinch(pg, cdp, '#tplGrid', 25); assert cols(pg, '#tplGrid button') == 2 and saved(pg)['sablon'] == 2
    pinch(pg, cdp, '#tplGrid', 25); assert cols(pg, '#tplGrid button') == 1
    pinch(pg, cdp, '#tplGrid', 25); assert cols(pg, '#tplGrid button') == 1          # en büyük
    w1 = pg.evaluate("document.querySelector('#tplGrid canvas').getBoundingClientRect().width")
    assert w1 > 250, w1
    pg.screenshot(path=T+'z1_tpl1.png')
    for _ in range(5): pinch(pg, cdp, '#tplGrid', -25)
    assert cols(pg, '#tplGrid button') == 5 and saved(pg)['sablon'] == 5
    assert pg.locator('#tplGrid button span').first.is_hidden()
    pg.screenshot(path=T+'z2_tpl5.png')
    pinch(pg, cdp, '#tplGrid', 25); pinch(pg, cdp, '#tplGrid', 25)
    assert cols(pg, '#tplGrid button') == 3
    assert scale(pg) == 1, 'sayfa yakınlaştı'
    pg.locator('#tplClose').tap(); pg.wait_for_timeout(200)

    # ---- simgeler ----
    pg.locator('#btnAdd').tap(); pg.wait_for_timeout(200); pg.locator('[data-add=icon]').tap()
    pg.wait_for_function("document.querySelectorAll('#iconGrid canvas').length > 20", timeout=15000)
    start = cols(pg, '#iconGrid .cell')
    assert start == 4, start
    size0 = pg.evaluate("document.querySelector('#iconGrid canvas').getBoundingClientRect().width")
    pinch(pg, cdp, '#iconGrid', 25)
    assert cols(pg, '#iconGrid .cell') == 3 and saved(pg)['simge'] == 3
    c = pg.evaluate("(() => { const c = document.querySelector('#iconGrid canvas'); return [c.getBoundingClientRect().width, c.width]; })()")
    assert c[0] > size0 + 10 and c[1] == round(c[0] * 2), (size0, c)            # büyük boyda yeniden çizildi
    pg.screenshot(path=T+'z3_icon3.png')
    for _ in range(5): pinch(pg, cdp, '#iconGrid', -25)
    assert cols(pg, '#iconGrid .cell') == 7
    assert pg.locator('#iconGrid .cell span').first.is_hidden() and pg.locator('#iconGrid .fav').first.is_hidden()
    pg.screenshot(path=T+'z4_icon7.png')
    # kategori değişince yeni hücreler de o boyda çizilir
    pg.locator('#iconCats button').nth(3).tap(); pg.wait_for_timeout(600)
    c = pg.evaluate("(() => { const c = document.querySelector('#iconGrid canvas'); return [c.getBoundingClientRect().width, c.width]; })()")
    assert c[1] == round(c[0] * 2), c
    # dokunmak hâlâ simge ekler
    pg.locator('#iconGrid .pick').nth(2).tap(); pg.wait_for_timeout(700)
    assert not pg.evaluate("document.getElementById('iconDialog').open")
    assert pg.evaluate("JSON.parse(localStorage.getItem('etiket-yazici.v1')).doc.elements.some(e => e.type === 'icon')")

    # ---- hatırlanır; bilgisayarda Ctrl + tekerlek ----
    pg.reload(); pg.wait_for_timeout(600)
    pg.locator('#btnAdd').tap(); pg.wait_for_timeout(200); pg.locator('[data-add=icon]').tap()
    pg.wait_for_function("document.querySelectorAll('#iconGrid canvas').length > 20", timeout=15000)
    assert cols(pg, '#iconGrid .cell') == 7
    box = pg.locator('#iconGrid').bounding_box()
    pg.mouse.move(box['x'] + 100, box['y'] + 100)
    pg.keyboard.down('Control'); pg.mouse.wheel(0, -120); pg.keyboard.up('Control'); pg.wait_for_timeout(400)
    assert cols(pg, '#iconGrid .cell') == 6, cols(pg, '#iconGrid .cell')
    pg.keyboard.down('Control'); pg.mouse.wheel(0, 120); pg.keyboard.up('Control'); pg.wait_for_timeout(400)
    assert cols(pg, '#iconGrid .cell') == 7, cols(pg, '#iconGrid .cell')
    pg.mouse.wheel(0, 200); pg.wait_for_timeout(300)                                   # Ctrl'siz tekerlek yalnızca kaydırır
    assert cols(pg, '#iconGrid .cell') == 7 and pg.evaluate("document.getElementById('iconGrid').scrollTop") > 0
    assert scale(pg) == 1
    pg.locator('#iconClose').tap(); pg.wait_for_timeout(200)
    pg.locator('#btnAdd').tap(); pg.wait_for_timeout(200); pg.locator('[data-add=template]').tap()
    pg.wait_for_function("document.querySelectorAll('#tplGrid button[data-ready]').length >= 3", timeout=15000)
    assert cols(pg, '#tplGrid button') == 3

    b.close()
srv.terminate()
print('hatalar:', errors)
assert not errors
print('liste büyütme testi: geçti')
