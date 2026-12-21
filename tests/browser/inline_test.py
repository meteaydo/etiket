# Tarayıcı testi (Playwright). Çalıştırma: tests/browser/README.md
import os
ROOT = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..'))  # deponun kökü
HERE = os.path.dirname(os.path.abspath(__file__)) + os.sep  # ekran görüntüleri buraya yazılır
CHROME = os.environ.get('CHROME') or None  # boşsa Playwright'ın kendi Chromium'u kullanılır
import subprocess, sys, time
from playwright.sync_api import sync_playwright
srv = subprocess.Popen([sys.executable, '-m', 'http.server', '8808', '--bind', '127.0.0.1', '-d', ROOT], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL); time.sleep(1); errors = []
MOCK = open(HERE + 'mock_bt.js').read(); T = HERE
ELS = "JSON.parse(localStorage.getItem('etiket-yazici.v1')).doc.elements"
def els(pg): pg.wait_for_timeout(450); return pg.evaluate(ELS)
def rect(pg, sel): return pg.evaluate("s => { const r = document.querySelector(s).getBoundingClientRect(); return {x: r.left, y: r.top, w: r.width, h: r.height}; }", sel)
def tap_label(pg, fx, fy):
    b = rect(pg, '#overlay'); pg.touchscreen.tap(b['x'] + b['w']*fx, b['y'] + b['h']*fy); pg.wait_for_timeout(350)
# çizilmiş kutuların etikete göre konumu (mm): seçim çerçevelerinden okunur
BOX = """(() => { const o = document.getElementById('overlay').getBoundingClientRect(); const k = 40 / o.width; return [...document.querySelectorAll('#outlines i')].map(i => { const r = i.getBoundingClientRect(); return [(r.left + 4 - o.left) * k, (r.top + 4 - o.top) * k, (r.width - 8) * k, (r.height - 8) * k].map(v => Math.round(v * 10) / 10); }); })()"""
active = lambda pg: pg.evaluate("document.activeElement.id")
with sync_playwright() as p:
    b = p.chromium.launch(executable_path=CHROME, headless=True, args=['--no-sandbox'])
    ctx = b.new_context(viewport={'width': 384, 'height': 780}, device_scale_factor=2, has_touch=True, is_mobile=True, service_workers='block')
    pg = ctx.new_page(); pg.on('pageerror', lambda e: errors.append(str(e))); pg.on('console', lambda m: errors.append(m.text) if m.type == 'error' else None)
    pg.add_init_script(MOCK); pg.goto('http://127.0.0.1:8808/index.html'); pg.wait_for_timeout(600)

    # ---- etiketin üzerinde yazı düzenleme ----
    tap_label(pg, 0.5, 9/30)                                    # ilk dokunuş: seçer, yazmaya açmaz
    assert pg.inner_text('#sheetTitle') == 'Metin' and active(pg) != 'inlineEdit' and pg.locator('#inlineEdit').is_hidden()
    assert pg.locator('#props textarea').count() == 0 and pg.locator('#props .calib-open').count() == 0, 'panelde metin kutusu ya da düzenle düğmesi olmamalı'
    # sıkışık panel: yazı boyu, yazı tipi ve Kalın aynı satırda; sayı alanları yan yana
    tops = pg.evaluate("['.type-row .stepper', '.type-row .font-btn', '.type-row .toggle'].map(s => Math.round(document.querySelector('#props ' + s).getBoundingClientRect().bottom))"); assert max(tops) - min(tops) <= 1, tops
    cols = pg.evaluate("(() => { const f = [...document.querySelectorAll('#props .fields > .field')].map(e => e.getBoundingClientRect()); return [f.length, f.filter(r => Math.abs(r.top - f[0].top) < 2).length, Math.round(f[0].width)]; })()"); print('sayı alanları: toplam, ilk satırda, genişlik', cols); assert cols[0] == 4 and cols[1] == 3, cols       # Hizalama, Soldan, Üstten, Açı: kutu genişliği alanı yok
    fit = pg.evaluate("[...document.querySelectorAll('#props .fields input, #props .type-row input')].map(i => i.scrollWidth <= i.clientWidth + 1)"); assert all(fit), fit
    assert pg.locator('#props .seg.icons button').count() == 3 and pg.locator('#props .seg.icons button svg').count() == 3
    assert pg.get_attribute('#props .toggle', 'aria-pressed') == 'true'                   # "Merhaba" kalın
    pg.locator('#props .toggle').tap(); assert els(pg)[0]['bold'] is False and pg.get_attribute('#props .toggle', 'aria-pressed') == 'false'
    pg.locator('#props .toggle').tap(); assert els(pg)[0]['bold'] is True
    pg.locator('#props .seg.icons button >> nth=2').tap(); assert els(pg)[0]['align'] == 'right'
    pg.locator('#props .seg.icons button >> nth=1').tap(); assert els(pg)[0]['align'] == 'center'
    pg.screenshot(path=T+'n0_panel.png')
    # paneldeki boyut düğmeleri ögeyi merkezine göre büyütür, küçültür
    c0 = pg.evaluate(BOX)[0]
    pg.locator('#props .type-row .stepper button >> nth=0').tap(); pg.locator('#props .type-row .stepper button >> nth=0').tap(); pg.wait_for_timeout(400)
    c1 = pg.evaluate(BOX)[0]; print('yazı boyu küçülünce kutu:', c0, '->', c1)
    assert c1[3] < c0[3] and abs((c1[1] + c1[3] / 2) - (c0[1] + c0[3] / 2)) < 0.2 and abs((c1[0] + c1[2] / 2) - (c0[0] + c0[2] / 2)) < 0.2, (c0, c1)
    assert pg.locator('#props input[aria-label="Kutu genişliği (mm)"]').count() == 0
    pg.locator('#btnUndo').tap(); pg.wait_for_timeout(300)      # art arda iki dokunuş tek geri alma adımıdır
    assert els(pg)[0]['align'] == 'center' and els(pg)[0]['size'] == 7, els(pg)[0]
    # kutu yazıyı sarar: "Merhaba" 34 mm'lik eski kutudan dar, yine tam ortada
    hb = pg.evaluate(BOX)[0]; print('yazıyı saran kutu:', hb); assert 20 < hb[2] < 31 and abs(hb[0] + hb[2] / 2 - 20) < 0.3, hb
    assert 'w' not in els(pg)[0]
    # tutamaç kutuyu değil yazı boyunu değiştirir; yazı merkezinde kalır
    s0 = els(pg)[0]['size']; hr = rect(pg, '#handle')
    pg.mouse.move(hr['x'] + hr['w'] / 2, hr['y'] + hr['h'] / 2); pg.mouse.down()
    for i in range(1, 7): pg.mouse.move(hr['x'] + hr['w'] / 2 - 5 * i, hr['y'] + hr['h'] / 2 - 2 * i)
    pg.wait_for_timeout(150); pg.mouse.up(); e1 = els(pg)[0]; hb2 = pg.evaluate(BOX)[0]
    print('tutamaçla yazı boyu:', s0, '->', e1['size'], 'kutu', hb, '->', hb2)
    assert e1['size'] < s0 and hb2[2] < hb[2] and abs((hb2[0] + hb2[2] / 2) - 20) < 0.3 and abs((hb2[1] + hb2[3] / 2) - (hb[1] + hb[3] / 2)) < 0.3
    assert abs(float(pg.locator('#props .type-row input').input_value()) - e1['size']) <= 0.05
    pg.locator('#btnUndo').tap(); pg.wait_for_timeout(300)
    op = pg.evaluate("getComputedStyle(document.querySelector('#outlines i')).borderTopColor"); print('seçim çerçevesi rengi:', op); assert '0.5' in op, op
    tap_label(pg, 0.5, 9/30)                                    # ikinci dokunuş: imleç yazının içinde
    assert active(pg) == 'inlineEdit' and pg.input_value('#inlineEdit') == 'Merhaba' and pg.locator('#btnEditDone').is_visible()
    # yazı alanı ögenin tam üstünde
    # yazı alanı etiket genişliğinde (satırın alt satıra indiği genişlik), ortalı yazıyla aynı merkezde
    e = rect(pg, '#inlineEdit'); o = rect(pg, '#outlines i'); lw = rect(pg, '#overlay')['w']
    assert abs((e['x'] + e['w'] / 2) - (o['x'] + o['w'] / 2)) < 2 and abs(e['y'] - (o['y'] + 4)) < 2 and abs(e['w'] - lw * 38 / 40) < 3, (e, o, rect(pg, '#overlay'), pg.evaluate(BOX), pg.evaluate("[document.getElementById('inlineEdit').style.cssText, document.body.className]"))
    pg.keyboard.press('End'); pg.keyboard.type(' dünya')
    assert els(pg)[0]['text'] == 'Merhaba dünya'
    # etiketten geniş yazı kendiliğinden alt satıra iner ve etiketin içinde kalır
    wb = pg.evaluate(BOX)[0]; print('uzayan yazı kutusu:', wb); assert wb[2] <= 38.2 and wb[3] > 15 and wb[0] >= -0.1 and wb[0] + wb[2] <= 40.1, wb
    assert abs(wb[0] + wb[2] / 2 - 20) < 0.3, wb                 # ortalı yazı iki yana doğru uzadı
    pg.screenshot(path=T+'n1_editing.png')
    # silme tuşu ögeyi değil harfi siler
    pg.keyboard.press('Backspace'); r = els(pg); assert len(r) == 2 and r[0]['text'] == 'Merhaba düny'
    # satır başı
    pg.keyboard.press('Enter'); pg.keyboard.type('ikinci'); assert els(pg)[0]['text'] == 'Merhaba düny\nikinci'
    # "Bitti" rozeti yazmayı bitirir
    pg.locator('#btnEditDone').tap(); pg.wait_for_timeout(250)
    assert pg.locator('#inlineEdit').is_hidden() and active(pg) != 'inlineEdit' and pg.locator('#sel').is_visible()
    # paneldeki düğme de yazmaya açar; boş yere dokunmak bitirir
    (lambda bb: pg.touchscreen.tap(bb['x'] + bb['width'] / 2, bb['y'] + bb['height'] / 2))(pg.locator('#outlines i').first.bounding_box()); pg.wait_for_timeout(200); assert active(pg) == 'inlineEdit'
    tap_label(pg, 0.5, 0.02); assert pg.locator('#inlineEdit').is_hidden() and pg.locator('#sel').is_hidden()
    # klavye açıkken (ekran kısalınca) alt panel gizlenir, etiket ekranı kaplar
    tap_label(pg, 0.5, 9/30); tap_label(pg, 0.5, 9/30); assert active(pg) == 'inlineEdit'
    pg.set_viewport_size({'width': 384, 'height': 440}); pg.wait_for_timeout(400)
    assert pg.evaluate("document.body.classList.contains('typing')") and not pg.is_visible('#sheet') and pg.is_visible('#inlineEdit')
    lab = rect(pg, '#overlay'); assert lab['y'] >= 0 and lab['y'] + lab['h'] <= 441, lab
    pg.screenshot(path=T+'n2_keyboard.png')
    pg.keyboard.press('Escape'); pg.set_viewport_size({'width': 384, 'height': 780}); pg.wait_for_timeout(400)
    assert pg.locator('#inlineEdit').is_hidden() and pg.is_visible('#tabs')
    # boşaltılan yazı kutusu kaldırılır
    tap_label(pg, 0.5, 0.02)                                    # seçimi bırak (üstteki yazı üç satır oldu, alttakinin üstüne taşıyor)
    tap_label(pg, 0.5, 19/30); tap_label(pg, 0.5, 19/30); assert active(pg) == 'inlineEdit' and pg.input_value('#inlineEdit').replace('\n', ' ') == 'Bu yazıya dokunup düzenleyin', (active(pg), pg.input_value('#inlineEdit'))
    pg.fill('#inlineEdit', ''); pg.locator('#btnEditDone').tap(); r = els(pg); assert len(r) == 1 and r[0]['text'].startswith('Merhaba')
    pg.locator('#btnUndo').tap(); pg.wait_for_timeout(300)

    # ---- ilk eklenen öge tam ortada ----
    pg.locator('#btnDesigns').evaluate("b => b.click()"); pg.wait_for_timeout(300)
    pg.locator('#designNew').evaluate("b => { b.click(); b.click(); }"); assert els(pg) == []
    assert pg.evaluate("document.getElementById('addDialog').open"); pg.locator('[data-add=text]').tap(); pg.wait_for_timeout(400)
    # yeni yazı hemen yazmaya açılır: "Yeni metin" seçili, ilk harfle yerini yazılan alır
    assert active(pg) == 'inlineEdit' and pg.locator('#inlineEdit').is_visible()
    assert els(pg)[0]['text'] == 'Yeni metin'
    assert pg.evaluate("(() => { const e = document.getElementById('inlineEdit'); return [e.selectionStart, e.selectionEnd, e.value.length]; })()") == [0, 10, 10]
    pg.keyboard.type('Reçel'); r = els(pg); assert r[0]['text'] == 'Reçel' and r[0]['align'] == 'center'
    bx = pg.evaluate(BOX)[0]; print('ilk metin kutusu:', bx)
    assert abs(bx[0] + bx[2] / 2 - 20) < 0.2 and abs(bx[1] + bx[3] / 2 - 15) < 0.2, bx
    pg.screenshot(path=T+'n3_first_centered.png')
    pg.locator('#btnEditDone').tap(); pg.wait_for_timeout(250)
    # ---- çift dokunuş: yazı düzenlemeye açılır, tümü seçili ----
    pg.wait_for_timeout(500)
    tap_label(pg, 0.5, 0.5); pg.wait_for_timeout(500)  # seçili değilse seçer
    if active(pg) == 'inlineEdit': pg.locator('#btnEditDone').tap(); pg.wait_for_timeout(500)
    ov_ = rect(pg, '#overlay'); cx_, cy_ = ov_['x'] + ov_['w'] * 0.5, ov_['y'] + ov_['h'] * 0.5
    pg.touchscreen.tap(cx_, cy_); pg.wait_for_timeout(100); pg.touchscreen.tap(cx_, cy_); pg.wait_for_timeout(400)
    assert active(pg) == 'inlineEdit'
    sel = pg.evaluate("(() => { const e = document.getElementById('inlineEdit'); return [e.selectionStart, e.selectionEnd, e.value.length]; })()")
    assert sel == [0, 5, 5], sel
    # yazarken kutuya çift dokunmak da tümünü seçer
    pg.evaluate("(() => { const e = document.getElementById('inlineEdit'); e.setSelectionRange(2, 2); })()")
    eb = pg.locator('#inlineEdit').bounding_box()
    pg.touchscreen.tap(eb['x'] + eb['width'] / 2, eb['y'] + eb['height'] / 2); pg.wait_for_timeout(100)
    pg.touchscreen.tap(eb['x'] + eb['width'] / 2, eb['y'] + eb['height'] / 2); pg.wait_for_timeout(300)
    sel = pg.evaluate("(() => { const e = document.getElementById('inlineEdit'); return [e.selectionStart, e.selectionEnd]; })()")
    assert sel == [0, 5], sel
    # dokunulan yere imleç gider (seçim çerçevesi dokunuşu kapmaz)
    pg.wait_for_timeout(500); pg.keyboard.press('End'); pg.wait_for_timeout(100)
    eb = pg.locator('#inlineEdit').bounding_box()
    assert pg.evaluate(f"document.elementFromPoint({eb['x'] + eb['width'] / 2}, {eb['y'] + eb['height'] / 2}).id") == 'inlineEdit'
    tb = pg.locator('#outlines i').first.bounding_box()  # yazının kendi kutusu (alan daha geniş olabilir)
    pg.touchscreen.tap(tb['x'] + tb['width'] * 0.35, eb['y'] + eb['height'] / 2); pg.wait_for_timeout(300)
    caret = pg.evaluate("(() => { const e = document.getElementById('inlineEdit'); return [e.selectionStart, e.selectionEnd]; })()")
    assert caret[0] == caret[1] and 0 < caret[0] < 5, caret
    pg.wait_for_timeout(500)
    # basılı tutma: kelime seçilir
    pg.keyboard.press('End'); pg.keyboard.type(' kavanozu'); pg.wait_for_timeout(200)
    eb = pg.locator('#inlineEdit').bounding_box(); tb = pg.locator('#outlines i').first.bounding_box()
    cdp = ctx.new_cdp_session(pg)
    px, py = tb['x'] + tb['width'] * 0.8, eb['y'] + eb['height'] / 2
    cdp.send('Input.dispatchTouchEvent', {'type': 'touchStart', 'touchPoints': [{'x': px, 'y': py, 'id': 1}]})
    pg.wait_for_timeout(750)
    cdp.send('Input.dispatchTouchEvent', {'type': 'touchEnd', 'touchPoints': []}); pg.wait_for_timeout(300)
    word = pg.evaluate("(() => { const e = document.getElementById('inlineEdit'); return e.value.slice(e.selectionStart, e.selectionEnd); })()")
    assert word == 'kavanozu', word
    cdp.send('Input.dispatchTouchEvent', {'type': 'touchStart', 'touchPoints': [{'x': tb['x'] + tb['width'] * 0.12, 'y': py, 'id': 1}]})
    pg.wait_for_timeout(750)
    cdp.send('Input.dispatchTouchEvent', {'type': 'touchEnd', 'touchPoints': []}); pg.wait_for_timeout(300)
    word = pg.evaluate("(() => { const e = document.getElementById('inlineEdit'); return e.value.slice(e.selectionStart, e.selectionEnd); })()")
    assert word == 'Reçel', word
    pg.keyboard.type('Bal'); pg.wait_for_timeout(200)
    assert els(pg)[0]['text'] == 'Bal kavanozu', els(pg)[0]['text']
    pg.keyboard.press('Control+a'); pg.keyboard.type('Reçel'); pg.wait_for_timeout(200)
    pg.locator('#btnEditDone').tap(); pg.wait_for_timeout(250)
    assert els(pg)[0]['text'] == 'Reçel'
    # ---- sonraki ögeler ilkinin altına eklenir; ilk öge yerinden oynamaz ----
    y_before = els(pg)[0]['y']
    pg.locator('#btnAdd').tap(); pg.wait_for_timeout(200); pg.locator('[data-add=qr]').tap(); r = els(pg)
    assert r[0]['y'] == y_before, 'ilk öge yerinde kalmalı'
    pg.locator('#btnMulti').tap(); tap_label(pg, 0.5, (r[0]['y'] + 2) / 30); pg.wait_for_timeout(200)       # ikisini de seç
    bs = pg.evaluate(BOX); assert len(bs) == 2, bs
    qr = [x for x in bs if abs(x[2] - x[3]) < 0.3][0]; tx = [x for x in bs if x is not qr][0]; print('yazı ve altındaki QR:', tx, qr)
    assert abs(tx[1] + tx[3] / 2 - 15) < 0.2, tx                                  # yazı hâlâ tam ortada
    assert abs(qr[1] - (tx[1] + tx[3]) - 1) < 0.3, (tx, qr)                       # QR 1 mm arayla altında
    assert all(abs(x[0] + x[2] / 2 - 20) < 0.2 for x in bs), bs                   # ikisi de yatayda ortalı
    pg.locator('#btnMulti').tap()
    pg.screenshot(path=T+'n4_stack.png')
    # üçüncü öge ikincinin altına; etiketin dışına tamamen düşmez (en az 3 mm'si içeride)
    pg.locator('#btnAdd').tap(); pg.wait_for_timeout(200); pg.locator('[data-add=text]').tap(); r = els(pg)
    assert r[0]['y'] == y_before and r[2]['type'] == 'text' and r[2]['y'] > r[1]['y'] and r[2]['y'] <= 27, [x['y'] for x in r]
    pg.locator('#btnUndo').tap(); pg.locator('#btnUndo').tap(); r = els(pg); assert len(r) == 1 and r[0]['y'] == y_before
    # çerçeve dizilime katılmaz, ögeleri oynatmaz
    pg.locator('#btnAdd').tap(); pg.wait_for_timeout(200); pg.locator('[data-add=border]').tap(); pg.wait_for_timeout(500); pg.locator('#iconGrid .pick >> nth=0').tap(); r = els(pg)
    assert r[0]['type'] == 'border' and (r[0]['x'], r[0]['y']) == (1, 1) and r[1]['y'] == y_before
    pg.locator('#btnAdd').tap(); pg.wait_for_timeout(200); pg.locator('[data-add=barcode]').tap(); r = els(pg)
    assert (r[0]['x'], r[0]['y'], r[0]['w'], r[0]['h']) == (1, 1, 38, 28) and r[1]['y'] == y_before and r[2]['y'] > r[1]['y']
    m = pg.evaluate("({sw: document.documentElement.scrollWidth, iw: innerWidth})"); assert m['sw'] <= m['iw']
    b.close()
srv.terminate(); print('hatalar:', errors); assert not errors; print('yazı düzenleme ve ortalama testi: geçti')
