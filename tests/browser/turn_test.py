# Tarayıcı testi (Playwright). Çalıştırma: tests/browser/README.md
# Dik / yatay düğmesi: tasarım alanı döner, rulodaki etiket aynı kalır, baskı etikete çevrilir.
import os
ROOT = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..'))  # deponun kökü
HERE = os.path.dirname(os.path.abspath(__file__)) + os.sep  # ekran görüntüleri buraya yazılır
CHROME = os.environ.get('CHROME') or None  # boşsa Playwright'ın kendi Chromium'u kullanılır
import subprocess, sys, time, json
from playwright.sync_api import sync_playwright
srv = subprocess.Popen([sys.executable, '-m', 'http.server', '8824', '--bind', '127.0.0.1', '-d', ROOT], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL); time.sleep(1); errors = []
MOCK = open(HERE + 'mock_bt.js').read()
T = HERE
DOC = "JSON.parse(localStorage.getItem('etiket-yazici.v1')).doc"

try:
  with sync_playwright() as p:
    b = p.chromium.launch(executable_path=CHROME, headless=True, args=['--no-sandbox'])
    ctx = b.new_context(viewport={'width': 384, 'height': 800}, device_scale_factor=2, has_touch=True, is_mobile=True, service_workers='block')
    pg = ctx.new_page(); pg.on('pageerror', lambda e: errors.append(str(e))); pg.on('console', lambda m: errors.append(m.text) if m.type == 'error' else None)
    pg.add_init_script(MOCK); pg.goto('http://127.0.0.1:8824/index.html'); pg.wait_for_timeout(700)
    # ilk değişikliğe kadar hiçbir şey saklanmaz: aynı boyutu yeniden seçip başlangıç hâlini sakla
    pg.locator('#tabs [data-tab=settings]').tap(); pg.wait_for_timeout(300)
    pg.locator('#presets button[aria-pressed=true]').tap(); pg.wait_for_timeout(450)
    pg.locator('#tabs [data-tab=settings]').tap(); pg.wait_for_timeout(300)

    d0 = pg.evaluate(DOC)
    W, H = d0['width'], d0['height']
    assert W > H, (W, H)  # varsayılan etiket yatay (40 × 30)
    assert pg.locator('#btnTurn').is_visible()
    assert pg.get_attribute('#btnTurn', 'aria-pressed') == 'false'
    assert pg.locator('#btnTurn use').get_attribute('href') == '#i-orient-land'
    small = pg.evaluate("[...document.querySelectorAll('.foot-tools button')].filter(b => b.offsetParent && (b.getBoundingClientRect().height < 40 || b.getBoundingClientRect().width < 38)).map(b => b.id)"); assert not small, small
    # araç çubuğu taşmıyor
    over = pg.evaluate("(() => { const r = document.getElementById('btnRulers').getBoundingClientRect(); return r.right <= innerWidth + 0.5; })()"); assert over
    canvas0 = pg.locator('#label').bounding_box()
    pg.screenshot(path=T + 'turn0.png')

    # ---- dik çevir ----
    pg.locator('#btnTurn').tap(); pg.wait_for_timeout(400)
    d1 = pg.evaluate(DOC)
    assert (d1['width'], d1['height'], d1.get('turned')) == (H, W, True), d1
    assert pg.inner_text('#stageInfo') == f'{H} × {W} mm', pg.inner_text('#stageInfo')
    assert pg.get_attribute('#btnTurn', 'aria-pressed') == 'true'
    assert pg.locator('#btnTurn use').get_attribute('href') == '#i-orient-port'
    canvas1 = pg.locator('#label').bounding_box()
    assert canvas1['height'] > canvas1['width'] and canvas0['width'] > canvas0['height'], (canvas0, canvas1)
    assert 'dik' in pg.inner_text('#status')
    # yazılar küçülür ama alt satıra inmez: "Merhaba" tek satır kalır
    lines = pg.evaluate("""(() => { const c = document.getElementById('label'); const x = c.getContext('2d');
      const d = x.getImageData(0, 0, c.width, c.height).data; const w = c.width, h = c.height; const rows = [];
      for (let j = 0; j < h; j++) { let k = 0; for (let i = 0; i < w; i++) if (d[(j*w+i)*4] < 128) { k = 1; break; } rows.push(k); }
      let runs = 0; for (let j = 0; j < h; j++) if (rows[j] && !rows[j-1]) runs++; return runs; })()""")
    assert lines == 3, lines  # Merhaba + iki satır küçük yazı
    # ögeler yeni alanın içinde: hiçbir siyah nokta kenarda kesilmiyor (ilk/son sütun ve satır boş)
    edge = pg.evaluate("""(() => { const c = document.getElementById('label'); const x = c.getContext('2d');
      const d = x.getImageData(0, 0, c.width, c.height).data; const w = c.width, h = c.height; let hit = 0;
      for (let i = 0; i < w; i++) { if (d[i*4] < 128) hit++; if (d[((h-1)*w+i)*4] < 128) hit++; }
      for (let j = 0; j < h; j++) { if (d[(j*w)*4] < 128) hit++; if (d[(j*w+w-1)*4] < 128) hit++; }
      return hit; })()""")
    assert edge == 0, edge
    pg.screenshot(path=T + 'turn1.png')

    # Ayarlar'da rulodaki etiketin boyutu değişmez
    pg.locator('#tabs [data-tab=settings]').tap(); pg.wait_for_timeout(300)
    assert (pg.input_value('#docWidth'), pg.input_value('#docHeight')) == (str(W), str(H))
    pressed = pg.evaluate("[...document.querySelectorAll('#presets button[aria-pressed=true]')].map(b => b.dataset.size)")
    assert pressed in ([f'{W}x{H}'], []), pressed

    # ---- baskı: iş rulodaki etiket boyunda (M108: 240 satır = 30 mm) ve tasarım çevrilmiş ----
    pg.locator('#btnPrint').tap(); pg.locator('#menuPrint').tap(); pg.wait_for_function("document.getElementById('status').dataset.kind === 'ok'", timeout=20000)
    flat = [x for w in pg.evaluate('window.__writes') for x in w]
    head = flat[:19]
    assert head[11:15] == [0x1d, 0x76, 0x30, 0], head
    bpl = head[15] | (head[16] << 8)
    rows = head[17] | (head[18] << 8)
    assert rows == round(H * 8), (rows, H)
    body = flat[19:19 + bpl * rows]
    blacks = [(x, r) for r in range(rows) for x in range(bpl * 8) if (body[r * bpl + x // 8] >> (7 - x % 8)) & 1]
    assert blacks
    xs = [x for x, _ in blacks]; ys = [r for _, r in blacks]
    # tasarımda yan yana duran "Merhaba" yazısı, rulodaki etikette dikine durur
    assert (max(ys) - min(ys)) > (max(xs) - min(xs)), (min(xs), max(xs), min(ys), max(ys))

    # ---- geri yatay: ögeler tam eski yerinde ----
    pg.locator('#btnTurn').tap(); pg.wait_for_timeout(400)
    d2 = pg.evaluate(DOC)
    assert (d2['width'], d2['height']) == (W, H) and 'turned' not in d2, d2
    assert d2['elements'] == d0['elements'], (d0['elements'], d2['elements'])
    assert pg.inner_text('#stageInfo') == f'{W} × {H} mm'

    # geri al: dik hâle döner
    pg.locator('#btnUndo').tap(); pg.wait_for_timeout(300)
    d3 = pg.evaluate(DOC)
    assert d3.get('turned') is True and (d3['width'], d3['height']) == (H, W), d3
    # dikken etiket boyutu değiştirilirse tasarım alanı dik kalır
    pg.locator('#tabs [data-tab=settings]').tap() if pg.get_attribute('#tabs [data-tab=settings]', 'aria-selected') != 'true' else None
    pg.wait_for_timeout(200)
    pg.locator('#presets button[data-size="50x30"]').tap(); pg.wait_for_timeout(300)
    d4 = pg.evaluate(DOC)
    assert (d4['width'], d4['height'], d4.get('turned')) == (30, 50, True), d4
    assert pg.inner_text('#stageInfo') == '30 × 50 mm'
    # kalıcı
    pg.reload(); pg.wait_for_timeout(600)
    assert pg.get_attribute('#btnTurn', 'aria-pressed') == 'true' and pg.inner_text('#stageInfo') == '30 × 50 mm'
    b.close()
finally:
    srv.terminate()

errors = [e for e in errors if 'favicon' not in e]
assert not errors, errors
print('Dik / yatay testi: hepsi geçti')
