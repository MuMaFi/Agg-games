#!/usr/bin/env python3
"""Macht aus einem Musikstück eine Schleife, deren Naht nicht auffällt.

    python3 werkzeug/schleife.py lied.wav games/arschbombe/musik/menu.mp3 [Sekunden]

Schneidet Stille am Anfang und den leiser werdenden Schluss ab, möglichst
auf Taktlänge genau. Hall gibt es nur vom letzten Ton, er klingt in den Anfang
hinein; das Stück selbst bleibt unverändert. Mit Sekunden als dritter Angabe wird genau dort
geschnitten und statt Hall der eigene Ausklang mitgenommen. Gibt [Schleifenanfang, Schleifenende] aus.
Braucht ffmpeg und numpy.
"""
import subprocess, sys
import numpy as np

SR, RAND = 44100, .1


def lesen(f):
    r = subprocess.run(['ffmpeg', '-v', 'error', '-i', f, '-f', 'f32le', '-ac', '2', '-ar', str(SR), '-'], capture_output=True, check=True)
    return np.frombuffer(r.stdout, np.float32).reshape(-1, 2).astype(np.float64)


def pegel(x, fenster=.4):
    n = int(SR * fenster); m = len(x) // n
    return 20 * np.log10(np.sqrt((x[:m * n] ** 2).reshape(m, -1).mean(1)) + 1e-9), n


def falten(x, h):
    n = 1 << (len(x) + len(h)).bit_length()
    return np.stack([np.fft.irfft(np.fft.rfft(x[:, k], n) * np.fft.rfft(h[:, k], n), n)[:len(x) + len(h)] for k in (0, 1)], 1)


def kernteil(x):
    laut = np.flatnonzero(np.abs(x).max(1) > 10 ** (-45 / 20)); x = x[laut[0]:laut[-1] + 1]
    p, n = pegel(x); glatt = np.convolve(p, np.ones(5) / 5, 'same'); mitte = np.median(p)
    k = len(p) - 1
    while k > len(p) // 2 and glatt[k] < mitte - 3: k -= 1
    if k < len(p) - 1:  # vor den Beginn des Leiserwerdens zurück
        while k > len(p) // 2 and p[k] < mitte - 1.5: k -= 1
    return x[:min(len(x), (k + 1) * n)]


def anschlag(x, hop=441):
    m = x.mean(1); n = len(m) // hop; e = np.sqrt((m[:n * hop].reshape(n, hop) ** 2).mean(1)); return np.maximum(0, np.diff(np.log(e + 1e-4)))


def naht(x):
    """Ende suchen, nach dem es klingt wie am Anfang: dort passt die Wiederholung im Takt."""
    a = anschlag(x); w = min(800, len(a) // 4); kopf = a[:w] - a[:w].mean(); best, wert = len(x), 0
    for e in range(int(len(a) * .6), len(a) - w):
        q = a[e:e + w] - a[e:e + w].mean(); c = (kopf * q).sum() / (np.linalg.norm(kopf) * np.linalg.norm(q) + 1e-9) + .15 * e / len(a)
        if c > wert: best, wert = e * 441, c
    return (best, wert) if wert > .45 else (len(x), wert)


def main(quelle, ziel, laenge=None, hall=.14):
    roh = lesen(quelle)
    if laenge: x = roh; ende, wert = round(float(laenge) * SR), 1
    else: x = kernteil(roh); ende, wert = naht(x)
    y = x[:ende]; rng = np.random.default_rng(4)
    t = np.arange(int(SR * 1.6)) / SR; h = rng.standard_normal((len(t), 2)) * np.exp(-t * 4.2)[:, None]; h[:int(SR * .012)] = 0
    h = np.apply_along_axis(lambda v: np.convolve(v, np.ones(9) / 9, 'same'), 0, h); h /= np.sqrt((h ** 2).sum(0))
    nass = falten(y, h) * hall; L = len(y); z = y.copy(); rest = nass[L:]; k = min(len(rest), L)
    if not laenge: z[:k] += rest[:k]  # Hall nur als Nachklang des Endes, nie über dem ganzen Stück
    if laenge: aus = x[ende:]; k = min(len(aus), L); z[:k] += aus[:k]  # der eigene Ausklang klingt in den Anfang hinein
    b = 0 if laenge else int(SR * .03); weiter = x[ende:ende + b]  # winzige Überblendung gegen Knackser
    if laenge: pass  # nichts zu flicken, die Naht liegt auf dem Takt
    elif len(weiter) == b: r = np.linspace(0, 1, b)[:, None]; z[:b] = z[:b] * r + (weiter + nass[L:L + b]) * (1 - r)
    else: r = np.linspace(0, 1, 220)[:, None]; z[:220] *= r; z[-220:] *= r[::-1]
    z *= .89 / np.abs(z).max(); n = int(SR * RAND); z = np.concatenate([z[-n:], z, z[:n]])
    subprocess.run(['ffmpeg', '-y', '-v', 'error', '-f', 'f32le', '-ac', '2', '-ar', str(SR), '-i', '-', '-b:a', '160k', '-map_metadata', '-1', ziel], input=z.astype(np.float32).tobytes(), check=True)
    print(f'[{RAND}, {RAND + L / SR:.4f}]  Kern {len(x) / SR:.1f} s, Schleife {L / SR:.1f} s, Taktgüte {wert:.2f}')


if __name__ == '__main__': main(*sys.argv[1:4])
