#!/usr/bin/env python3
"""Baut Malte, den Rettungsschwimmer aus Arschbombe: Modell, Bemalung und Rettungsboje.
Aufruf: python3 werkzeug/malte-bauen.py   ->  games/arschbombe/js/m_malte.js"""
import base64, io, json, math, os, random
from PIL import Image, ImageDraw
import figurkit
from figurkit import N, Teil
R = random.Random(8); im = Image.new('RGB', (N, N), (255, 0, 255)); d = ImageDraw.Draw(im)
HAUT, ROT, GELB, HAAR, WEISS, TINTE = (214, 146, 98), (226, 46, 56), (255, 208, 44), (188, 132, 62), (246, 244, 238), (27, 30, 46)
mal = lambda c, k: tuple(max(0, min(255, int(v * k))) for v in c)
def flaeche(x, y, w, h, c, r=.05, unten=.86):
    for j in range(h):
        for i in range(w): im.putpixel((x + i, y + j), mal(c, (1 - (1 - unten) * j / h) * (1 + R.choice((-1, 0, 0, 1)) * r)))
FW = dict(haut=HAUT, rot=ROT, gelb=GELB, haar=HAAR, haarh=(224, 172, 92), weiss=WEISS, tinte=TINTE, grau=(150, 158, 172), glas=(40, 120, 200), glash=(120, 210, 250), dunkel=(56, 60, 80), rotd=(160, 28, 42), blau=(47, 111, 224), sohle=(40, 44, 60), hautd=(178, 112, 76), silber=(206, 212, 222))
NAMEN = list(FW); FX, FY = 128, 152
for i, n in enumerate(NAMEN): flaeche(FX + i % 8 * 8, FY + i // 8 * 8, 8, 8, FW[n], .035, .95)
def farbe(n): i = NAMEN.index(n); return (FX + i % 8 * 8 + 1.5, FY + i // 8 * 8 + 1.5, 5, 5)
figurkit.farbe = farbe
# Kopf: vier Gesichter, vorn ist die Mitte. Weiße Sonnencreme auf Nase und Wangen
GES = {'n': (0, 0), 'zu': (96, 0), 'aua': (0, 40), 'yeah': (96, 40)}
for g, (x, y) in GES.items():
    flaeche(x, y, 96, 40, HAUT, .025, .9); q = lambda a, b, w, h, c: d.rectangle([x + a, y + b, x + a + w - 1, y + b + h - 1], fill=c)
    q(0, 0, 29, 27, HAAR); q(67, 0, 29, 27, HAAR); q(29, 0, 38, 8, HAAR)
    for a in range(0, 96, 5): q(a, R.choice((3, 8, 14)) if a < 27 or a > 67 else 3, 2, 4, (224, 172, 92))
    for a in range(29, 66, 4): q(a, 8, 2, R.choice((1, 2, 3)), HAAR)
    for a in (29, 65): q(a, 8, 2, 16, HAAR)
    for a in range(33, 63):  # Dreitagebart
        for b in range(27, 39):
            if (a + b) % 2 == 0 and (abs(a - 47.5) > 9 or b > 34) and b > 27 + max(0, 6 - abs(a - 47.5)) * .3: im.putpixel((x + a, y + b), mal(HAUT, .82))
    for a in (37, 51):
        if g == 'aua': q(a, 17, 2, 2, TINTE); q(a + 2, 19, 3, 2, TINTE); q(a, 21, 2, 2, TINTE); q(a, 12, 8, 2, HAAR)
        elif g == 'zu': q(a, 20, 8, 2, mal(HAUT, .6)); q(a, 13, 8, 2, HAAR)
        elif g == 'yeah': q(a, 19, 8, 2, TINTE); q(a + 2, 17, 4, 2, TINTE); q(a, 11, 8, 2, HAAR)
        else: q(a, 16, 8, 7, WEISS); q(a, 15, 8, 2, TINTE); q(a + 2, 17, 4, 5, (52, 130, 200)); q(a + 3, 18, 2, 3, TINTE); q(a + 2, 17, 1, 1, WEISS); q(a, 11, 8, 2, mal(HAAR, .7))
    q(34, 25, 5, 2, WEISS); q(57, 25, 5, 2, WEISS)
    if g == 'aua': q(42, 31, 12, 5, (120, 30, 40)); q(43, 31, 10, 1, WEISS)
    elif g == 'yeah': q(40, 29, 16, 7, (120, 30, 40)); q(40, 29, 16, 2, WEISS); q(45, 34, 6, 2, (235, 100, 110))
    elif g == 'zu': q(42, 32, 12, 1, mal(HAUT, .5))
    else: q(41, 30, 14, 4, (120, 30, 40)); q(42, 30, 12, 2, WEISS)
# Gelbes Trikot, vorn ein Rettungsring, hinten RETTUNG
x, y = 0, 80; flaeche(x, y, 96, 44, GELB, .035, .86); q = lambda a, b, w, h, c: d.rectangle([x + a, y + b, x + a + w - 1, y + b + h - 1], fill=c)
q(0, 0, 96, 4, ROT); q(20, 0, 5, 40, ROT); q(71, 0, 5, 40, ROT); q(0, 34, 96, 10, ROT); q(0, 34, 96, 1, mal(ROT, .7)); q(0, 41, 96, 1, WEISS)
for j in range(15):
    for i in range(15):
        r = math.hypot(i - 7, j - 7)
        if 3.4 < r < 7.4: im.putpixel((x + 41 + i, y + 12 + j), WEISS if (abs(i - 7) < 3) != (abs(j - 7) < 3) else ROT)
Z = dict(R='110101110101101', E='111100110100111', T='111010010010010', U='101101101101111', N='110101101101101', G='111100101101111')
for i, b in enumerate('RETTUNG'):
    for j, v in enumerate(Z[b]):
        if v == '1': a = (-14 + i * 4 + j % 3) % 96; q(a, 11 + j // 3 * 3, 1, 3, ROT)
# Arm, Unterarm mit Uhr, Hose, Bein, Schuh
flaeche(96, 80, 48, 24, HAUT, .03, .9); flaeche(96, 104, 48, 24, HAUT, .03, .9); d.rectangle([96, 114, 143, 116], fill=(47, 111, 224))
flaeche(144, 80, 48, 24, ROT, .04, .84); d.rectangle([144, 98, 191, 99], fill=WEISS); d.rectangle([144, 80, 191, 80], fill=mal(ROT, .7))
flaeche(144, 104, 48, 30, HAUT, .03, .84)
# Rettungsboje: roter Schwimmkörper mit weißen Streifen
flaeche(76, 128, 48, 24, ROT, .035, .92)
for b in (3, 17): d.rectangle([76, 128 + b, 123, 128 + b + 2], fill=WEISS)
for a in range(80, 124, 24):
    for j in range(9): d.rectangle([a + 1, 135 + j, a + 3, 135 + j], fill=WEISS)

T = {}
k = T['head'] = Teil((0, 1.13, 0)); k.rohr([(.57, 0, -.01, .17, .17), (.52, 0, -.01, .26, .25), (.36, 0, 0, .295, .28), (.16, 0, .01, .29, .28), (.05, 0, .02, .245, .245), (-.02, 0, .02, .16, .17)], (0, 0, 96, 40), 12, ('haar', 'haut'), .72); kopf = len(k.P); teile = {'kopf': len(k.I) // 3}
k.klotz(-.042, .042, .16, .25, .265, .35, 'weiss'); [k.klotz(s * .305 - .03, s * .305 + .03, .16, .29, -.05, .05, 'haut') for s in (-1, 1)]; teile['gesicht'] = len(k.I) // 3
for i in range(8): a = math.pi - 1.5 + i * .43; k.zopf(math.sin(a) * .29, .24, math.cos(a) * .28, .085, 'haar' if i % 2 else 'haarh', math.sin(a) * .06, math.cos(a) * .06)
teile['haar'] = len(k.I) // 3
# Kappe mit Schirm, darauf die Sonnenbrille
k.rohr([(.63, 0, -.02, .13, .13), (.6, 0, -.02, .24, .24), (.5, 0, -.01, .325, .315), (.4, 0, 0, .335, .325)], farbe('rot'), 12, 'rot', .78); k.klotz(-.21, .21, .385, .42, .28, .56, 'gelb', .1, (0, .4, .3)); k.klotz(-.05, .05, .6, .645, -.07, .03, 'gelb')
k.klotz(-.24, .24, .47, .5, .3, .335, 'tinte'); [k.klotz(s * .115 - .095, s * .115 + .095, .44, .54, .315, .35, 'tinte') for s in (-1, 1)]; [k.klotz(s * .115 - .075, s * .115 + .075, .455, .525, .335, .36, 'glas') for s in (-1, 1)]; [k.klotz(s * .115 - .06, s * .115 - .02, .49, .52, .355, .366, 'glash') for s in (-1, 1)]
for g, (gx, gy) in GES.items():
    if g != 'n': k.uv[g] = [((u[0] + gx, u[1] + gy) if i < 13 * 6 else u) for i, u in enumerate(k.U)]
t = T['torso'] = Teil((0, .6, 0)); t.rohr([(.53, 0, 0, .12, .12), (.49, 0, 0, .235, .155), (.38, 0, .005, .3, .195), (.2, 0, .005, .265, .175), (.02, 0, 0, .235, .16), (-.08, 0, 0, .245, .175), (-.13, 0, 0, .22, .165)], (0, 80, 96, 44), 12, ('haut', 'rot'), .7); teile['rumpf'] = len(t.I) // 3
for s in (-1, 1): t.klotz(s * .065 - .009, s * .065 + .009, .3, .54, .17, .2, 'weiss', s * -.26, (s * .065, .42, .18), 'z')
t.klotz(-.045, .045, .24, .31, .185, .235, 'silber'); t.klotz(.03, .07, .275, .31, .19, .23, 'silber')
for s, n in ((1, 'L'), (-1, 'R')):
    T['oa' + n] = Teil((s * .33, 1.04, 0)).rohr([(.05, 0, 0, .07, .08), (.02, 0, 0, .1, .11), (-.1, s * .008, 0, .096, .105), (-.24, s * .012, 0, .078, .085)], (96, 80, 48, 24), 8, 'haut', .78)
    u = T['ua' + n] = Teil((s * .345, .81, 0)); u.rohr([(.03, 0, 0, .078, .085), (-.06, 0, 0, .082, .088), (-.17, 0, 0, .055, .06), (-.21, 0, 0, .055, .062), (-.29, 0, 0, .066, .078), (-.35, 0, .01, .042, .055)], (96, 104, 48, 24), 8, 'haut', .78); u.klotz(-s * .095, -s * .05, -.3, -.21, .02, .08, 'haut')
    T['ob' + n] = Teil((s * .12, .58, 0)).rohr([(.05, 0, 0, .125, .16), (-.08, s * .008, 0, .138, .165), (-.2, s * .012, .005, .145, .168)], (144, 80, 48, 24), 8, ('rot', 'rotd'), .74)
    u = T['us' + n] = Teil((s * .12, .31, 0)); u.rohr([(.14, 0, 0, .1, .115), (.0, 0, 0, .088, .1), (-.1, 0, -.01, .084, .1), (-.2, 0, 0, .06, .072), (-.24, 0, .01, .062, .08)], (144, 104, 48, 30), 8, 'haut', .78); u.klotz(-.068, .068, -.28, -.2, -.08, .2, 'haut'); u.klotz(-.09, .09, -.312, -.276, -.1, .235, 'gelb'); u.klotz(-.092, .092, -.225, -.19, .06, .11, 'rot'); u.klotz(-.012, .012, -.24, -.2, .1, .19, 'rot')
# Boje in der Hand, Längsachse +z zeigt bei angewinkeltem Arm nach oben
c = Teil((0, 0, 0)); c.rohr([(.62, 0, 0, .04, .04), (.55, 0, 0, .1, .1), (.44, 0, 0, .135, .135), (-.02, 0, 0, .135, .135), (-.13, 0, 0, .1, .1), (-.2, 0, 0, .04, .04)], (76, 128, 48, 24), 8, ('rotd', 'rotd'), .9)
for s in (-1, 1): c.klotz(s * .165 - .02, s * .165 + .02, .08, .34, -.03, .03, 'tinte'); c.klotz(min(s * .11, s * .175), max(s * .11, s * .175), .31, .35, -.03, .03, 'tinte'); c.klotz(min(s * .11, s * .175), max(s * .11, s * .175), .07, .11, -.03, .03, 'tinte')
c.P = [(x, z * -1, y) for x, y, z in c.P]; T['dose'] = c
bio = io.BytesIO(); im.save(bio, 'PNG', optimize=True); aus = os.path.join(os.path.dirname(__file__), '../games/arschbombe/js/m_malte.js')
open(aus, 'w').write('// Erzeugt von werkzeug/malte-bauen.py, bitte nicht von Hand ändern\nM_HELDEN.malte = ' + json.dumps(dict(tex='data:image/png;base64,' + base64.b64encode(bio.getvalue()).decode(), parts={k: v.pack() for k, v in T.items()}, scale=1.06), separators=(',', ':')) + ';\n')
print(sum(len(t.I) // 3 for t in T.values()), 'Dreiecke,', os.path.getsize(aus) // 1024, 'KB', teile)
