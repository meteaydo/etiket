# Tarayıcı testi (Playwright). Çalıştırma: tests/browser/README.md
# Alttan açılan kartlar: açılış yüksekliği (içeriğe göre, en çok ekranın %60'ı), üst kenardan
# sürükleyerek boyutlandırma, etiket alanının kartın üstüne sığması; şablon araması.
import os
ROOT = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..'))  # deponun kökü
HERE = os.path.dirname(os.path.abspath(__file__)) + os.sep  # ekran görüntüleri buraya yazılır
CHROME = os.environ.get('CHROME') or None  # boşsa Playwright'ın kendi Chromium'u kullanılır
import subprocess, sys, time
from playwright.sync_api import sync_playwright
srv = subprocess.Popen([sys.executable, '-m', 'http.server', '8815', '--bind', '127.0.0.1', '-d', ROOT], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL); time.sleep(1); errors = []
T = HERE
H = 780

rect = lambda pg, sel: pg.evaluate(f"(() => {{ const r = document.querySelector('{sel}').getBoundingClientRect(); return {{top: r.top, bottom: r.bottom, height: r.height, width: r.width}}; }})()")

def label_above(pg, dlg):
    lab, sh = rect(pg, '#label'), rect(pg, dlg)
    assert lab['bottom'] <= sh['top'] + 1, (lab, sh)
    return lab['height']

def drag_grip(pg, dlg, dy, fast=False):
    """Tutamacı sürükler; fast değilse insan hızında (saniyede ~400 px'ten yavaş)."""
    g = pg.locator(f'{dlg} .grip').bounding_box()
    x, y = g['x'] + g['width'] / 2, g['y'] + g['height'] / 2
    pg.mouse.move(x, y); pg.mouse.down()
    steps = 4 if fast else max(10, int(abs(dy) / 8))
    for i in range(1, steps + 1):
        pg.mouse.move(x, y + dy * i / steps)
        if not fast: pg.wait_for_timeout(20)
    pg.mouse.up(); pg.wait_for_timeout(300)

is_open = lambda pg, dlg: pg.evaluate(f"document.querySelector('{dlg}').open")

def touch_drag(pg, cdp, sel, dx, dy, steps=20, wait=20):
    """Tek parmakla sürükler (dokunmatik ekran gibi)."""
    bb = pg.locator(sel).first.bounding_box()
    x, y = bb['x'] + bb['width'] / 2, bb['y'] + bb['height'] / 2
    pt = lambda i: [{'x': x + dx * i / steps, 'y': y + dy * i / steps, 'id': 1}]
    cdp.send('Input.dispatchTouchEvent', {'type': 'touchStart', 'touchPoints': pt(0)})
    for i in range(1, steps + 1):
        cdp.send('Input.dispatchTouchEvent', {'type': 'touchMove', 'touchPoints': pt(i)}); pg.wait_for_timeout(wait)
    cdp.send('Input.dispatchTouchEvent', {'type': 'touchEnd', 'touchPoints': []}); pg.wait_for_timeout(300)

def search(pg, sel, text):
    pg.fill(sel, text); pg.wait_for_timeout(400)

with sync_playwright() as p:
    b = p.chromium.launch(executable_path=CHROME, headless=True, args=['--no-sandbox'])
    ctx = b.new_context(viewport={'width': 384, 'height': H}, device_scale_factor=2, has_touch=True, service_workers='block')
    pg = ctx.new_page(); pg.on('pageerror', lambda e: errors.append(str(e))); pg.on('console', lambda m: errors.append(m.text) if m.type == 'error' else None)
    pg.goto('http://127.0.0.1:8815/index.html'); pg.wait_for_timeout(600)
    if pg.locator('#noticeClose').is_visible(): pg.locator('#noticeClose').click(); pg.wait_for_timeout(300)   # Bluetooth'suz tarayıcı uyarısı
    full = rect(pg, '#label')['height']

    # ---- şablonlar: uzun liste → %60 ----
    pg.locator('#btnAdd').click(); pg.wait_for_timeout(200); pg.locator('[data-add=template]').click()
    pg.wait_for_function("document.querySelectorAll('#tplGrid button[data-ready]').length >= 3", timeout=15000); pg.wait_for_timeout(200)
    assert abs(rect(pg, '#tplDialog')['height'] - H * 0.6) <= 2, rect(pg, '#tplDialog')
    h0 = label_above(pg, '#tplDialog')
    assert pg.locator('#tplDialog .grip').is_visible()
    pg.screenshot(path=T+'s0_tpl.png')

    # yukarı sürükleyince kart uzar, etiket küçülür; aşağı sürükleyince tersi
    drag_grip(pg, '#tplDialog', -100)
    assert abs(rect(pg, '#tplDialog')['height'] - (H * 0.6 + 100)) <= 3, rect(pg, '#tplDialog')
    h1 = label_above(pg, '#tplDialog'); assert h1 < h0 - 20, (h0, h1)
    pg.screenshot(path=T+'s1_tpl_tall.png')
    drag_grip(pg, '#tplDialog', 300)
    assert rect(pg, '#tplDialog')['height'] >= 169
    h2 = label_above(pg, '#tplDialog'); assert h2 > h0, (h0, h2)
    # en kısa boyun biraz altına çekip bırakınca kapanmaz, yerine döner
    drag_grip(pg, '#tplDialog', 40)
    assert is_open(pg, '#tplDialog') and rect(pg, '#tplDialog')['height'] >= 169
    assert pg.evaluate("document.getElementById('tplDialog').style.transform") == ''
    drag_grip(pg, '#tplDialog', -2000)                                              # üstte etikete yer kalır
    assert rect(pg, '#tplDialog')['top'] >= 72, rect(pg, '#tplDialog')
    label_above(pg, '#tplDialog')
    # klavyeyle de
    pg.locator('#tplDialog .grip').focus(); hb = rect(pg, '#tplDialog')['height']
    pg.keyboard.press('ArrowDown'); pg.wait_for_timeout(150)
    assert abs(rect(pg, '#tplDialog')['height'] - (hb - 48)) <= 2

    # ---- şablon araması ----
    search(pg, '#tplSearch', 'bahrat')                                                # yazım hatası
    names = pg.eval_on_selector_all('#tplGrid button span', 'ss => ss.map(s => s.textContent)')
    assert names[0].startswith('Baharat') and sum(n.startswith('Baharat') for n in names) >= 5, names[:8]
    assert pg.get_attribute('#tplCats button[data-cat=mutfak]', 'aria-pressed') == 'false'
    search(pg, '#tplSearch', 'koli')
    names = pg.eval_on_selector_all('#tplGrid button span', 'ss => ss.map(s => s.textContent)')
    assert 'Koli numarası' in names[:6] and pg.locator('.tpl-sep').count() == 1, names[:8]
    sep_before = pg.evaluate("[...document.getElementById('tplGrid').children].findIndex(c => c.classList.contains('tpl-sep'))")
    assert 3 <= sep_before <= 12, sep_before
    pg.wait_for_function("document.querySelectorAll('#tplGrid button[data-ready]').length >= 6", timeout=15000)
    pg.screenshot(path=T+'s2_tpl_search.png')
    search(pg, '#tplSearch', 'kedi mamasi')                                           # Türkçe harfsiz, iki sözcük
    names = pg.eval_on_selector_all('#tplGrid button span', 'ss => ss.map(s => s.textContent)')
    assert names[0] == 'Kedi maması', names[:5]
    search(pg, '#tplSearch', 'xyzqw')
    assert pg.locator('#tplGrid button').count() == 0 and 'bulunamadı' in pg.inner_text('#tplInfo')
    search(pg, '#tplSearch', '')
    assert pg.get_attribute('#tplCats button[data-cat=mutfak]', 'aria-pressed') == 'true'
    pg.locator('#tplGrid button').first.click(); pg.wait_for_timeout(600)              # dokununca uygulanır
    assert not pg.evaluate("document.getElementById('tplDialog').open")
    pg.wait_for_timeout(300); assert pg.evaluate("document.getElementById('liner').style.getPropertyValue('--cover')") == '0px'  # kart kapanınca örtme kalkar

    # yeniden açılınca yine %60 ile başlar
    pg.locator('#btnAdd').click(); pg.wait_for_timeout(200); pg.locator('[data-add=template]').click(); pg.wait_for_timeout(500)
    assert abs(rect(pg, '#tplDialog')['height'] - H * 0.6) <= 2 and pg.input_value('#tplSearch') == ''
    # aşağı çekince kart parmağı izleyip kayar, bırakınca kapanır
    drag_grip(pg, '#tplDialog', 420)
    assert not is_open(pg, '#tplDialog')
    assert pg.evaluate("document.getElementById('tplDialog').style.transform") == ''
    assert pg.evaluate("document.getElementById('liner').style.getPropertyValue('--cover')") == '0px'
    # hızlıca aşağı fırlatınca da kapanır
    pg.locator('#btnAdd').click(); pg.wait_for_timeout(200); pg.locator('[data-add=template]').click(); pg.wait_for_timeout(500)
    drag_grip(pg, '#tplDialog', 120, fast=True)
    assert not is_open(pg, '#tplDialog')
    # yavaşça aynı kadar aşağı çekmek yalnızca kısaltır
    pg.locator('#btnAdd').click(); pg.wait_for_timeout(200); pg.locator('[data-add=template]').click(); pg.wait_for_timeout(500)
    drag_grip(pg, '#tplDialog', 120)
    assert is_open(pg, '#tplDialog') and abs(rect(pg, '#tplDialog')['height'] - (H * 0.6 - 120)) <= 3
    pg.locator('#tplClose').click(); pg.wait_for_timeout(200)

    # ---- simgeler: kısa liste (tek favori) → boş kısım gösterilmez ----
    pg.locator('#btnAdd').click(); pg.wait_for_timeout(200); pg.locator('[data-add=icon]').click()
    pg.wait_for_function("document.querySelectorAll('#iconGrid canvas').length > 20", timeout=15000); pg.wait_for_timeout(200)
    assert abs(rect(pg, '#iconDialog')['height'] - H * 0.6) <= 2
    label_above(pg, '#iconDialog')
    pg.locator('#iconGrid .fav').first.click(); pg.wait_for_timeout(100)
    pg.locator('#iconCats [data-cat=fav]').click(); pg.wait_for_timeout(400)
    short = rect(pg, '#iconDialog')['height']
    grid = pg.evaluate("(() => { const g = document.getElementById('iconGrid'); return [g.scrollHeight, g.clientHeight]; })()")
    assert short < H * 0.4 and grid[0] <= grid[1] + 1, (short, grid)
    label_above(pg, '#iconDialog')
    pg.screenshot(path=T+'s3_icon_short.png')
    # uzun bir kategoriye geçince yine %60
    pg.locator('#iconCats button').nth(2).click(); pg.wait_for_timeout(600)
    assert abs(rect(pg, '#iconDialog')['height'] - H * 0.6) <= 2
    # aramaya yazarken kart zıplamaz
    pg.locator('#iconSearch').click(); search(pg, '#iconSearch', 'ananas')
    assert abs(rect(pg, '#iconDialog')['height'] - H * 0.6) <= 2
    pg.locator('#iconSearch').blur()
    drag_grip(pg, '#iconDialog', 500)                                                 # simge kartı da aşağı çekilince kapanır
    assert not is_open(pg, '#iconDialog')

    # ---- tutma alanı: kartın üst kısmının tamamı (dokunmatik) ----
    cdp = ctx.new_cdp_session(pg)
    pg.locator('#btnAdd').click(); pg.wait_for_timeout(200); pg.locator('[data-add=template]').click(); pg.wait_for_timeout(500)
    h_open = rect(pg, '#tplDialog')['height']
    # arama kutusundan tutup yavaşça aşağı: kart kısalır, kutuya yazılmaz
    touch_drag(pg, cdp, '#tplSearch', 0, 100)
    assert is_open(pg, '#tplDialog') and abs(rect(pg, '#tplDialog')['height'] - (h_open - 100)) <= 4, rect(pg, '#tplDialog')
    assert pg.evaluate("document.activeElement.id") != 'tplSearch'
    # kategori düğmesinden tutup yukarı: kart uzar, kategori değişmez
    cat = pg.evaluate("document.querySelector('#tplCats [aria-pressed=true]').dataset.cat")
    touch_drag(pg, cdp, '#tplCats button:nth-child(3)', 0, -60)
    assert abs(rect(pg, '#tplDialog')['height'] - (h_open - 40)) <= 4, rect(pg, '#tplDialog')
    assert pg.evaluate("document.querySelector('#tplCats [aria-pressed=true]').dataset.cat") == cat
    # kategori şeridini yana kaydırmak kartı boyutlandırmaz
    hb = rect(pg, '#tplDialog')['height']
    touch_drag(pg, cdp, '#tplCats', -200, 4)
    assert pg.evaluate("document.getElementById('tplCats').scrollLeft") > 50
    assert abs(rect(pg, '#tplDialog')['height'] - hb) <= 1
    # kutuya dokunmak yine yazmaya hazırlar, kart oynamaz
    pg.locator('#tplSearch').tap(); pg.wait_for_timeout(200)
    assert pg.evaluate("document.activeElement.id") == 'tplSearch' and abs(rect(pg, '#tplDialog')['height'] - hb) <= 1
    pg.locator('#tplSearch').blur()
    # bilgi satırından tutup aşağı çekince kapanır
    touch_drag(pg, cdp, '#tplInfo', 0, 450, steps=25)
    assert not is_open(pg, '#tplDialog')
    # simge kartında kapat düğmesinden başlayan sürükleme düğmeye basmaz, kartı uzatır
    pg.locator('#btnAdd').click(); pg.wait_for_timeout(200); pg.locator('[data-add=icon]').click(); pg.wait_for_timeout(700)
    hi = rect(pg, '#iconDialog')['height']
    touch_drag(pg, cdp, '#iconClose', 0, -50)
    assert is_open(pg, '#iconDialog') and abs(rect(pg, '#iconDialog')['height'] - (hi + 50)) <= 4
    # liste ise kaydırılır, kart oynamaz
    touch_drag(pg, cdp, '#iconGrid', 0, -200, steps=10)
    assert abs(rect(pg, '#iconDialog')['height'] - (hi + 50)) <= 4 and pg.evaluate("document.getElementById('iconGrid').scrollTop") > 50
    pg.locator('#iconClose').click(); pg.wait_for_timeout(200)

    # ---- yazı tipi kartı da boyutlanır ----
    pg.locator('#btnAdd').click(); pg.wait_for_timeout(200); pg.locator('[data-add=text]').click(); pg.wait_for_timeout(400)
    pg.keyboard.press('Escape'); pg.wait_for_timeout(200)
    pg.locator('.font-btn').first.click(); pg.wait_for_timeout(400)
    assert pg.evaluate("document.getElementById('fontDialog').open")
    label_above(pg, '#fontDialog')
    fh = rect(pg, '#fontDialog')['height']
    drag_grip(pg, '#fontDialog', -80); label_above(pg, '#fontDialog')
    assert rect(pg, '#fontDialog')['height'] > fh + 40

    b.close()
srv.terminate()
print('hatalar:', errors)
assert not errors
print('kart yüksekliği ve şablon araması testi: geçti')
