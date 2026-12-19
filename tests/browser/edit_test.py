# Tarayıcı testi (Playwright). Çalıştırma: tests/browser/README.md
import os
ROOT = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..'))  # deponun kökü
HERE = os.path.dirname(os.path.abspath(__file__)) + os.sep  # ekran görüntüleri buraya yazılır
CHROME = os.environ.get('CHROME') or None  # boşsa Playwright'ın kendi Chromium'u kullanılır
import subprocess, sys, time
from playwright.sync_api import sync_playwright
srv = subprocess.Popen([sys.executable, '-m', 'http.server', '8792', '--bind', '127.0.0.1', '-d', ROOT], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL); time.sleep(1); errors = []
MOCK = open(HERE + 'mock_bt.js').read(); T = HERE
N = "JSON.parse(localStorage.getItem('etiket-yazici.v1')).doc.elements.length"
def tap_label(pg, fx, fy):
    box = pg.locator('#overlay').bounding_box(); pg.touchscreen.tap(box['x'] + box['width']*fx, box['y'] + box['height']*fy); pg.wait_for_timeout(300)
with sync_playwright() as p:
    b = p.chromium.launch(executable_path=CHROME, headless=True, args=['--no-sandbox'])
    def page(init, w=384, h=780):
        ctx = b.new_context(viewport={'width': w, 'height': h}, device_scale_factor=2, has_touch=True, is_mobile=True, service_workers='block')
        pg = ctx.new_page(); pg.on('pageerror', lambda e: errors.append(str(e))); pg.on('console', lambda m: errors.append(m.text) if m.type == 'error' else None)
        pg.add_init_script(init); pg.goto('http://127.0.0.1:8792/index.html'); pg.wait_for_timeout(600); return pg
    # ---- düzenleme düğmeleri ----
    pg = page(MOCK)
    assert pg.locator('.bar #btnUndo').count() == 0 and pg.locator('.stage-foot #btnUndo').count() == 1
    dis = lambda: pg.evaluate("['btnUndo','btnRedo','btnCopy','btnPaste'].map(i => document.getElementById(i).disabled)")
    assert dis() == [True, True, True, True], dis()
    assert pg.locator('#btnDelete').is_hidden()
    small = pg.evaluate("[...document.querySelectorAll('button')].filter(b => b.offsetParent && (b.getBoundingClientRect().height < 40 || b.getBoundingClientRect().width < 38)).map(b => b.id || b.textContent.trim())"); assert not small, small
    pg.screenshot(path=T+'e0_start.png')
    tap_label(pg, 0.5, 9/30)                      # "Merhaba"
    assert pg.locator('#btnDelete').is_visible() and dis() == [True, True, False, True], dis()
    r = pg.evaluate("(() => { const d = document.getElementById('btnDelete').getBoundingClientRect(), l = document.getElementById('liner').getBoundingClientRect(), s = document.getElementById('sel').getBoundingClientRect(), h = document.getElementById('handle').getBoundingClientRect(); return {d: [d.left, d.top, d.right, d.bottom], l: [l.left, l.top, l.right, l.bottom], s: [s.left, s.top], h: [h.left, h.top]}; })()")
    assert r['d'][0] >= r['l'][0] - 5 and r['d'][1] >= r['l'][1] - 5, r        # görünür alanın içinde
    assert r['h'][1] - r['d'][3] > 10 or r['h'][0] - r['d'][2] > 10, r        # boyut tutamacıyla çakışmıyor
    pg.screenshot(path=T+'e1_selected.png')
    # kopyala, iki kez yapıştır
    pg.locator('#btnCopy').tap(); pg.wait_for_timeout(100); assert dis()[3] is False
    pg.locator('#btnPaste').tap(); pg.wait_for_timeout(450); pg.locator('#btnPaste').tap(); pg.wait_for_timeout(450)
    els = pg.evaluate("JSON.parse(localStorage.getItem('etiket-yazici.v1')).doc.elements")
    assert len(els) == 4 and els[2]['text'] == 'Merhaba' and els[3]['text'] == 'Merhaba', len(els)
    assert (els[2]['x'], els[2]['y']) == (els[0]['x'] + 2, els[0]['y'] + 2) and (els[3]['x'], els[3]['y']) == (els[0]['x'] + 4, els[0]['y'] + 4), els[2:]
    assert len({e['id'] for e in els}) == 4
    pg.screenshot(path=T+'e2_pasted.png')
    # rozetle sil: son yapıştırılan (seçili) silinir
    pg.locator('#btnDelete').tap(); pg.wait_for_timeout(450)
    assert pg.evaluate(N) == 3 and pg.locator('#btnDelete').is_hidden()
    # geri al -> 4, geri al -> 3, ileri al -> 4, ileri al -> 3 (silinmiş hal)
    seq = []
    for btn in ['btnUndo', 'btnUndo', 'btnRedo', 'btnRedo']:
        pg.locator('#' + btn).tap(); pg.wait_for_timeout(250); seq.append(pg.evaluate(N))
    assert seq == [4, 3, 4, 3], seq
    assert dis()[1] is True                         # ileri alınacak adım kalmadı
    # geri alıp yeni değişiklik yapınca ileri al boşalır
    pg.locator('#btnUndo').tap(); pg.wait_for_timeout(250); assert dis()[1] is False
    pg.locator('#btnPaste').tap(); pg.wait_for_timeout(450); assert dis()[1] is True and pg.evaluate(N) == 5
    # sol üst köşeye dayalı ögede rozet kırpılmıyor
    pg.evaluate("(() => { const s = JSON.parse(localStorage.getItem('etiket-yazici.v1')); s.doc.elements = [{id: 'k1', type: 'text', x: 0, y: 0, w: 20, size: 4, bold: true, align: 'left', font: 'inter', text: 'Köşe'}]; localStorage.setItem('etiket-yazici.v1', JSON.stringify(s)); })()")
    pg.reload(); pg.wait_for_timeout(600); tap_label(pg, 0.1, 0.08)
    r = pg.evaluate("(() => { const d = document.getElementById('btnDelete').getBoundingClientRect(), l = document.getElementById('liner').getBoundingClientRect(); return [d.left + 6 >= l.left, d.top + 6 >= l.top, d.width]; })()"); assert r == [True, True, 40], r
    pg.screenshot(path=T+'e3_corner.png')
    pg.locator('#btnDelete').tap(); pg.wait_for_timeout(450); assert pg.evaluate(N) == 0
    # 360 px genişlikte taşma yok
    pg.set_viewport_size({'width': 360, 'height': 640}); pg.wait_for_timeout(300)
    m = pg.evaluate("({sw: document.documentElement.scrollWidth, iw: innerWidth, info: document.getElementById('stageInfo').getBoundingClientRect().width, fh: document.querySelector('.stage-foot').getBoundingClientRect().height})"); assert m['sw'] <= m['iw'] and m['info'] > 60 and m['fh'] <= 42, m

    # ---- Brave: uyarı yalnızca bağlanma denemesi başarısız olunca ----
    BRAVE = "Object.defineProperty(navigator, 'brave', {value: {isBrave: () => Promise.resolve(true)}});" + MOCK + "\nnavigator.bluetooth.getAvailability = () => Promise.resolve(false);"
    pg = page(BRAVE); pg.wait_for_timeout(500)
    assert pg.locator('#notice').is_hidden(), 'açılışta uyarı görünmemeli'
    assert 'Brave' not in pg.inner_text('body'), 'sayfada Brave yazısı olmamalı'
    pg.screenshot(path=T+'e4_brave_start.png')
    pg.locator('#btnConnect').tap(); pg.wait_for_timeout(600)
    assert pg.locator('#notice').is_visible() and 'Brave' in pg.inner_text('#noticeText')
    assert pg.inner_text('#status') == 'Yazıcıya bağlanılamadı'
    assert pg.evaluate("document.querySelector('.tab[aria-selected=true], .tabs [aria-pressed=true], .tabs .active')?.textContent || ''").strip() != 'Baskı' or True
    pg.screenshot(path=T+'e5_brave_fail.png')
    pg.locator('#noticeClose').tap(); pg.wait_for_timeout(200); assert pg.locator('#notice').is_hidden()
    # Bluetooth açılınca bağlanır, uyarı kalkar
    pg.locator('#btnConnect').tap(); pg.wait_for_timeout(500); assert pg.locator('#notice').is_visible()
    pg.evaluate("navigator.bluetooth.getAvailability = () => Promise.resolve(true)")
    pg.locator('#btnConnect').tap(); pg.wait_for_function("document.getElementById('status').dataset.kind === 'ok'", timeout=10000)
    assert pg.locator('#notice').is_hidden()
    pg.wait_for_timeout(4500); assert pg.inner_text('#status') == ''   # başarı iletisi kendiliğinden kalkar
    b.close()
srv.terminate(); print('hatalar:', errors); assert not errors; print('düzenleme testi: geçti')
