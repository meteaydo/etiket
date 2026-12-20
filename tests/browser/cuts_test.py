# Tarayıcı testi (Playwright). Çalıştırma: tests/browser/README.md
# Kesim çizgileri: Ekle menüsünden açılır, etiket parçalara bölünür, çizgiler ekranda ve
# yazıcıya giden veride görünür; "her parçaya aynı tasarım" tek parçayı çoğaltır.
import os
ROOT = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..'))  # deponun kökü
HERE = os.path.dirname(os.path.abspath(__file__)) + os.sep  # ekran görüntüleri buraya yazılır
CHROME = os.environ.get('CHROME') or None  # boşsa Playwright'ın kendi Chromium'u kullanılır
import subprocess, sys, time, json
from playwright.sync_api import sync_playwright
srv = subprocess.Popen([sys.executable, '-m', 'http.server', '8825', '--bind', '127.0.0.1', '-d', ROOT], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL); time.sleep(1); errors = []
MOCK = open(HERE + 'mock_bt.js').read()
T = HERE
DOC = "JSON.parse(localStorage.getItem('etiket-yazici.v1')).doc"

def job(pg):
    """Son baskının M108 işi: (nokta/satır bayt, satır, siyah noktalar kümesi)."""
    flat = [x for w in pg.evaluate('window.__writes') for x in w]
    i = max(k for k in range(len(flat) - 4) if flat[k:k + 4] == [0x1d, 0x76, 0x30, 0])
    bpl = flat[i + 4] | (flat[i + 5] << 8)
    rows = flat[i + 6] | (flat[i + 7] << 8)
    body = flat[i + 8:i + 8 + bpl * rows]
    return bpl, rows, body

def col_black(body, bpl, rows, x):
    return sum((body[r * bpl + x // 8] >> (7 - x % 8)) & 1 for r in range(rows))

def row_black(body, bpl, r, x0, x1):
    return sum((body[r * bpl + x // 8] >> (7 - x % 8)) & 1 for x in range(x0, x1))

def print_now(pg):
    pg.evaluate('window.__writes.length = 0')
    pg.locator('#btnPrint').tap(); pg.locator('#menuPrint').tap()
    pg.wait_for_function("document.getElementById('status').dataset.kind === 'ok' && /yazıcıya/i.test(document.getElementById('status').textContent)", timeout=20000)

def canvas_px(pg, x, y):
    return pg.evaluate(f"(() => {{ const c = document.getElementById('label'); return c.getContext('2d').getImageData({x}, {y}, 1, 1).data[0]; }})()")

try:
  with sync_playwright() as p:
    b = p.chromium.launch(executable_path=CHROME, headless=True, args=['--no-sandbox'])
    ctx = b.new_context(viewport={'width': 384, 'height': 800}, device_scale_factor=2, has_touch=True, is_mobile=True, service_workers='block', accept_downloads=True)
    pg = ctx.new_page(); pg.on('pageerror', lambda e: errors.append(str(e))); pg.on('console', lambda m: errors.append(m.text) if m.type == 'error' else None)
    pg.add_init_script(MOCK); pg.goto('http://127.0.0.1:8825/index.html'); pg.wait_for_timeout(700)
    # başlangıç hâlini sakla (aynı boyutu yeniden seç)
    pg.locator('#tabs [data-tab=settings]').tap(); pg.wait_for_timeout(300)
    pg.locator('#presets button[aria-pressed=true]').tap(); pg.wait_for_timeout(450)
    pg.locator('#tabs [data-tab=settings]').tap(); pg.wait_for_timeout(300)
    d0 = pg.evaluate(DOC)
    assert (d0['width'], d0['height']) == (40, 30) and 'cuts' not in d0, d0

    # ---- Ekle › Kesim çizgisi: 2 × 2, noktalı, parçalar ayrı ----
    pg.locator('#btnAdd').tap(); pg.wait_for_timeout(200)
    assert pg.locator('[data-add=cuts]').is_visible()
    pg.locator('[data-add=cuts]').tap(); pg.wait_for_timeout(400)
    assert pg.locator('#cutsDialog').is_visible()
    assert pg.get_attribute('#cutsCols [data-n="2"]', 'aria-pressed') == 'true'
    assert pg.get_attribute('#cutsRows [data-n="2"]', 'aria-pressed') == 'true'
    info = pg.inner_text('#cutsInfo')
    assert '4 parça, her biri 20 × 15 mm' in info, info
    pg.locator('#cutsDialog').screenshot(path=T + 'cuts0_dialog.png')
    # kaydet düğmesi ekranda, dokunulabilir boyda
    sb = pg.locator('#cutsDone').bounding_box(); assert sb['y'] + sb['height'] <= 800 and sb['height'] >= 40, sb
    hs = pg.evaluate("[...document.querySelectorAll('#cutsDialog .pdf-body button')].map(e => Math.round(e.getBoundingClientRect().height))")
    assert min(hs) >= 40, hs
    pg.locator('#cutsDone').tap(); pg.wait_for_timeout(500)
    d1 = pg.evaluate(DOC)
    assert d1['cuts'] == {'cols': 2, 'rows': 2, 'style': 'dot', 'repeat': False}, d1.get('cuts')
    assert (d1['width'], d1['height']) == (40, 30) and d1['elements'] == d0['elements']
    assert 'Kesim çizgileri eklendi' in pg.inner_text('#status')
    assert pg.inner_text('#stageInfo') == '40 × 30 mm'
    # ekrandaki tuvalde ortadaki dikey çizgi: 159-160. sütunda siyah noktalar
    hits = sum(1 for y in range(0, 240) if canvas_px(pg, 159, y) < 128)
    assert 40 < hits < 120, hits
    pg.screenshot(path=T + 'cuts1_stage.png')

    # yazıcıya giden veride de çizgiler var (M108: 48 bayt × 240 satır, etiket sağa yaslı)
    print_now(pg)
    bpl, rows, body = job(pg)
    assert rows == 240, rows
    cols = [col_black(body, bpl, rows, x) for x in range(bpl * 8)]
    best = max(range(len(cols)), key=lambda x: cols[x])
    assert 40 < cols[best] < 130, (best, cols[best])
    # yatay çizgi: 119-120. satırlarda boyunca noktalar
    assert max(row_black(body, bpl, r, 0, bpl * 8) for r in (119, 120)) > 40

    # ---- her parçaya aynı tasarım ----
    pg.locator('#btnAdd').tap(); pg.wait_for_timeout(200); pg.locator('[data-add=cuts]').tap(); pg.wait_for_timeout(300)
    pg.locator('#cutsRepeat').check(); pg.wait_for_timeout(300)
    assert 'Tek parçayı tasarlayın' in pg.inner_text('#cutsInfo')
    pg.locator('#cutsStyle [data-style=dash]').tap(); pg.wait_for_timeout(200)
    pg.locator('#cutsDone').tap(); pg.wait_for_timeout(500)
    d2 = pg.evaluate(DOC)
    assert (d2['width'], d2['height']) == (20, 15), d2
    assert d2['cuts'] == {'cols': 2, 'rows': 2, 'style': 'dash', 'repeat': True}
    assert pg.inner_text('#stageInfo') == '20 × 15 mm ×4', pg.inner_text('#stageInfo')
    # yazılar küçüldü, parçanın içinde
    lb = pg.locator('#label').bounding_box(); assert lb['width'] > lb['height']
    pg.screenshot(path=T + 'cuts2_repeat.png')
    # etiketin tamamı görünür: düzenlenen parça sol üstte, etiket onun 2 × 2 katı
    wb = pg.locator('#labelWrap').bounding_box(); ob = pg.locator('#overlay').bounding_box()
    assert abs(wb['width'] - 2 * ob['width']) < 2 and abs(wb['height'] - 2 * ob['height']) < 2, (wb, ob)
    assert abs(wb['x'] - ob['x']) < 1 and abs(wb['y'] - ob['y']) < 1
    assert pg.locator('#tiles').is_visible()
    # öteki üç parçada kopya var (koyu nokta), düzenlenen parçanın yeri boş (alttaki tuval görünür)
    dark = pg.evaluate("""(() => { const c = document.getElementById('tiles'); const x = c.getContext('2d');
      const w = c.width / 2, h = c.height / 2; const count = (x0, y0) => { const d = x.getImageData(x0 + 4, y0 + 4, w - 8, h - 8).data; let n = 0;
        for (let i = 3; i < d.length; i += 4) if (d[i] > 0 && d[i - 3] < 160) n++; return n; };
      return [count(0, 0), count(w, 0), count(0, h), count(w, h)]; })()""")
    assert dark[0] == 0 and min(dark[1:]) > 100, dark
    # etiketi kapat düğmesi etiketin sağ üst köşesinde
    cb = pg.locator('#btnCloseLabel').bounding_box()
    assert abs((cb['x'] + cb['width'] / 2) - (wb['x'] + wb['width'])) < 4, (cb, wb)
    # kopyaya dokunmak boş yere dokunmak gibidir: seçim bırakılır
    pg.touchscreen.tap(ob['x'] + ob['width'] / 2, ob['y'] + ob['height'] * 0.35); pg.wait_for_timeout(400)
    assert pg.locator('#sel').is_visible()
    pg.wait_for_timeout(400)
    pg.touchscreen.tap(ob['x'] + ob['width'] * 1.5, ob['y'] + ob['height'] * 1.5); pg.wait_for_timeout(400)
    assert not pg.locator('#sel').is_visible()
    # Ayarlar'da rulodaki etiket hâlâ 40 × 30
    pg.locator('#tabs [data-tab=settings]').tap(); pg.wait_for_timeout(300)
    assert (pg.input_value('#docWidth'), pg.input_value('#docHeight')) == ('40', '30')
    pg.locator('#tabs [data-tab=settings]').tap(); pg.wait_for_timeout(300)
    # baskı: tam etiket (240 satır), dört kopya: sol üst ile sağ alt parça aynı
    print_now(pg)
    bpl, rows, body = job(pg)
    assert rows == 240, rows
    cols = [col_black(body, bpl, rows, x) for x in range(bpl * 8)]
    used = [x for x in range(len(cols)) if cols[x]]
    x0 = min(used); x1 = max(used) + 1
    assert 300 <= x1 - x0 <= 322, (x0, x1)  # 40 mm genişliğinde etiket
    bit = lambda x, r: (body[r * bpl + x // 8] >> (7 - x % 8)) & 1
    # etiketin başladığı nokta: ortadaki yatay kesikli çizginin ilk noktası (desen 3 noktadan başlar)
    hr = max((119, 120), key=lambda r: row_black(body, bpl, r, 0, bpl * 8))
    left = min(x for x in range(bpl * 8) if bit(x, hr)) - 3
    same = diff = 0
    for r in range(4, 116, 3):
        for x in range(4, 156, 3):
            a, c = bit(left + x, r), bit(left + 160 + x, 120 + r)
            if a or c: (same := same + 1) if a == c else (diff := diff + 1)
    assert same > 20 and diff <= same * 0.05, (same, diff)
    # kesikli çizgi parçaların arasında
    mid = [col_black(body, bpl, rows, left + x) for x in (159, 160)]
    assert max(mid) > 100, mid

    # ---- dik çevirince bölme de döner ----
    pg.locator('#btnTurn').tap(); pg.wait_for_timeout(400)
    d3 = pg.evaluate(DOC)
    assert (d3['width'], d3['height'], d3['turned']) == (15, 20, True), d3
    assert (d3['cuts']['cols'], d3['cuts']['rows']) == (2, 2)
    print_now(pg)
    bpl, rows, body = job(pg)
    assert rows == 240, rows
    pg.locator('#btnTurn').tap(); pg.wait_for_timeout(400)

    # PDF: tek parça boyunda (20 × 15)
    pg.locator('#btnPrint').tap(); pg.locator('#menuPdf').tap(); pg.wait_for_timeout(300)
    pg.locator('#pdfPaper [data-paper=label]').click(); pg.wait_for_timeout(150)
    assert '20 × 15 mm' in pg.inner_text('#pdfInfo'), pg.inner_text('#pdfInfo')
    pg.locator('#pdfClose').click(); pg.wait_for_timeout(200)

    # ---- 3 yan yana: 13,3 mm ----
    pg.locator('#btnAdd').tap(); pg.wait_for_timeout(200); pg.locator('[data-add=cuts]').tap(); pg.wait_for_timeout(300)
    pg.locator('#cutsCols [data-n="3"]').tap(); pg.locator('#cutsRows [data-n="1"]').tap(); pg.wait_for_timeout(300)
    assert '3 parça, her biri 13,3 × 30 mm' in pg.inner_text('#cutsInfo'), pg.inner_text('#cutsInfo')
    # vazgeçip 1 × 1: bölme kalkar, etiket ve ögeler ilk hâline döner
    pg.locator('#cutsCols [data-n="1"]').tap(); pg.wait_for_timeout(300)
    assert 'Bölme yok' in pg.inner_text('#cutsInfo')
    assert pg.locator('#cutsRepeat').is_disabled()
    pg.locator('#cutsClose').tap(); pg.wait_for_timeout(500)
    d4 = pg.evaluate(DOC)
    assert 'cuts' not in d4 and (d4['width'], d4['height']) == (40, 30), d4
    assert d4['elements'] == d0['elements'], 'parçalara bölüp geri alınca ögeler aynı olmalı'
    assert 'kaldırıldı' in pg.inner_text('#status')

    # geri al: dört kopyalı hâle döner
    pg.locator('#btnUndo').tap(); pg.wait_for_timeout(300)
    d5 = pg.evaluate(DOC)
    assert d5['cuts']['repeat'] is True and (d5['width'], d5['height']) == (20, 15), d5
    # kalıcı
    pg.reload(); pg.wait_for_timeout(700)
    assert pg.inner_text('#stageInfo') == '20 × 15 mm ×4'
    # ---- kart açıkken etiket düzenlenir: kart ekranı kapatmaz, kopyalar hemen izler ----
    pg.locator('#btnAdd').tap(); pg.wait_for_timeout(200); pg.locator('[data-add=cuts]').tap(); pg.wait_for_timeout(400)
    assert pg.locator('#cutsDialog').is_visible() and pg.locator('#cutsDialog .grip').is_visible()
    assert not pg.evaluate("document.getElementById('cutsDialog').matches(':modal')")
    cb_ = pg.locator('#cutsDialog').bounding_box(); ob = pg.locator('#overlay').bounding_box()
    assert ob['y'] + ob['height'] <= cb_['y'] + 1, (ob, cb_)  # etiket kartın üstünde kalır
    before = pg.evaluate(DOC)['elements'][0]
    TOP = """(() => { const c = document.getElementById('tiles'); const x = c.getContext('2d');
      const w = c.width / 2, h = c.height / 2; const d = x.getImageData(w, 0, w, h).data; let top = h;
      for (let y = 0; y < h - 8; y++) { for (let i = 8; i < w - 8; i++) { const p = (y * w + i) * 4; if (d[p + 3] > 0 && d[p] < 160) { top = y; break; } } if (top < h) break; }
      return top / h; })()"""
    top0 = pg.evaluate(TOP)
    cdp = ctx.new_cdp_session(pg)
    gx, gy = ob['x'] + ob['width'] / 2, ob['y'] + ob['height'] * 0.35
    cdp.send('Input.dispatchTouchEvent', {'type': 'touchStart', 'touchPoints': [{'x': gx, 'y': gy, 'id': 1}]})
    for i in range(1, 9):
        cdp.send('Input.dispatchTouchEvent', {'type': 'touchMove', 'touchPoints': [{'x': gx, 'y': gy + ob['height'] * 0.12 * i / 8, 'id': 1}]})
        pg.wait_for_timeout(20)
    # sürüklerken kopyalar da yeni konumu gösteriyor (sağ üst kopyada koyu noktalar aşağı kaydı)
    mid = pg.evaluate("""(() => { const c = document.getElementById('tiles'); const x = c.getContext('2d');
      const w = c.width / 2, h = c.height / 2; const d = x.getImageData(w, 0, w, h).data; let top = h;
      for (let y = 0; y < h - 8; y++) { for (let i = 8; i < w - 8; i++) { const p = (y * w + i) * 4; if (d[p + 3] > 0 && d[p] < 160) { top = y; break; } } if (top < h) break; }
      return top / h; })()""")
    cdp.send('Input.dispatchTouchEvent', {'type': 'touchEnd', 'touchPoints': []})
    pg.wait_for_timeout(500)
    after = pg.evaluate(DOC)['elements'][0]
    assert after['y'] > before['y'] + 0.5, (before['y'], after['y'])
    assert mid > top0 + 0.05, (top0, mid)  # kopya sürüklerken izledi
    # kartta bir seçim değişince yapılan taşıma kaybolmaz
    pg.locator('#cutsStyle [data-style=dot]').tap(); pg.wait_for_timeout(300)
    assert abs(pg.evaluate(DOC)['elements'][0]['y'] - after['y']) < 0.01
    # kart tutamacından aşağı çekilince kapanır
    gb = pg.locator('#cutsDialog .grip').bounding_box()
    cdp.send('Input.dispatchTouchEvent', {'type': 'touchStart', 'touchPoints': [{'x': gb['x'] + 30, 'y': gb['y'] + 8, 'id': 1}]})
    for i in range(1, 9):
        cdp.send('Input.dispatchTouchEvent', {'type': 'touchMove', 'touchPoints': [{'x': gb['x'] + 30, 'y': gb['y'] + 8 + 50 * i, 'id': 1}]})
        pg.wait_for_timeout(16)
    cdp.send('Input.dispatchTouchEvent', {'type': 'touchEnd', 'touchPoints': []})
    pg.wait_for_timeout(500)
    assert not pg.locator('#cutsDialog').is_visible()

    b.close()
finally:
    srv.terminate()

errors = [e for e in errors if 'favicon' not in e]
assert not errors, errors
print('Kesim çizgisi testi: hepsi geçti')
