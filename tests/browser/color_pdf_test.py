# Tarayıcı testi (Playwright). Çalıştırma: tests/browser/README.md
# Renkli PDF: etikette resim varsa PDF penceresinde Renk seçeneği çıkar; Renkli'de fotoğraf kendi
# renkleriyle (JPEG) gömülür, Siyah-beyaz'da yazıcıdaki gibi gri tonlu kalır.
import os
ROOT = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..'))  # deponun kökü
HERE = os.path.dirname(os.path.abspath(__file__)) + os.sep  # ekran görüntüleri buraya yazılır
CHROME = os.environ.get('CHROME') or None  # boşsa Playwright'ın kendi Chromium'u kullanılır
import subprocess, sys, time, io
from playwright.sync_api import sync_playwright
from pypdf import PdfReader
srv = subprocess.Popen([sys.executable, '-m', 'http.server', '8832', '--bind', '127.0.0.1', '-d', ROOT], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL); time.sleep(1); errors = []
T = HERE
# belirgin renkli bir deneme resmi: kırmızı, yeşil, mavi, sarı çeyrekler
from PIL import Image, ImageDraw
COLOR_IMG = '/tmp/etiket_renkli.png'
_im = Image.new('RGB', (600, 400), 'white'); _d = ImageDraw.Draw(_im)
for (x, y), c in zip([(0, 0), (300, 0), (0, 200), (300, 200)], [(220, 30, 30), (30, 170, 60), (30, 70, 210), (240, 200, 20)]):
    _d.rectangle([x, y, x + 299, y + 199], fill=c)
_im.save(COLOR_IMG)

def saturated(img):
    """Belirgin renkli piksel oranı (PIL resmi)."""
    im = img.convert('RGB'); px = im.load(); w, h = im.size; n = c = 0
    for y in range(0, h, 3):
        for x in range(0, w, 3):
            r, g, b = px[x, y]; n += 1
            if max(r, g, b) - min(r, g, b) > 40: c += 1
    return c / n

def save_pdf(pg, name):
    with pg.expect_download() as dl:
        pg.locator('#pdfSave').click()
    path = f'/tmp/{name}.pdf'; dl.value.save_as(path)
    return path

try:
  with sync_playwright() as p:
    b = p.chromium.launch(executable_path=CHROME, headless=True, args=['--no-sandbox'])
    ctx = b.new_context(viewport={'width': 384, 'height': 800}, device_scale_factor=2, has_touch=True, is_mobile=True, service_workers='block', accept_downloads=True)
    pg = ctx.new_page(); pg.on('pageerror', lambda e: errors.append(str(e))); pg.on('console', lambda m: errors.append(m.text) if m.type == 'error' else None)
    pg.goto('http://127.0.0.1:8832/index.html'); pg.wait_for_timeout(700)
    if pg.locator('#noticeClose').is_visible(): pg.locator('#noticeClose').tap(); pg.wait_for_timeout(200)

    # resim yokken Renk seçeneği görünmez
    pg.locator('#btnPrint').tap(); pg.wait_for_timeout(200); pg.locator('#menuPdf').tap(); pg.wait_for_timeout(400)
    assert pg.locator('#pdfColorRow').is_hidden()
    pg.locator('#pdfClose').click(); pg.wait_for_timeout(200)

    # renkli fotoğraf ekle
    pg.set_input_files('#fileImage', COLOR_IMG); pg.wait_for_timeout(700)
    pg.locator('#cropApply').tap(); pg.wait_for_timeout(800)

    pg.locator('#btnPrint').tap(); pg.wait_for_timeout(200); pg.locator('#menuPdf').tap(); pg.wait_for_timeout(500)
    assert pg.locator('#pdfColorRow').is_visible()
    assert pg.get_attribute('#pdfColor [data-color=mono]', 'aria-pressed') == 'true'  # varsayılan siyah-beyaz
    pg.locator('#pdfPaper [data-paper=label]').click(); pg.wait_for_timeout(200)
    pg.locator('#pdfCount').fill('1'); pg.wait_for_timeout(150)
    # siyah-beyaz: gri tonlu resim
    r = PdfReader(save_pdf(pg, 'etiket_mono'))
    obj = r.pages[0]['/Resources']['/XObject']['/Im0'].get_object()
    assert obj['/ColorSpace'] == '/DeviceGray', obj['/ColorSpace']

    # renkli: önizleme renkli, PDF'te JPEG ve renkli
    pg.locator('#pdfColor [data-color=color]').click(); pg.wait_for_timeout(500)
    assert 'Fotoğraflar renkli basılır.' in pg.inner_text('#pdfInfo'), pg.inner_text('#pdfInfo')
    prev = pg.evaluate("""(() => { const c = document.getElementById('pdfPreview'); const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
      let n = 0, k = 0; for (let i = 0; i < d.length; i += 12) { n++; if (Math.max(d[i], d[i+1], d[i+2]) - Math.min(d[i], d[i+1], d[i+2]) > 40) k++; } return k / n; })()""")
    assert prev > 0.05, prev
    pg.locator('#pdfDialog').screenshot(path=T + 'color_pdf_dialog.png')
    path = save_pdf(pg, 'etiket_color')
    r = PdfReader(path)
    obj = r.pages[0]['/Resources']['/XObject']['/Im0'].get_object()
    assert obj['/ColorSpace'] == '/DeviceRGB' and obj['/Filter'] == '/DCTDecode', (obj['/ColorSpace'], obj['/Filter'])
    img = r.pages[0].images[0].image
    assert saturated(img) > 0.05, saturated(img)
    assert os.path.getsize(path) < 400_000, os.path.getsize(path)
    # seçim hatırlanır
    st = pg.evaluate("JSON.parse(localStorage.getItem('etiket-yazici.v1')).settings.pdf.color")
    assert st is True
    # A4'e dizince de renkli (resim bir kez gömülür)
    pg.locator('#pdfPaper [data-paper=a4]').click(); pg.wait_for_timeout(300)
    raw = open(save_pdf(pg, 'etiket_color_a4'), 'rb').read().decode('latin1')
    assert raw.count('/DCTDecode') == 1, raw.count('/DCTDecode')
    b.close()
finally:
    srv.terminate()
errors = [e for e in errors if 'favicon' not in e and 'Bluetooth' not in e]
assert not errors, errors
print('Renkli PDF testi: hepsi geçti')
