# Tarayıcı testi (Playwright). Çalıştırma: tests/browser/README.md
import os
ROOT = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..'))  # deponun kökü
HERE = os.path.dirname(os.path.abspath(__file__)) + os.sep  # ekran görüntüleri buraya yazılır
CHROME = os.environ.get('CHROME') or None  # boşsa Playwright'ın kendi Chromium'u kullanılır
import subprocess, sys, time
from playwright.sync_api import sync_playwright
srv = subprocess.Popen([sys.executable, '-m', 'http.server', '8771', '--bind', '127.0.0.1', '-d', ROOT], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
time.sleep(1); errors = []
open_settings = lambda pg: pg.get_attribute('#tabs [data-tab=settings]', 'aria-selected') == 'true' or pg.locator('#tabs [data-tab=settings]').tap()   # açıksa dokunma: ikinci dokunuş paneli kapatır
with sync_playwright() as p:
    b = p.chromium.launch(executable_path=CHROME, headless=True, args=['--no-sandbox'])
    ctx = b.new_context(viewport={'width': 384, 'height': 780}, device_scale_factor=3, has_touch=True, is_mobile=True, service_workers='block')
    pg = ctx.new_page(); pg.on('pageerror', lambda e: errors.append(str(e)))
    pg.goto('http://127.0.0.1:8771/index.html'); pg.wait_for_timeout(500)
    assert pg.evaluate("document.getElementById('liner').classList.contains('smooth')")
    pg.locator('#labelWrap').screenshot(path=HERE + 's_on.png')
    open_settings(pg); pg.wait_for_timeout(200)
    pg.screenshot(path=HERE + 's_tab.png')
    pg.locator('#smooth').scroll_into_view_if_needed(); pg.locator('#smooth').tap(); pg.wait_for_timeout(300)
    assert not pg.evaluate("document.getElementById('liner').classList.contains('smooth')")
    pg.locator('#labelWrap').screenshot(path=HERE + 's_off.png')
    pg.reload(); pg.wait_for_timeout(400)
    assert not pg.evaluate("document.getElementById('liner').classList.contains('smooth')"), 'ayar kalıcı olmalı'
    # canvas verisi her iki durumda da saf siyah-beyaz kalmalı
    grays = pg.evaluate("(() => { const c = document.getElementById('label'); const d = c.getContext('2d').getImageData(0,0,c.width,c.height).data; let n = 0; for (let i = 0; i < d.length; i += 4) if (d[i] !== 0 && d[i] !== 255) n++; return n; })()")
    assert grays == 0, grays
    b.close()
srv.terminate(); print('hatalar:', errors); assert not errors; print('yumuşak önizleme testi: geçti')
