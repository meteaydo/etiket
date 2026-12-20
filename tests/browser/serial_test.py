# Tarayıcı testi (Playwright). Çalıştırma: tests/browser/README.md
# Sıra numarası: Ekle menüsünden eklenir, yazdırınca her etiket sıradaki numarayla ayrı basılır,
# sonraki baskı kaldığı yerden başlar; kesim çizgili "her parçaya aynı tasarım"da her parça
# kendi numarasını alır; PDF'te her etiket kendi numarasıyla çıkar.
import os
ROOT = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..'))  # deponun kökü
HERE = os.path.dirname(os.path.abspath(__file__)) + os.sep  # ekran görüntüleri buraya yazılır
CHROME = os.environ.get('CHROME') or None  # boşsa Playwright'ın kendi Chromium'u kullanılır
import subprocess, sys, time, re
from playwright.sync_api import sync_playwright
from pypdf import PdfReader
srv = subprocess.Popen([sys.executable, '-m', 'http.server', '8829', '--bind', '127.0.0.1', '-d', ROOT], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL); time.sleep(1); errors = []
MOCK = open(HERE + 'mock_bt.js').read()
T = HERE
DOC = "JSON.parse(localStorage.getItem('etiket-yazici.v1')).doc"

def jobs(pg):
    """Gönderilen M108 işlerinin raster gövdeleri (her etiket ayrı iş)."""
    flat = [x for w in pg.evaluate('window.__writes') for x in w]
    out = []
    i = 0
    while True:
        try:
            i = next(k for k in range(i, len(flat) - 4) if flat[k:k + 4] == [0x1d, 0x76, 0x30, 0])
        except StopIteration:
            break
        bpl = flat[i + 4] | (flat[i + 5] << 8)
        rows = flat[i + 6] | (flat[i + 7] << 8)
        out.append((bpl, rows, bytes(flat[i + 8:i + 8 + bpl * rows])))
        i += 8 + bpl * rows
    return out

def print_now(pg):
    pg.evaluate('window.__writes.length = 0')
    pg.locator('#btnPrint').tap(); pg.wait_for_timeout(200)
    sub = pg.inner_text('#menuPrintSub') if pg.locator('#menuPrintSub').is_visible() else ''
    pg.locator('#menuPrint').tap()
    pg.wait_for_function("document.getElementById('status').dataset.kind === 'ok' && /gönderildi/.test(document.getElementById('status').textContent)", timeout=30000)
    pg.wait_for_timeout(300)
    return sub

try:
  with sync_playwright() as p:
    b = p.chromium.launch(executable_path=CHROME, headless=True, args=['--no-sandbox'])
    ctx = b.new_context(viewport={'width': 384, 'height': 800}, device_scale_factor=2, has_touch=True, is_mobile=True, service_workers='block', accept_downloads=True)
    pg = ctx.new_page(); pg.on('pageerror', lambda e: errors.append(str(e))); pg.on('console', lambda m: errors.append(m.text) if m.type == 'error' else None)
    pg.add_init_script(MOCK); pg.goto('http://127.0.0.1:8829/index.html'); pg.wait_for_timeout(700)

    # boş etiketle başla: kapat düğmesi
    pg.locator('#btnCloseLabel').tap(); pg.wait_for_timeout(300)
    if pg.locator('#closeDialog').is_visible(): pg.locator('#closeDiscard').tap(); pg.wait_for_timeout(300)
    assert pg.evaluate(DOC)['elements'] == []
    # ---- Ekle › Sıra numarası ---- (boş etikette Ekle menüsü kendiliğinden açık olabilir)
    if not pg.evaluate("document.getElementById('addDialog').open"): pg.locator('#btnAdd').tap()
    pg.wait_for_timeout(200)
    pg.locator('[data-add=serial]').tap(); pg.wait_for_timeout(400)
    assert pg.locator('#serialDialog').is_visible()
    pg.locator('#serialStart').fill('1'); pg.locator('#serialCount').fill('6')
    pg.locator('#serialDigits [data-d="3"]').tap(); pg.wait_for_timeout(200)
    info = pg.inner_text('#serialInfo')
    assert '001, 002 … 006: 6 numara, 6 etiket basılır.' in info, info
    pg.locator('#serialDialog').screenshot(path=T + 'serial0_dialog.png')
    pg.locator('#serialDone').tap(); pg.wait_for_timeout(500)
    d = pg.evaluate(DOC)
    assert any(el.get('text') == '{no}' for el in d['elements']), d['elements']
    assert d['serial'] == {'start': 1, 'step': 1, 'digits': 3, 'count': 6}, d['serial']
    assert '001–006' in pg.inner_text('#status')
    pg.screenshot(path=T + 'serial1_stage.png')
    # basamak 1 → 001 olunca yazı ortasında kaldı (etiketin ortası)
    sb = pg.locator('#sel').bounding_box(); ob = pg.locator('#overlay').bounding_box()
    assert abs((sb['x'] + sb['width'] / 2) - (ob['x'] + ob['width'] / 2)) < 2, (sb, ob)
    assert pg.get_by_text('Sıra numarası: 001–006').count() >= 1
    # düzenleme panelinde kısayol
    pg.locator('[data-tab=edit]').tap() if not pg.locator('#props .calib-open').count() else None
    pg.wait_for_timeout(200)
    assert pg.get_by_text('Sıra numarası: 001–006').count() >= 1

    # ---- yazdır: 6 ayrı etiket, hepsi farklı ----
    sub = print_now(pg)
    assert sub == 'No 001–006, 6 etiket', sub
    js = jobs(pg)
    assert len(js) == 6, len(js)
    assert len({body for _, _, body in js}) == 6, 'her etiketin numarası farklı olmalı'
    assert 'No 001–006' in pg.inner_text('#status') and 'Sonraki baskı 007' in pg.inner_text('#status'), pg.inner_text('#status')
    d = pg.evaluate(DOC)
    assert d['serial']['start'] == 7, d['serial']
    # kaldığı yerden: 007–012; ilk iş öncekilerden farklı
    pg.locator('#btnPrint').tap(); pg.wait_for_timeout(200)
    assert pg.inner_text('#menuPrintSub') == 'No 007–012, 6 etiket'
    pg.keyboard.press('Escape'); pg.wait_for_timeout(200)
    assert not pg.locator('#btnStopPrint').is_visible()

    # ---- kesim çizgili, her parçaya aynı tasarım: 2 × 2, 6 numara → 2 etiket ----
    pg.locator('#btnAdd').tap(); pg.wait_for_timeout(200); pg.locator('[data-add=cuts]').tap(); pg.wait_for_timeout(300)
    pg.locator('#cutsRepeat').check(); pg.wait_for_timeout(200)
    pg.locator('#cutsDone').tap(); pg.wait_for_timeout(400)
    pg.locator('#btnAdd').tap(); pg.wait_for_timeout(200); pg.locator('[data-add=serial]').tap(); pg.wait_for_timeout(300)
    assert pg.evaluate(DOC)['elements'].__len__() == 1  # ikinci numara alanı eklenmedi
    info = pg.inner_text('#serialInfo')
    assert 'her etikette 4 numara, 2 etiket basılır (sonuncuda 2 parça boş kalır).' in info, info
    pg.locator('#serialStart').fill('1'); pg.wait_for_timeout(150)
    pg.locator('#serialDone').tap(); pg.wait_for_timeout(400)
    pg.screenshot(path=T + 'serial3_cells.png')
    sub = print_now(pg)
    assert sub == 'No 001–006, 2 etiket', sub
    js = jobs(pg)
    assert len(js) == 2, len(js)
    bpl, rows, body = js[1]
    # ikinci etiket: üst sıradaki iki parça dolu, alt sıradaki iki parça (kesim çizgisi dışında) boş
    bit = lambda x, r: (body[r * bpl + x // 8] >> (7 - x % 8)) & 1
    hr = max((119, 120), key=lambda r: sum(bit(x, r) for x in range(bpl * 8)))
    left = min(x for x in range(bpl * 8) if bit(x, hr)) - 3
    top = sum(bit(left + x, r) for r in range(10, 110) for x in range(10, 150))
    bottom = sum(bit(left + x, r) for r in range(130, 230) for x in range(10, 150)) + sum(bit(left + x, r) for r in range(130, 230) for x in range(170, 310))
    assert top > 50 and bottom == 0, (top, bottom)
    # ilk etiket: 004 de 001 gibi tek satır (numara kelimenin ortasından bölünmez)
    bpl0, rows0, body0 = js[0]
    bit0 = lambda x, r: (body0[r * bpl0 + x // 8] >> (7 - x % 8)) & 1
    def ink_rows(x0, x1, y0, y1):
        rs = [r for r in range(y0, y1) if any(bit0(left + x, r) for x in range(x0, x1))]
        return (max(rs) - min(rs)) if rs else 0
    h1 = ink_rows(6, 154, 4, 116); h4 = ink_rows(166, 314, 124, 236)
    assert h1 > 20 and abs(h4 - h1) <= 3, (h1, h4)
    assert pg.evaluate(DOC)['serial']['start'] == 7

    # ---- PDF: her etiket kendi numarasıyla ----
    pg.locator('#btnPrint').tap(); pg.wait_for_timeout(200); pg.locator('#menuPdf').tap(); pg.wait_for_timeout(400)
    pg.locator('#pdfPaper [data-paper=a4]').click(); pg.wait_for_timeout(200)
    assert pg.locator('#pdfModeRow').is_hidden() and pg.locator('#pdfCountRow').is_hidden()
    assert pg.inner_text('#pdfInfo').startswith('No 007–012 (6 etiket).'), pg.inner_text('#pdfInfo')
    pg.locator('#pdfDialog').screenshot(path=T + 'serial2_pdf.png')
    with pg.expect_download() as dl:
        pg.locator('#pdfSave').click()
    path = '/tmp/etiket_serial.pdf'; dl.value.save_as(path)
    r = PdfReader(path)
    raw = open(path, 'rb').read().decode('latin1')
    assert raw.count('/Subtype /Image') == 6, raw.count('/Subtype /Image')
    content = r.pages[0].get_contents().get_data().decode('latin1')
    assert content.count(' Do') == 6 and '/Im5 Do' in content, content[:200]
    b.close()
finally:
    srv.terminate()

errors = [e for e in errors if 'favicon' not in e]
assert not errors, errors
print('Sıra numarası testi: hepsi geçti')
