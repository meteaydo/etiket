# Tarayıcı testi (Playwright). Çalıştırma: tests/browser/README.md
import os
ROOT = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..'))  # deponun kökü
HERE = os.path.dirname(os.path.abspath(__file__)) + os.sep  # ekran görüntüleri buraya yazılır
CHROME = os.environ.get('CHROME') or None  # boşsa Playwright'ın kendi Chromium'u kullanılır
import subprocess, sys, time
from playwright.sync_api import sync_playwright
srv = subprocess.Popen([sys.executable, '-m', 'http.server', '8807', '--bind', '127.0.0.1', '-d', ROOT], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL); time.sleep(1); errors = []
MOCK = open(HERE + 'mock_bt.js').read(); T = HERE
ST = "JSON.parse(localStorage.getItem('etiket-yazici.v1'))"; DS = "JSON.parse(localStorage.getItem('etiket-yazici.tasarimlar') || '[]')"
def tap_label(pg, fx, fy):
    bb = pg.locator('#overlay').bounding_box(); pg.touchscreen.tap(bb['x'] + bb['width']*fx, bb['y'] + bb['height']*fy); pg.wait_for_timeout(350)
def st(pg): pg.wait_for_timeout(450); return pg.evaluate(ST)
labels = lambda pg: pg.evaluate("[...document.querySelectorAll('#iconGrid .pick span')].map(s => s.textContent)")
open_settings = lambda pg: pg.get_attribute('#tabs [data-tab=settings]', 'aria-selected') == 'true' or pg.locator('#tabs [data-tab=settings]').tap()   # açıksa dokunma: ikinci dokunuş paneli kapatır
with sync_playwright() as p:
    b = p.chromium.launch(executable_path=CHROME, headless=True, args=['--no-sandbox'])
    ctx = b.new_context(viewport={'width': 384, 'height': 780}, device_scale_factor=2, has_touch=True, is_mobile=True, service_workers='block')
    pg = ctx.new_page(); pg.on('pageerror', lambda e: errors.append(str(e))); pg.on('console', lambda m: errors.append(m.text) if m.type == 'error' else None)
    pg.add_init_script(MOCK); pg.goto('http://127.0.0.1:8807/index.html'); pg.wait_for_timeout(600)

    # ---- çerçeve ayrı düğme ----
    assert pg.locator('#pane-items').count() == 0 and pg.locator('#layers').count() == 0 and pg.inner_text('#btnAdd').strip() == 'Ekle'
    assert pg.get_attribute('#tabs [data-tab=edit]', 'aria-selected') == 'true' and pg.inner_text('#sheetTitle') == 'Düzenle'      # varsayılan sayfa
    pg.locator('#btnAdd').tap(); pg.wait_for_timeout(250)
    assert pg.evaluate("document.getElementById('addDialog').open") and pg.locator('#addDialog button').count() == 10
    # menü düğmenin hemen üstünde, tek sütun, küçük düğmeler; ekranın altını kaplamaz
    g = pg.evaluate("(() => { const m = document.getElementById('addDialog').getBoundingClientRect(), b = document.getElementById('btnAdd').getBoundingClientRect(); const bs = [...document.querySelectorAll('#addDialog button')].map(x => x.getBoundingClientRect()); return {m: [m.left, m.top, m.width, m.height].map(Math.round), gap: Math.round(b.top - m.bottom), xs: new Set(bs.map(r => Math.round(r.left))).size, hs: bs.map(r => Math.round(r.height)), ws: bs.map(r => Math.round(r.width)), left: Math.round(b.left)}; })()"); print('ekle menüsü:', g)
    assert g['xs'] == 1 and 0 <= g['gap'] <= 12 and g['m'][2] < 240 and all(40 <= x <= 48 for x in g['hs']) and all(x >= 40 for x in g['ws']) and g['m'][0] >= 8, g
    pg.screenshot(path=T+'d0_items.png')
    pg.locator('[data-add=border]').tap(); pg.wait_for_timeout(500)
    assert pg.inner_text('#iconTitle') == 'Çerçeve ekle' and len(labels(pg)) == 53
    assert pg.locator('#iconCats').is_hidden() and pg.locator('#iconDialog .icon-search').is_hidden() and pg.locator('#iconMode').is_hidden() and pg.locator('#iconGrid .fav').count() == 0
    pg.screenshot(path=T+'d1_borders.png')
    pg.locator('#iconGrid .pick >> nth=1').tap(); s = st(pg); assert s['doc']['elements'][0]['type'] == 'border' and s['doc']['elements'][0]['style'] == 'round'
    # simge penceresinde çerçeve yok
    pg.locator('#btnAdd').tap(); pg.wait_for_timeout(200); pg.locator('[data-add=icon]').tap(); pg.wait_for_timeout(800)
    chips = pg.evaluate("[...document.querySelectorAll('#iconCats button')].map(b => b.textContent)"); assert chips[0] == '★ Favoriler' and 'Çerçeveler' not in chips and len(chips) == 22, chips[:3]
    assert pg.inner_text('#iconTitle') == 'Simge ekle' and pg.locator('#iconCats').is_visible() and pg.locator('#iconGrid .fav').count() > 50
    pg.fill('#iconSearch', 'dantel'); pg.wait_for_timeout(1800); assert 'Dantel' not in labels(pg)
    pg.locator('#iconClose').tap()

    # ---- tasarımı kaydet ----
    # düğmeler Düzenle sayfasında (Etiket sayfasında değil); açık tasarım yokken açıklama satırı yer tutmaz
    assert pg.get_attribute('#tabs [data-tab=edit]', 'aria-selected') == 'true' and pg.locator('#pane-edit #btnDesignSave').is_visible() and pg.locator('#pane-label #btnDesigns').count() == 0
    assert pg.inner_text('#designsLabel') == 'Tasarımlarım' and pg.locator('#designCurrent').is_hidden()
    pg.screenshot(path=T+'d2_label_tab.png')
    pg.locator('#btnDesignSave').tap(); pg.wait_for_timeout(300)
    assert pg.input_value('#designName') == 'Merhaba' and pg.inner_text('#designSave') == 'Kaydet' and pg.locator('#designSaveNew').is_hidden() and pg.locator('#designEmpty').is_visible()
    pg.fill('#designName', 'Karşılama etiketi'); pg.locator('#designSave').tap(); pg.wait_for_timeout(300)
    d = pg.evaluate(DS); assert len(d) == 1 and d[0]['name'] == 'Karşılama etiketi' and len(d[0]['doc']['elements']) == 3 and d[0]['thumb'].startswith('data:image/png')
    assert 'kaydedildi' in pg.inner_text('#designStatus') and pg.locator('#designList li').count() == 1
    assert pg.inner_text('#designSave') == 'Üzerine kaydet' and pg.locator('#designSaveNew').is_visible()
    assert '40 × 30 mm · 3 öge' in pg.inner_text('#designList li')
    pg.locator('#designClose').tap(); assert pg.inner_text('#designCurrent') == 'Açık tasarım: Karşılama etiketi' and pg.inner_text('#designsLabel') == 'Tasarımlarım (1)'
    # etiketi değiştir, ikinci tasarım olarak kaydet (farklı boyut)
    open_settings(pg); pg.locator('#presets [data-size="50x30"]').tap(); pg.wait_for_timeout(300)
    tap_label(pg, 20/50, 19/30); pg.locator('#btnDelete').tap(); pg.wait_for_timeout(300)      # alttaki yazıyı sil
    pg.locator('#tabs [data-tab=edit]').tap() if pg.get_attribute('#tabs [data-tab=edit]', 'aria-selected') != 'true' else None
    pg.locator('#btnDesignSave').tap(); pg.wait_for_timeout(300)
    pg.fill('#designName', 'Kısa etiket'); pg.locator('#designSaveNew').tap(); pg.wait_for_timeout(300)
    d = pg.evaluate(DS); assert [x['name'] for x in d] == ['Kısa etiket', 'Karşılama etiketi'] and d[0]['doc']['width'] == 50 and len(d[0]['doc']['elements']) == 2 and len(d[1]['doc']['elements']) == 3
    pg.screenshot(path=T+'d3_designs.png')
    # ---- kayıtlı tasarımı aç ----
    pg.locator('#designList .pick >> nth=1').tap(); s = st(pg)
    assert not pg.evaluate("document.getElementById('designDialog').open")
    assert s['doc']['width'] == 40 and len(s['doc']['elements']) == 3 and s['design']['name'] == 'Karşılama etiketi'
    assert pg.input_value('#docWidth') == '40' and 'açıldı' in pg.inner_text('#status')
    # geri al: bir önceki etiket geri gelir
    pg.locator('#btnUndo').tap(); s = st(pg); assert s['doc']['width'] == 50 and len(s['doc']['elements']) == 2
    pg.locator('#btnRedo').tap(); s = st(pg); assert s['doc']['width'] == 40
    # üzerine kaydet: aynı kayıt güncellenir, yeni kayıt oluşmaz
    tap_label(pg, 0.5, 9/30); pg.locator('#btnDelete').tap(); pg.wait_for_timeout(300)          # 'Merhaba'yı sil
    pg.locator('#tabs [data-tab=edit]').tap() if pg.get_attribute('#tabs [data-tab=edit]', 'aria-selected') != 'true' else None
    pg.locator('#btnDesignSave').tap(); pg.wait_for_timeout(300)
    assert pg.input_value('#designName') == 'Karşılama etiketi'
    pg.locator('#designSave').tap(); pg.wait_for_timeout(300)
    d = pg.evaluate(DS); assert len(d) == 2 and d[0]['name'] == 'Karşılama etiketi' and len(d[0]['doc']['elements']) == 2
    # yeniden açınca kalıcı
    pg.locator('#designClose').tap(); pg.reload(); pg.wait_for_timeout(600)
    assert pg.inner_text('#designsLabel') == 'Tasarımlarım (2)' and pg.inner_text('#designCurrent') == 'Açık tasarım: Karşılama etiketi'
    # sil: iki dokunuş
    pg.locator('#btnDesigns').tap(); pg.wait_for_timeout(300)
    pg.locator('#designList .del >> nth=1').tap(); pg.wait_for_timeout(150); assert len(pg.evaluate(DS)) == 2 and pg.inner_text('#designList .del >> nth=1') == 'Sil?'
    pg.locator('#designList .del >> nth=1').tap(); pg.wait_for_timeout(200); d = pg.evaluate(DS); assert [x['name'] for x in d] == ['Karşılama etiketi']
    # yeni boş etiket: iki dokunuş, geri alınabilir
    pg.locator('#designNew').scroll_into_view_if_needed(); pg.locator('#designNew').tap(); pg.locator('#designNew').tap(); s = st(pg)
    assert s['doc']['elements'] == [] and s['design'] is None and not pg.evaluate("document.getElementById('designDialog').open")
    assert pg.evaluate("document.getElementById('addDialog').open") and pg.is_disabled('#btnDesignSave'); pg.keyboard.press('Escape'); pg.wait_for_timeout(200)
    pg.locator('#btnUndo').tap(); s = st(pg); assert len(s['doc']['elements']) == 2
    # depolama dolunca anlaşılır ileti
    pg.locator('#btnDesignSave').tap(); pg.wait_for_timeout(200)
    pg.evaluate("(() => { const orig = Storage.prototype.setItem; Storage.prototype.setItem = function (k, v) { if (k === 'etiket-yazici.tasarimlar') throw new DOMException('dolu', 'QuotaExceededError'); return orig.call(this, k, v); }; })()")
    pg.fill('#designName', 'Sığmayan'); pg.locator('#designSaveNew').tap() if pg.locator('#designSaveNew').is_visible() else pg.locator('#designSave').tap(); pg.wait_for_timeout(200)
    assert 'Kaydedilemedi' in pg.inner_text('#designStatus') and pg.locator('#designList li').count() == 1
    small = pg.evaluate("[...document.querySelectorAll('#designDialog button, .designs-bar button')].filter(b => b.offsetParent && (b.getBoundingClientRect().height < 40 || b.getBoundingClientRect().width < 40)).map(b => b.id || b.textContent.trim())"); assert not small, small
    m = pg.evaluate("({sw: document.documentElement.scrollWidth, iw: innerWidth})"); assert m['sw'] <= m['iw']
    b.close()
srv.terminate(); print('hatalar:', errors); assert not errors; print('tasarım ve çerçeve düğmesi testi: geçti')
