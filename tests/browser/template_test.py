# Tarayıcı testi (Playwright). Çalıştırma: tests/browser/README.md
import os
ROOT = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..'))  # deponun kökü
HERE = os.path.dirname(os.path.abspath(__file__)) + os.sep  # ekran görüntüleri buraya yazılır
CHROME = os.environ.get('CHROME') or None  # boşsa Playwright'ın kendi Chromium'u kullanılır
import subprocess, sys, time, base64
from playwright.sync_api import sync_playwright
srv = subprocess.Popen([sys.executable, '-m', 'http.server', '8821', '--bind', '127.0.0.1', '-d', ROOT], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL); time.sleep(1); errors = []
MOCK = open(HERE + 'mock_bt.js').read(); T = HERE
ELS = "(JSON.parse(localStorage.getItem('etiket-yazici.v1')) || {doc: {elements: [{}, {}]}}).doc.elements"
def els(pg): pg.wait_for_timeout(450); return pg.evaluate(ELS)
SIZES = [[40, 30], [50, 30], [30, 20], [40, 20], [50, 50], [50, 80]]
# Her şablonu her hazır boyutta yerleştirir: ögeler etiketin içinde mi, yazılar okunur boyda mı, satırlar üst üste biniyor mu?
CHECK = """async (sizes) => {
  const { TEMPLATES, buildTemplate } = await import('./js/templates.js');
  const { renderLabel } = await import('./js/render.js');
  const icons = await (await fetch('icons/lib/sablon.json')).json();
  const problems = []; const sheets = {};
  for (const [W, H] of sizes) {
    const cols = 12, pad = 12, cw = W * 8 + pad, ch = H * 8 + pad + 22;
    const sheet = document.createElement('canvas'); sheet.width = cols * cw + pad; sheet.height = Math.ceil(TEMPLATES.length / cols) * ch + pad;
    const sx = sheet.getContext('2d'); sx.fillStyle = '#cfd8dc'; sx.fillRect(0, 0, sheet.width, sheet.height); sx.font = '15px sans-serif';
    let i = 0;
    for (const t of TEMPLATES) {
      const elements = await buildTemplate(t, W, H, icons, new Date(2026, 11, 20));
      const c = document.createElement('canvas'); const r = renderLabel(c, { width: W, height: H, elements }, null);
      const tag = `${t.id} ${W}x${H}`;
      const expected = (t.border ? 1 : 0) + (t.side ? 1 : 0) + t.rows.reduce((a, r) => a + (r.t === 'pair' ? 2 : r.t === 'icons' ? r.keys.length : 1), 0);
      if (elements.length !== expected) problems.push(tag + ': öge sayısı ' + elements.length + ' / ' + expected);
      const rows = [];
      for (const el of elements) {
        const b = r.boxes.get(el.id);
        if (!b) { problems.push(tag + ': kutu yok ' + el.type); continue; }
        if (b.x < -1 || b.y < -1 || b.x + b.w > W * 8 + 1 || b.y + b.h > H * 8 + 1) problems.push(`${tag}: ${el.type} "${el.text || el.key || ''}" etiketten taşıyor [${b.x},${b.y},${b.w},${b.h}]`);
        if (el.type === 'text' && el.size < 2) problems.push(tag + ': yazı çok küçük ' + el.size);
        if (el.type !== 'border') rows.push([el, b]);
      }
      for (let a = 0; a < rows.length; a++) for (let k = a + 1; k < rows.length; k++) {
        const p = rows[a][1], q = rows[k][1];
        const ox = Math.min(p.x + p.w, q.x + q.w) - Math.max(p.x, q.x), oy = Math.min(p.y + p.h, q.y + q.h) - Math.max(p.y, q.y);
        if (ox > 2 && oy > 3) problems.push(`${tag}: "${rows[a][0].text || rows[a][0].type}" ile "${rows[k][0].text || rows[k][0].type}" üst üste (${Math.round(ox)}x${Math.round(oy)})`);
      }
      const ox = pad + (i % cols) * cw, oy = pad + Math.floor(i / cols) * ch;
      sx.drawImage(c, ox, oy); sx.fillStyle = '#000'; sx.fillText(t.name, ox, oy + H * 8 + 16); i++;
    }
    sheets[`${W}x${H}`] = sheet.toDataURL('image/png');
  }
  return { count: TEMPLATES.length, problems, sheets };
}"""
with sync_playwright() as p:
    b = p.chromium.launch(executable_path=CHROME, headless=True, args=['--no-sandbox'])
    ctx = b.new_context(viewport={'width': 384, 'height': 780}, device_scale_factor=2, has_touch=True, is_mobile=True, service_workers='block')
    pg = ctx.new_page(); pg.on('pageerror', lambda e: errors.append(str(e))); pg.on('console', lambda m: errors.append(m.text) if m.type == 'error' else None)
    pg.add_init_script(MOCK); pg.goto('http://127.0.0.1:8821/index.html'); pg.wait_for_timeout(700)
    res = pg.evaluate(CHECK, SIZES)
    for k, v in res['sheets'].items(): open(T + f'tpl_{k}.png', 'wb').write(base64.b64decode(v.split(',')[1]))
    print('şablon sayısı:', res['count'], 'sorun:', len(res['problems']))
    for line in res['problems'][:40]: print('  ', line)
    assert res['count'] >= 300 and not res['problems']

    # ---- pencere: Ekle > Şablon ----
    pg.locator('#btnAdd').tap(); pg.wait_for_timeout(200)
    first = pg.evaluate("document.querySelector('#addDialog [data-add]').dataset.add"); assert first == 'template', first
    pg.locator('[data-add=template]').tap(); pg.wait_for_timeout(3000)
    assert pg.evaluate("document.getElementById('tplDialog').open") and pg.evaluate("document.activeElement.tagName") not in ('INPUT', 'TEXTAREA')
    cats = pg.evaluate("[...document.querySelectorAll('#tplCats button')].map(b => [b.textContent, b.getAttribute('aria-pressed')])"); print('türler:', [c[0] for c in cats]); assert len(cats) == 14 and cats[0][1] == 'true'
    cells = pg.evaluate("[...document.querySelectorAll('#tplGrid button')].map(b => [b.dataset.tpl, b.dataset.ready, b.querySelector('canvas').width, Math.round(b.querySelector('canvas').getBoundingClientRect().width)])")
    print('mutfak şablonları:', [c[0] for c in cells]); assert len(cells) >= 6 and all(c[1] == '1' and c[2] == 320 and c[3] >= 100 for c in cells), cells
    assert 'yerine geçer' in pg.inner_text('#tplInfo')                       # etikette örnek yazılar var
    ink = pg.evaluate("[...document.querySelectorAll('#tplGrid canvas')].map(c => { const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let n = 0; for (let i = 0; i < d.length; i += 4) if (d[i] < 128) n++; return n; })"); assert all(v > 400 for v in ink), ink
    pg.screenshot(path=T+'tp0_dialog.png')
    pg.locator('#tplCats button[data-cat=satis]').tap(); pg.wait_for_timeout(3500); pg.screenshot(path=T+'tp1_satis.png')
    assert pg.get_attribute('#tplCats button[data-cat=satis]', 'aria-pressed') == 'true'
    # şablonu uygula: etiketin yerine geçer, geri alınır
    pg.locator('#tplGrid button[data-tpl=fiyat]').tap(); pg.wait_for_timeout(600)
    e = els(pg); print('fiyat şablonu:', [(x['type'], x.get('text') or x.get('style')) for x in e])
    assert not pg.evaluate("document.getElementById('tplDialog').open") and [x['type'] for x in e] == ['border', 'text', 'text'] and e[0]['style'] == 'tag' and e[2]['text'] == '₺149,90'
    assert 'şablonu hazır' in pg.inner_text('#status') and len({x['id'] for x in e}) == 3 and not any(x['id'].startswith('t') and len(x['id']) < 4 for x in e)
    pg.screenshot(path=T+'tp2_applied.png')
    # yazı doğrudan düzenlenebilir
    o = pg.evaluate("(() => { const r = document.getElementById('overlay').getBoundingClientRect(); return [r.left, r.top, r.width, r.height]; })()")
    tx = e[2]; cx = o[0] + o[2] * (tx['x'] + 6) / 40; cy = o[1] + o[3] * (tx['y'] + tx['size'] * 0.6) / 30
    pg.touchscreen.tap(cx, cy); pg.wait_for_timeout(350); pg.touchscreen.tap(cx, cy); pg.wait_for_timeout(350)
    assert pg.evaluate("document.activeElement.id") == 'inlineEdit' and pg.input_value('#inlineEdit') == '₺149,90'
    pg.keyboard.press('Escape'); pg.wait_for_timeout(200)
    pg.locator('#btnUndo').tap(); pg.wait_for_timeout(300); assert len(els(pg)) == 2 and pg.evaluate(ELS)[0]['text'] == 'Merhaba'
    # başka boyutta küçük resimler o boyuta göre çizilir
    pg.locator('#tabs [data-tab=settings]').tap(); pg.wait_for_timeout(200); pg.locator('#presets [data-size="50x80"]').tap(); pg.wait_for_timeout(300)
    pg.locator('#btnAdd').tap(); pg.wait_for_timeout(200); pg.locator('[data-add=template]').tap(); pg.wait_for_timeout(4000)
    assert pg.get_attribute('#tplCats button[data-cat=satis]', 'aria-pressed') == 'true'      # son bakılan tür hatırlanır
    dims = pg.evaluate("[...document.querySelectorAll('#tplGrid canvas')].map(c => [c.width, c.height, Math.round(c.getBoundingClientRect().height)])"); assert all(d[0] == 400 and d[1] == 640 and d[2] <= 133 for d in dims), dims
    pg.screenshot(path=T+'tp3_tall.png')
    b.close()
srv.terminate()
print('hatalar:', errors); assert not errors
print('şablon testi: geçti')
