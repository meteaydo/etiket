# Tarayıcı testi (Playwright). Çalıştırma: tests/browser/README.md
# Hizalama kılavuzları: sürüklenen öge etiketin ortasına, başka bir ögenin kenarına ya da
# ortasına yaklaşınca oraya oturur ve kılavuz çizgisi görünür; bırakınca çizgi kaybolur.
import os
ROOT = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..'))  # deponun kökü
HERE = os.path.dirname(os.path.abspath(__file__)) + os.sep  # ekran görüntüleri buraya yazılır
CHROME = os.environ.get('CHROME') or None  # boşsa Playwright'ın kendi Chromium'u kullanılır
import subprocess, sys, time
from playwright.sync_api import sync_playwright
srv = subprocess.Popen([sys.executable, '-m', 'http.server', '8826', '--bind', '127.0.0.1', '-d', ROOT], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL); time.sleep(1); errors = []
T = HERE

def sel_box(pg):
    return pg.locator('#sel').bounding_box()

def drag(pg, start, end, steps=12, hold=False):
    """Fareyle sürükler; hold=True ise bırakmadan önce kılavuzları döndürür."""
    pg.mouse.move(*start); pg.mouse.down()
    for i in range(1, steps + 1):
        pg.mouse.move(start[0] + (end[0] - start[0]) * i / steps, start[1] + (end[1] - start[1]) * i / steps)
        pg.wait_for_timeout(16)
    pg.wait_for_timeout(120)
    guides = pg.evaluate("[...document.querySelectorAll('#snapGuides i')].map(i => [i.className, parseFloat(i.style.left || i.style.top)])")
    if hold: pg.screenshot(path=T + 'align_hold.png')
    pg.mouse.up(); pg.wait_for_timeout(250)
    return guides

try:
  with sync_playwright() as p:
    b = p.chromium.launch(executable_path=CHROME, headless=True, args=['--no-sandbox'])
    ctx = b.new_context(viewport={'width': 384, 'height': 800}, device_scale_factor=2, service_workers='block')
    pg = ctx.new_page(); pg.on('pageerror', lambda e: errors.append(str(e))); pg.on('console', lambda m: errors.append(m.text) if m.type == 'error' else None)
    pg.goto('http://127.0.0.1:8826/index.html'); pg.wait_for_timeout(700)
    if pg.locator('#noticeClose').is_visible(): pg.locator('#noticeClose').click(); pg.wait_for_timeout(200)
    ov = pg.locator('#overlay').bounding_box()
    cx = ov['x'] + ov['width'] / 2
    k = ov['width'] / 320  # ekran pikseli / nokta

    # büyük "Merhaba" yazısını seç: kutusunun sol kenarı hedef olacak
    pg.mouse.click(cx, ov['y'] + ov['height'] * 0.3); pg.wait_for_timeout(250)
    big = sel_box(pg)
    assert big and big['width'] > ov['width'] * 0.6, big

    # yeni metin ekle: solda (x = 3 mm) durur
    pg.locator('#btnAdd').click(); pg.wait_for_timeout(200); pg.locator('[data-add=text]').click(); pg.wait_for_timeout(400)
    # yeni yazı yazmaya açılır; taşımak için önce yazmayı bitir (yazarken sürüklemek yazı seçer)
    pg.locator('#btnEditDone').click(); pg.wait_for_timeout(300)
    t0 = sel_box(pg)
    assert t0['x'] < cx - 30, t0
    grab = (t0['x'] + t0['width'] / 2, t0['y'] + t0['height'] / 2)

    # 1) ortasını etiketin ortasının 4 piksel yanına getir: ortaya oturur, dikey kılavuz çıkar
    want = cx + 4 - grab[0]
    g = drag(pg, grab, (grab[0] + want, grab[1] + 0.4), hold=True)
    t1 = sel_box(pg)
    assert abs(t1['x'] + t1['width'] / 2 - cx) < 1.2, (t1, cx)
    assert any(c == 'v' and abs(v - ov['width'] / 2) < 1.5 for c, v in g), g
    assert pg.evaluate("document.querySelectorAll('#snapGuides i').length") == 0  # bırakınca kaybolur

    # 2) uzak bir yere bırakınca hizalanmaz, çizgi çıkmaz
    grab = (t1['x'] + t1['width'] / 2, t1['y'] + t1['height'] / 2)
    g = drag(pg, grab, (grab[0] + 40, grab[1]))
    t2 = sel_box(pg)
    off = t2['x'] + t2['width'] / 2 - cx
    assert 30 < off < 50, off
    assert not any(c == 'v' for c, _ in g), g

    # 3) sol kenarını büyük yazının sol kenarının 3 piksel yanına getir: oraya oturur
    grab = (t2['x'] + t2['width'] / 2, t2['y'] + t2['height'] / 2)
    move = (big['x'] + 3) - t2['x']
    g = drag(pg, grab, (grab[0] + move, grab[1]))
    t3 = sel_box(pg)
    # seçim çerçevesi ögenin kutusunu aynı payla sarar: sol kenarlar aynı hizada
    assert abs(t3['x'] - big['x']) < 1.2, (t3, big)
    assert any(c == 'v' and abs(v - (big['x'] - ov['x'] + (pg.evaluate("parseFloat(getComputedStyle(document.getElementById('sel')).getPropertyValue('--pad')) || 0")))) < 40 for c, v in g), g

    # 4) Alt basılıyken hizalama yapılmaz
    grab = (t3['x'] + t3['width'] / 2, t3['y'] + t3['height'] / 2)
    target = cx + 4
    pg.keyboard.down('Alt')
    g = drag(pg, grab, (target, grab[1]))
    pg.keyboard.up('Alt')
    t4 = sel_box(pg)
    off = t4['x'] + t4['width'] / 2 - cx
    assert 2 < off < 7, off
    assert not g, g

    # 5) dikey: yazının ortası etiketin dikey ortasına oturur (yatay kılavuz)
    grab = (t4['x'] + t4['width'] / 2, t4['y'] + t4['height'] / 2)
    cy = ov['y'] + ov['height'] / 2
    g = drag(pg, grab, (grab[0] + 25, cy + 3))
    t5 = sel_box(pg)
    assert abs(t5['y'] + t5['height'] / 2 - cy) < 1.2, (t5, cy)
    assert any(c == 'h' for c, _ in g), g

    # geri al: son taşıma geri alınır (hizalama tek adım)
    pg.locator('#btnUndo').click(); pg.wait_for_timeout(300)
    b.close()
finally:
    srv.terminate()

errors = [e for e in errors if 'favicon' not in e and 'Bluetooth' not in e]
assert not errors, errors
print('Hizalama kılavuzu testi: hepsi geçti')
