# Tarayıcı testi (Playwright). Çalıştırma: tests/browser/README.md
import os
ROOT = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..'))  # deponun kökü
HERE = os.path.dirname(os.path.abspath(__file__)) + os.sep  # ekran görüntüleri buraya yazılır
CHROME = os.environ.get('CHROME') or None  # boşsa Playwright'ın kendi Chromium'u kullanılır
import subprocess, sys, time
from playwright.sync_api import sync_playwright
srv = subprocess.Popen([sys.executable, '-m', 'http.server', '8805', '--bind', '127.0.0.1', '-d', ROOT], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL); time.sleep(1); errors = []
MOCK = open(HERE + 'mock_bt.js').read().replace("name: 'M108_TEST'", "name: 'Q199E41B0530027'").replace("requestDevice: async () => device", "requestDevice: async (o) => { (window.__req ||= []).push(JSON.parse(JSON.stringify(o))); return device; }")
T = HERE; S = "JSON.parse(localStorage.getItem('etiket-yazici.v1')).settings"
def job(pg):
    flat = [x for w in pg.evaluate('window.__writes') for x in w]; pg.evaluate('window.__writes = []'); return flat
open_settings = lambda pg: pg.get_attribute('#tabs [data-tab=settings]', 'aria-selected') == 'true' or pg.locator('#tabs [data-tab=settings]').tap()   # açıksa dokunma: ikinci dokunuş paneli kapatır
with sync_playwright() as p:
    b = p.chromium.launch(executable_path=CHROME, headless=True, args=['--no-sandbox'])
    ctx = b.new_context(viewport={'width': 384, 'height': 780}, device_scale_factor=2, has_touch=True, is_mobile=True, service_workers='block')
    pg = ctx.new_page(); pg.on('pageerror', lambda e: errors.append(str(e))); pg.on('console', lambda m: errors.append(m.text) if m.type == 'error' else None)
    pg.add_init_script(MOCK); pg.goto('http://127.0.0.1:8805/index.html'); pg.wait_for_timeout(600)
    open_settings(pg); pg.wait_for_timeout(300)
    # ---- yazıcı adı ----
    assert 'seri numarasıyla' in pg.inner_text('#printerInfo') and pg.locator('#savedPrinter').is_hidden()
    pg.screenshot(path=T+'p0_first.png')
    pg.locator('#btnConnect2').tap(); pg.wait_for_function("document.getElementById('status').dataset.kind === 'ok'", timeout=10000)
    req = pg.evaluate('window.__req'); assert req[0].get('acceptAllDevices') is True and 'filters' not in req[0], req
    assert pg.inner_text('#connText') == 'Yazıcı bağlı' and pg.inner_text('#status') == 'Yazıcı bağlandı'
    assert 'Q199E41B0530027' in pg.inner_text('#printerInfo') and pg.locator('#savedPrinter').is_visible()
    assert pg.evaluate(S)['printerName'] == 'Q199E41B0530027'
    pg.fill('#printerNick', 'Mutfak yazıcısı'); pg.wait_for_timeout(200)
    assert pg.inner_text('#connText') == 'Mutfak yazıcısı bağlı' and pg.inner_text('#connText2') == 'Mutfak yazıcısı bağlı'
    pg.screenshot(path=T+'p1_named.png')
    # yeniden açınca: ad hatırlanır, listede yalnızca kayıtlı yazıcı istenir
    pg.reload(); pg.wait_for_timeout(600); open_settings(pg); pg.wait_for_timeout(200)
    assert pg.input_value('#printerNick') == 'Mutfak yazıcısı' and pg.locator('#savedPrinter').is_visible()
    pg.locator('#btnConnect').tap(); pg.wait_for_function("document.getElementById('status').dataset.kind === 'ok'", timeout=10000)
    req = pg.evaluate('window.__req'); assert req[-1].get('filters') == [{'name': 'Q199E41B0530027'}] and 'acceptAllDevices' not in req[-1], req
    assert pg.inner_text('#status') == 'Mutfak yazıcısı bağlandı'
    pg.locator('#btnConnect2').tap(); pg.wait_for_timeout(300)                       # bağlantıyı kes
    pg.locator('#btnOtherPrinter').tap(); pg.wait_for_function("document.getElementById('status').dataset.kind === 'ok'", timeout=10000)
    req = pg.evaluate('window.__req'); assert req[-1].get('acceptAllDevices') is True, req[-1]
    assert pg.evaluate(S)['printerNick'] == 'Mutfak yazıcısı'                       # aynı yazıcı: ad korunur

    # ---- kalibrasyon ----
    job(pg)
    st = pg.evaluate(S); assert (st['align'], st['offsetMm']) == ('right', -0.5), st     # M108 varsayılanı
    pg.locator('#btnCalibrate').tap(); pg.wait_for_timeout(300)
    assert pg.evaluate("document.getElementById('calibDialog').open")
    assert pg.get_attribute('#calibAlign [data-align=right]', 'aria-pressed') == 'true'
    assert pg.inner_text('#calibValue') == '0,5 mm sola' and "sol kenarı test cetvelinde 7,5, ortası 27,5" in pg.inner_text('#calibRead')
    small = pg.evaluate("[...document.querySelectorAll('#calibDialog button')].filter(b => b.offsetParent && (b.getBoundingClientRect().height < 40 || b.getBoundingClientRect().width < 40)).map(b => b.id || b.textContent.trim())"); assert not small, small
    pg.screenshot(path=T+'p2_calib.png')
    # test etiketi: kafanın tamamına cetvel, "orta" çizgisi 27,5 mm'de
    pg.locator('#btnCalibPrint').tap(); pg.wait_for_function("document.getElementById('calibStatus').textContent.includes('gönderildi')", timeout=20000)
    flat = job(pg); head = flat[:19]; body = flat[19:-8]
    assert head[11:19] == [0x1d, 0x76, 0x30, 0, 48, 0, 240, 0], head[11:]
    rows = [body[i*48:(i+1)*48] for i in range(240)]
    bit = lambda r, x: (rows[r][x // 8] >> (7 - x % 8)) & 1
    ticks = [x for x in range(384) if bit(12, x) and (x == 0 or not bit(12, x - 1))]
    assert ticks == [mm * 8 for mm in range(48)], ticks[:6]
    mid = [x for x in range(384) if bit(74, x) or bit(78, x)]; assert mid and 218 <= mid[0] <= 221, mid[:4]
    # kaydırma düğmeleri: her dokunuş 0,5 mm
    pg.locator('#calibNudgeRight').tap(); pg.locator('#calibNudgeRight').tap(); pg.wait_for_timeout(150)
    assert pg.evaluate(S)['offsetMm'] == 0.5 and pg.inner_text('#calibValue') == '0,5 mm sağa'
    pg.locator('#calibNudgeLeft').tap(); pg.wait_for_timeout(150); assert pg.inner_text('#calibValue') == '0 mm' and pg.evaluate(S)['offsetMm'] == 0
    # rulo konumu
    pg.locator('#calibAlign [data-align=center]').tap(); pg.wait_for_timeout(150)
    assert pg.evaluate(S)['align'] == 'center' and "sol kenarı test cetvelinde 4," in pg.inner_text('#calibRead')
    # cetvelden okunan değerle tek seferde: sol kenar 7,5 -> ortalıyken +3,5
    pg.locator('#calibDialog details summary').tap(); pg.fill('#calibLeft', '7.5'); pg.locator('#btnCalibApply').tap(); pg.wait_for_timeout(200)
    st = pg.evaluate(S); assert (st['align'], st['offsetMm']) == ('center', 3.5), st
    # sıfırla: iki dokunuş
    pg.locator('#calibReset').tap(); pg.locator('#calibReset').tap(); pg.wait_for_timeout(200)
    st = pg.evaluate(S); assert (st['align'], st['offsetMm']) == ('right', -0.5), st
    pg.locator('#calibClose').tap(); pg.wait_for_timeout(200); assert not pg.evaluate("document.getElementById('calibDialog').open")
    # baskı 7,5 mm (60 nokta) içeriden başlıyor, önizlemeyle birebir
    n = pg.evaluate("(() => { const c = document.getElementById('label'); const d = c.getContext('2d').getImageData(0,0,c.width,c.height).data; let n = 0, minx = 1e9; for (let i = 0; i < d.length; i += 4) if (d[i] === 0) { n++; minx = Math.min(minx, (i / 4) % c.width); } return [n, minx]; })()")
    pg.locator('#btnPrint').tap(); pg.locator('#menuPrint').tap(); pg.wait_for_function("document.getElementById('status').textContent.includes('Etiket yazıcıya')", timeout=20000)
    flat = job(pg); body = flat[19:-8]; rows = [body[i*48:(i+1)*48] for i in range(240)]
    first = min(x for r in range(240) for x in range(384) if (rows[r][x // 8] >> (7 - x % 8)) & 1)
    assert sum(bin(v).count('1') for v in body) == n[0] and first == n[1] + 60, (first, n)
    # dar etiket sağa dayalı kalır: 30 mm etiketin sol kenarı 17,5 mm
    open_settings(pg); pg.locator('#presets [data-size="30x20"]').tap(); pg.wait_for_timeout(300)
    open_settings(pg); pg.locator('#btnCalibrate').tap(); pg.wait_for_timeout(200)
    assert "30 mm'lik etiketin sol kenarı test cetvelinde 17,5" in pg.inner_text('#calibRead'), pg.inner_text('#calibRead')
    pg.locator('#calibClose').tap()
    # eski kayıt (rulo ortada + elle 3,5 mm) yeni varsayılana çevrilir
    pg.evaluate("(() => { const s = JSON.parse(localStorage.getItem('etiket-yazici.v1')); s.settings.align = 'center'; s.settings.offsetMm = 3.5; delete s.settings.calib; localStorage.setItem('etiket-yazici.v1', JSON.stringify(s)); })()")
    pg.reload(); pg.wait_for_timeout(600); open_settings(pg); pg.locator('#btnCalibrate').tap(); pg.wait_for_timeout(200)
    assert pg.get_attribute('#calibAlign [data-align=right]', 'aria-pressed') == 'true' and pg.inner_text('#calibValue') == '0,5 mm sola'
    pg.locator('#calibClose').tap()
    m = pg.evaluate("({sw: document.documentElement.scrollWidth, iw: innerWidth})"); assert m['sw'] <= m['iw']
    b.close()
srv.terminate(); print('hatalar:', errors); assert not errors; print('yazıcı adı ve hizalama testi: geçti')
