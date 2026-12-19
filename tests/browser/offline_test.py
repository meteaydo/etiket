# Tarayıcı testi (Playwright). Çalıştırma: tests/browser/README.md
import os
ROOT = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..'))  # deponun kökü
HERE = os.path.dirname(os.path.abspath(__file__)) + os.sep  # ekran görüntüleri buraya yazılır
CHROME = os.environ.get('CHROME') or None  # boşsa Playwright'ın kendi Chromium'u kullanılır
import subprocess, sys, time
from playwright.sync_api import sync_playwright
srv = subprocess.Popen([sys.executable, '-m', 'http.server', '8790', '--bind', '127.0.0.1', '-d', ROOT], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL); time.sleep(1)
with sync_playwright() as p:
    b = p.chromium.launch(executable_path=CHROME, headless=True, args=['--no-sandbox'])
    ctx = b.new_context(viewport={'width': 384, 'height': 780}, has_touch=True, is_mobile=True)
    pg = ctx.new_page(); pg.goto('http://127.0.0.1:8790/index.html')
    # arka plan indirmesi bitene kadar bekle
    for _ in range(60):
        if pg.evaluate("caches.match('icons/lib/saglik.json').then(r => !!r)"): break
        pg.wait_for_timeout(500)
    n = pg.evaluate("caches.keys().then(async ks => { let n = 0; for (const k of ks) for (const r of await (await caches.open(k)).keys()) if (r.url.includes('/icons/lib/')) n++; return n; })")
    print('önbellekteki simge dosyası:', n); assert n == 23, n
    ctx.set_offline(True); pg.reload(); pg.wait_for_timeout(800)
    pg.locator('#btnAdd').tap(); pg.wait_for_timeout(200); pg.locator('[data-add=icon]').tap(); pg.wait_for_timeout(800)
    assert pg.locator('#iconGrid button').count() > 100
    pg.fill('#iconSearch', 'vida'); pg.wait_for_timeout(1500)
    labels = pg.evaluate("[...document.querySelectorAll('#iconGrid span')].map(s => s.textContent)"); print('çevrimdışı arama "vida":', labels[:6]); assert labels
    b.close()
srv.terminate(); print('çevrimdışı testi: geçti')
