# Tarayıcı testi (Playwright). Çalıştırma: tests/browser/README.md
import os
ROOT = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..'))  # deponun kökü
HERE = os.path.dirname(os.path.abspath(__file__)) + os.sep  # ekran görüntüleri buraya yazılır
CHROME = os.environ.get('CHROME') or None  # boşsa Playwright'ın kendi Chromium'u kullanılır
import subprocess, sys, time
from playwright.sync_api import sync_playwright
srv = subprocess.Popen([sys.executable, '-m', 'http.server', '8811', '--bind', '127.0.0.1', '-d', ROOT], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL); time.sleep(1); errors = []
MOCK = open(HERE + 'mock_bt.js').read(); T = HERE
ST = "JSON.parse(localStorage.getItem('etiket-yazici.v1'))"; DS = "JSON.parse(localStorage.getItem('etiket-yazici.tasarimlar') || '[]')"
def st(pg): pg.wait_for_timeout(450); return pg.evaluate(ST)
def tap_label(pg, fx, fy):
    bb = pg.locator('#overlay').bounding_box(); pg.touchscreen.tap(bb['x'] + bb['width']*fx, bb['y'] + bb['height']*fy); pg.wait_for_timeout(350)
is_open = lambda pg: pg.evaluate("document.getElementById('closeDialog').open")
with sync_playwright() as p:
    b = p.chromium.launch(executable_path=CHROME, headless=True, args=['--no-sandbox'])
    ctx = b.new_context(viewport={'width': 384, 'height': 780}, device_scale_factor=2, has_touch=True, is_mobile=True, service_workers='block')
    pg = ctx.new_page(); pg.on('pageerror', lambda e: errors.append(str(e))); pg.on('console', lambda m: errors.append(m.text) if m.type == 'error' else None)
    pg.add_init_script(MOCK); pg.goto('http://127.0.0.1:8811/index.html'); pg.wait_for_timeout(600)
    # çarpı etiketin sağ üst köşesinde, görünür alanın içinde
    g = pg.evaluate("(() => { const x = document.querySelector('#btnCloseLabel .ic').getBoundingClientRect(), l = document.getElementById('labelWrap').getBoundingClientRect(), a = document.getElementById('liner').getBoundingClientRect(); return {dx: Math.round(x.left + x.width / 2 - l.right), dy: Math.round(x.top + x.height / 2 - l.top), inside: x.right <= a.right + 0.5 && x.top >= a.top - 0.5, w: Math.round(x.width)}; })()"); print('çarpı:', g)
    assert abs(g['dx']) <= 4 and abs(g['dy']) <= 4 and g['inside'], g
    pg.screenshot(path=T+'c1_close_btn.png')
    # dokun: kaydetmeyi sorar; vazgeç hiçbir şeyi değiştirmez
    pg.locator('#btnCloseLabel').tap(); pg.wait_for_timeout(300)
    assert is_open(pg) and 'kaydedeyim mi' in pg.inner_text('#closeTitle') and pg.input_value('#closeName') == 'Merhaba'
    pg.screenshot(path=T+'c2_ask.png')
    small = pg.evaluate("[...document.querySelectorAll('#closeDialog button')].filter(b => b.getBoundingClientRect().height < 40).map(b => b.id)"); assert not small, small
    pg.locator('#closeCancel').tap(); pg.wait_for_timeout(200); assert not is_open(pg) and st(pg) is None      # hiçbir şey değişmedi, kayıt bile yazılmadı
    # kaydetmeden kapat: boş etiket; geri al ile döner
    pg.locator('#btnCloseLabel').tap(); pg.wait_for_timeout(250); pg.locator('#closeDiscard').tap(); s = st(pg)
    assert s['doc']['elements'] == [] and (s['doc']['width'], s['doc']['height']) == (40, 30) and pg.evaluate(DS) == [] and not is_open(pg)
    assert 'Etiket boş' in pg.inner_text('#props')
    # yeni boş etikette Ekle menüsü açık gelir; kaydedilecek bir şey olmadığı için kaydet düğmesi pasiftir
    assert pg.evaluate("document.getElementById('addDialog').open") and pg.locator('#addDialog [data-add]').first.is_visible() and pg.is_disabled('#btnDesignSave')
    pg.screenshot(path=T+'c3_new_label.png')
    pg.keyboard.press('Escape'); pg.wait_for_timeout(200); assert not pg.evaluate("document.getElementById('addDialog').open")
    pg.locator('#btnUndo').tap(); assert len(st(pg)['doc']['elements']) == 2 and pg.is_enabled('#btnDesignSave')
    # kaydet ve kapat: adla saklanır, boş etiket gelir
    pg.locator('#btnCloseLabel').tap(); pg.wait_for_timeout(250); pg.fill('#closeName', 'Karşılama'); pg.locator('#closeSave').tap(); s = st(pg)
    d = pg.evaluate(DS); assert [x['name'] for x in d] == ['Karşılama'] and len(d[0]['doc']['elements']) == 2 and s['doc']['elements'] == [] and s['design'] is None
    assert pg.inner_text('#designsLabel') == 'Tasarımlarım (1)' and 'kaydedildi' in pg.inner_text('#status') and pg.evaluate("document.getElementById('addDialog').open")
    pg.keyboard.press('Escape'); pg.wait_for_timeout(200)
    # boş etikette çarpı soru sormaz
    pg.locator('#btnCloseLabel').tap(); pg.wait_for_timeout(250); assert not is_open(pg) and pg.evaluate("document.getElementById('addDialog').open")
    pg.keyboard.press('Escape'); pg.wait_for_timeout(200)
    # boş etiket Tasarımlarım penceresinden de kaydedilemez
    pg.locator('#btnDesigns').tap(); pg.wait_for_timeout(250); assert pg.is_disabled('#designSave'); pg.locator('#designClose').tap(); pg.wait_for_timeout(200)
    # kayıtlı tasarımı aç; değişmemişse sormadan kapanır
    pg.locator('#btnDesigns').tap(); pg.wait_for_timeout(250); pg.locator('#designList .pick >> nth=0').tap(); assert len(st(pg)['doc']['elements']) == 2
    pg.locator('#btnCloseLabel').tap(); s = st(pg); assert not is_open(pg) and s['doc']['elements'] == [] and len(pg.evaluate(DS)) == 1
    pg.keyboard.press('Escape'); pg.wait_for_timeout(200)
    # değiştirilmişse sorar; "Kaydet ve kapat" aynı kaydı günceller
    pg.locator('#btnDesigns').tap(); pg.wait_for_timeout(250); pg.locator('#designList .pick >> nth=0').tap(); pg.wait_for_timeout(400)
    tap_label(pg, 0.5, 19/30); pg.locator('#btnDelete').tap(); pg.wait_for_timeout(400)
    pg.locator('#btnCloseLabel').tap(); pg.wait_for_timeout(250); assert is_open(pg) and pg.input_value('#closeName') == 'Karşılama'
    pg.locator('#closeSave').tap(); s = st(pg); d = pg.evaluate(DS)
    assert len(d) == 1 and len(d[0]['doc']['elements']) == 1 and s['doc']['elements'] == []
    # seçim rozetleri çarpının önünde: sağ üst köşedeki ögeyi döndürme rozeti çalışır
    assert pg.evaluate("document.getElementById('addDialog').open"); pg.locator('[data-add=border]').tap(); pg.wait_for_timeout(400); pg.locator('#iconGrid .pick >> nth=0').tap(); pg.wait_for_timeout(400)
    top = pg.evaluate("(() => { const r = document.getElementById('btnRotate').getBoundingClientRect(); const e = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return !!e.closest('#btnRotate'); })()"); assert top, 'döndürme rozeti çarpının altında kalmamalı'
    m = pg.evaluate("({sw: document.documentElement.scrollWidth, iw: innerWidth})"); assert m['sw'] <= m['iw']
    b.close()
srv.terminate(); print('hatalar:', errors); assert not errors; print('etiketi kapatma testi: geçti')
