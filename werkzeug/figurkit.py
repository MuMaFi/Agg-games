"""Baukasten für selbst gebaute Figuren von Arschbombe: Röhren, Quader und Haarbüschel mit Bemalung.
Benutzt von finn-bauen.py und malte-bauen.py. Vor dem ersten Teil figurkit.farbe setzen."""
import base64, math, struct
N = 192
farbe = None  # Name -> Bildausschnitt, setzt das jeweilige Programm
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
