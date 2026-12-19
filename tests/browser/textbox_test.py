# Tarayıcı testi (Playwright). Çalıştırma: tests/browser/README.md
import os
ROOT = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..'))  # deponun kökü
HERE = os.path.dirname(os.path.abspath(__file__)) + os.sep  # ekran görüntüleri buraya yazılır
CHROME = os.environ.get('CHROME') or None  # boşsa Playwright'ın kendi Chromium'u kullanılır
import subprocess, sys, time, json
from playwright.sync_api import sync_playwright
srv = subprocess.Popen([sys.executable, '-m', 'http.server', '8815', '--bind', '127.0.0.1', '-d', ROOT], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL); time.sleep(1); errors = []
MOCK = open(HERE + 'mock_bt.js').read(); T = HERE
ELS = "JSON.parse(localStorage.getItem('etiket-yazici.v1')).doc.elements"
def els(pg): pg.wait_for_timeout(450); return pg.evaluate(ELS)
def rect(pg, sel): return pg.evaluate("s => { const r = document.querySelector(s).getBoundingClientRect(); return {x: r.left, y: r.top, w: r.width, h: r.height}; }", sel)
BOX = """(() => { const o = document.getElementById('overlay').getBoundingClientRect(); const k = 40 / o.width; return [...document.querySelectorAll('#outlines i')].map(i => { const r = i.getBoundingClientRect(); return [(r.left + 4 - o.left) * k, (r.top + 4 - o.top) * k, (r.width - 8) * k, (r.height - 8) * k].map(v => Math.round(v * 10) / 10); }); })()"""
def box(pg): pg.wait_for_timeout(350); return pg.evaluate(BOX)[0]
active = lambda pg: pg.evaluate("document.activeElement.id")
def tap_box(pg):
    bb = pg.locator('#outlines i').first.bounding_box(); pg.touchscreen.tap(bb['x'] + bb['width'] / 2, bb['y'] + bb['height'] / 2); pg.wait_for_timeout(300)
def retype(pg, text):
    if active(pg) != 'inlineEdit': tap_box(pg)
    assert active(pg) == 'inlineEdit'; pg.keyboard.press('Control+a'); pg.keyboard.type(text); pg.wait_for_timeout(300)
def inside(b): return b[0] >= -0.15 and b[0] + b[2] <= 40.15
with sync_playwright() as p:
    b = p.chromium.launch(executable_path=CHROME, headless=True, args=['--no-sandbox'])
    ctx = b.new_context(viewport={'width': 384, 'height': 780}, device_scale_factor=2, has_touch=True, is_mobile=True, service_workers='block')
    pg = ctx.new_page(); pg.on('pageerror', lambda e: errors.append(str(e))); pg.on('console', lambda m: errors.append(m.text) if m.type == 'error' else None)
    pg.add_init_script(MOCK); pg.goto('http://127.0.0.1:8815/index.html'); pg.wait_for_timeout(700)
    pg.locator('#btnDesigns').evaluate("b => b.click()"); pg.wait_for_timeout(300)
    pg.locator('#designNew').evaluate("b => { b.click(); b.click(); }"); pg.wait_for_timeout(300)
    assert pg.evaluate("document.getElementById('addDialog').open"); pg.locator('[data-add=text]').tap(); pg.wait_for_timeout(500)

    # 1) kutu yazıyı sarar ve yazı değiştikçe onunla birlikte daralır, genişler (ortalı: merkez sabit)
    b0 = box(pg); retype(pg, 'Tuz'); b1 = box(pg); retype(pg, 'Karabiber'); b2 = box(pg)
    print('kutu genişliği:', b0[2], '->', b1[2], '->', b2[2]); assert b1[2] < b2[2] < b0[2] + 0.1 and b1[2] < 9
    for bx in (b0, b1, b2): assert abs(bx[0] + bx[2] / 2 - 20) < 0.3, bx
    assert 'w' not in els(pg)[0]
    pg.screenshot(path=T+'t0_hug.png')

    # 2) etiketten uzun yazı kendiliğinden alt satıra iner, etiketin dışına taşmaz
    retype(pg, 'Mutfak dolabı üst raf baharat kavanozları'); b3 = box(pg); print('uzun yazı:', b3)
    assert inside(b3) and b3[2] <= 38.1 and b3[3] > 2 * b2[3] - 0.5, b3
    assert els(pg)[0]['text'] == 'Mutfak dolabı üst raf baharat kavanozları'      # satır sonu eklenmez, yalnızca çizimde kırılır
    pg.screenshot(path=T+'t1_wrap.png')
    # tek başına sığmayan sözcük harflerinden bölünür
    retype(pg, 'Abcdefghijklmnopqrstuvwxyzabcdefghijklmnop'); b4 = box(pg); print('uzun sözcük:', b4); assert inside(b4) and b4[2] <= 38.1 and b4[3] > b2[3] + 1, b4
    # yazı alanı çizimle aynı yerde: imleç son satırın sonunda, kutunun içinde
    e = rect(pg, '#inlineEdit'); o = rect(pg, '#outlines i'); assert abs(e['h'] - (o['h'] - 8)) < 2 and abs(e['y'] - (o['y'] + 4)) < 2, (e, o)

    # 3) sola hizalı yazı sağa doğru uzar (sol kenar yerinde), sağa hizalı sola doğru
    retype(pg, 'Un'); pg.locator('#btnEditDone').tap(); pg.wait_for_timeout(200)
    pg.locator('#props .seg.icons button >> nth=0').tap(); l0 = box(pg); retype(pg, 'Un 1 kg'); l1 = box(pg)
    print('sola hizalı:', l0, '->', l1); assert abs(l0[0] - l1[0]) < 0.2 and l1[2] > l0[2], (l0, l1)
    pg.locator('#btnEditDone').tap(); pg.wait_for_timeout(200)
    pg.locator('#props .seg.icons button >> nth=2').tap(); r0 = box(pg); retype(pg, 'Un 1 kg tam'); r1 = box(pg)
    print('sağa hizalı:', r0, '->', r1); assert abs((r0[0] + r0[2]) - (r1[0] + r1[2])) < 0.2 and r1[2] > r0[2] and inside(r1), (r0, r1)
    retype(pg, 'Un 1 kg tam buğday'); r2 = box(pg); print('sola sığmayınca içeri çekilir:', r2); assert inside(r2) and r2[2] > r1[2] and r2[3] == r1[3], r2
    pg.locator('#btnEditDone').tap(); pg.wait_for_timeout(200)
    pg.locator('#props .seg.icons button >> nth=1').tap(); pg.wait_for_timeout(200)

    # 4) tutamaç yazı boyunu değiştirir: büyüyünce sığmayan yazı alt satıra iner, yine etiketin içinde kalır
    s0 = els(pg)[0]['size']; g0 = box(pg); hr = rect(pg, '#handle')
    pg.mouse.move(hr['x'] + hr['w'] / 2, hr['y'] + hr['h'] / 2); pg.mouse.down()
    for i in range(1, 9): pg.mouse.move(hr['x'] + hr['w'] / 2 + 6 * i, hr['y'] + hr['h'] / 2 + 3 * i)
    pg.wait_for_timeout(150); pg.mouse.up(); e1 = els(pg)[0]; g1 = box(pg)
    print('tutamaçla büyütme:', s0, '->', e1['size'], g0, '->', g1); assert e1['size'] > s0 and g1[3] > g0[3] and g1[2] <= 38.1, (g0, g1)
    pg.screenshot(path=T+'t2_bigger.png')
    pg.locator('#btnUndo').tap(); pg.wait_for_timeout(300); assert abs(els(pg)[0]['size'] - s0) < 0.01

    # 5) 90° döndürülmüş yazı etiketin yüksekliğine göre kırılır
    pg.locator('#btnRotate').tap(); pg.wait_for_timeout(400); v = box(pg); print('döndürülmüş:', v, els(pg)[0].get('rot'))
    assert els(pg)[0]['rot'] == 90 and v[3] <= 28.2 and v[2] > g0[3] - 0.5, v
    pg.locator('#btnUndo').tap(); pg.wait_for_timeout(300)

    # 6) eski biçimde (kutu genişliği olan) kayıtlı yazı görünümü değişmeden dönüşür
    st = pg.evaluate("JSON.parse(localStorage.getItem('etiket-yazici.v1'))")
    st['doc']['elements'] = [
        {'id': 'a1', 'type': 'text', 'x': 3, 'y': 2, 'w': 20, 'text': 'Kırmızı pul biber acı', 'size': 3.5, 'font': 'inter', 'bold': True, 'align': 'right', 'rot': 0},
        {'id': 'a2', 'type': 'text', 'x': 3, 'y': 20, 'w': 34, 'text': 'Kekik', 'size': 4, 'font': 'inter', 'bold': False, 'align': 'center', 'rot': 0}]
    pix = "(() => { const c = document.querySelector('#labelWrap canvas'); const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let n = 0, h = 0; for (let i = 0; i < d.length; i += 4) if (d[i] < 128) { n++; h = (h * 31 + i) >>> 0; } return [n, h]; })()"
    pg.add_init_script("document.addEventListener('DOMContentLoaded', () => { const f = CanvasRenderingContext2D.prototype.fillText; window.__draws = 0; });")
    pg.evaluate("s => localStorage.setItem('etiket-yazici.v1', JSON.stringify(s))", st)
    pg.reload(); pg.wait_for_timeout(1200)
    m = els(pg); print('dönüşen eski yazılar:', [(x['text'], x['x'], x.get('w')) for x in m])
    assert all('w' not in x for x in m) and '\n' in m[0]['text'] and m[0]['text'].replace('\n', ' ') == 'Kırmızı pul biber acı'
    o = rect(pg, '#overlay'); pg.touchscreen.tap(o['x'] + o['w'] * 20 / 40, o['y'] + o['h'] * 22.5 / 30); k = box(pg)
    assert abs(k[0] + k[2] / 2 - 20) < 0.3, k                                   # 3 + 34/2 = 20: ortalı yazı yerinde
    pg.touchscreen.tap(o['x'] + o['w'] * 18 / 40, o['y'] + o['h'] * 5 / 30); a = box(pg)
    assert abs(a[0] + a[2] - 23) < 0.3, a                                       # 3 + 20 = 23: sağa hizalı yazının sağ kenarı yerinde
    assert pg.is_disabled('#btnUndo'), 'dönüşüm geri alma adımı oluşturmamalı'
    pg.screenshot(path=T+'t3_legacy.png')
    b.close()
srv.terminate()
print('hatalar:', errors); assert not errors
print('yazı kutusu testi: geçti')
