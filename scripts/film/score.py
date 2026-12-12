"""Render the film's 1,355-frame instrumental score and sound design with NumPy and SciPy.

Run with Python 3.10+ from any directory. All sounds are synthesized here.
"""
from pathlib import Path

import numpy as np
from scipy import signal
from scipy.io import wavfile


RATE = 48_000
BEAT = 60 / 98
BAR = BEAT * 4
FRAMES = 1355 * (RATE // 24)
OUTPUT = Path(__file__).resolve().parents[2] / ".local" / "film" / "full-score.wav"
TAU = 2 * np.pi
rng = np.random.default_rng(96)
mix = np.zeros((FRAMES, 2))
send = np.zeros_like(mix)


def seconds(length):
    return np.arange(round(length * RATE)) / RATE


def hz(note):
    return 440 * 2 ** ((note - 69) / 12)


def filtered(samples, low, high):
    bands = signal.butter(2, [low, high], btype="bandpass", fs=RATE, output="sos")
    return signal.sosfilt(bands, samples, axis=0)


def noise(t, low, high):
    x = filtered(rng.standard_normal(len(t)), low, high)
    return x / np.std(x)


def place(start, mono, level, pan=0, room=.15):
    i = round(start * RATE)
    n = min(len(mono), FRAMES - i)
    fade = min(n // 4, 720)
    stereo = mono[:n, None] * (level * np.sqrt([(1 - pan) / 2, (1 + pan) / 2]))
    stereo[-fade:] *= np.linspace(1, 0, fade)[:, None]
    mix[i:i+n] += stereo
    send[i:i+n] += room * stereo


def bass(at, note, length, level=.82, slide=0):
    t = seconds(length)
    # A short bend gives the finger release a soft edge.
    a = TAU * hz(note) * (t + slide * .035 * (1 - np.exp(-t/.035)))
    pluck = np.exp(-t/.067)
    tone = np.sin(a + .45 * pluck * np.sin(a))
    tone += .24 * np.sin(2*a) + .14 * pluck * np.sin(3*a)
    env = (1 - np.exp(-t/.004)) * np.exp(-1.6*t/length)
    env *= np.minimum(1, (length-t)/.049)
    place(at, np.tanh(1.14 * tone) * env, level, room=.03)


def key(at, note, length, level, pan, bell=False):
    t = seconds(length)
    a = TAU * hz(note) * t
    if bell:
        # A struck glass rim has inharmonic upper partials and a short contact.
        tone = np.sin(a) + .24 * np.sin(2.684*a) * np.exp(-14*t)
        tone += .13 * np.sin(4.16*a) * np.exp(-30*t)
        tone += .124 * np.exp(-240*t) * noise(t, 1150, 4600)
        env = (1 - np.exp(-t/.0012)) * np.exp(-4.6*t/length)
    else:
        # Two slightly detuned electric piano tines.
        mod = .66 * np.exp(-16*t) * np.sin(2.004*a)
        tone = .65 * np.sin(a + mod) + .35 * np.sin(.997*a + mod)
        tone += .21 * np.exp(-6*t) * np.sin(2.001*a)
        env = (1 - np.exp(-t/.0036)) * np.exp(-2.6*t/length)
    place(at, tone * env, level, pan, .33 if bell else .24)


def droplet(at, note, level, pan):
    t = seconds(.32)
    a = TAU * hz(note) * (t - .014 * (1 - np.exp(-t/.022)))
    env = (1 - np.exp(-t/.0014)) * np.exp(-t/.029)
    tone = np.sin(a) + .14*np.sin(2*a) + .13*noise(t, 3200, 7200)
    place(at, tone * env, level, pan, .39)


def tap(at, level, pan, pitch=940):
    t = seconds(.10)
    for offset, f, v in [(0, pitch, 1), (.018, pitch*.73, .50)]:
        tone = np.sin(TAU*f*t) + .35*np.sin(TAU*f*2.36*t)
        tone += .45 * noise(t, 1600, 7800)
        place(at+offset, tone * np.exp(-t/.0062), level*v, pan, .095)


def pulse(at, level):
    t = seconds(.32)
    a = TAU * (53*t + 2.3 * (1 - np.exp(-t/.017)))
    place(at, np.sin(a) * np.exp(-t/.064) * (1-np.exp(-t/.0014)), level, room=.04)


def snap(at, level):
    t = seconds(.17)
    body = np.sin(TAU * (289*t + .84*(1-np.exp(-t/.007))))
    burst = noise(t, 1150, 6300) * (.6 + .4*np.cos(TAU*103*t))
    place(at, (.67*body + .67*burst)*np.exp(-t/.023), level, -.09, .15)
    tap(at + .008, level*.65, .125, 761)


def brush(at, level, pan, length):
    t = seconds(length)
    air = noise(t, 5900, 13600)
    place(at, air * np.exp(-5.5*t/length) * (1-np.exp(-t/.0023)), level, pan, .14)


def sweep(at, length, level, pan):
    # The brightest part of the passing sound lands on the scene change.
    t = seconds(length)
    x = t/length
    env = np.sin(np.pi * x**1.6)**3
    air = noise(t, 300, 1010)*.38 + noise(t, 1300, 5500)*env*.55
    place(at-length*.64, air * env * (1-x), level, pan, .33)
    place(at-length*.64, air * env * x, level, -pan, .33)


def grid(bar, beat):
    return .02 + bar * BAR + beat * BEAT


def harmony():
    roots = [43, 42, 40, 45, 47, 45, 43, 42, 40, 45, 47, 45, 43, 42, 47, 45,
             43, 42, 40, 45, 43, 45, 38]
    for bar, root in enumerate(roots):
        if bar in (0, 1):
            phrase = [(0, .61, .65)]
        elif bar in (4, 5, 6, 7, 8, 14, 15, 16, 17):
            phrase = [(.03, .47, .36), (.78, .35, .27), (1, .78, .62)]
        elif bar == 22:
            phrase = [(0, 1.3, .60)]
        else:
            phrase = [(0, .67, .61), (1, .48, .36), (2.5, .44, .44), (3.5, .40, .37)]
        for beat, length, level in phrase:
            if bar == 21 and beat > 2.5:
                continue
            bass(grid(bar, beat), root + (7 if beat == .78 else 0),
                 length*BEAT, level, -.24 if beat == 1 else .07)


def theme():
    # Two alternating phrases. The first leaves room for the moving cursor.
    # The second puts the keys in front, over a simpler, higher bass part.
    glass = [
        (69, 66, 74, 71), (66, 62, 69, 64), (64, 71, 78, 76), (69, 64, 73, 76),
        (66, 62, 69, 71), (64, 61, 69, 76), (62, 66, 74, 69), (66, 69, 76, 78),
        (71, 67, 74, 76), (69, 64, 73, 71), (62, 66, 71, 78), (61, 64, 69, 76),
        (62, 66, 74, 71), (66, 69, 76, 78), (62, 69, 71, 66), (64, 61, 69, 76),
        (66, 62, 71, 74), (69, 64, 76, 78), (64, 71, 78, 76), (69, 64, 73, 76),
        (66, 62, 69, 71), (64, 61, 69, 73),
    ]
    for bar, (a, b, c, d) in enumerate(glass):
        if bar in (4, 5, 6, 7, 8, 9, 14, 15, 16, 17):
            notes = [(0, a, 9), (2.25, b-12, 8), (2.78, c-12, 7),
                     (3, d-12, 6), (3.25, c-12, 5), (3.75, b, 6)]
            if bar in (7, 9):
                notes = [(0, a, 8), (.75, b-12, 5), (1.5, c-12, 7),
                         (2.25, d-12, 6), (3, c-12, 8), (3.5, b-12, 4)]
        else:
            notes = [(0, a, 8), (2, b, 7), (2.75, c, 7), (3.5, d, 8)]
            if bar in (3, 13):
                notes.extend([(3.74, b, 6), (3.9, a, 6)])
            if bar == 21:
                notes = notes[:3]
        for i, (beat, note, velocity) in enumerate(notes):
            bright = beat == 0 or note >= 69
            length = .45 if bright else .53
            key(grid(bar, beat), note, length, .060*velocity,
                .17*np.sin(i*2.4+bar), bright)
    for i, note in enumerate([50, 57, 62, 66, 74]):
        key(grid(22, 0) + i*.018, note, 1.38, .25, (i-2)*.17, i == 4)


def rhythm():
    for bar in range(22):
        if bar in (4, 5, 6, 7, 8, 9, 14, 15, 16, 17):
            if bar not in (8, 9, 17):
                pulse(grid(bar, 0), .31)
            snap(grid(bar, 3), .21)
            continue
        pulse(grid(bar, 0), .69)
        pulse(grid(bar, 2), .32)
        # A low wooden knock followed by a bright, clipped finger snap.
        at = grid(bar, 1) + .012
        bass(at, 47, .17, .57, .78)
        snap(at, .32)
        tap(at+.065, .26, .12, 643)
        if bar in (0, 2, 3, 10, 12, 13, 18, 20):
            brush(grid(bar, 2.50), .114, .27, .119)
            brush(grid(bar, 2.75), .064, -.17, .05)


def click(at, pan):
    # A small shell flex, switch press and release with distinct time constants.
    for offset, pitch, level in [(0, 2050, .56), (.119, 2690, .62)]:
        tap(at+offset, level, pan, pitch)
        t = seconds(.048)
        click_noise = noise(t, 6300, 12800) * np.exp(-t/.004)
        place(at+offset, click_noise, .38, pan, .04)


def chime(at, note):
    for i, partial in enumerate([0, 12, 19]):
        key(at+.009*i, note+partial, 1.71, .214/(1+i), (i-1)*.24, True)


def picture():
    for at, length, gain in [
        (1.49, .49, .103), (2.05, .72, .095), (3.75, 1.07, .13),
        (7.63, 1.11, .168), (8.43, .73, .11), (10.48, .98, .116),
        (12.05, .63, .093), (12.97, .78, .125), (15.21, .68, .117),
        (16.87, .98, .113), (17.92, .91, .109), (20.42, .83, .148),
        (24.72, .61, .107), (31.89, 1.02, .185), (32.84, .63, .088),
        (34.96, 1.21, .135), (35.75, .92, .081), (37.64, .93, .152),
        (40.59, .81, .109), (42.48, .83, .095), (43.04, .83, .113),
        (44.17, .67, .129), (47.33, 1.05, .177), (49.97, .97, .184),
    ]:
        sweep(at, length, gain, .75 if round(at*2) % 2 else -.75)
    for i in range(26):
        tap(3.48 + .125*i, .080 + .023*np.sin(i), .59*np.sin(i*.25), 1260+i*23)
    for at, note, gain, pan in [
        (1.66, 81, .28, -.22), (2.17, 83, .30, .27), (4.16, 81, .31, -.20),
        (8.01, 83, .62, .14), (9.57, 76, .37, -.20), (11.41, 73, .31, .20),
        (15.36, 76, .31, -.06), (16.56, 83, .33, .09), (19, 79, .41, .23),
        (21.44, 76, .37, -.20), (23.43, 81, .59, -.19), (25.75, 74, .38, .13),
        (27.44, 86, .64, -.20), (31.08, 78, .40, .19), (33.26, 83, .31, -.36),
        (34.04, 86, .63, .05), (38.49, 81, .41, .34), (39.96, 76, .31, .40),
        (41.23, 86, .59, -.34), (41.51, 79, .61, .20), (44.58, 83, .65, -.27),
        (45.05, 81, .56, .15), (48.27, 81, .41, -.30), (50.04, 74, .47, .20),
    ]:
        droplet(at, note, gain, pan)
    for at, pan in [
        (9.32, .15), (14.07, -.23), (14.30, -.08), (14.78, .04),
        (18.82, .14), (21.07, -.13), (24.03, .16), (25.48, -.07),
        (25.75, .19), (29.77, .07), (32.32, -.11), (43.74, .10), (48.27, -.11),
    ]:
        click(at, pan)
    for i, at in enumerate([27.57, 27.70, 27.81, 27.91, 28.02, 28.16, 28.29,
                            28.38, 28.50, 28.64, 28.80, 28.92, 29.02, 29.16]):
        tap(at, rng.uniform(.27, .43), -.13+.02*i, rng.uniform(550, 1200))
        tap(at+.039, .15, .13-.02*i, 1640)
    for at, note in [(30.18, 90), (35.66, 86), (40.57, 90)]:
        chime(at, note)
    for i in range(12):
        tap(38.74+i*.052, .092, -.49+.075*i, 665+i*133)
    # A closing shuffle folds into the final chord.
    for i in range(8):
        tap(53.27+i*.072, .23, -.39+.08*i, 915-i*71)
        brush(53.27+i*.072, .113, .35-.08*i, .113)
    sweep(53.57, .59, .124, -.65)
    sweep(54.03, .53, .181, .65)
    pulse(grid(22, 0), .76)
    bass(53.39, 36, .49, .49, .67)


def master():
    # Separate diffuse room tails for the left and right reflections.
    t = seconds(1.68)
    for ch in range(2):
        ir = noise(t, 360, 7600) * np.exp(-t/.298)
        ir[t < .023] = 0
        ir /= np.linalg.norm(ir)
        for delay, gain in [(.051, .49), (.111, .32), (.316, .46), (.632, .21)]:
            ir[round(RATE * (delay + ch*.014))] += gain
        reflected = .76 * send[:, ch] + .24 * send[:, 1-ch]
        mix[:, ch] += signal.fftconvolve(reflected, ir)[:FRAMES]
    out = filtered(mix, 30, 17700)
    out = np.tanh(1.14 * out) * .76
    out[-RATE:] *= np.cos(np.linspace(0, np.pi/2, RATE))[:, None] ** 2
    OUTPUT.parent.mkdir(parents=True, exist_ok=True)
    wavfile.write(OUTPUT, RATE, np.rint(out * 32767).astype("<i2"))
    print(f"{OUTPUT.name}  {FRAMES/RATE:.3f} s  peak {20*np.log10(abs(out).max()):.2f} dBFS")


if __name__ == "__main__":
    harmony()
    theme()
    rhythm()
    picture()
    master()
