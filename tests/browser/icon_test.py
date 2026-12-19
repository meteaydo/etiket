# Tarayıcı testi (Playwright). Çalıştırma: tests/browser/README.md
import os
ROOT = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..'))  # deponun kökü
HERE = os.path.dirname(os.path.abspath(__file__)) + os.sep  # ekran görüntüleri buraya yazılır
CHROME = os.environ.get('CHROME') or None  # boşsa Playwright'ın kendi Chromium'u kullanılır
import subprocess, sys, time
from playwright.sync_api import sync_playwright
srv = subprocess.Popen([sys.executable, '-m', 'http.server', '8789', '--bind', '127.0.0.1', '-d', ROOT], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL); time.sleep(1); errors = []
MOCK = open(HERE + 'mock_bt.js').read(); T = HERE
S = "JSON.parse(localStorage.getItem('etiket-yazici.v1'))"
with sync_playwright() as p:
    b = p.chromium.launch(executable_path=CHROME, headless=True, args=['--no-sandbox'])
    ctx = b.new_context(viewport={'width': 384, 'height': 780}, device_scale_factor=2, has_touch=True, is_mobile=True, service_workers='block')
    pg = ctx.new_page(); pg.on('pageerror', lambda e: errors.append(str(e))); pg.on('console', lambda m: errors.append(m.text) if m.type == 'error' else None)
    pg.on('requestfailed', lambda r: errors.append('istek: ' + r.url))
    pg.add_init_script(MOCK); pg.goto('http://127.0.0.1:8789/index.html'); pg.wait_for_timeout(600)
    small = pg.evaluate("[...document.querySelectorAll('.add-grid button')].map(b => Math.round(b.getBoundingClientRect().width))"); print('ekle düğmeleri genişlik:', small)
    pg.screenshot(path=T+'i0_items.png')
    pg.locator('#btnAdd').tap(); pg.wait_for_timeout(200); pg.locator('[data-add=icon]').tap(); pg.wait_for_timeout(900)
    # pencere açılınca odak arama kutusunda değil: klavye kendiliğinden açılmaz; kutuya dokununca yazılabilir
    foc = pg.evaluate("[document.activeElement.id, document.activeElement.tagName, document.getElementById('iconDialog').open]"); print('simge penceresinde odak:', foc); assert foc[0] != 'iconSearch' and foc[1] not in ('INPUT', 'TEXTAREA') and foc[2], foc
    pg.locator('#iconSearch').tap(); pg.wait_for_timeout(200); assert pg.evaluate("document.activeElement.id") == 'iconSearch'; pg.evaluate("document.activeElement.blur()")
    assert pg.evaluate("document.getElementById('iconDialog').open")
    assert pg.locator('#iconCats button').count() == 21
    n = pg.locator('#iconGrid button').count(); assert n > 100, n
    hs = pg.evaluate("[...document.querySelectorAll('#iconGrid .pick')].slice(0, 12).map(b => Math.round(b.getBoundingClientRect().height))"); assert min(hs) >= 70, hs
    pg.screenshot(path=T+'i1_picker.png')
    pg.locator('#iconCats button[data-cat=alet]').scroll_into_view_if_needed(); pg.locator('#iconCats button[data-cat=alet]').tap(); pg.wait_for_timeout(600)
    assert pg.locator('#iconInfo').is_hidden(); pg.screenshot(path=T+'i2_alet.png')        # sayı satırı yok, yer kazanıldı
    # pencere ekranın alt yarısında: etiket üstte tamamen görünür; başlık ve "Kapat" yazısı yok, küçük çarpı var
    g = pg.evaluate("(() => { const d = document.getElementById('iconDialog').getBoundingClientRect(), l = document.getElementById('labelWrap').getBoundingClientRect(), x = document.getElementById('iconClose').getBoundingClientRect(); return {top: Math.round(d.top), labelBottom: Math.round(l.bottom), ih: innerHeight, x: [Math.round(x.width), Math.round(x.height)], header: document.querySelectorAll('#iconDialog header').length, closeText: document.getElementById('iconClose').textContent.trim()}; })()"); print('simge penceresi:', g)
    assert g['top'] >= g['labelBottom'] and g['top'] > g['ih'] * 0.42 and g['header'] == 0 and g['closeText'] == '' and g['x'] == [40, 40], g
    row = pg.evaluate("['.icon-search', '#iconMode', '#iconClose'].map(s => Math.round(document.querySelector('#iconDialog ' + s).getBoundingClientRect().top + document.querySelector('#iconDialog ' + s).getBoundingClientRect().height / 2))"); assert max(row) - min(row) <= 2, row
    # etikete (pencerenin dışına) dokunmak pencereyi kapatır
    bb = pg.locator('#overlay').bounding_box(); pg.touchscreen.tap(bb['x'] + bb['width'] / 2, bb['y'] + bb['height'] / 2); pg.wait_for_timeout(300)
    assert not pg.evaluate("document.getElementById('iconDialog').open")
    pg.locator('#btnAdd').tap(); pg.wait_for_timeout(200); pg.locator('[data-add=icon]').tap(); pg.wait_for_timeout(700)
    pg.locator('#iconCats button[data-cat=yasak]').scroll_into_view_if_needed(); pg.locator('#iconCats button[data-cat=yasak]').tap(); pg.wait_for_timeout(600)
    pg.screenshot(path=T+'i3_yasak.png')
    # arama: Türkçe karaktersiz yazım da bulmalı
    pg.fill('#iconSearch', 'cekic'); pg.wait_for_timeout(1800)
    labels = pg.evaluate("[...document.querySelectorAll('#iconGrid span')].map(s => s.textContent)")
    assert any('Çekiç' in l for l in labels), labels[:10]; print('arama "cekic":', len(labels), labels[:5])
    pg.fill('#iconSearch', 'çocuklardan uzak'); pg.wait_for_timeout(600)
    labels = pg.evaluate("[...document.querySelectorAll('#iconGrid span')].map(s => s.textContent)"); assert labels and 'Çocuklardan uzak tutun' in labels[0], labels
    pg.screenshot(path=T+'i4_search.png')
    pg.fill('#iconSearch', 'zzzzqq'); pg.wait_for_timeout(500); assert 'bulunamadı' in pg.inner_text('#iconInfo')
    pg.fill('#iconSearch', 'matkap'); pg.wait_for_timeout(500)
    pg.locator('#iconGrid button >> nth=0').tap(); pg.wait_for_timeout(500)
    assert not pg.evaluate("document.getElementById('iconDialog').open")
    el = pg.evaluate(S)['doc']['elements'][-1]; assert el['type'] == 'icon' and 'Matkap' in el['label'] and el['d'], el.keys()
    assert pg.inner_text('#sheetTitle') == 'Simge'
    pg.screenshot(path=T+'i5_added.png')
    # çerçeve: yasak
    pg.locator('#props .seg button', has_text='Yasak').tap(); pg.wait_for_timeout(450)
    assert pg.evaluate(S)['doc']['elements'][-1]['frame'] == 'ban'
    # simgeyi değiştir
    pg.locator('#props .font-btn').tap(); pg.wait_for_timeout(600)
    assert pg.inner_text('#iconTitle') == 'Simgeyi değiştir'
    pg.fill('#iconSearch', 'sigara'); pg.wait_for_timeout(700); pg.locator('#iconGrid button >> nth=0').tap(); pg.wait_for_timeout(500)
    els = pg.evaluate(S)['doc']['elements']; assert sum(e['type'] == 'icon' for e in els) == 1 and 'igara' in els[-1]['label'], els[-1]['label']
    pg.screenshot(path=T+'i6_ban.png')
    # büyüt, yazdır: baskı verisinde simge noktaları olmalı
    black0 = pg.evaluate("(() => { const c = document.getElementById('label'); const d = c.getContext('2d').getImageData(0,0,c.width,c.height).data; let n = 0; for (let i = 0; i < d.length; i += 4) if (d[i] === 0) n++; return n; })()")
    pg.locator('#btnPrint').tap(); pg.wait_for_function("document.getElementById('status').dataset.kind === 'ok'", timeout=20000)
    flat = [x for w in pg.evaluate('window.__writes') for x in w]; body = flat[19:-8]
    sent = sum(bin(x).count('1') for x in body); assert sent == black0 and sent > 2000, (sent, black0)
    # yenileyince simge duruyor (kütüphane yüklenmeden çizilir)
    pg.reload(); pg.wait_for_timeout(600)
    black1 = pg.evaluate("(() => { const c = document.getElementById('label'); const d = c.getContext('2d').getImageData(0,0,c.width,c.height).data; let n = 0; for (let i = 0; i < d.length; i += 4) if (d[i] === 0) n++; return n; })()")
    assert black1 == black0, (black0, black1)
    m = pg.evaluate("({sw: document.documentElement.scrollWidth, iw: innerWidth})"); assert m['sw'] <= m['iw']
    b.close()
srv.terminate(); print('hatalar:', errors); assert not errors; print('simge testi: geçti')
