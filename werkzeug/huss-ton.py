#!/usr/bin/env python3
"""Baut die Tonspur und den Zeitplan für games/huss/.

Stimme: Piper (Sprachausgabe, Stimme en_US-ryan-high), Musik: selbst erzeugt mit numpy.
Aufruf:  python3 werkzeug/huss-ton.py <piper-programm> <stimm-modell.onnx>
Schreibt games/huss/ton.wav (wird danach zu ton.m4a/ton.mp3 umgewandelt) und games/huss/zeitplan.js.
"""
import json, subprocess, sys, tempfile, wave
from pathlib import Path
import numpy as np
from scipy.signal import butter, sosfilt, resample_poly

PIPER, MODELL = sys.argv[1], sys.argv[2]
ZIEL = Path(__file__).resolve().parent.parent / 'games' / 'huss'
SR = 48000
BPM = 124
BEAT = 60 / BPM
BAR = BEAT * 4
RNG = np.random.default_rng(7)


# ---------- Stimme ----------
def sprich(text, laenge=1.0):
    with tempfile.NamedTemporaryFile(suffix='.wav') as f:
        subprocess.run([PIPER, '-m', MODELL, '-f', f.name, '--length-scale', str(laenge)],
                       input=text.encode(), check=True, capture_output=True)
        with wave.open(f.name) as w:
            sr = w.getframerate()
            x = np.frombuffer(w.readframes(w.getnframes()), dtype=np.int16).astype(np.float32) / 32768
    x = resample_poly(x, SR, sr).astype(np.float32)
    # Stille vorne/hinten abschneiden
    env = np.abs(x) > 0.01
    i0, i1 = np.argmax(env), len(x) - np.argmax(env[::-1])
    x = x[max(0, i0 - 200):min(len(x), i1 + 800)]
    # etwas Präsenz und Druck: leichte Sättigung, dann normalisieren
    x = np.tanh(x / np.max(np.abs(x)) * 1.6) / np.tanh(1.6)
    return x * 0.9


ZEILEN = {
    'party':    'In this town, everybody goes out partying...',
    'kleider':  'Everybody has cool clothes...',
    'freund':   'Everybody has a best friend...',
    'geschenk': 'Everybody brings a gift for Mia...',
    'auto':     'Everybody has a cool car...',
    'club':     'Everybody can dance...',
    'heute':    "Tonight is Mia's party.",
    'einlad':   'Everybody got invited...',
    'warten':   'Everybody is waiting for the DJ...',
    'nodj':     "But the DJ doesn't show up.",
    'stopp':    'The music stops.',
    'heim':     'Everybody goes home...',
    'ichdj':    "I'm the DJ now.",
    'jetzt':    'Now everybody is partying...',
    'selfie':   'Everybody wants a selfie...',
    'polizei':  'Then the police shows up.',
    'renn':     'Everybody runs...',
    'polparty': 'Now even the police is partying...',
    'muede':    'Everybody is tired...',
    'bester':   'And my best friend?',
    'immer':    'Still the plant.',
    'mitmir':   'with me!',
    'ausser':   'except me.',
    'huss':     'Huss!',
}
print('Stimme wird erzeugt …')
STIMME = {k: sprich(v, 0.92 if k != 'huss' else 0.85) for k, v in ZEILEN.items()}
for k, v in STIMME.items():
    print(f'  {k:8s} {len(v) / SR:5.2f} s')
DAUER = {k: len(v) / SR for k, v in STIMME.items()}

# ---------- Zeitplan: alles direkt hintereinander, ohne Pausen ----------
LUECKE = 0.05                       # zwischen zwei Sätzen
HS = float(sys.argv[3]) if len(sys.argv) > 3 else 0.36     # Abstand der drei HUSS
NACH = float(sys.argv[4]) if len(sys.argv) > 4 else 0.45   # 6-7-Hände nach dem dritten HUSS
stimme_ev, shots, texte, huss, kicks, musik_wechsel = [], [], [], [], [], []


def sag(t, k, vol=1.0, chor=False):
    stimme_ev.append((t, k, vol, chor))
    return t + DAUER[k]


def schnitt(t, sid):
    if shots:
        shots[-1]['t1'] = t
    shots.append(dict(id=sid, t0=t, t1=None))


def text(t, txt, hl):
    if texte and texte[-1]['t1'] is None:
        texte[-1]['t1'] = t
    texte.append(dict(t0=t, t1=None, text=txt, hl=hl))


def textende(t):
    if texte and texte[-1]['t1'] is None:
        texte[-1]['t1'] = t


# Ablauf: (art, …)
#   L: Satz  (schlüssel, shot oder None, text, hervorgehoben)
#   X: „except me“ / „with me“ (shot, schlüssel)
#   H: HUSS HUSS HUSS (chor?)
#   M: Musik wechseln (voll | dumpf | still)
#   D: Drop
ABLAUF = [
    ('M', 'voll'),
    ('L', 'party', 'strasse', 'IN THIS TOWN… EVERYBODY GOES OUT PARTYING', ['PARTYING']), ('X', 'bordstein', 'ausser'), ('H', False),
    ('L', 'kleider', 'kleider', 'EVERYBODY HAS COOL CLOTHES', ['COOL', 'CLOTHES']), ('X', 'benkleid', 'ausser'), ('H', False),
    ('L', 'freund', 'freunde', 'EVERYBODY HAS A BEST FRIEND', ['BEST', 'FRIEND']), ('X', 'pflanze', 'ausser'), ('H', False),
    ('L', 'auto', 'autos', 'EVERYBODY HAS A COOL CAR', ['COOL', 'CAR']), ('X', 'roller', 'ausser'), ('H', False),
    ('L', 'club', 'club', 'EVERYBODY CAN DANCE', ['DANCE']), ('X', 'zimmer', 'ausser'), ('H', False),
    ('L', 'heute', 'mia', "TONIGHT IS MIA'S PARTY", ["MIA'S", 'PARTY']),
    ('L', 'einlad', 'einladung', 'EVERYBODY GOT INVITED', ['INVITED']), ('X', 'handy', 'ausser'), ('H', False),
    ('L', 'geschenk', 'geschenke', 'EVERYBODY BRINGS A GIFT FOR MIA', ['GIFT']), ('X', 'pizza', 'ausser'), ('H', False),
    ('L', 'warten', 'warten', 'EVERYBODY IS WAITING FOR THE DJ', ['DJ']),
    ('L', 'nodj', 'keindj', "BUT THE DJ DOESN'T SHOW UP", ['DJ']),
    ('M', 'still'),
    ('L', 'stopp', 'stopp', 'THE MUSIC STOPS', ['STOPS']),
    ('L', 'heim', 'heimgehen', 'EVERYBODY GOES HOME', ['HOME']), ('X', 'allein', 'ausser'), ('H', False),
    ('L', 'ichdj', 'dj', "I'M THE DJ NOW 😎", ['DJ', 'NOW']),
    ('D',),
    ('L', 'jetzt', 'finale', 'NOW EVERYBODY IS PARTYING', ['PARTYING']), ('X', 'huss', 'mitmir'), ('H', True),
    ('L', 'selfie', 'selfie', 'EVERYBODY WANTS A SELFIE', ['SELFIE']), ('X', None, 'mitmir'), ('H', True),
    ('L', 'polizei', 'polizei', 'THEN THE POLICE SHOWS UP', ['POLICE']),
    ('L', 'renn', 'rennen', 'EVERYBODY RUNS', ['RUNS']), ('X', 'weiter', 'ausser'), ('H', False),
    ('L', 'polparty', 'polparty', 'NOW EVEN THE POLICE IS PARTYING', ['POLICE']), ('X', None, 'mitmir'), ('H', True),
    ('L', 'muede', 'muede', 'EVERYBODY IS TIRED', ['TIRED']), ('X', 'wach', 'ausser'), ('H', False),
    ('L', 'bester', 'frage', 'AND MY BEST FRIEND?', ['BEST', 'FRIEND?']),
    ('L', 'immer', 'pflanzedj', 'STILL THE PLANT 🌱', ['PLANT']), ('H', True),
]
t = 0.0
musik = []          # (t0, t1, art)
modus, m0 = 'voll', 0.0
drop = None
for e in ABLAUF:
    art = e[0]
    if art == 'M':
        if t > m0: musik.append((m0, t, modus))
        modus, m0 = e[1], t
    elif art == 'D':
        if t > m0: musik.append((m0, t, modus))
        drop, modus, m0 = t, 'voll', t
    elif art == 'L':
        _, k, sid, txt, hl = e
        if sid: schnitt(t, sid)
        text(t, txt, hl)
        t = sag(t, k) + LUECKE
    elif art == 'X':
        _, sid, k = e
        if sid: schnitt(t - 0.04, sid)
        if k == 'ausser':
            text(t, '…EXCEPT ME', ['EXCEPT', 'ME'])
            if modus == 'voll':
                musik.append((m0, t, 'voll')); modus, m0 = 'dumpf', t
        else:
            text(t, '…WITH ME!', ['WITH', 'ME!'])
        t = sag(t, k) + 0.04
    elif art == 'H':
        for i in range(3):
            sag(t + i * HS, 'huss', 0.92 + 0.06 * i, chor=e[1])
            huss.append(t + i * HS); kicks.append(t + i * HS)
        t = t + 2 * HS + DAUER['huss'] + NACH
        textende(t)
        if modus == 'dumpf':
            musik.append((m0, t, 'dumpf')); modus, m0 = 'voll', t
GESAMT = 60.0
print(f'Geschichte vorbei bei {t:.2f} s (Drop bei {drop:.2f} s)')
assert t < GESAMT - 1.5, 'zu lang'
schnitt(t, 'ende')
shots[-1]['t1'] = GESAMT
textende(t)
musik.append((m0, GESAMT, modus))
# ---------- Musik ----------
N = int(GESAMT * SR)
tt = np.arange(N) / SR


def lp(x, f, o=2):
    return sosfilt(butter(o, f, 'low', fs=SR, output='sos'), x)


def hp(x, f, o=2):
    return sosfilt(butter(o, f, 'high', fs=SR, output='sos'), x)


def bp(x, a, b, o=2):
    return sosfilt(butter(o, [a, b], 'band', fs=SR, output='sos'), x)


def setz(spur, t0, s, g=1.0):
    i = int(round(t0 * SR))
    if i >= len(spur) or i + len(s) <= 0:
        return
    j = min(len(spur), i + len(s))
    spur[max(i, 0):j] += g * s[max(0, -i):j - i]


def kick():
    n = int(0.35 * SR); t = np.arange(n) / SR
    f = 45 + 110 * np.exp(-t * 28)
    ph = 2 * np.pi * np.cumsum(f) / SR
    return (np.sin(ph) * np.exp(-t * 7.5) + 0.25 * np.exp(-t * 300) * RNG.standard_normal(n) * 0.3).astype(np.float32)


def clap():
    n = int(0.25 * SR); t = np.arange(n) / SR
    rau = RNG.standard_normal(n)
    env = np.zeros(n)
    for d in (0, 0.011, 0.022):
        m = t >= d
        env[m] += np.exp(-(t[m] - d) * (60 if d < 0.02 else 18))
    return bp(rau * env, 900, 2600) * 1.4


def hat(lang=False):
    n = int((0.16 if lang else 0.05) * SR); t = np.arange(n) / SR
    return hp(RNG.standard_normal(n), 7500) * np.exp(-t * (22 if lang else 90)) * 0.5


def note(m):
    return 440 * 2 ** ((m - 69) / 12)


def saw_stack(freqs, dauer, stimmen=5, verstimmt=0.012):
    n = int(dauer * SR); t = np.arange(n) / SR
    out = np.zeros(n)
    for f in freqs:
        for v in range(stimmen):
            d = 1 + verstimmt * (v - (stimmen - 1) / 2) / ((stimmen - 1) / 2)
            ph = RNG.random()
            out += 2 * ((t * f * d + ph) % 1) - 1
    return out / (len(freqs) * stimmen)


# Akkorde (Am F C G) — fröhlicher House-Pop
AKK = [[57, 60, 64, 69], [53, 57, 60, 65], [55, 60, 64, 67], [55, 59, 62, 67]]
BASS = [45, 41, 48, 43]

dr = np.zeros(N, np.float32)      # Schlagzeug
syn = np.zeros(N, np.float32)     # Akkorde + Bass + Melodie
K, CL, HO, HC = kick(), clap(), hat(True), hat()
stab_cache = {}
for b in range(int(GESAMT / BAR) + 1):
    t0 = b * BAR
    ci = b % 4
    for q in range(4):
        tb = t0 + q * BEAT
        setz(dr, tb, K, 0.95)
        if q in (1, 3):
            setz(dr, tb, CL, 0.55)
        setz(dr, tb + BEAT / 2, HO, 0.35)
        setz(dr, tb + BEAT / 4, HC, 0.18)
        setz(dr, tb + 3 * BEAT / 4, HC, 0.18)
    # Off-Beat-Akkord-Stabs
    if ci not in stab_cache:
        s = saw_stack([note(m) for m in AKK[ci]], BEAT * 0.42)
        n = len(s); env = np.minimum(1, np.arange(n) / 200) * np.exp(-np.arange(n) / SR * 7)
        stab_cache[ci] = lp(s * env, 3200).astype(np.float32)
    for q in range(4):
        setz(syn, t0 + q * BEAT + BEAT / 2, stab_cache[ci], 0.42)
    # Bass auf den Off-Beats (Achtel)
    for q in range(8):
        if q % 2 == 1:
            n = int(BEAT * 0.45 * SR); tn = np.arange(n) / SR
            f = note(BASS[ci] - 12 + (12 if q == 7 else 0))
            s = (2 * ((tn * f) % 1) - 1) * 0.6 + np.sin(2 * np.pi * f * tn)
            s = lp(s, 600) * np.minimum(1, tn * 300) * np.exp(-tn * 4)
            setz(syn, t0 + q * BEAT / 2, s.astype(np.float32), 0.5)
    # kleine Pluck-Melodie auf jedem zweiten Takt
    if b % 2 == 1:
        mel = [AKK[ci][3] + 12, AKK[ci][2] + 12, AKK[ci][3] + 12, AKK[ci][1] + 24]
        for i, m in enumerate(mel):
            n = int(0.25 * SR); tn = np.arange(n) / SR
            f = note(m)
            s = np.sign(np.sin(2 * np.pi * f * tn)) * 0.4 + np.sin(2 * np.pi * f * tn)
            s = lp(s, 4000) * np.exp(-tn * 14)
            setz(syn, t0 + BEAT * (i * 0.75 + 1), s.astype(np.float32), 0.13)

# Abschnitte: voll / dumpf (von weitem gehört) / still / Aufbau
voll = dr + syn
dumpf = lp(voll, 380, 4) * 0.55
hk = np.zeros(N); hd = np.zeros(N); hs = np.zeros(N)
fade = int(0.03 * SR)
for a, b, art in musik:
    i, j = int(a * SR), min(N, int(b * SR))
    (hk if art == 'voll' else hd if art == 'dumpf' else hs)[i:j] = 1
mix = np.zeros(N)
glatt = lambda x: np.convolve(x, np.ones(fade) / fade, 'same')
mix += voll * glatt(hk) + dumpf * glatt(hd)

# Aufbau vor dem Drop: Rauschfahne, schneller werdende Snare-Wirbel, nur Akkorde gefiltert
for a, b, art in musik:
    if art != 'aufbau':
        continue
    i, j = int(a * SR), int(b * SR)
    n = j - i; tn = np.arange(n) / SR; p = tn / tn[-1]
    rau = RNG.standard_normal(n)
    fahne = bp(rau, 800, 7000) * (p ** 2) * 0.35
    mix[i:j] += fahne
    # Akkorde langsam aufgehend
    mix[i:j] += lp(syn[i:j], 300 + 3000 * p[-1]) * 0.0
    seg = syn[i:j].copy()
    blocks = 24
    out = np.zeros(n)
    for k in range(blocks):
        u, v = k * n // blocks, (k + 1) * n // blocks
        out[u:v] = lp(seg[max(0, u - 2000):v], 250 + 4000 * (k / blocks) ** 2)[-(v - u):]
    mix[i:j] += out * 0.8
    # Snare-Wirbel: Viertel, Achtel, Sechzehntel
    tb = a
    while tb < b - 1e-3:
        rest = b - tb
        step = BEAT if rest > BAR * 2 else BEAT / 2 if rest > BAR else BEAT / 4
        setz(mix, tb, CL, 0.25 + 0.4 * (tb - a) / (b - a))
        tb += step

# Plattenkratzer, wenn der DJ nicht kommt
for a, b, art in musik:
    if art == 'still':
        n = int(0.45 * SR); tn = np.arange(n) / SR
        f = 900 * np.exp(-tn * 5) + 120
        s = bp(RNG.standard_normal(n), 300, 3000) * np.sin(2 * np.pi * np.cumsum(f) / SR * 0.5) ** 2
        setz(mix, a, (s * np.exp(-tn * 4) * 1.2).astype(np.float32))
        # Grillen-Zirpen in der Stille
        tc = a + 1.2
        while tc < b - 0.5:
            n = int(0.18 * SR); tn = np.arange(n) / SR
            s = np.sin(2 * np.pi * 4300 * tn) * (np.sin(2 * np.pi * 28 * tn) > 0.2) * np.exp(-tn * 6)
            setz(mix, tc, s.astype(np.float32), 0.05)
            tc += 0.9

# Ein dicker Schlag auf jedes HUSS
BOOM = kick() * 1.1
for k in kicks:
    setz(mix, k, BOOM, 0.8)
# Drop-Akzent: Becken
n = int(1.6 * SR); tn = np.arange(n) / SR
crash = hp(RNG.standard_normal(n), 4000) * np.exp(-tn * 2.3) * 0.35
setz(mix, drop, crash)
setz(mix, drop, BOOM, 1.0)

# Ausklang: die letzten 2,5 s ausblenden
fa = int(2.5 * SR)
mix[-fa:] *= np.linspace(1, 0, fa) ** 1.5

# ---------- Stimme drüberlegen, Musik darunter wegducken ----------
vo = np.zeros(N)
for (t0, k, vol, chor) in stimme_ev:
    s = STIMME[k]
    setz(vo, t0, s, vol)
    if chor:   # Chor: mehrere tiefer/höher verschobene Kopien, leicht versetzt
        for f, d, g in ((0.82, 0.012, 0.55), (1.12, 0.02, 0.45), (0.92, 0.028, 0.5), (1.04, 0.006, 0.4)):
            c = resample_poly(s, int(1000 * f), 1000).astype(np.float32)
            setz(vo, t0 + d, c, g * vol)
duck = np.convolve((np.abs(vo) > 0.02).astype(float), np.ones(int(0.12 * SR)) / int(0.12 * SR), 'same')
duck = np.clip(duck * 3, 0, 1)
mix = mix * (1 - 0.45 * duck) + vo * 1.05

# Lautheit: weiche Begrenzung
mix = mix / np.percentile(np.abs(mix), 99.95) * 0.85
mix = np.tanh(mix * 1.15) / np.tanh(1.15) * 0.95
st = np.stack([mix, mix], 1)
st = (np.clip(st, -1, 1) * 32767).astype(np.int16)
with wave.open(str(ZIEL / 'ton.wav'), 'wb') as w:
    w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR)
    w.writeframes(st.tobytes())

plan = dict(dauer=GESAMT, bpm=BPM, shots=shots, texte=texte, huss=huss, drop=drop,
            stimme=[dict(t=round(a, 3), k=k, d=round(DAUER[k], 3)) for a, k, _, _ in stimme_ev])
(ZIEL / 'zeitplan.js').write_text('/* erzeugt von werkzeug/huss-ton.py — nicht von Hand ändern */\nwindow.ZEITPLAN=' +
                                  json.dumps(plan, ensure_ascii=False, indent=1) + ';\n', encoding='utf-8')
print('fertig:', ZIEL / 'ton.wav')
for s in shots:
    print(f"  {s['t0']:6.2f}–{s['t1']:6.2f}  {s['id']}")
