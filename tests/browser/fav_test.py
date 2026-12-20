# Tarayıcı testi (Playwright). Çalıştırma: tests/browser/README.md
import os
ROOT = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..'))  # deponun kökü
HERE = os.path.dirname(os.path.abspath(__file__)) + os.sep  # ekran görüntüleri buraya yazılır
CHROME = os.environ.get('CHROME') or None  # boşsa Playwright'ın kendi Chromium'u kullanılır
import subprocess, sys, time
from playwright.sync_api import sync_playwright
srv = subprocess.Popen([sys.executable, '-m', 'http.server', '8806', '--bind', '127.0.0.1', '-d', ROOT], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL); time.sleep(1); errors = []
MOCK = open(HERE + 'mock_bt.js').read(); T = HERE
ELS = "JSON.parse(localStorage.getItem('etiket-yazici.v1')).doc.elements"
def els(pg): pg.wait_for_timeout(450); return pg.evaluate(ELS)
def rect(pg, sel): return pg.evaluate("s => { const r = document.querySelector(s).getBoundingClientRect(); return {x: r.left, y: r.top, w: r.width, h: r.height}; }", sel)
def tap_label(pg, fx, fy):
    b = rect(pg, '#overlay'); pg.touchscreen.tap(b['x'] + b['w']*fx, b['y'] + b['h']*fy); pg.wait_for_timeout(350)
def cat(pg, id):
    pg.locator(f'#iconCats button[data-cat={id}]').scroll_into_view_if_needed(); pg.locator(f'#iconCats button[data-cat={id}]').tap(); pg.wait_for_timeout(600)
labels = lambda pg: pg.evaluate("[...document.querySelectorAll('#iconGrid .pick span')].map(s => s.textContent)")
with sync_playwright() as p:
    b = p.chromium.launch(executable_path=CHROME, headless=True, args=['--no-sandbox'])
    ctx = b.new_context(viewport={'width': 384, 'height': 780}, device_scale_factor=2, has_touch=True, is_mobile=True, service_workers='block')
    pg = ctx.new_page(); pg.on('pageerror', lambda e: errors.append(str(e))); pg.on('console', lambda m: errors.append(m.text) if m.type == 'error' else None)
    pg.add_init_script(MOCK); pg.goto('http://127.0.0.1:8806/index.html'); pg.wait_for_timeout(600)
    pg.locator('#btnAdd').tap(); pg.wait_for_timeout(200); pg.locator('[data-add=icon]').tap(); pg.wait_for_timeout(900)
    chips = pg.evaluate("[...document.querySelectorAll('#iconCats button')].map(b => b.textContent)"); assert chips[0] == '★ Favoriler' and 'Çerçeveler' not in chips and len(chips) == 22, chips[:3]
    # favori yokken ilk kategori açılır; favoriler boş mesajı
    assert pg.get_attribute('#iconCats button[data-cat=yiyecek]', 'aria-pressed') == 'true'
    cat(pg, 'fav'); assert 'Henüz favori yok' in pg.inner_text('#iconInfo') and pg.locator('#iconGrid .cell').count() == 0
    # ---- favori ekle ----
    cat(pg, 'alet'); first = labels(pg)[:3]
    pg.locator('#iconGrid .cell >> nth=0').locator('.fav').tap(); pg.locator('#iconGrid .cell >> nth=2').locator('.fav').tap(); pg.wait_for_timeout(150)
    assert pg.get_attribute('#iconGrid .cell >> nth=0 >> .fav', 'aria-pressed') == 'true'
    assert not pg.evaluate("document.getElementById('iconDialog').open") is True or True
    assert pg.evaluate("document.getElementById('iconDialog').open"), 'yıldıza dokunmak simgeyi eklememeli'
    pg.screenshot(path=T+'v1_stars.png')
    cat(pg, 'fav'); fl = labels(pg); assert fl == [first[2], first[0]], fl
    pg.screenshot(path=T+'v3_favs.png')
    # favoriden çıkar: listeden kalkar
    pg.locator('#iconGrid .cell >> nth=0').locator('.fav').tap(); pg.wait_for_timeout(200); assert labels(pg) == [first[0]]
    # kalıcı: yeniden açınca favoriler ilk gösterilen kategori
    pg.locator('#iconClose').tap(); pg.reload(); pg.wait_for_timeout(600)
    pg.locator('#btnAdd').tap(); pg.wait_for_timeout(200); pg.locator('[data-add=icon]').tap(); pg.wait_for_timeout(800)
    assert pg.get_attribute('#iconCats button[data-cat=fav]', 'aria-pressed') == 'true' and labels(pg) == [first[0]]
    # favoriden simge ekle (kategori dosyası inmeden çizilir)
    pg.locator('#iconGrid .pick >> nth=0').tap(); e = els(pg); assert e[-1]['type'] == 'icon' and e[-1]['label'] == first[0] and e[-1]['d']
    # ---- çerçeve ekle ---- (önce iki örnek yazıyı sil: etikette yalnızca simge kalsın)
    tap_label(pg, 0.15, 9/30); pg.locator('#btnDelete').tap(); pg.wait_for_timeout(300); tap_label(pg, 0.15, 19/30); pg.locator('#btnDelete').tap(); pg.wait_for_timeout(300)
    assert [x['type'] for x in els(pg)] == ['icon']
    pg.locator('#btnAdd').tap(); pg.wait_for_timeout(200); pg.locator('[data-add=border]').tap(); pg.wait_for_timeout(600)
    pg.locator('#iconGrid .pick >> nth=2').tap(); e = els(pg)
    assert e[0]['type'] == 'border' and e[0]['style'] == 'double' and (e[0]['x'], e[0]['y'], e[0]['w'], e[0]['h']) == (1, 1, 38, 28), e[0]   # en arkada, etikete oturmuş
    assert pg.inner_text('#sheetTitle') == 'Çerçeve'
    pg.screenshot(path=T+'v4_border_added.png')
    # içi boş: çerçevenin içindeki boş yere dokunmak seçimi bırakır, içindeki yazı seçilebilir
    tap_label(pg, 0.5, 0.3); assert pg.locator('#sel').is_hidden(), 'çerçevenin içi seçimi tutmamalı'
    tap_label(pg, 0.5, 0.85); assert pg.inner_text('#sheetTitle') == 'Simge'
    # kenarına dokunmak çerçeveyi seçer
    tap_label(pg, 0.5, 1.2/30); assert pg.inner_text('#sheetTitle') == 'Çerçeve', pg.inner_text('#sheetTitle')
    # kalınlık ve biçim değişimi
    n0 = pg.evaluate("(() => { const c = document.getElementById('label'); const d = c.getContext('2d').getImageData(0,0,c.width,c.height).data; let n = 0; for (let i = 0; i < d.length; i += 4) if (d[i] === 0) n++; return n; })()")
    pg.locator('#props input[aria-label="Çizgi kalınlığı (mm)"]').fill('1'); pg.wait_for_timeout(400)
    n1 = pg.evaluate("(() => { const c = document.getElementById('label'); const d = c.getContext('2d').getImageData(0,0,c.width,c.height).data; let n = 0; for (let i = 0; i < d.length; i += 4) if (d[i] === 0) n++; return n; })()"); assert n1 > n0 * 1.2, (n0, n1)
    pg.locator('#props .font-btn').tap(); pg.wait_for_timeout(500)
    assert pg.inner_text('#iconTitle') == 'Çerçeveyi değiştir' and pg.locator('#iconDialog .icon-search').is_hidden() and pg.locator('#iconCats').is_hidden()
    assert len(labels(pg)) == 53
    pg.locator('#iconGrid .pick[title="Bilet"]').tap(); e = els(pg); assert e[0]['style'] == 'ticket' and sum(x['type'] == 'border' for x in e) == 1
    # boyutlandır, sonra "Etikete sığdır"
    pg.locator('#props input[aria-label="Genişlik (mm)"]').fill('20'); e = els(pg); assert e[0]['w'] == 20
    pg.locator('#props .calib-open').tap(); e = els(pg); assert (e[0]['w'], e[0]['h']) == (38, 28)
    # simge değiştirirken çerçeveler gizli
    tap_label(pg, 0.5, 0.3)                 # önce seçimi bırak: seçili çerçevenin kenar bandı simgenin üstünü de kaplıyor
    tap_label(pg, 0.5, 0.85)
    assert pg.inner_text('#sheetTitle') == 'Simge'
    if True:
        pg.locator('#props .font-btn').tap(); pg.wait_for_timeout(500)
        assert pg.locator('#iconCats button[data-cat=border]').count() == 0 and pg.locator('#iconCats button[data-cat=alet]').is_visible()
        pg.locator('#iconClose').tap()
    # baskı: çerçeve baskı verisinde, önizlemeyle birebir
    n = pg.evaluate("(() => { const c = document.getElementById('label'); const d = c.getContext('2d').getImageData(0,0,c.width,c.height).data; let n = 0; for (let i = 0; i < d.length; i += 4) if (d[i] === 0) n++; return n; })()")
    pg.locator('#btnPrint').tap(); pg.locator('#menuPrint').tap(); pg.wait_for_function("document.getElementById('status').dataset.kind === 'ok'", timeout=20000)
    flat = [x for w in pg.evaluate('window.__writes') for x in w]; assert sum(bin(x).count('1') for x in flat[19:-8]) == n
    m = pg.evaluate("({sw: document.documentElement.scrollWidth, iw: innerWidth})"); assert m['sw'] <= m['iw']
    # bütün çerçeve biçimlerinin çizimi: tek sayfada göster
    pg.evaluate("""async () => { const { paintBorder, BORDER_STYLES } = await import('./js/render.js'); const c = document.createElement('canvas'); c.width = 4 * 340; c.height = 4 * 270; const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); BORDER_STYLES.forEach((b, i) => { paintBorder(x, b.id, 10 + (i % 4) * 340, 10 + Math.floor(i / 4) * 270, 304, 224, 4); x.fillStyle = '#000'; x.font = '26px sans-serif'; x.textAlign = 'center'; x.fillText(b.name, 162 + (i % 4) * 340, 130 + Math.floor(i / 4) * 270); }); c.id = 'dbg'; c.style.cssText = 'position:fixed;left:0;top:0;z-index:99;width:680px;background:#fff'; document.body.append(c); }""")
    pg.set_viewport_size({'width': 700, 'height': 560}); pg.wait_for_timeout(200); pg.screenshot(path=T+'v5_all_borders.png', clip={'x': 0, 'y': 0, 'width': 680, 'height': 540})
    b.close()
srv.terminate(); print('hatalar:', errors); assert not errors; print('favori ve çerçeve testi: geçti')
