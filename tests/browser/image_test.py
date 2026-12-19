# Tarayıcı testi (Playwright). Çalıştırma: tests/browser/README.md
import os
ROOT = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..'))  # deponun kökü
HERE = os.path.dirname(os.path.abspath(__file__)) + os.sep  # ekran görüntüleri buraya yazılır
CHROME = os.environ.get('CHROME') or None  # boşsa Playwright'ın kendi Chromium'u kullanılır
import subprocess, sys, time
from playwright.sync_api import sync_playwright
srv = subprocess.Popen([sys.executable, '-m', 'http.server', '8818', '--bind', '127.0.0.1', '-d', ROOT], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL); time.sleep(1); errors = []
MOCK = open(HERE + 'mock_bt.js').read(); T = HERE
ELS = "(JSON.parse(localStorage.getItem('etiket-yazici.v1')) || {doc: {elements: [{}, {}]}}).doc.elements"   # ilk açılışta kayıt yoktur: iki örnek yazı
def els(pg): pg.wait_for_timeout(450); return pg.evaluate(ELS)
def rect(pg, sel): return pg.evaluate("s => { const r = document.querySelector(s).getBoundingClientRect(); return {x: r.left, y: r.top, w: r.width, h: r.height}; }", sel)
def drag(pg, x0, y0, x1, y1):
    pg.mouse.move(x0, y0); pg.mouse.down()
    for i in range(1, 7): pg.mouse.move(x0 + (x1 - x0) * i / 6, y0 + (y1 - y0) * i / 6)
    pg.mouse.up(); pg.wait_for_timeout(150)
BLACK = "(() => { const c = document.getElementById('label'); const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let n = 0; for (let i = 0; i < d.length; i += 4) if (d[i] < 128) n++; return n; })()"
is_open = lambda pg, i: pg.evaluate("i => document.getElementById(i).open", i)
with sync_playwright() as p:
    b = p.chromium.launch(executable_path=CHROME, headless=True, args=['--no-sandbox'])
    ctx = b.new_context(viewport={'width': 384, 'height': 780}, device_scale_factor=2, has_touch=True, is_mobile=True, service_workers='block')
    pg = ctx.new_page(); pg.on('pageerror', lambda e: errors.append(str(e))); pg.on('console', lambda m: errors.append(m.text) if m.type == 'error' else None)
    pg.add_init_script(MOCK); pg.goto('http://127.0.0.1:8818/index.html'); pg.wait_for_timeout(700)

    # ---- Ekle menüsü düğmesine bağlı görünür ----
    assert pg.get_attribute('#btnAdd', 'aria-expanded') == 'false'
    pg.locator('#btnAdd').tap(); pg.wait_for_timeout(250)
    g = pg.evaluate("""(() => { const m = document.getElementById('addDialog'), b = document.getElementById('btnAdd'); const mr = m.getBoundingClientRect(), br = b.getBoundingClientRect(); const cs = getComputedStyle(m, '::after');
      return { exp: b.getAttribute('aria-expanded'), gap: Math.round(br.top - mr.bottom), caret: Math.round(mr.left + parseFloat(cs.left)), mid: Math.round(br.left + br.width / 2), bg: getComputedStyle(b).backgroundColor, color: getComputedStyle(b).color, below: m.classList.contains('below') }; })()""")
    print('ekle menüsü:', g); assert g['exp'] == 'true' and 6 <= g['gap'] <= 10 and abs(g['caret'] - g['mid']) <= 2 and g['bg'] != 'rgba(0, 0, 0, 0)' and not g['below'], g
    pg.screenshot(path=T+'i0_menu.png')
    pg.keyboard.press('Escape'); pg.wait_for_timeout(200); assert pg.get_attribute('#btnAdd', 'aria-expanded') == 'false'

    # ---- görsel ekleme: önce kırpma penceresi ----
    n0 = len(els(pg))
    pg.set_input_files('#fileImage', T+'photo.png'); pg.wait_for_timeout(600)
    assert is_open(pg, 'cropDialog') and pg.inner_text('#cropApply') == 'Ekle' and len(els(pg)) == n0     # onaylanmadan eklenmez
    f = rect(pg, '#cropFrame'); bx = rect(pg, '#cropBox'); st = rect(pg, '#cropStage')
    print('kırpma alanı:', {k: round(v) for k, v in f.items()}); assert abs(f['w'] / f['h'] - 1.5) < 0.02 and abs(bx['w'] - f['w']) < 1 and abs(bx['h'] - f['h']) < 1
    assert f['x'] >= st['x'] and f['x'] + f['w'] <= st['x'] + st['w'] + 1 and f['y'] + f['h'] <= st['y'] + st['h'] + 1
    # vazgeç: hiçbir şey eklenmez
    pg.locator('#cropCancel').tap(); pg.wait_for_timeout(200); assert not is_open(pg, 'cropDialog') and len(els(pg)) == n0
    pg.set_input_files('#fileImage', T+'photo.png'); pg.wait_for_timeout(600); f = rect(pg, '#cropFrame')
    # sol üst köşeyi içeri, sağ alt köşeyi içeri çek: evin olduğu bölüm kalsın (kaynakta 250..550 x 220..500)
    drag(pg, f['x'] + 2, f['y'] + 2, f['x'] + f['w'] * 250 / 900, f['y'] + f['h'] * 220 / 600)
    drag(pg, f['x'] + f['w'] - 2, f['y'] + f['h'] - 2, f['x'] + f['w'] * 550 / 900, f['y'] + f['h'] * 500 / 600)
    bx = rect(pg, '#cropBox'); frac = [(bx['x'] - f['x']) / f['w'], (bx['y'] - f['y']) / f['h'], bx['w'] / f['w'], bx['h'] / f['h']]
    print('kırpma kutusu (oran):', [round(v, 3) for v in frac]); assert abs(frac[2] - 300 / 900) < 0.04 and abs(frac[3] - 280 / 600) < 0.04
    # kutuyu içinden sürükle: boyutu değişmez, görselin dışına çıkmaz
    drag(pg, bx['x'] + bx['w'] / 2, bx['y'] + bx['h'] / 2, bx['x'] + bx['w'] / 2 + 900, bx['y'] + bx['h'] / 2)
    b2 = rect(pg, '#cropBox'); assert abs(b2['w'] - bx['w']) < 1 and abs(b2['x'] + b2['w'] - (f['x'] + f['w'])) < 1.5, (b2, f)
    drag(pg, b2['x'] + b2['w'] / 2, b2['y'] + b2['h'] / 2, bx['x'] + bx['w'] / 2, b2['y'] + b2['h'] / 2)
    # kutu çok küçülmez
    b3 = rect(pg, '#cropBox'); drag(pg, b3['x'] + 8, b3['y'] + 8, b3['x'] + b3['w'] + 200, b3['y'] + b3['h'] + 200)
    b4 = rect(pg, '#cropBox'); assert b4['w'] >= 23 and b4['h'] >= 23, b4
    pg.locator('#cropAll').tap(); pg.wait_for_timeout(150); bx = rect(pg, '#cropBox'); assert abs(bx['w'] - f['w']) < 1 and abs(bx['h'] - f['h']) < 1
    drag(pg, f['x'] + 2, f['y'] + 2, f['x'] + f['w'] * 250 / 900, f['y'] + f['h'] * 220 / 600)
    drag(pg, f['x'] + f['w'] - 2, f['y'] + f['h'] - 2, f['x'] + f['w'] * 550 / 900, f['y'] + f['h'] * 500 / 600)
    pg.screenshot(path=T+'i1_crop.png')
    pg.locator('#cropApply').tap(); pg.wait_for_timeout(600)
    e = els(pg); im = e[-1]; assert len(e) == n0 + 1 and im['type'] == 'image' and not is_open(pg, 'cropDialog')
    size = pg.evaluate("src => new Promise(r => { const i = new Image(); i.onload = () => r([i.naturalWidth, i.naturalHeight]); i.src = src; })", im['src'])
    print('kırpılan görsel (px):', size, 'öge (mm):', im['w'], im['h']); assert abs(size[0] - 300) < 40 and abs(size[1] - 280) < 30 and abs(im['h'] / im['w'] - size[1] / size[0]) < 0.03
    assert pg.inner_text('#sheetTitle') == 'Görsel'

    # ---- siyah-beyaza çevirme yöntemleri ----
    modes = pg.evaluate("[...document.querySelectorAll('#props .modes button')].map(b => [b.dataset.mode, b.textContent, b.getAttribute('aria-pressed'), Math.round(b.getBoundingClientRect().height), b.scrollWidth <= b.clientWidth + 1])")
    print('yöntemler:', [m[1] for m in modes]); assert [m[0] for m in modes] == ['dither', 'atkinson', 'bayer', 'halftone', 'sharp', 'edge'] and modes[0][2] == 'true' and all(m[3] >= 40 and m[4] for m in modes), modes
    # öteki ögeleri sil ki yalnızca görsel sayılsın
    counts = {}
    pg.evaluate("(() => { const s = JSON.parse(localStorage.getItem('etiket-yazici.v1')); s.doc.elements = s.doc.elements.filter(e => e.type === 'image'); s.doc.elements[0].x = 5; s.doc.elements[0].y = 2; s.doc.elements[0].w = 28; s.doc.elements[0].h = 26.125; localStorage.setItem('etiket-yazici.v1', JSON.stringify(s)); })()")
    pg.reload(); pg.wait_for_timeout(900); o = rect(pg, '#overlay'); pg.touchscreen.tap(o['x'] + o['w'] / 2, o['y'] + o['h'] / 2); pg.wait_for_timeout(400)
    shots = []
    for m in ['dither', 'atkinson', 'bayer', 'halftone', 'sharp', 'edge']:
        pg.locator(f'#props .modes button[data-mode={m}]').tap(); pg.wait_for_timeout(450)
        assert els(pg)[0]['mode'] == m and pg.get_attribute(f'#props .modes button[data-mode={m}]', 'aria-pressed') == 'true'
        counts[m] = pg.evaluate(BLACK); pg.locator('#labelWrap').screenshot(path=T+f'i_mode_{m}.png')
    print('siyah nokta sayıları:', counts); assert len(set(counts.values())) == 6 and all(v > 300 for v in counts.values()), counts
    assert counts['edge'] < counts['dither']
    # koyuluk kaydırıcısı her yöntemde çalışır
    pg.locator('#props .modes button[data-mode=halftone]').tap(); pg.wait_for_timeout(300)
    pg.fill('#props input[type=range]', '190'); pg.dispatch_event('#props input[type=range]', 'input'); pg.wait_for_timeout(450)
    assert pg.evaluate(BLACK) > counts['halftone']
    pg.locator('#btnUndo').tap(); pg.wait_for_timeout(300)

    # ---- eklenmiş görseli yeniden kırpma: kalan bölüm yerinde kalır ----
    e0 = els(pg)[0]
    pg.locator('#props .calib-open').tap(); pg.wait_for_timeout(600)
    assert is_open(pg, 'cropDialog') and pg.inner_text('#cropApply') == 'Kırp'
    f = rect(pg, '#cropFrame'); drag(pg, f['x'] + 2, f['y'] + 2, f['x'] + f['w'] / 2, f['y'] + f['h'] / 2)      # sağ alt çeyrek kalsın
    pg.locator('#cropApply').tap(); pg.wait_for_timeout(600); e1 = els(pg)[0]
    print('yeniden kırpma:', [e0[k] for k in 'xywh'], '->', [e1[k] for k in 'xywh'])
    assert abs(e1['w'] - e0['w'] / 2) < 0.6 and abs(e1['h'] - e0['h'] / 2) < 0.6 and abs((e1['x'] + e1['w']) - (e0['x'] + e0['w'])) < 0.4 and abs((e1['y'] + e1['h']) - (e0['y'] + e0['h'])) < 0.4
    assert 'kırpıldı' in pg.inner_text('#status')
    pg.locator('#btnUndo').tap(); pg.wait_for_timeout(300); assert abs(els(pg)[0]['w'] - e0['w']) < 0.01      # geri alınabilir
    b.close()
srv.terminate()
print('hatalar:', errors); assert not errors
print('görsel testi: geçti')
