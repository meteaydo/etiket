import json, glob, re, os, difflib, sys
from cats import CATS, EXTRA
mdi_pkg = json.load(open(glob.glob('x_iconify-json-mdi*/package/icons.json')[0]))
fl_pkg = json.load(open(glob.glob('x_iconify-json-fluent-emoji-high-contrast*/package/icons.json')[0]))
ms_pkg = json.load(open('x_ms/package/icons.json'))
SRC = {'m': (mdi_pkg, 24), 'f': (fl_pkg, 32), 's': (ms_pkg, 24)}
OUT = sys.argv[1] if len(sys.argv) > 1 else None

def lookup(src, name):
    pkg, vb = SRC[src]
    ic = pkg['icons'].get(name)
    if ic is None and name in pkg.get('aliases', {}):
        al = pkg['aliases'][name]
        if set(al) <= {'parent'}: ic = pkg['icons'].get(al['parent'])
    return ic, vb

def rnd(m):
    s = m.group(0)
    v = round(float(s), 2)
    t = ('%.2f' % v).rstrip('0').rstrip('.')
    if t.startswith('0.'): t = t[1:]
    elif t.startswith('-0.'): t = '-' + t[2:]
    t = t or '0'
    if t == '-0': t = '0'
    # Tam sayıya yuvarlanan değerin ardından ".5" gibi bir sayı geliyorsa ikisi birleşmesin.
    nxt = m.string[m.end():m.end() + 1]
    if '.' not in t and nxt in '.0123456789' and nxt: t += ' '
    return t

def paths(body, shrink):
    tags = set(re.findall(r'<(\w+)', body))
    if not tags <= {'g', 'path'} or 'transform' in body or 'opacity' in body or 'stroke' in body:
        return None
    out = []
    for m in re.finditer(r'<path\b([^>]*)>', body):
        attrs = m.group(1)
        d = re.search(r'\bd="([^"]+)"', attrs).group(1)
        if shrink: d = re.sub(r'(\.\d\d)\d+', r'\1', d)
        out.append(('!' if 'evenodd' in attrs else '') + d)
    return out

labels = {}; missing = []; bad = []; index = []; total = 0; size = 0
# Önce bütün etiketleri topla: bir simgenin etiketi başka bir kategoride yazılmış olabilir.
for cid, cname, text in CATS:
    for raw in re.split(r'[;\n]', text + ';' + EXTRA.get(cid, '')):
        key, _, label = raw.strip().partition('=')
        if label.strip(): labels.setdefault(key.strip(), label.strip())
for cid, cname, text in CATS:
    seen = set(); icons = []
    for raw in re.split(r'[;\n]', text + ';' + EXTRA.get(cid, '')):
        raw = raw.strip()
        if not raw: continue
        key, _, label = raw.partition('=')
        key = key.strip(); label = label.strip()
        ref, _, frame = key.partition('@')
        src, name = ref.split(':', 1)
        if label: labels.setdefault(key, label)
        elif key not in labels: labels[key] = labels.get(ref, '')
        if key in seen: continue
        seen.add(key)
        ic, vb = lookup(src, name)
        if ic is None:
            near = difflib.get_close_matches(name, SRC[src][0]['icons'].keys(), n=4, cutoff=0.6)
            missing.append((cid, key, near)); continue
        p = paths(ic['body'], src == 'f')
        if not p: bad.append((cid, key)); continue
        e = {'k': key, 'l': labels.get(key) or labels.get(ref) or name.replace('-', ' '), 'n': name.replace('-', ' '), 'v': ic.get('width', vb), 'd': p}
        if frame: e['f'] = frame
        if not labels.get(key) and not labels.get(ref): print('  etiketsiz:', key)
        icons.append(e)
    index.append({'id': cid, 'name': cname, 'count': len(icons)}); total += len(icons)
    if OUT:
        os.makedirs(OUT, exist_ok=True)
        s = json.dumps({'id': cid, 'name': cname, 'icons': icons}, ensure_ascii=False, separators=(',', ':'))
        open(f'{OUT}/{cid}.json', 'w').write(s); size += len(s.encode())
    print(f'{cid:9s} {len(icons):4d}')
if OUT: open(f'{OUT}/index.json', 'w').write(json.dumps(index, ensure_ascii=False, separators=(',', ':')))
print('toplam', total, 'simge;', size // 1024, 'KB')
print('BULUNAMADI:'); [print('  ', m) for m in missing]
print('UYGUNSUZ GÖVDE:', bad)
