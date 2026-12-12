"""Render the film's 2,760-frame instrumental score and sound design with NumPy and SciPy.

Run with Python 3.10+ from any directory. All sounds are synthesized here.
"""
from pathlib import Path

import numpy as np
from scipy import signal
from scipy.io import wavfile


RATE = 48_000
BEAT = 60 / 96
BAR = BEAT * 4
FRAMES = 2760 * (RATE // 24)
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


# Each row holds a bass note, three upper voices and the fourth note of the motif.
# Pitches are MIDI note numbers. A 96 BPM beat spans exactly 15 picture frames.
CHORDS = {
    "G":  (43, 59, 66, 69, 71),
    "D":  (38, 57, 62, 66, 69),
    "F#": (42, 57, 62, 69, 64),
    "Em": (40, 55, 59, 66, 64),
    "A":  (45, 55, 61, 64, 69),
    "Bm": (47, 54, 62, 69, 66),
    "C":  (36, 55, 64, 71, 67),
}
# A pair of foreground figures and two gentler answers for detailed edits.
# Beat offset, voice, octave displacement, velocity.
MOTIFS = {
    "glass": [(0, 2, 0, .46), (2, 1, 0, .39), (2.75, 3, 0, .345), (3.5, 1, 12, .30)],
    "keys": [(0, 1, 0, .45), (2.25, 0, 0, .37), (2.78, 2, 0, .34),
             (3, 3, 0, .32), (3.25, 2, 0, .22), (3.75, 1, 0, .29)],
    "space": [(.55, 2, 0, .36), (2.55, 1, 0, .31)],
    "answer": [(0, 2, 0, .41), (1.55, 3, 0, .33), (2.75, 0, 0, .32)],
    "rise": [(0, 1, 0, .405), (1.54, 2, 0, .39), (2.28, 3, 0, .32),
             (2.98, 2, 12, .19), (3.25, 1, 12, .16), (3.51, 2, 0, .29)],
    "rest": [],
}
# Four-beat bars in picture order. The level controls articulation and percussion.
BARS = [
    # 0–15 / Archive, turn, Muse, iris and Library
    ("G", "glass", .74), ("F#", "answer", .57), ("Em", "glass", .67),
    ("A", "keys", .51), ("Bm", "space", .31), ("A", "answer", .49),
    # 15–30 / Three searches and lens inspection
    ("G", "space", .31), ("F#", "glass", .76), ("Em", "answer", .48),
    ("A", "space", .36), ("Bm", "keys", .73), ("A", "glass", .75),
    # 30–50 / The title resolves to an empty input, then a full composer
    ("G", "answer", .44), ("F#", "space", .29), ("Em", "rest", .21),
    ("A", "answer", .51), ("Bm", "glass", .64), ("F#", "keys", .68),
    ("G", "answer", .53), ("A", "space", .32),
    # 50–62.5 / Drawing, height and selection
    ("D", "glass", .62), ("F#", "space", .4), ("G", "keys", .75),
    ("A", "answer", .59), ("Bm", "space", .25),
    # 62.5–72.5 / A quieter, wider voicing under the writing nib
    ("C", "space", .24), ("G", "answer", .46),
    ("Em", "space", .31), ("A", "rest", .17),
    # 72.5–90 / Images develop, pages turn, Skills opens
    ("D", "answer", .56), ("F#", "rise", .78), ("G", "keys", .74),
    ("Bm", "answer", .45), ("A", "glass", .59),
    ("G", "keys", .65), ("F#", "space", .29),
    # 90–105 / New design, comparison and cadence
    ("Em", "answer", .35), ("A", "rise", .85), ("Bm", "glass", 1),
    ("G", "rise", .86), ("Em", "space", .31), ("A", "answer", .46),
]


def compose():
    for bar, (chord, motif, energy) in enumerate(BARS):
        at = bar*BAR
        root, *voices = CHORDS[chord]
        low, middle = voices[:2]
        bass(at+.009, root, BEAT*(1.44-.79*energy), .405+.275*energy, .054)
        if motif in ("rest", "space", "rise", "answer"):
            key(at+.025, low, 1.55, .184, -.31)
            key(at+.048, middle, 1.41, .154, .33)
        if energy > .25:
            pulse(at, .31+.355*energy)
        if energy > .50:
            # A low wooden knock answers the stroke on beat one.
            backbeat = at+BEAT+.012
            bass(backbeat, 47, .17, .52*energy, .78)
            snap(backbeat, .295*energy)
            pulse(at+2*BEAT, .30)
            bass(at+2.5*BEAT, root+7, .34, .36, -.12)
        if energy >= .65:
            brush(at+BEAT*2.50, .087, .27, .119)
            brush(at+BEAT*2.75, .047, -.17, .052)
        if energy > .80:
            bass(at+BEAT*1.54, root+12, .21, .35)
            snap(at+BEAT*3.017, .22)
            brush(at+BEAT*3.77, .047, -.23, .062)
        for i, (offset, voice, octave, level) in enumerate(MOTIFS[motif]):
            note = voices[voice] + octave
            bright = offset == 0 or note >= 70
            length = .74 if energy < .4 else (.46 if bright else .52)
            key(at+.017+BEAT*offset, note, length, level,
                .2*np.sin(i*2.4+bar), bright)
    # Resolve the main progression before the archive gathers.
    at = len(BARS)*BAR
    pulse(at, .70)
    bass(at+.012, 38, .91, .60, .08)
    for i, note in enumerate([50, 57, 62, 66, 74]):
        key(at + i*.018, note, 1.48, .24, (i-2)*.17, i == 4)
    for i, note in enumerate([50, 54, 64, 69]):
        key(at+.08+i*.026, note, 2.54, .124, -.37+.24*i)


def click(at, pan):
    # The release resonates at a slightly higher frequency than the press.
    for offset, pitch, level in [(0, 2050, .48), (.098, 2690, .50)]:
        tap(at+offset, level, pan, pitch)
        t = seconds(.048)
        click_noise = noise(t, 6300, 12800) * np.exp(-t/.004)
        place(at+offset, click_noise, .33, pan, .04)


def typing(start, finish, count, pan=0):
    gaps = rng.uniform(.57, 1.24, count-1)
    gaps[len(gaps)//2] *= 1.55
    offsets = np.r_[0, np.cumsum(gaps)]/sum(gaps)
    for x in offsets:
        side = pan + (x-.5)*.21
        at = start+(finish-start)*x
        tap(at, rng.uniform(.20, .34), side, rng.uniform(570, 1310))
        tap(at+.036, .108, side, 1600)


def chime(at, note):
    for i, partial in enumerate([0, 12, 19]):
        key(at+.009*i, note+partial, 1.71, .184/(1+i), (i-1)*.24, True)


def pencil(at, length, pan):
    t = seconds(length)
    grain = noise(t, 1900, 6900) * (.86 + .14*np.sin(TAU*67*t))
    env = np.sin(np.pi*t/length)**1.9
    place(at, grain*env, .055, pan, .085)
    tap(at+length*.88, .094, pan, 1610)


def orbit(at, length):
    # One continuous pass. Perspective moves the sound around the listener
    # and the fraction of the turn covered per second falls towards the exit.
    t = seconds(length)
    u = t / length
    angle = TAU * (1-(1-u)**1.7)
    pan = .81*np.sin(angle)
    envelope = np.sin(np.pi*u)**.75 * (.74-.29*np.cos(angle))
    air = .042*noise(t, 270, 690)+.021*noise(t, 1600, 4000)
    tone = np.sin(TAU*hz(54)*t + 3.7*np.sin(angle))
    sound = envelope * (air+.126*tone)
    place(at, sound*np.sqrt((1-pan)/2), 1, -1, .19)
    place(at, sound*np.sqrt((1+pan)/2), 1, 1, .19)


def bloom(at, length, pan, gain):
    # Dissolving grains share one envelope and leave a short reflection.
    t = seconds(length)
    u = t/length
    dust = noise(t, 2300, 9500)*(.55+.45*np.sin(35*u+22*u*u))
    env = np.sin(np.pi*u)**1.4
    tone = sum(np.sin(TAU*hz(n)*t + .64*np.sin((9+i)*u)) for i, n in enumerate([78, 81, 86]))
    place(at, (dust*.56+.34*tone)*env, gain, pan, .53)


def page(at, pan, length):
    # Paper bends slowly and makes a much shorter, lower sound at the binding.
    t = seconds(length)
    u = t/length
    flutter = .72+.28*np.cos(TAU*(9*u-5*u*u))
    sound = (.96*noise(t, 430, 1150)+.57*noise(t, 2000, 7200))*flutter
    place(at, sound*np.sin(np.pi*u)**2, .078, pan, .13)
    brush(at+length*.81, .071, -pan, .101)
    tap(at+length*.88, .195, -pan, 478)


def archive_and_search():
    sweep(.72, .92, .107, -.73)
    droplet(.084, 81, .48, -.12)
    droplet(1.79, 83, .31, .36)
    sweep(2.41, .91, .091, .54)
    orbit(3.2, 1.70)
    droplet(4.92, 76, .33, .18)
    sweep(8.38, 1.17, .144, -.66)
    chime(8.71, 81)
    sweep(11.30, .89, .131, .49)
    droplet(11.33, 86, .47, .02)
    key(13.24, 81, .70, .29, -.22, True)
    bloom(14, 1.88, .22, .056)
    sweep(15.42, .87, .09, -.54)

    typing(16, 17.44, 11)
    # One rippling chord covers all twelve arrivals, with no repeated list ticks.
    sweep(17.85, .94, .110, -.68)
    for i, note in enumerate([57, 62, 66, 69]):
        key(17.45+.234*i, note, .52, .235, -.35+.23*i, True)
    droplet(18.48, 81, .35, .33)
    typing(19.4, 20.79, 10, -.07)
    sweep(21.02, .67, .101, .64)
    typing(22.35, 23.84, 9, .04)
    droplet(24.1, 81, .39, .09)
    click(24.89, .13)
    sweep(25.35, .79, .143, -.68)
    tap(26.04, .28, .52, 732)
    bloom(26.43, 2.15, .42, .035)
    droplet(28.82, 86, .43, .39)
    sweep(29.37, .80, .111, .61)


def composer():
    # A shape resolves into a word, then the score makes space for the empty input.
    sweep(30.31, .99, .129, -.64)
    bloom(30.53, 1.82, -.09, .039)
    chime(32.36, 81)
    sweep(34.89, .86, .090, .53)
    tap(36.32, .21, -.30, 754)
    typing(36.80, 38.16, 11, -.18)
    droplet(38.21, 81, .49, -.24)
    sweep(39.63, .77, .102, -.44)
    for start, end, pan in [(39.84, 40.78, -.37), (40.61, 41.41, -.24),
                            (41.58, 42.66, .37)]:
        pencil(start, .19, pan)
        pencil(end-.21, .21, pan)
    # Three attachments have different pitches, weight and horizontal position.
    for at, pan, note in [(44.14, -.36, 74), (44.85, -.13, 78), (45.61, .10, 81)]:
        sweep(at, .38, .077, pan)
        droplet(at+.087, note, .39, pan)
    sweep(46.47, .76, .103, .49)
    click(49.30, .22)
    sweep(50.67, .91, .127, -.61)

    for at, length, pan in [(51.12, .46, -.38), (51.86, .34, .16),
                            (52.48, .53, .38), (53.30, .44, -.22)]:
        pencil(at, length, pan)
    chime(54.01, 86)
    sweep(55.33, 1.04, .128, .58)
    for i, note in enumerate([59, 62, 66, 69, 74]):
        key(55.38+.548*i, note, .58, .26, -.44+.21*i, True)
    click(58.60, .22)
    droplet(59.19, 81, .46, -.20)
    sweep(59.93, .96, .113, -.58)


def atlas_and_resources():
    sweep(62.10, .91, .12, .66)
    for at, length, pan in [(62.51, .49, -.30), (63.14, .27, -.18), (63.83, .63, .05),
                            (64.68, .49, .15), (65.41, .28, .31)]:
        pencil(at, length, pan)
    page(66.34, -.28, .53)
    tap(67.32, .26, -.12, 729)
    key(68.12, 71, .97, .32, .11)
    sweep(69.39, 1.03, .116, .51)
    chime(70.53, 81)
    # The grain opens gradually as the image comes into focus.
    click(72.02, -.19)
    bloom(72.17, 3.01, -.29, .055)
    bloom(73.36, 3.23, .33, .042)
    sweep(75.80, 1.38, .136, -.71)
    droplet(77.17, 86, .45, .22)
    sweep(79.49, .78, .108, .49)
    for at, length in [(80.12, .53), (81.45, .42), (82.75, .49), (83.79, .34)]:
        page(at, .36, length)
    sweep(85.06, .72, .124, -.63)
    click(86.24, -.26)
    droplet(87.16, 81, .43, .14)


def site_and_wordmark():
    sweep(89.02, .93, .116, .65)
    pencil(90.37, .42, -.11)
    click(91.91, .08)
    sweep(92.47, 1.08, .156, -.64)
    chime(92.67, 81)
    droplet(93.51, 85, .37, .18)
    sweep(94.72, .88, .108, .63)
    bloom(95.02, 1.84, .31, .035)
    sweep(96.74, .79, .104, -.48)
    droplet(98.11, 83, .412, .18)
    # Cross the centre on each wipe and leave the edges quiet.
    sweep(100.03, .94, .123, .57)
    sweep(101.31, 1.24, .115, -.88)
    sweep(103.06, 1.38, .118, .88)
    sweep(104.87, 1.03, .135, -.59)
    bass(104.62, 36, .39, .34, .63)
    brush(104.87, .102, .19, .213)
    droplet(105.14, 86, .33, .12)
    for i, note in enumerate([50, 57, 62, 66, 69, 74]):
        key(105.14+i*.275, note, 1.82, .28, (i-2)*.17, i>2)
    for i in range(8):
        page(105.14+i*.188, .45*np.cos(i*.785), .24)
    for i,note in enumerate([47, 54, 59, 62, 66]):
        key(107.58+i*.082,note,2.8,.27,(2-i)*.22)
    bass(107.57,35,1.54,.37)
    for i in range(6):
        tap(108.29+i*.26,.19,.46*np.sin(i*1.22),1180-65*i)
    sweep(109.18,1.68,.19,-.5)
    click(110.81,.05)
    for i,note in enumerate([38,45,54,61,66,74]):
        key(111.64+i*.074,note,2.29,.35,(i-2)*.13,i>=4)
    chime(112.52,81)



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
    out[-2*RATE:] *= np.cos(np.linspace(0, np.pi/2, 2*RATE))[:, None] ** 2
    assert out.shape == (FRAMES, 2) and np.isfinite(out).all()
    OUTPUT.parent.mkdir(parents=True, exist_ok=True)
    wavfile.write(OUTPUT, RATE, np.rint(out * 32767).astype("<i2"))
    print(f"{OUTPUT.name}  {FRAMES/RATE:.3f} s  peak {20*np.log10(abs(out).max()):.2f} dBFS")


if __name__ == "__main__":
    assert len(BARS)*BAR == 105
    compose()
    archive_and_search()
    composer()
    atlas_and_resources()
    site_and_wordmark()
    master()
