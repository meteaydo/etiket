# Tarayıcı testi (Playwright). Çalıştırma: tests/browser/README.md
import os
ROOT = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..'))  # deponun kökü
HERE = os.path.dirname(os.path.abspath(__file__)) + os.sep  # ekran görüntüleri buraya yazılır
CHROME = os.environ.get('CHROME') or None  # boşsa Playwright'ın kendi Chromium'u kullanılır
import subprocess, sys, time
from playwright.sync_api import sync_playwright
srv = subprocess.Popen([sys.executable, '-m', 'http.server', '8778', '--bind', '127.0.0.1', '-d', ROOT], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL); time.sleep(1); errors = []
S = "JSON.parse(localStorage.getItem('etiket-yazici.v1'))"
open_settings = lambda pg: pg.get_attribute('#tabs [data-tab=settings]', 'aria-selected') == 'true' or pg.locator('#tabs [data-tab=settings]').tap()   # açıksa dokunma: ikinci dokunuş paneli kapatır
with sync_playwright() as p:
    b = p.chromium.launch(executable_path=CHROME, headless=True, args=['--no-sandbox'])
    ctx = b.new_context(viewport={'width': 384, 'height': 780}, device_scale_factor=2, has_touch=True, is_mobile=True, service_workers='block')
    pg = ctx.new_page(); pg.on('pageerror', lambda e: errors.append(str(e))); pg.on('console', lambda m: errors.append(m.text) if m.type == 'error' else None)
    pg.goto('http://127.0.0.1:8778/index.html'); pg.wait_for_timeout(600)
    # --- Baskı ---
    open_settings(pg); pg.wait_for_timeout(200)
    pg.fill('#density', '14'); pg.dispatch_event('#density', 'input'); pg.fill('#speed', '1'); pg.dispatch_event('#speed', 'input')
    pg.locator('#copies').locator('xpath=..').locator('button >> nth=1').tap(); pg.wait_for_timeout(450)
    st = pg.evaluate(S)['settings']; assert (st['density'], st['speed'], st['copies']) == (14, 1, 2), st
    pg.locator('#resetPrint').scroll_into_view_if_needed(); pg.screenshot(path=HERE + 'r1_print.png')
    pg.locator('#resetPrint').tap(); pg.wait_for_timeout(150)
    assert 'tekrar' in pg.inner_text('#resetPrint'); assert pg.evaluate(S)['settings']['density'] == 14   # ilk dokunuş sıfırlamaz
    pg.screenshot(path=HERE + 'r2_armed.png')
    pg.locator('#resetPrint').tap(); pg.wait_for_timeout(450)
    st = pg.evaluate(S)['settings']; assert (st['density'], st['speed'], st['copies']) == (10, 3, 1), st
    assert pg.input_value('#density') == '10' and pg.inner_text('#densityOut') == '10' and pg.input_value('#copies') == '1'
    assert pg.inner_text('#resetPrint').strip() == 'Sıfırla'
    # onay süresi dolunca kendiliğinden vazgeçer
    pg.locator('#resetPrint').tap(); pg.wait_for_timeout(4300); assert pg.inner_text('#resetPrint').strip() == 'Sıfırla'
    # --- Yazıcı ayarları: baskı sıfırlaması bunlara dokunmamalı ---
    pg.locator('details.more:not(.help) >> nth=0').locator('summary').tap(); pg.wait_for_timeout(200)
    pg.fill('#delay', '45'); pg.dispatch_event('#delay', 'input'); pg.fill('#chunk', '20'); pg.dispatch_event('#chunk', 'input'); pg.wait_for_timeout(450)
    pg.locator('#resetPrint').scroll_into_view_if_needed(); pg.locator('#resetPrint').tap(); pg.locator('#resetPrint').tap(); pg.wait_for_timeout(450)
    st = pg.evaluate(S)['settings']; assert (st['delay'], st['chunk']) == (45, 20), st
    pg.locator('#resetPrinter').scroll_into_view_if_needed(); pg.locator('#resetPrinter').tap(); pg.locator('#resetPrinter').tap(); pg.wait_for_timeout(450)
    st = pg.evaluate(S)['settings']; assert (st['delay'], st['chunk'], st['headDots'], st['align'], st['offsetMm']) == (20, 128, 384, 'right', -0.5), st
    assert pg.input_value('#delay') == '20' and pg.input_value('#chunk') == '128'
    # --- Etiket ---
    open_settings(pg); pg.wait_for_timeout(200)
    pg.locator('#presets button[data-size="50x80"]').tap(); pg.locator('#mediaSeg button[data-media=continuous]').tap()
    pg.locator('#smooth').tap(); pg.locator('#btnRulers').tap(); pg.wait_for_timeout(450)
    d = pg.evaluate(S); assert (d['doc']['width'], d['doc']['media'], d['settings']['smooth'], d['settings']['rulers']) == (50, 'continuous', False, True)
    n_el = len(d['doc']['elements'])
    pg.locator('#resetLabel').scroll_into_view_if_needed(); pg.locator('#resetLabel').tap(); pg.locator('#resetLabel').tap(); pg.wait_for_timeout(450)
    d = pg.evaluate(S); assert (d['doc']['width'], d['doc']['height'], d['doc']['media'], d['settings']['smooth'], d['settings']['rulers']) == (40, 30, 'gap', True, False), d
    assert len(d['doc']['elements']) == n_el, 'etiket sıfırlaması ögeleri silmemeli'
    assert pg.is_checked('#smooth') and not pg.is_visible('#rulerX') and pg.get_attribute('#presets button[data-size="40x30"]', 'aria-pressed') == 'true'
    # --- Öge biçimi ---
    box = pg.locator('#overlay').bounding_box(); pg.touchscreen.tap(box['x'] + box['width']*0.5, box['y'] + box['height']*(9/30)); pg.wait_for_timeout(300)
    el0 = pg.evaluate(S)['doc']['elements'][0]; assert (el0['size'], el0['bold'], el0['align']) == (7, True, 'center')
    pg.locator('#props .reset').scroll_into_view_if_needed(); pg.screenshot(path=HERE + 'r3_edit.png')
    pg.locator('#props .reset').tap(); pg.locator('#props .reset').tap(); pg.wait_for_timeout(450)
    el1 = pg.evaluate(S)['doc']['elements'][0]
    assert (el1['size'], el1['bold'], el1['align'], el1['font']) == (4, False, 'center', 'inter') and el1['text'] == el0['text'] and (el1['x'], el1['y']) == (el0['x'], el0['y']), el1
    pg.locator('#btnUndo').tap(); pg.wait_for_timeout(400)     # öge sıfırlaması geri alınabilir
    assert pg.evaluate(S)['doc']['elements'][0]['size'] == 7
    b.close()
srv.terminate(); print('hatalar:', errors); assert not errors; print('sıfırlama testi: geçti')
