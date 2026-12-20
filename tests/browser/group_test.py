# Tarayıcı testi (Playwright). Çalıştırma: tests/browser/README.md
import os
ROOT = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..'))  # deponun kökü
HERE = os.path.dirname(os.path.abspath(__file__)) + os.sep  # ekran görüntüleri buraya yazılır
CHROME = os.environ.get('CHROME') or None  # boşsa Playwright'ın kendi Chromium'u kullanılır
import subprocess, sys, time, math
from playwright.sync_api import sync_playwright
srv = subprocess.Popen([sys.executable, '-m', 'http.server', '8801', '--bind', '127.0.0.1', '-d', ROOT], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL); time.sleep(1); errors = []
MOCK = open(HERE + 'mock_bt.js').read(); T = HERE
ELS = "JSON.parse(localStorage.getItem('etiket-yazici.v1')).doc.elements"
def rect(pg, sel): return pg.evaluate("s => { const r = document.querySelector(s).getBoundingClientRect(); return {x: r.left, y: r.top, w: r.width, h: r.height, cx: r.left + r.width/2, cy: r.top + r.height/2}; }", sel)
def tap_label(pg, fx, fy):
    b = rect(pg, '#overlay'); pg.touchscreen.tap(b['x'] + b['w']*fx, b['y'] + b['h']*fy); pg.wait_for_timeout(350)
def drag(pg, x0, y0, x1, y1, steps=8):
    pg.mouse.move(x0, y0); pg.mouse.down(); 
    for i in range(1, steps + 1): pg.mouse.move(x0 + (x1-x0)*i/steps, y0 + (y1-y0)*i/steps)
    pg.wait_for_timeout(120); return
def els(pg): pg.wait_for_timeout(400); return pg.evaluate(ELS)
def black(pg): return pg.evaluate("(() => { const c = document.getElementById('label'); const d = c.getContext('2d').getImageData(0,0,c.width,c.height).data; let n = 0; for (let i = 0; i < d.length; i += 4) if (d[i] === 0) n++; return n; })()")
with sync_playwright() as p:
    b = p.chromium.launch(executable_path=CHROME, headless=True, args=['--no-sandbox'])
    ctx = b.new_context(viewport={'width': 384, 'height': 780}, device_scale_factor=2, has_touch=True, is_mobile=True, service_workers='block')
    pg = ctx.new_page(); pg.on('pageerror', lambda e: errors.append(str(e))); pg.on('console', lambda m: errors.append(m.text) if m.type == 'error' else None)
    pg.add_init_script(MOCK); pg.goto('http://127.0.0.1:8801/index.html'); pg.wait_for_timeout(600)

    # ---- döndürme: rozete dokunmak 90° çevirir ----
    tap_label(pg, 0.5, 9/30)                                   # "Merhaba"
    assert pg.locator('#btnRotate').is_visible() and pg.locator('#btnGroup').is_hidden()
    n0 = black(pg); e0 = els(pg)[0]
    pg.locator('#btnRotate').tap(); pg.wait_for_timeout(250)
    assert pg.locator('#guides').is_visible() and pg.inner_text('#angleChip') == '90°'
    pg.screenshot(path=T+'g1_rot90.png')
    e1 = els(pg)[0]; assert e1['rot'] == 90 and (e1['x'], e1['y']) == (e0['x'], e0['y']), e1
    pg.wait_for_timeout(900); assert pg.locator('#guides').is_hidden() and pg.locator('#angleChip').is_hidden()
    # 90°'de çizim nokta ızgarasında: siyah nokta sayısı döndürülmemişle aynı (kenarlar bulanmıyor)
    # (yazı etiketin dışına taşmıyorsa)
    box = pg.evaluate("(() => { const o = document.querySelector('#outlines i').getBoundingClientRect(), l = document.getElementById('overlay').getBoundingClientRect(); return [o.top >= l.top - 6, o.bottom <= l.bottom + 6, Math.round(o.width), Math.round(o.height)]; })()")
    print('90° çerçeve (ekran):', box, 'siyah nokta', n0, '->', black(pg))
    assert box[3] > box[2], box                                  # çerçeve de dönmüş: dikey
    for want in (180, 270, 0):
        pg.locator('#btnRotate').tap(); pg.wait_for_timeout(200); assert els(pg)[0]['rot'] == want, want
    assert abs(black(pg) - n0) == 0, (black(pg), n0)             # 360° sonra birebir aynı
    assert pg.locator('#props input[aria-label="Döndürme (°)"]').input_value() == '0'

    # ---- döndürme: sürükleyince serbest açı, tam açılarda yakalama ve eksen çizgileri ----
    r = rect(pg, '#btnRotate'); o = rect(pg, '#outlines i'); cx, cy = o['cx'], o['cy']
    a0 = math.atan2(r['cy'] - cy, r['cx'] - cx); R = math.hypot(r['cx'] - cx, r['cy'] - cy)
    pt = lambda deg: (cx + R * math.cos(a0 + math.radians(deg)), cy + R * math.sin(a0 + math.radians(deg)))
    pg.mouse.move(r['cx'], r['cy']); pg.mouse.down()
    for d in range(2, 31, 2): pg.mouse.move(*pt(d))
    pg.wait_for_timeout(150)
    assert pg.inner_text('#angleChip') == '30°' and pg.locator('#guides').is_hidden(), pg.inner_text('#angleChip')
    assert pg.evaluate("document.getElementById('sel').classList.contains('rotating')")
    for d in range(32, 88, 2): pg.mouse.move(*pt(d))
    pg.mouse.move(*pt(87.5)); pg.wait_for_timeout(150)            # 90°'ye 2,5° kala: yakalar
    assert pg.inner_text('#angleChip') == '90°' and pg.locator('#guides').is_visible()
    assert not pg.evaluate("document.getElementById('guides').classList.contains('diag')")
    pg.screenshot(path=T+'g2_drag90.png')
    pg.mouse.move(*pt(133)); pg.wait_for_timeout(150)
    assert pg.inner_text('#angleChip') == '135°' and pg.evaluate("document.getElementById('guides').classList.contains('diag')")
    pg.mouse.move(*pt(117)); pg.wait_for_timeout(150); assert pg.inner_text('#angleChip') == '117°' and pg.locator('#guides').is_hidden()
    pg.mouse.move(*pt(181)); pg.wait_for_timeout(150); assert pg.inner_text('#angleChip') == '180°'
    pg.mouse.up(); pg.wait_for_timeout(300)
    assert els(pg)[0]['rot'] == 180 and pg.locator('#guides').is_hidden()
    pg.locator('#btnUndo').tap(); assert els(pg)[0]['rot'] == 0     # tek adımda geri alınır
    # döndürülmüş ögeye dokunma: 90°'de dikey duran yazının ucundan seçilebilmeli
    tap_label(pg, 0.5, 9/30); pg.locator('#btnRotate').tap(); pg.wait_for_timeout(1000)
    tap_label(pg, 0.05, 0.95); assert pg.locator('#sel').is_hidden()                 # boş yer
    tap_label(pg, 0.5, 0.06); assert pg.locator('#sel').is_visible(), 'dönmüş yazının üst ucu seçilemedi'
    tap_label(pg, 0.5, 9/30); pg.locator('#btnUndo').tap(); pg.wait_for_timeout(300)
    assert els(pg)[0]['rot'] == 0

    # ---- çoklu seçim ----
    tap_label(pg, 0.96, 0.97)
    pg.locator('#btnMulti').tap(); pg.wait_for_timeout(200)
    assert pg.get_attribute('#btnMulti', 'aria-pressed') == 'true' and 'Çoklu seçim açık' in pg.inner_text('#status')
    tap_label(pg, 0.5, 9/30); tap_label(pg, 0.5, 19/30)
    assert pg.locator('#outlines i').count() == 2 and pg.locator('#btnGroup').is_visible()
    assert pg.inner_text('#sheetTitle') == '2 öge seçili'
    assert pg.evaluate("document.getElementById('sel').classList.contains('multi')")
    pg.screenshot(path=T+'g3_multi.png')
    tap_label(pg, 0.5, 19/30); assert pg.locator('#outlines i').count() == 1      # ikinci dokunuş çıkarır
    tap_label(pg, 0.5, 19/30); assert pg.locator('#outlines i').count() == 2
    tap_label(pg, 0.96, 0.97); assert pg.locator('#outlines i').count() == 0 and pg.locator('#sel').is_hidden()  # boş yer seçimi bırakır
    pg.wait_for_timeout(400)  # ardından gelen dokunuş çift dokunuş sayılmasın
    if pg.get_attribute('#btnMulti', 'aria-pressed') != 'true': pg.locator('#btnMulti').tap(); pg.wait_for_timeout(200)
    tap_label(pg, 0.5, 9/30); tap_label(pg, 0.5, 19/30); assert pg.locator('#outlines i').count() == 2
    # birlikte taşı
    a = els(pg); o = rect(pg, '#overlay'); mm = o['w'] / 40
    x0, y0 = o['x'] + o['w']*0.5, o['y'] + o['h']*9/30
    drag(pg, x0, y0, x0 + 3*mm, y0 + 2*mm); pg.mouse.up()
    c = els(pg); d = [(c[i]['x'] - a[i]['x'], c[i]['y'] - a[i]['y']) for i in (0, 1)]
    assert d[0] == d[1] and abs(d[0][0] - 3) <= 0.5 and abs(d[0][1] - 2) <= 0.5, d      # ikisi aynı miktarda taşındı (yarım mm ızgarasına oturarak)
    # grupla
    pg.locator('#btnGroup').tap(); pg.wait_for_timeout(300)
    g = els(pg); assert g[0].get('group') and g[0]['group'] == g[1]['group']
    assert pg.inner_text('#sheetTitle') == 'Grup' and pg.get_attribute('#btnGroup', 'aria-label') == 'Grubu çöz'
    pg.locator('#btnMulti').tap(); pg.wait_for_timeout(200)                       # çoklu seçimi kapat
    tap_label(pg, 0.96, 0.97); assert pg.locator('#sel').is_hidden()
    # gruptaki bir ögeye dokunmak grubun tamamını seçer
    tap_label(pg, 0.5 + 3/40, 21/30); assert pg.locator('#outlines i').count() == 2 and pg.inner_text('#sheetTitle') == 'Grup'
    assert pg.locator('#props textarea').count() == 0
    pg.screenshot(path=T+'g4_group.png')
    # gruptaki yazıya ikinci dokunuş onu seçer ve yazmaya açar; "Gruba dön" geri getirir
    tap_label(pg, 0.5 + 3/40, 21/30); assert pg.locator('#outlines i').count() == 1 and pg.inner_text('#sheetTitle') == 'Metin'
    assert pg.evaluate("document.activeElement.id") == 'inlineEdit' and pg.input_value('#inlineEdit').replace('\n', ' ') == 'Bu yazıya dokunup düzenleyin'
    pg.locator('.back-link').tap(); pg.wait_for_timeout(250); assert pg.locator('#outlines i').count() == 2
    # grubu döndür: ortak merkez çevresinde, ikisi de 90°
    before = els(pg); pg.locator('#btnRotate').tap(); pg.wait_for_timeout(1000)
    after = els(pg); assert [e['rot'] for e in after] == [90, 90] and after[0]['x'] != before[0]['x']
    pg.screenshot(path=T+'g5_group_rot.png')
    pg.locator('#btnUndo').tap(); pg.wait_for_timeout(300)
    # grubu boyutlandır: orantılı ve merkezine doğru küçülür
    before = els(pg); hr = rect(pg, '#handle'); sr = rect(pg, '#sel')
    drag(pg, hr['cx'], hr['cy'], hr['cx'] - sr['w']*0.15, hr['cy'] - sr['h']*0.15); pg.mouse.up()
    after = els(pg); f = after[0]['size'] / before[0]['size']
    print('grup ölçeği:', round(f, 2), [e['size'] for e in after]); assert 0.6 < f < 0.8 and abs(after[1]['size'] / before[1]['size'] - f) < 0.1
    s2 = rect(pg, '#sel'); assert abs(s2['cx'] - sr['cx']) < 3 and abs(s2['cy'] - sr['cy']) < 3 and s2['w'] < sr['w'] * 0.85, (sr, s2)   # merkez yerinde
    pg.locator('#btnUndo').tap(); pg.wait_for_timeout(300)
    # kopyala-yapıştır: kopyalar kendi aralarında yeni bir grup
    pg.locator('#btnCopy').tap(); pg.locator('#btnPaste').tap(); c = els(pg)
    assert len(c) == 4 and c[2]['group'] == c[3]['group'] != c[0]['group'] and len({e['id'] for e in c}) == 4
    # sil rozeti grubun tamamını siler
    pg.locator('#btnDelete').tap(); assert len(els(pg)) == 2
    # grubu çöz
    tap_label(pg, 0.5 + 3/40, 21/30); pg.locator('#btnGroup').tap(); pg.wait_for_timeout(300)
    assert all('group' not in e for e in els(pg)) and pg.inner_text('#sheetTitle') == '2 öge seçili'
    # bir üyesi silinen iki kişilik grup, grup olmaktan çıkar
    pg.locator('#btnGroup').tap(); pg.wait_for_timeout(300); assert els(pg)[0].get('group')
    tap_label(pg, 0.5 + 3/40, 21/30); pg.locator('#btnDelete').tap(); r = els(pg); assert len(r) == 1 and 'group' not in r[0], r     # gruptaki yazıya dokun (tek o seçilir) ve sil

    # ---- simge + yazı ----
    pg.locator('#btnAdd').tap(); pg.wait_for_timeout(200); pg.locator('[data-add=icon]').tap(); pg.wait_for_timeout(800)
    assert pg.locator('#iconMode').is_visible() and pg.get_attribute('#iconMode', 'aria-pressed') == 'false'
    pg.locator('#iconMode').tap(); pg.wait_for_timeout(100); assert pg.get_attribute('#iconMode', 'aria-pressed') == 'true'
    pg.screenshot(path=T+'g6_picker.png')
    pg.fill('#iconSearch', 'çekiç'); pg.wait_for_timeout(1800); pg.locator('#iconGrid button >> nth=0').tap(); pg.wait_for_timeout(500)
    r = els(pg); ic, tx = r[-2], r[-1]
    assert ic['type'] == 'icon' and tx['type'] == 'text' and tx['text'] == 'Çekiç' and ic['group'] == tx['group'], r[-2:]
    assert tx['y'] >= ic['y'] + ic['size'] and abs((ic['x'] + ic['size'] / 2) - 20) < 0.2, (ic['x'], ic['y'], ic['size'], tx['y'])
    assert pg.inner_text('#sheetTitle') == 'Grup' and pg.locator('#outlines i').count() == 2
    # yazı sıradan metin kutusu: üye listesinden seçilip etiketin üzerinde düzenlenir
    pg.locator('#props .members .pick >> nth=1').tap(); pg.wait_for_timeout(250); (lambda bb: pg.touchscreen.tap(bb['x'] + bb['width'] / 2, bb['y'] + bb['height'] / 2))(pg.locator('#outlines i').first.bounding_box()); pg.wait_for_timeout(200)
    pg.fill('#inlineEdit', 'Büyük çekiç'); assert els(pg)[-1]['text'] == 'Büyük çekiç'
    pg.locator('.back-link').tap(); pg.wait_for_timeout(250)
    pg.screenshot(path=T+'g7_icon_text.png')
    # seçim kalıcı: sonraki açılışta "Simge + yazı" seçili; değiştirirken seçenek gizli
    pg.locator('#btnAdd').tap(); pg.wait_for_timeout(200); pg.locator('[data-add=icon]').tap(); pg.wait_for_timeout(600)
    assert pg.get_attribute('#iconMode', 'aria-pressed') == 'true'
    pg.locator('#iconMode').tap(); pg.locator('#iconGrid button >> nth=0').tap(); pg.wait_for_timeout(500)
    r2 = els(pg); assert len(r2) == len(r) + 1 and r2[-1]['type'] == 'icon' and 'group' not in r2[-1]
    pg.locator('#props .font-btn').tap(); pg.wait_for_timeout(500); assert pg.locator('#iconMode').is_hidden()
    pg.locator('#iconClose').tap()

    # ---- baskı: döndürülmüş öge baskı verisinde, önizlemeyle birebir ----
    pg.locator('#btnRotate').tap(); pg.wait_for_timeout(1000); n = black(pg)
    pg.locator('#btnPrint').tap(); pg.locator('#menuPrint').tap(); pg.wait_for_function("document.getElementById('status').dataset.kind === 'ok'", timeout=20000)
    flat = [x for w in pg.evaluate('window.__writes') for x in w]; sent = sum(bin(x).count('1') for x in flat[19:-8]); assert sent == n, (sent, n)
    # ---- dar ekran ve taşma ----
    pg.set_viewport_size({'width': 360, 'height': 640}); pg.wait_for_timeout(300)
    m = pg.evaluate("({sw: document.documentElement.scrollWidth, iw: innerWidth, fh: document.querySelector('.stage-foot').getBoundingClientRect().height})"); assert m['sw'] <= m['iw'], m
    small = pg.evaluate("[...document.querySelectorAll('button')].filter(b => b.offsetParent && (b.getBoundingClientRect().height < 40 || b.getBoundingClientRect().width < 38)).map(b => b.id || b.textContent.trim())"); assert not small, small
    b.close()
srv.terminate(); print('hatalar:', errors); assert not errors; print('grup ve döndürme testi: geçti')
