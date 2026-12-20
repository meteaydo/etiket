# Tarayıcı testi (Playwright). Çalıştırma: tests/browser/README.md
import os
ROOT = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..'))  # deponun kökü
HERE = os.path.dirname(os.path.abspath(__file__)) + os.sep  # ekran görüntüleri buraya yazılır
CHROME = os.environ.get('CHROME') or None  # boşsa Playwright'ın kendi Chromium'u kullanılır
import subprocess, sys, time
from playwright.sync_api import sync_playwright
ROOT = (sys.argv[1] if len(sys.argv) > 1 else ROOT)
srv = subprocess.Popen([sys.executable, '-m', 'http.server', '8770', '--bind', '127.0.0.1', '-d', ROOT], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
time.sleep(1)
MOCK = open(HERE + 'mock_bt.js').read()
errors = []
T = HERE
open_settings = lambda pg: pg.get_attribute('#tabs [data-tab=settings]', 'aria-selected') == 'true' or pg.locator('#tabs [data-tab=settings]').tap()   # açıksa dokunma: ikinci dokunuş paneli kapatır
with sync_playwright() as p:
    b = p.chromium.launch(executable_path=CHROME, headless=True, args=['--no-sandbox'])
    ctx = b.new_context(viewport={'width': 384, 'height': 780}, device_scale_factor=2, has_touch=True, is_mobile=True, service_workers='block')
    pg = ctx.new_page()
    pg.on('console', lambda m: errors.append(m.text) if m.type == 'error' else None)
    pg.on('pageerror', lambda e: errors.append(str(e)))
    pg.add_init_script(MOCK)
    pg.goto('http://127.0.0.1:8770/index.html'); pg.wait_for_timeout(500)
    # sayfa kaymamalı, yatay taşma olmamalı
    m = pg.evaluate("({sw: document.documentElement.scrollWidth, sh: document.documentElement.scrollHeight, iw: innerWidth, ih: innerHeight})")
    assert m['sw'] <= m['iw'] and m['sh'] <= m['ih'], m
    pg.screenshot(path=T+'m1_items.png')
    assert pg.locator('.ghost').count() == 0
    assert not pg.is_visible('#rulerX') and not pg.is_visible('#rulerY')
    w0 = pg.locator('#labelWrap').bounding_box()
    pg.locator('#btnRulers').tap(); pg.wait_for_timeout(250)
    assert pg.is_visible('#rulerX') and pg.is_visible('#rulerY') and pg.get_attribute('#btnRulers', 'aria-pressed') == 'true'
    w1 = pg.locator('#labelWrap').bounding_box()
    rx = pg.locator('#rulerX').bounding_box(); st = pg.locator('#stage').bounding_box()
    assert rx['y'] - 10 >= st['y'], 'cetvel rakamları sahnenin içinde kalmalı'
    pg.screenshot(path=T+'m1b_rulers.png')
    pg.locator('#btnRulers').tap(); pg.wait_for_timeout(250)
    assert not pg.is_visible('#rulerX')
    print('etiket boyutu (cetvelsiz / cetvelli):', round(w0['width']), 'x', round(w0['height']), '/', round(w1['width']), 'x', round(w1['height']))
    # küçük dokunma hedefi var mı (görünür düğmeler >= 40px)
    small = pg.evaluate("""[...document.querySelectorAll('button')].filter(b => b.offsetParent && (b.getBoundingClientRect().height < 40 || b.getBoundingClientRect().width < 38)).map(b => b.id || b.textContent.trim())""")
    print('küçük düğmeler:', small)
    # etikete dokun -> Düzenle sekmesi açılır
    box = pg.locator('#overlay').bounding_box()
    pg.touchscreen.tap(box['x'] + box['width']*0.5, box['y'] + box['height']*(9/30)); pg.wait_for_timeout(250)
    assert pg.inner_text('#sheetTitle') == 'Metin', pg.inner_text('#sheetTitle')
    assert pg.get_attribute('#tabs [data-tab=edit]', 'aria-selected') == 'true'
    pg.screenshot(path=T+'m2_edit.png')
    # + düğmesi yazı boyunu büyütür
    before = pg.input_value('#props .stepper input >> nth=0')
    pg.locator('#props .stepper button >> nth=1').tap(); pg.wait_for_timeout(150)
    after = pg.input_value('#props .stepper input >> nth=0')
    assert float(after) == float(before) + 0.5, (before, after)
    # metni etiketin üzerinde değiştir
    assert pg.locator('#props textarea').count() == 0
    (lambda bb: pg.touchscreen.tap(bb['x'] + bb['width'] / 2, bb['y'] + bb['height'] / 2))(pg.locator('#outlines i').first.bounding_box()); pg.wait_for_timeout(200)
    assert pg.evaluate("document.activeElement.id") == 'inlineEdit'
    pg.fill('#inlineEdit', 'Kavanoz: Çilek reçeli'); pg.wait_for_timeout(150)
    # klavye açılmış gibi: ekranı kısalt -> yazma görünümü; alt panel gizlenir, etiket kalır
    pg.set_viewport_size({'width': 384, 'height': 440}); pg.wait_for_timeout(350)
    assert pg.evaluate("document.body.classList.contains('typing')")
    assert pg.is_visible('#label') and pg.is_visible('#inlineEdit') and not pg.is_visible('#tabs') and not pg.is_visible('#sheet')
    pg.screenshot(path=T+'m3_typing.png')
    pg.set_viewport_size({'width': 384, 'height': 780}); pg.wait_for_timeout(350)
    assert not pg.evaluate("document.body.classList.contains('typing')")
    assert pg.is_visible('#tabs')
    # Etiket sekmesi: hazır boyut
    open_settings(pg); pg.wait_for_timeout(200)
    pg.screenshot(path=T+'m4_label.png')
    pg.locator('#presets button[data-size="50x80"]').tap(); pg.wait_for_timeout(300)
    assert '50 × 80' in pg.inner_text('#stageInfo')
    pg.screenshot(path=T+'m5_50x80.png')
    pg.locator('#presets button[data-size="40x30"]').tap(); pg.wait_for_timeout(200)
    # Ögeler: QR ekle
    pg.locator('#btnAdd').tap(); pg.wait_for_timeout(200); pg.locator('[data-add=qr]').tap(); pg.wait_for_timeout(250)
    assert pg.inner_text('#sheetTitle') == 'QR kod'
    # QR'ı parmakla sürükle
    sb = pg.locator('#sel').bounding_box()
    cx, cy = sb['x'] + sb['width']/2, sb['y'] + sb['height']/2
    x0 = float(pg.evaluate("JSON.parse(localStorage.getItem('etiket-yazici.v1') || '{}').doc?.elements?.at(-1)?.x ?? -1")) if False else None
    pg.evaluate("""([cx, cy]) => { const o = document.getElementById('overlay');
      const ev = (t, x, y) => o.dispatchEvent(new PointerEvent(t, {clientX: x, clientY: y, pointerId: 7, pointerType: 'touch', bubbles: true, button: 0}));
      o.setPointerCapture = () => {}; ev('pointerdown', cx, cy); ev('pointermove', cx + 40, cy + 10); ev('pointerup', cx + 40, cy + 10); }""", [cx, cy])
    pg.wait_for_timeout(450)
    sb2 = pg.locator('#sel').bounding_box()
    assert sb2['x'] > sb['x'] + 25, (sb, sb2)
    # paneli kapat/aç
    pg.locator('#btnCollapse').tap(); pg.wait_for_timeout(250)
    assert not pg.is_visible('#sheet')
    pg.screenshot(path=T+'m6_collapsed.png')
    open_settings(pg); pg.wait_for_timeout(250)
    assert pg.is_visible('#sheet') and pg.inner_text('#sheetTitle') == 'Ayarlar'
    pg.screenshot(path=T+'m7_print.png')
    # yazdır (sahte yazıcı)
    pg.locator('#btnPrint').tap(); pg.locator('#menuPrint').tap()
    pg.wait_for_function("document.getElementById('status').dataset.kind === 'ok'", timeout=20000)
    writes = pg.evaluate('window.__writes'); flat = [x for w in writes for x in w]
    assert flat[:3] == [0x1b, 0x4e, 0x0d] and flat[-8:] == [0x1f,0xf0,5,0,0x1f,0xf0,3,0] and len(flat) == 19 + 48*240 + 8
    assert pg.inner_text('#connText') == 'Yazıcı bağlı'
    pg.screenshot(path=T+'m8_printed.png')
    m = pg.evaluate("({sw: document.documentElement.scrollWidth, sh: document.documentElement.scrollHeight, iw: innerWidth, ih: innerHeight})")
    assert m['sw'] <= m['iw'] and m['sh'] <= m['ih'], m
    # küçük telefon (360x640) ve masaüstü
    pg.set_viewport_size({'width': 360, 'height': 640}); pg.wait_for_timeout(300)
    pg.screenshot(path=T+'m9_small.png')
    ctx.close()
    pg = b.new_page(viewport={'width': 1360, 'height': 820})
    pg.on('pageerror', lambda e: errors.append(str(e)))
    pg.add_init_script(MOCK)
    pg.goto('http://127.0.0.1:8770/index.html'); pg.wait_for_timeout(500)
    box = pg.locator('#overlay').bounding_box()
    pg.mouse.click(box['x'] + box['width']*0.5, box['y'] + box['height']*(9/30)); pg.wait_for_timeout(250)
    assert pg.is_visible('#btnPrintTop') and not pg.is_visible('#btnPrint')
    pg.screenshot(path=T+'d1_desktop.png')
    b.close()
srv.terminate()
print('hatalar:', errors); assert not errors
print('mobil test: geçti')
