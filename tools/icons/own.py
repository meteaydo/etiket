# Bu uygulama için çizilen simgeler (açık setlerde bulunmayan kiler malzemeleri).
# Çıktı: own.json, Iconify paket biçiminde (100 x 100 birimlik kare). build.py bunu "o:" önekiyle okur.
# Her alt yol ayrı doldurulur; içindeki delikler çift-tek (evenodd) kuralıyla açılır.
import json, math

def f(v): return ('%.1f' % v).rstrip('0').rstrip('.')
def pt(x, y): return f'{f(x)} {f(y)}'

def circle(cx, cy, r):
    return f'M{pt(cx - r, cy)}a{f(r)} {f(r)} 0 1 0 {f(2 * r)} 0a{f(r)} {f(r)} 0 1 0 {f(-2 * r)} 0Z'

def ellipse(cx, cy, rx, ry, rot=0):
    a = math.radians(rot); dx, dy = rx * math.cos(a), rx * math.sin(a)
    p1, p2 = pt(cx + dx, cy + dy), pt(cx - dx, cy - dy)
    arc = f'A{f(rx)} {f(ry)} {f(rot)} 1 0 '
    return f'M{p1}{arc}{p2}{arc}{p1}Z'

def poly(points):
    return 'M' + 'L'.join(pt(x, y) for x, y in points) + 'Z'

def capsule(cx, cy, length, width, rot):
    """Uçları yuvarlak çubuk."""
    a = math.radians(rot); ux, uy = math.cos(a), math.sin(a); nx, ny = -uy, ux
    h, r = (length - width) / 2, width / 2
    A = (cx - ux * h + nx * r, cy - uy * h + ny * r); B = (cx + ux * h + nx * r, cy + uy * h + ny * r)
    C = (cx + ux * h - nx * r, cy + uy * h - ny * r); D = (cx - ux * h - nx * r, cy - uy * h - ny * r)
    return f'M{pt(*A)}L{pt(*B)}A{f(r)} {f(r)} 0 0 0 {pt(*C)}L{pt(*D)}A{f(r)} {f(r)} 0 0 0 {pt(*A)}Z'

def polar(cx, cy, r, deg):
    a = math.radians(deg); return cx + r * math.cos(a), cy + r * math.sin(a)

icons = {}

# Tane karabiber: yuvarlak, buruşuk taneler (küçük bir parlama deliğiyle)
p = []
for cx, cy in [(28, 30), (64, 26), (46, 53), (80, 57), (25, 71), (60, 81)]:
    p.append(circle(cx, cy, 14) + ellipse(cx - 5, cy - 5, 4.2, 2.6, -40))
icons['peppercorns'] = p

# Mercimek: yassı, mercek biçimli taneler
p = []
for cx, cy, rot in [(27, 27, -20), (66, 24, 25), (47, 49, -8), (80, 54, -35), (21, 64, 30), (52, 80, 10), (82, 82, -15)]:
    p.append(ellipse(cx, cy, 15.5, 10, rot) + ellipse(*polar(cx, cy, 4.5, rot - 90), 8, 1.7, rot))
icons['lentils'] = p

# Nohut: yuvarlak gövde, küçük bir gaga ve ortasında oluk
p = []
for cx, cy, beak, r in [(32, 34, 215, 19), (70, 42, 320, 18), (46, 74, 100, 18)]:
    tip = polar(cx, cy, r + 5.5, beak); b1 = polar(cx, cy, r - 2, beak - 19); b2 = polar(cx, cy, r - 2, beak + 19)
    p.append(circle(cx, cy, r) + ellipse(*polar(cx, cy, 2, beak + 180), 9.5, 2, beak + 90))
    p.append(poly([tip, b1, b2]))
icons['chickpeas'] = p

# Pirinç: ince uzun taneler
p = []
for cx, cy, rot in [(24, 22, 35), (56, 18, -20), (82, 34, 55), (40, 44, -50), (66, 54, 15), (20, 62, -15), (46, 76, 40), (80, 78, -35)]:
    p.append(ellipse(cx, cy, 14.5, 5.2, rot))
icons['rice'] = p

# Bulgur, kuskus, toz şeker: küçük tanelerden bir yığın
p = []
rows = [(86, [12, 24, 36, 48, 60, 72, 84]), (74, [20, 32, 44, 56, 68, 80]), (62, [28, 40, 52, 64, 74]), (50, [36, 48, 60]), (38, [43, 55]), (26, [49])]
for i, (y, xs) in enumerate(rows):
    for j, x in enumerate(xs):
        p.append(ellipse(x + (1.5 if (i + j) % 2 else -1), y + (1 if j % 3 == 0 else -0.5), 5.6, 4.6, (i * 37 + j * 53) % 180))
icons['grains'] = p

# Çubuk tarçın: sarılmış kabuktan iki çubuk
p = []
for cx, cy, rot in [(44, 42, -38), (56, 60, -30)]:
    a = math.radians(rot); nx, ny = -math.sin(a), math.cos(a)
    end = polar(cx, cy, 34, rot)
    p.append(capsule(cx, cy, 84, 17, rot) + capsule(cx - nx * 2.5, cy - ny * 2.5, 60, 2.4, rot) + circle(end[0], end[1], 3.4))
icons['cinnamon'] = p

# Yıldız anason: sekiz yaprak, her birinde bir tohum
p = [circle(50, 50, 9)]
for i in range(8):
    ang = i * 45 + 22.5
    c = polar(50, 50, 29, ang); s = polar(50, 50, 30, ang)
    p.append(ellipse(c[0], c[1], 19, 8.6, ang) + ellipse(s[0], s[1], 5.5, 3, ang))
icons['star-anise'] = p

# Karanfil: sap, dört çanak yaprak ve tomurcuk
ang = -42
ux, uy = math.cos(math.radians(ang)), math.sin(math.radians(ang)); nx, ny = -uy, ux
base = (18, 86); neck = (base[0] + ux * 56, base[1] + uy * 56); head = (base[0] + ux * 72, base[1] + uy * 72)
p = [poly([(base[0] + nx * 3.2, base[1] + ny * 3.2), (neck[0] + nx * 7, neck[1] + ny * 7), (neck[0] - nx * 7, neck[1] - ny * 7), (base[0] - nx * 3.2, base[1] - ny * 3.2)]),
     circle(base[0], base[1], 3.2), circle(head[0], head[1], 12.5), circle(neck[0], neck[1], 8)]
for side in (1, -1):
    tip = (neck[0] + nx * 23 * side + ux * 10, neck[1] + ny * 23 * side + uy * 10)
    p.append(poly([tip, (neck[0] + nx * 5 * side - ux * 7, neck[1] + ny * 5 * side - uy * 7), (neck[0] + nx * 4 * side + ux * 10, neck[1] + ny * 4 * side + uy * 10)]))
icons['clove'] = p

# Ceviz: kabuk, ortada birleşim çizgisi ve iki yanda oluklar
shell = ellipse(50, 53, 36, 39) + ellipse(50, 53, 2.3, 33, 0)
for sx in (1, -1):
    shell += ellipse(50 + sx * 16, 38, 2.1, 11, sx * -24) + ellipse(50 + sx * 18, 67, 2.1, 10, sx * 24)
p = [shell, poly([(50, 8), (57, 18), (43, 18)])]
icons['walnut'] = p

body = lambda paths: ''.join(f'<path fill="currentColor" fill-rule="evenodd" d="{d}"/>' for d in paths)
out = {'prefix': 'own', 'width': 100, 'height': 100, 'icons': {n: {'body': body(p)} for n, p in icons.items()}}
json.dump(out, open('own.json', 'w'), indent=1)
print(len(icons), 'simge:', ', '.join(icons))
