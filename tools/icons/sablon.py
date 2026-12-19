# Şablonların kullandığı simgeleri kütüphaneden toplayıp tek dosyaya yazar (icons/lib/sablon.json).
import json, glob, re, sys
root = sys.argv[1]
keys = sorted(set(re.findall(r"'([mfs]:[a-z][a-z0-9-]+(?:@\w+)?)'", open(f'{root}/js/templates.js').read())))
lib = {}
for f in glob.glob(f'{root}/icons/lib/*.json'):
    if f.endswith(('index.json', 'sablon.json')): continue
    for e in json.load(open(f))['icons']: lib.setdefault(e['k'], e)
missing = [k for k in keys if k not in lib]
assert not missing, missing
out = {k: lib[k] for k in keys}
s = json.dumps(out, ensure_ascii=False, separators=(',', ':'))
open(f'{root}/icons/lib/sablon.json', 'w').write(s)
print(len(out), 'simge;', len(s) // 1024, 'KB')
