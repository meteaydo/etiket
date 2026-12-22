# Tarayıcı testi (Playwright). Çalıştırma: tests/browser/README.md
# PDF olarak kaydetme: pencere, kağıda diziliş bilgisi, önizleme ve indirilen dosya.
import os
ROOT = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..'))  # deponun kökü
HERE = os.path.dirname(os.path.abspath(__file__)) + os.sep  # ekran görüntüleri buraya yazılır
CHROME = os.environ.get('CHROME') or None  # boşsa Playwright'ın kendi Chromium'u kullanılır
import subprocess, sys, time, json
from playwright.sync_api import sync_playwright
from pypdf import PdfReader
srv = subprocess.Popen([sys.executable, '-m', 'http.server', '8823', '--bind', '127.0.0.1', '-d', ROOT], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL); time.sleep(1); errors = []
T = HERE

def open_edit(pg):
    if not pg.locator('#btnDesignSave').is_visible():
        pg.locator('[data-tab=edit]').click(); pg.wait_for_timeout(250)

def open_pdf(pg):
    # Yazdır'ın yanındaki ok → menü → PDF olarak kaydet
    pg.locator('#btnPrint').click(); pg.wait_for_timeout(200)
    assert pg.locator('#printMenu').is_visible()
    assert pg.locator('#btnPrint').get_attribute('aria-expanded') == 'true'
    pg.locator('#menuPdf').click(); pg.wait_for_timeout(300)
    assert not pg.locator('#printMenu').is_visible()

def download(pg):
    with pg.expect_download() as d:
        pg.locator('#pdfSave').click()
    dl = d.value
    path = f'/tmp/etiket_pdf_{int(time.time() * 1000)}.pdf'
    dl.save_as(path)
    return dl.suggested_filename, PdfReader(path)

try:
  with sync_playwright() as p:
    b = p.chromium.launch(executable_path=CHROME, headless=True, args=['--no-sandbox'])
    ctx = b.new_context(viewport={'width': 384, 'height': 800}, device_scale_factor=2, has_touch=True, service_workers='block', accept_downloads=True)
    pg = ctx.new_page(); pg.on('pageerror', lambda e: errors.append(str(e))); pg.on('console', lambda m: errors.append(m.text) if m.type == 'error' else None)
    pg.goto('http://127.0.0.1:8823/index.html'); pg.wait_for_timeout(600)
    if pg.locator('#noticeClose').is_visible(): pg.locator('#noticeClose').click(); pg.wait_for_timeout(300)

    # 50×30 bir şablon uygula
    pg.locator('#btnAdd').click(); pg.wait_for_timeout(200); pg.locator('[data-add=template]').click()
    pg.wait_for_function("document.querySelectorAll('#tplGrid button[data-ready]').length >= 3", timeout=15000)
    pg.evaluate("""() => {
      const b = [...document.querySelectorAll('#tplGrid button[data-ready]')].find((x) => /50\\s*×\\s*30/.test(x.textContent));
      (b || document.querySelector('#tplGrid button[data-ready]')).click();
    }""")
    pg.wait_for_timeout(400)
    if pg.locator('#tplDialog').is_visible(): pg.keyboard.press('Escape'); pg.wait_for_timeout(200)
    open_edit(pg)
    size = pg.evaluate("() => { const d = JSON.parse(localStorage.getItem('etiket-yazici.v1')).doc; return [d.width, d.height, d.elements.length]; }")
    assert size[2] > 0, size
    W, H = size[0], size[1]

    # PDF artık düzenleme panelinde değil; Yazdır düğmesinin yanında ayrı ok yok
    assert pg.locator('#btnPdf').count() == 0 and pg.locator('#btnPrintMore').count() == 0
    assert pg.locator('#btnPrint').get_attribute('aria-haspopup') == 'menu'
    # menü dışına dokununca kapanır; menü Yazdır düğmesinin üstünde açılır
    pg.locator('#btnPrint').click(); pg.wait_for_timeout(200)
    mb = pg.locator('#printMenu').bounding_box(); tb = pg.locator('#btnPrint').bounding_box()
    assert mb['y'] + mb['height'] <= tb['y'] + 1, (mb, tb)
    assert mb['x'] >= 0 and mb['x'] + mb['width'] <= 384, mb
    pg.screenshot(path=T + 'pdf_menu.png')
    pg.mouse.click(150, 300); pg.wait_for_timeout(200)
    assert not pg.locator('#printMenu').is_visible()
    open_pdf(pg)
    # kaydet düğmesi pencerenin altında sabit ve ekranın içinde
    sb = pg.locator('#pdfSave').bounding_box()
    assert sb['y'] + sb['height'] <= 800, sb
    pv = pg.locator('#pdfPreview').bounding_box(); pp_ = pg.locator('#pdfPaper').bounding_box()
    assert pv['y'] + pv['height'] < pp_['y'], (pv, pp_)  # önizleme üstte
    # sıkışık: kontrollerin hiçbiri 48 px'ten yüksek değil, hepsi dokunulabilir (≥ 40 px)
    hs = pg.evaluate("[...document.querySelectorAll('#pdfDialog .pdf-body button, #pdfDialog .pdf-body input[type=number]')].filter(e => e.offsetParent).map(e => Math.round(e.getBoundingClientRect().height))")
    assert hs and max(hs) <= 46 and min(hs) >= 40, hs
    # tüm pencere kaydırmadan sığıyor
    assert pg.evaluate("(() => { const b = document.querySelector('#pdfDialog .pdf-body'); return b.scrollHeight <= b.clientHeight + 1; })()")
    assert pg.locator('#pdfDialog').is_visible()
    # varsayılan: A4, otomatik yön, sayfayı doldur
    assert pg.locator('#pdfPaper [data-paper=a4]').get_attribute('aria-pressed') == 'true'
    info = pg.locator('#pdfInfo').inner_text()
    assert info.startswith('A4 '), info
    assert pg.locator('#pdfCountRow').is_hidden()
    pg.locator('#pdfDialog').screenshot(path=T + 'pdf0_dialog.png')

    # sayfayı doldur → tek sayfa, hücre sayısı kadar resim
    name, r = download(pg)
    assert name.endswith(f'-{W}x{H}-A4.pdf'), name
    assert len(r.pages) == 1
    box = r.pages[0].mediabox
    assert {round(float(box.width)), round(float(box.height))} == {595, 842}, box
    content = r.pages[0].get_contents().get_data().decode('latin1')
    per_page = content.count(' Do')
    assert per_page >= 6, per_page
    assert ' re' in content  # kesim çizgisi

    # dikey + belirli sayıda: perPage+3 → 2 sayfa, ikincisinde 3 etiket
    pg.locator('#pdfOrient [data-orient=portrait]').click()
    pg.locator('#pdfMode [data-mode=count]').click()
    assert pg.locator('#pdfCountRow').is_visible()
    pp = pg.evaluate("() => +document.getElementById('pdfInfo').textContent.match(/sayfada (\\d+) etiket/)[1]")
    # A4 dikey önizleme gerçek oranında (210 × 297), kareye dönmüyor
    bb = pg.locator('#pdfPreview').bounding_box()
    assert abs(bb['width'] / bb['height'] - 210 / 297) < 0.02, bb
    # iki parmakla yakınlaşır
    cdp = ctx.new_cdp_session(pg)
    box = pg.locator('#pdfPreviewBox').bounding_box()
    cx, cy = box['x'] + box['width'] / 2, box['y'] + box['height'] / 2
    pts = lambda d: [{'x': cx - d, 'y': cy, 'id': 1}, {'x': cx + d, 'y': cy, 'id': 2}]
    cdp.send('Input.dispatchTouchEvent', {'type': 'touchStart', 'touchPoints': pts(20)})
    for i in range(1, 11):
        cdp.send('Input.dispatchTouchEvent', {'type': 'touchMove', 'touchPoints': pts(20 + 40 * i / 10)})
        pg.wait_for_timeout(16)
    cdp.send('Input.dispatchTouchEvent', {'type': 'touchEnd', 'touchPoints': []})
    pg.wait_for_timeout(400)
    zb = pg.locator('#pdfPreview').bounding_box()
    assert zb['width'] > bb['width'] * 2.5, (bb, zb)  # parmaklar 3 kat açıldı
    assert abs(zb['width'] / zb['height'] - 210 / 297) < 0.02, zb
    assert pg.evaluate("visualViewport.scale") == 1  # sayfanın kendisi yakınlaşmadı
    assert pg.locator('#pdfZoomReset').is_visible()
    # keskin yeniden çizim: tuval noktası ölçekle arttı
    assert pg.evaluate("document.getElementById('pdfPreview').width") > bb['width'] * 2 * 2
    pg.locator('#pdfPreviewBox').screenshot(path=T + 'pdf3_zoom.png')
    # tek parmakla kaydırılır
    cdp.send('Input.dispatchTouchEvent', {'type': 'touchStart', 'touchPoints': [{'x': cx, 'y': cy, 'id': 1}]})
    for i in range(1, 6):
        cdp.send('Input.dispatchTouchEvent', {'type': 'touchMove', 'touchPoints': [{'x': cx + 12 * i, 'y': cy + 8 * i, 'id': 1}]})
        pg.wait_for_timeout(16)
    cdp.send('Input.dispatchTouchEvent', {'type': 'touchEnd', 'touchPoints': []})
    pg.wait_for_timeout(200)
    pb = pg.locator('#pdfPreview').bounding_box()
    bw = pg.locator('#pdfPreviewBox').bounding_box()['width'] - 20
    assert pb['y'] > zb['y'] + 20, (zb, pb)
    if zb['width'] > bw + 30: assert pb['x'] > zb['x'] + 30, (zb, pb)  # kağıt kutudan genişse yana da kayar
    pg.locator('#pdfZoomReset').click(); pg.wait_for_timeout(300)
    rb = pg.locator('#pdfPreview').bounding_box()
    assert abs(rb['width'] - bb['width']) < 1 and pg.locator('#pdfZoomReset').is_hidden(), (bb, rb)
    pg.locator('#pdfCount').fill(str(pp + 3)); pg.wait_for_timeout(150)
    assert '2 sayfa' in pg.locator('#pdfInfo').inner_text(), pg.locator('#pdfInfo').inner_text()
    pg.locator('#pdfCut').uncheck()
    name, r = download(pg)
    assert len(r.pages) == 2
    box = r.pages[0].mediabox
    assert round(float(box.width)) == 595 and round(float(box.height)) == 842, box
    c2 = r.pages[1].get_contents().get_data().decode('latin1')
    assert c2.count(' Do') == 3, c2
    assert ' re' not in c2

    # A5 yatay
    pg.locator('#pdfPaper [data-paper=a5]').click()
    pg.locator('#pdfOrient [data-orient=landscape]').click()
    assert pg.locator('#pdfInfo').inner_text().startswith('A5 yatay'), pg.locator('#pdfInfo').inner_text()
    name, r = download(pg)
    box = r.pages[0].mediabox
    assert round(float(box.width)) == 595 and round(float(box.height)) == 420, box
    assert name.endswith('-A5.pdf'), name

    # her kenar ve ara ayrı; sol üst yerleşim: ilk etiket tam kenar boşluğunda (PDF'te ölçülür)
    pg.locator('#pdfPaper [data-paper=a4]').click(); pg.locator('#pdfOrient [data-orient=portrait]').click()
    pg.locator('#pdfMode [data-mode=fill]').click()
    for sel_, v in (('#pdfMt', '15'), ('#pdfMb', '20'), ('#pdfMl', '10'), ('#pdfMr', '5'), ('#pdfGx', '4'), ('#pdfGy', '1')):
        pg.locator(sel_).fill(v); pg.wait_for_timeout(60)
    pg.locator('#pdfAlign [data-align=start]').click(); pg.wait_for_timeout(200)
    info = pg.locator('#pdfInfo').inner_text()
    W_, H_ = pg.evaluate("(() => { const d = JSON.parse(localStorage.getItem('etiket-yazici.v1')).doc; return [d.width, d.height]; })()")
    want = f'{int((210 - 15 + 4) // (W_ + 4))} sütun × {int((297 - 35 + 1) // (H_ + 1))} satır'
    assert want in info, (want, info)
    pg.locator('#pdfDialog').screenshot(path=T + 'pdf4_margins.png')
    name, r = download(pg)
    c = r.pages[0].get_contents().get_data().decode('latin1')
    import re as _re
    first = _re.search(r'q [\d.]+ 0 0 [\d.]+ ([\d.]+) ([\d.]+) cm /Im0 Do Q', c)
    x_pt, y_pt = float(first.group(1)), float(first.group(2))
    PT = 72 / 25.4
    assert abs(x_pt / PT - 10) < 0.05 and abs((297 - y_pt / PT - H_) - 15) < 0.05, (x_pt / PT, 297 - y_pt / PT - H_)
    st = pg.evaluate("JSON.parse(localStorage.getItem('etiket-yazici.v1')).settings.pdf")
    assert st['margins'] == {'top': 15, 'right': 5, 'bottom': 20, 'left': 10} and st['gapX'] == 4 and st['gapY'] == 1 and st['align'] == 'start', st
    pg.locator('#pdfAlign [data-align=center]').click()
    for sel_, v in (('#pdfMt', '8'), ('#pdfMb', '8'), ('#pdfMl', '8'), ('#pdfMr', '8'), ('#pdfGx', '2'), ('#pdfGy', '2')):
        pg.locator(sel_).fill(v); pg.wait_for_timeout(60)

    # sığmayan: çok büyük kenar boşluğu
    pg.locator('#pdfPaper [data-paper=a6]').click()
    for sel_ in ('#pdfMt', '#pdfMb', '#pdfMl', '#pdfMr'): pg.locator(sel_).fill('40')
    pg.wait_for_timeout(150)
    assert 'sığmıyor' in pg.locator('#pdfInfo').inner_text()
    assert pg.locator('#pdfSave').is_disabled()
    for sel_ in ('#pdfMt', '#pdfMb', '#pdfMl', '#pdfMr'): pg.locator(sel_).fill('8')
    pg.wait_for_timeout(150)
    assert pg.locator('#pdfSave').is_enabled()

    # tek etiket: 2 sayfa, sayfa etiket boyunda
    pg.locator('#pdfPaper [data-paper=label]').click()
    assert pg.locator('#pdfOrientRow').is_hidden() and pg.locator('#pdfSpaceRow').is_hidden()
    pg.locator('#pdfCount').fill('2'); pg.wait_for_timeout(150)
    pg.locator('#pdfDialog').screenshot(path=T + 'pdf1_single.png')
    name, r = download(pg)
    assert name == f'etiket-{W}x{H}.pdf', name
    assert len(r.pages) == 2
    box = r.pages[0].mediabox
    assert abs(float(box.width) - W * 72 / 25.4) < 0.5 and abs(float(box.height) - H * 72 / 25.4) < 0.5, box
    img = r.pages[0].images[0]
    assert img.image.size[0] == W * 12, img.image.size  # ≈300 dpi

    # ayarlar kalıcı
    st = pg.evaluate("() => JSON.parse(localStorage.getItem('etiket-yazici.v1')).settings.pdf")
    assert st['paper'] == 'label' and st['count'] == 2 and st['cut'] is False, st
    pg.locator('#pdfClose').click(); pg.wait_for_timeout(200)
    assert not pg.locator('#pdfDialog').is_visible()

    pg.reload(); pg.wait_for_timeout(600)
    if pg.locator('#noticeClose').is_visible(): pg.locator('#noticeClose').click(); pg.wait_for_timeout(300)
    open_pdf(pg)
    assert pg.locator('#pdfPaper [data-paper=label]').get_attribute('aria-pressed') == 'true'
    pg.locator('#pdfPaper [data-paper=a4]').click(); pg.locator('#pdfMode [data-mode=fill]').click(); pg.locator('#pdfCut').check()
    pg.locator('#pdfDialog').screenshot(path=T + 'pdf2_a4.png')
    b.close()
finally:
    srv.terminate()

errors = [e for e in errors if 'Bluetooth' not in e and 'favicon' not in e]
assert not errors, errors
print('PDF testi: hepsi geçti')
