#!/usr/bin/env python3
"""Baut Finn, den Skater aus Arschbombe: Modell, Bemalung, Brett und Sprühdose.
Aufruf: python3 werkzeug/finn-bauen.py   ->  games/arschbombe/js/m_finn.js"""
import base64, io, json, math, os, random, struct
from PIL import Image, ImageDraw
R = random.Random(5); N = 192
im = Image.new('RGB', (N, N), (255, 0, 255)); d = ImageDraw.Draw(im)
HAUT, ORANGE, JEANS, KAPPE, HAAR, WEISS, TINTE = (240, 184, 144), (255, 112, 28), (112, 158, 214), (112, 60, 200), (122, 74, 36), (246, 244, 238), (27, 30, 46)
mal = lambda c, k: tuple(max(0, min(255, int(v * k))) for v in c)
def flaeche(x, y, w, h, c, r=.05, unten=.86):  # Fläche mit Pixelrauschen, nach unten dunkler
    for j in range(h):
        for i in range(w): im.putpixel((x + i, y + j), mal(c, (1 - (1 - unten) * j / h) * (1 + R.choice((-1, 0, 0, 1)) * r)))
# Einzelne Farben für Kleinteile
FARBEN = {n: i for i, n in enumerate(['haut', 'orange', 'jeans', 'kappe', 'haar', 'weiss', 'tinte', 'grau', 'gelb', 'rot', 'mint', 'holz', 'sohle', 'dunkel', 'haarh', 'pink'])}
FW = dict(haut=HAUT, orange=ORANGE, jeans=JEANS, kappe=KAPPE, haar=HAAR, weiss=WEISS, tinte=TINTE, grau=(150, 158, 172), gelb=(255, 206, 40), rot=(226, 51, 63), mint=(70, 220, 190), holz=(214, 164, 104), sohle=(226, 222, 210), dunkel=(56, 60, 80), haarh=(150, 94, 48), pink=(255, 92, 170))
FX, FY = 128, 152
for n, i in FARBEN.items(): flaeche(FX + i % 8 * 8, FY + i // 8 * 8, 8, 8, FW[n], .035, .95)
def farbe(n): i = FARBEN[n]; return (FX + i % 8 * 8 + 1.5, FY + i // 8 * 8 + 1.5, 5, 5)
# Kopf: vier Gesichter, vorn ist die Mitte
GES = {'n': (0, 0), 'zu': (96, 0), 'aua': (0, 40), 'yeah': (96, 40)}
for g, (x, y) in GES.items():
    flaeche(x, y, 96, 40, HAUT, .025, .9); q = lambda a, b, w, h, c: d.rectangle([x + a, y + b, x + a + w - 1, y + b + h - 1], fill=c)
    q(0, 0, 30, 25, HAAR); q(66, 0, 30, 25, HAAR); q(30, 0, 36, 7, HAAR)
    for a in range(30, 66, 4): q(a, 7, 2, R.choice((1, 2, 4)), HAAR)
    for a in (28, 65): q(a, 14, 3, 7, mal(HAUT, .86))
    for a in (38, 51):
        if g == 'aua': q(a, 17, 2, 2, TINTE); q(a + 2, 19, 3, 2, TINTE); q(a, 21, 2, 2, TINTE); q(a, 13, 7, 2, HAAR)
        elif g == 'zu': q(a, 20, 7, 2, mal(HAUT, .6)); q(a, 14, 7, 2, HAAR)
        elif g == 'yeah': q(a, 19, 7, 2, TINTE); q(a + 2, 17, 3, 2, TINTE); q(a, 12, 7, 2, HAAR)
        else: q(a, 15, 7, 8, WEISS); q(a, 15, 7, 2, mal(HAUT, .74)); q(a, 17, 7, 1, TINTE); q(a + 2, 18, 4, 5, (46, 134, 92)); q(a + 3, 19, 2, 3, TINTE); q(a + 2, 18, 1, 1, WEISS); q(a - 1, 13 if a < 45 else 11, 9, 2, HAAR)
    q(46, 23, 4, 3, mal(HAUT, .84))
    if g == 'aua': q(43, 30, 10, 5, (120, 30, 40)); q(44, 30, 8, 1, WEISS)
    elif g == 'yeah': q(41, 29, 14, 6, (120, 30, 40)); q(41, 29, 14, 2, WEISS); q(45, 33, 6, 2, (235, 100, 110))
    else: q(43, 31, 9, 1, mal(HAUT, .5)); q(52, 30, 2, 1, mal(HAUT, .5)); q(54, 29, 1, 1, mal(HAUT, .5))
    for a, b in ((37, 26), (40, 27), (56, 27), (59, 26)): q(a, b, 1, 1, mal(HAUT, .74))
    q(58, 21, 6, 3, (250, 226, 190)); q(60, 21, 2, 3, (232, 200, 160))  # Pflaster
# Hoodie mit Blitz vorn und Schriftzug hinten
x, y = 0, 80; flaeche(x, y, 96, 44, ORANGE, .04, .8); q = lambda a, b, w, h, c: d.rectangle([x + a, y + b, x + a + w - 1, y + b + h - 1], fill=c)
q(0, 39, 96, 5, mal(ORANGE, .66)); [q(a, 39, 1, 5, mal(ORANGE, .55)) for a in range(0, 96, 3)]
d.polygon([(x + a, y + b) for a, b in ((50, 7), (38, 21), (46, 21), (42, 33), (58, 17), (49, 17), (56, 7))], fill=TINTE); d.polygon([(x + a, y + b) for a, b in ((49, 6), (37, 20), (45, 20), (41, 32), (57, 16), (48, 16), (55, 6))], fill=WEISS)
q(32, 29, 32, 1, mal(ORANGE, .7)); q(31, 30, 1, 9, mal(ORANGE, .7)); q(64, 30, 1, 9, mal(ORANGE, .7)); q(43, 0, 1, 9, WEISS); q(52, 0, 1, 11, WEISS)
for a in (0, 84): q(a, 12, 12, 14, WEISS); q(a + (3 if a else 0), 15, 9 if a else 9, 8, KAPPE); q(a + (5 if a else 0), 17, 4, 4, WEISS)
# Ärmel, Unterarm mit Hand, Jeans oben, Jeans unten, Schuh
flaeche(96, 80, 48, 24, ORANGE, .04, .85); [d.line([(96 + a, 95 + a % 3), (104 + a, 97 + a % 3)], fill=mal(ORANGE, .74)) for a in range(0, 40, 9)]
flaeche(96, 104, 48, 24, ORANGE, .04, .85); d.rectangle([96, 116, 143, 119], fill=mal(ORANGE, .62)); flaeche(96, 120, 48, 8, HAUT, .03, .9)
flaeche(144, 80, 48, 24, JEANS, .07, .92); [d.line([(144 + a, 90), (150 + a, 93)], fill=mal(JEANS, 1.18)) for a in range(0, 42, 7)]
flaeche(144, 104, 48, 30, JEANS, .07, .86); [d.line([(144, 104 + b), (191, 104 + b + 1)], fill=mal(JEANS, .7)) for b in (12, 18, 24)]; [d.line([(144, 105 + b), (191, 105 + b + 1)], fill=mal(JEANS, 1.18)) for b in (13, 19, 25)]
d.rectangle([164, 107, 171, 112], fill=(222, 230, 240)); d.rectangle([165, 109, 170, 110], fill=HAUT)  # Loch am Knie
# Brett: Unterseite bunt, oben Griffband
flaeche(0, 128, 72, 24, (40, 42, 54), .12, 1); flaeche(0, 152, 72, 24, (44, 210, 186), .04, 1)
for a in range(-10, 80, 16): d.polygon([(max(0, a), 175), (min(71, max(0, a + 7)), 175), (min(71, max(0, a + 17)), 152), (min(71, max(0, a + 10)), 152)], fill=(255, 92, 170))
d.rectangle([24, 157, 47, 170], fill=TINTE); d.polygon([(38, 157), (28, 165), (34, 165), (31, 170), (44, 162), (37, 162)], fill=(255, 206, 40))
# Dose
flaeche(76, 128, 40, 24, (255, 92, 170), .04, .85); d.rectangle([76, 128, 115, 131], fill=(200, 206, 216)); d.rectangle([76, 148, 115, 151], fill=(200, 206, 216)); d.polygon([(94, 134), (88, 141), (93, 141), (90, 146), (101, 139), (95, 139)], fill=WEISS)

class Teil:
    def __init__(s, o): s.o = o; s.P = []; s.U = []; s.I = []; s.uv = {}
    def v(s, p, u): s.P.append(p); s.U.append(u); return len(s.P) - 1
    def quad(s, a, b, c, e): s.I += [a, b, c, a, c, e]
    def rohr(s, ringe, reg, n=10, deckel=None, kanten=.62, hoch=True):
        """Ringe (y, x, z, rx, rz[, kanten]) von oben nach unten; reg = Bildausschnitt, vorn (+z) liegt in dessen Mitte"""
        X, Y, B, H = reg; y0, y1 = ringe[0][0], ringe[-1][0]; L = []
        for r in ringe:
            y, cx, cz, rx, rz = r[:5]; e = r[5] if len(r) > 5 else kanten; Z = []
            for i in range(n + 1):
                a = (i / n + .5) * math.tau; s_, c_ = math.sin(a), math.cos(a); f = lambda t: math.copysign(abs(t) ** e, t)
                Z.append(s.v((cx + f(s_) * rx, y, cz + f(c_) * rz), (X + .5 + i / n * (B - 1), Y + .5 + (y0 - y) / ((y0 - y1) or 1) * (H - 1))))
            L.append(Z)
        for a, b in zip(L, L[1:]):
            for i in range(n): s.quad(a[i], b[i], b[i + 1], a[i + 1])
        for r, oben in ((ringe[0], 1), (ringe[-1], 0)):
            if deckel is None: continue
            q = farbe(deckel if isinstance(deckel, str) else deckel[0 if oben else 1]); y, cx, cz, rx, rz = r[:5]; e = r[5] if len(r) > 5 else kanten; m = s.v((cx, y, cz), (q[0] + 2, q[1] + 2)); Z = []
            for i in range(n):
                a = (i / n + .5) * math.tau; f = lambda t: math.copysign(abs(t) ** e, t); Z.append(s.v((cx + f(math.sin(a)) * rx, y, cz + f(math.cos(a)) * rz), (q[0] + 2 + 2 * math.sin(a), q[1] + 2 + 2 * math.cos(a))))
            for i in range(n): j = (i + 1) % n; s.I += [m, Z[i], Z[j]] if oben else [m, Z[j], Z[i]]
        return s
    def klotz(s, x0, x1, y0, y1, z0, z1, reg, dreh=0, um=(0, 0, 0), achse='x'):
        if isinstance(reg, str): reg = farbe(reg)
        X, Y, B, H = reg; D = lambda p: drehe(p, dreh, um, achse)
        F = [((x0, y1, z1), (x0, y0, z1), (x1, y0, z1), (x1, y1, z1)), ((x1, y1, z0), (x1, y0, z0), (x0, y0, z0), (x0, y1, z0)), ((x1, y1, z1), (x1, y0, z1), (x1, y0, z0), (x1, y1, z0)), ((x0, y1, z0), (x0, y0, z0), (x0, y0, z1), (x0, y1, z1)), ((x0, y1, z0), (x0, y1, z1), (x1, y1, z1), (x1, y1, z0)), ((x0, y0, z1), (x0, y0, z0), (x1, y0, z0), (x1, y0, z1))]
        for f in F: s.quad(*[s.v(D(p), u) for p, u in zip(f, ((X, Y), (X, Y + H), (X + B, Y + H), (X + B, Y)))])
        return s
    def zopf(s, x, y, z, r, c, rx=0, rz=0):  # Haarbüschel: kleine Pyramide
        q = farbe(c); u = [(q[0] + 1, q[1] + 1), (q[0] + 4, q[1] + 1), (q[0] + 2, q[1] + 4)]; B = [(x + r, y, z), (x, y, z + r), (x - r, y, z), (x, y, z - r)]; S = (x + rx, y - r * 1.9, z + rz)
        for i in range(4): k = [s.v(p, w) for p, w in zip((B[i], B[(i + 1) % 4], S), u)]; s.I += k + [k[0], k[2], k[1]]
        return s
    def pack(s):
        b = lambda f, L: base64.b64encode(struct.pack('<%d%s' % (len(L), f), *L)).decode(); q = lambda U: b('H', [max(0, min(65535, round(w / N * 65535))) for p in U for w in (p[0], N - p[1])])
        return dict(p=b('h', [round(w * 2000) for p in s.P for w in p]), i=b('H', s.I), uv=q(s.U), **{'uv_' + k: q(U) for k, U in s.uv.items()}, o=list(s.o))
def drehe(p, a, um, achse='x'):
    x, y, z = (p[i] - um[i] for i in range(3)); c, s_ = math.cos(a), math.sin(a)
    if achse == 'x': y, z = y * c - z * s_, y * s_ + z * c
    elif achse == 'y': x, z = x * c + z * s_, -x * s_ + z * c
    else: x, y = x * c - y * s_, x * s_ + y * c
    return x + um[0], y + um[1], z + um[2]

T = {}
# Kopf mit Haaren, Kappe verkehrt herum
k = T['head'] = Teil((0, 1.13, 0)); k.rohr([(.5, 0, 0, .2, .2), (.44, 0, 0, .27, .26), (.3, 0, .005, .3, .285), (.14, 0, .01, .295, .285), (.04, 0, .02, .25, .25), (-.03, 0, .02, .16, .17)], (0, 0, 96, 40), 12, 'haut', .72); kopf = len(k.P)
k.klotz(-.04, .04, .17, .245, .27, .345, 'haut'); [k.klotz(s * .3 - .03, s * .3 + .03, .15, .27, -.05, .05, 'haut') for s in (-1, 1)]
k.rohr([(.6, 0, -.02, .15, .15), (.565, 0, -.02, .25, .25), (.46, 0, -.015, .325, .315), (.36, 0, -.01, .335, .325)], farbe('kappe'), 12, 'kappe', .75)
k.klotz(-.2, .2, .345, .385, -.58, -.28, 'kappe', -.16, (0, .36, -.3)); k.klotz(-.09, .09, .37, .45, .295, .325, 'weiss'); k.klotz(-.035, .035, .385, .435, .32, .335, 'orange')
for i in range(9): a = -2.0 + i * .5; s_ = math.sin(a) * .3; c_ = math.cos(a) * .285; g_ = .05 if abs(s_) < .2 else .095; k.zopf(s_, .385, c_ * .98, g_, 'haarh' if i % 2 else 'haar', s_ * .3, c_ * .3)
for i in range(6): a = math.pi - 1.1 + i * .44; k.zopf(math.sin(a) * .29, .2, math.cos(a) * .28, .1, 'haar' if i % 2 else 'haarh', math.sin(a) * .07, math.cos(a) * .07)
k.P = [(x * .89, y * .92, z * .89) for x, y, z in k.P]  # Jugendlicher: kleinerer Kopf
for g, (gx, gy) in GES.items():
    if g != 'n': k.uv[g] = [((u[0] + gx, u[1] + gy) if i < 13 * 6 else u) for i, u in enumerate(k.U)]
# Weiter Hoodie, Kapuze im Nacken, Kopfhörer um den Hals
t = T['torso'] = Teil((0, .6, 0)); t.rohr([(.53, 0, 0, .13, .13), (.49, 0, 0, .24, .165), (.38, 0, 0, .285, .19), (.18, 0, .005, .29, .2), (-.04, 0, .005, .315, .22), (-.13, 0, 0, .275, .195)], (0, 80, 96, 44), 12, ('orange', 'jeans'), .7)
t.rohr([(.6, 0, -.13, .17, .09), (.56, 0, -.16, .25, .14), (.45, 0, -.2, .24, .12), (.38, 0, -.2, .12, .06)], farbe('orange'), 8, 'dunkel', .8)
for s in (-1, 1): t.klotz(s * .2 - .05, s * .2 + .05, .45, .59, .04, .17, 'mint', .5 * s, (s * .2, .52, .1), 'z'); t.klotz(s * .2 - .028, s * .2 + .028, .47, .57, .165, .185, 'tinte', .5 * s, (s * .2, .52, .1), 'z')
t.klotz(-.2, .2, .55, .59, -.14, -.1, 'tinte'); [t.klotz(.335 - .02 * abs(i - 2) + .01, .365 - .02 * abs(i - 2) + .01, -.1 - .03 * (2 - abs(i - 2)), -.075 - .03 * (2 - abs(i - 2)), -.13 + i * .06, -.095 + i * .06, 'gelb') for i in range(5)]
for s, n in ((1, 'L'), (-1, 'R')):
    T['oa' + n] = Teil((s * .28, 1.03, 0)).rohr([(.05, 0, 0, .08, .1), (.02, 0, 0, .115, .135), (-.12, s * .01, 0, .125, .14), (-.26, s * .02, 0, .135, .145)], (96, 80, 48, 24), 8, 'orange', .75)
    T['ua' + n] = Teil((s * .305, .8, 0)).rohr([(.04, 0, 0, .125, .135), (-.08, 0, 0, .135, .145), (-.17, 0, 0, .13, .14), (-.19, 0, 0, .085, .09), (-.215, 0, 0, .065, .07), (-.29, 0, 0, .07, .08), (-.34, 0, .01, .04, .055)], (96, 104, 48, 24), 8, ('orange', 'haut'), .75); T['ua' + n].klotz(-s * .1, -s * .055, -.29, -.21, .02, .075, 'haut')
    T['ob' + n] = Teil((s * .14, .58, 0)).rohr([(.06, 0, 0, .15, .19), (-.08, s * .015, 0, .165, .195), (-.2, s * .02, .005, .17, .195), (-.29, s * .02, .01, .165, .19)], (144, 80, 48, 24), 8, 'jeans', .72)
    u = T['us' + n] = Teil((s * .14, .31, 0)); u.rohr([(.03, s * .02, .005, .165, .19), (-.08, s * .025, .005, .18, .205), (-.115, s * .025, .005, .168, .195), (-.15, s * .025, .01, .2, .23), (-.18, s * .025, .01, .182, .21), (-.23, s * .025, .012, .212, .245), (-.25, s * .025, .012, .16, .19)], (144, 104, 48, 30), 8, ('jeans', 'dunkel'), .75)
    u.klotz(s * .02 - .1, s * .02 + .1, -.31, -.265, -.15, .3, 'sohle'); u.klotz(s * .02 - .09, s * .02 + .09, -.265, -.17, -.14, .2, 'weiss'); u.klotz(s * .02 - .085, s * .02 + .085, -.265, -.2, .2, .285, 'weiss'); u.klotz(s * .02 - .094, s * .02 + .094, -.25, -.215, -.08, .1, 'kappe'); u.klotz(s * .02 - .04, s * .02 + .04, -.185, -.16, .06, .2, 'tinte')
# Brett: Ursprung am Boden, Fahrtrichtung +z
b = T['brett'] = Teil((0, 0, 0)); Z = [-.74, -.5, .5, .74]; HOCH = [.24, .15, .15, .24]; W = [.13, .2, .2, .13]
for i in range(3):
    for ob in (1, 0):
        y0, y1 = HOCH[i] - (0 if ob else .035), HOCH[i + 1] - (0 if ob else .035); X, Y = 0, 128 if ob else 152; f = lambda z, x: (X + 1 + (z + .74) / 1.48 * 70, Y + 1 + (x + .2) / .4 * 22)
        A = [((-W[i], y0, Z[i]), f(Z[i], -W[i])), ((-W[i + 1], y1, Z[i + 1]), f(Z[i + 1], -W[i + 1])), ((W[i + 1], y1, Z[i + 1]), f(Z[i + 1], W[i + 1])), ((W[i], y0, Z[i]), f(Z[i], W[i]))]; A = A if ob else A[::-1]; b.quad(*[b.v(*p) for p in A])
    for s in (-1, 1):
        q = farbe('holz'); A = [(s * W[i], HOCH[i], Z[i]), (s * W[i], HOCH[i] - .035, Z[i]), (s * W[i + 1], HOCH[i + 1] - .035, Z[i + 1]), (s * W[i + 1], HOCH[i + 1], Z[i + 1])]; A = A if s < 0 else A[::-1]; b.quad(*[b.v(p, (q[0] + k % 2, q[1] + k // 2)) for k, p in enumerate(A)])
for z, e in ((-.74, 1), (.74, -1)): q = farbe('holz'); A = [(-.13, .24, z), (.13, .24, z), (.13, .205, z), (-.13, .205, z)]; A = A if e < 0 else A[::-1]; b.quad(*[b.v(p, (q[0], q[1])) for p in A[::-1]])
for z in (-.4, .4):
    b.klotz(-.16, .16, .055, .085, z - .025, z + .025, 'grau'); b.klotz(-.05, .05, .08, .12, z - .05, z + .05, 'grau')
    for x in (-.17, .17): b.klotz(x - .035, x + .035, .012, .128, z - .042, z + .042, 'gelb'); b.klotz(x - .035, x + .035, .028, .112, z - .058, z + .058, 'gelb')
# Sprühdose in der Hand, Längsachse +z zeigt bei angewinkeltem Arm nach oben
c = Teil((0, 0, 0)); c.rohr([(.3, 0, 0, .05, .05), (.26, 0, 0, .085, .085), (-.12, 0, 0, .085, .085)], (76, 128, 40, 24), 8, ('weiss', 'grau'), .9); c.klotz(-.035, .035, .3, .36, -.035, .035, 'tinte'); c.P = [(x, z * -1, y) for x, y, z in c.P]; T['dose'] = c
bio = io.BytesIO(); im.save(bio, 'PNG', optimize=True); aus = os.path.join(os.path.dirname(__file__), '../games/arschbombe/js/m_finn.js')
open(aus, 'w').write('// Erzeugt von werkzeug/finn-bauen.py, bitte nicht von Hand ändern\nM_HELDEN.finn = ' + json.dumps(dict(tex='data:image/png;base64,' + base64.b64encode(bio.getvalue()).decode(), parts={k: v.pack() for k, v in T.items()}, scale=1.1), separators=(',', ':')) + ';\n')
print(sum(len(t.I) // 3 for t in T.values()), 'Dreiecke,', os.path.getsize(aus) // 1024, 'KB'); im.resize((768, 768), 0).save('/tmp/finn-tex.png')
