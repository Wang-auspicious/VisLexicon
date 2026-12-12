"""Render the film's 2,400-frame instrumental score and sound design with NumPy and SciPy.

Run with Python 3.10+ from any directory. All sounds are synthesized here.
"""
from pathlib import Path

import numpy as np
from scipy import signal
from scipy.io import wavfile


RATE = 48_000
BEAT = 60 / 98
BAR = BEAT * 4
FRAMES = 2400 * (RATE // 24)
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
    # The website address and wordmark sit on the two final 80 BPM bars.
    if bar >= 21:
        return 94 + (bar-21)*3 + beat*.75
    return .02 + bar * BAR + beat * BEAT + (20 if bar >= 12 else 0)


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
        (24.72, .61, .107), (51.89, 1.02, .185), (52.84, .63, .088),
        (54.96, 1.21, .135), (55.75, .92, .081), (57.64, .93, .152),
        (60.59, .81, .109), (62.48, .83, .095), (63.04, .83, .113),
        (64.17, .67, .129), (67.33, 1.05, .177), (69.97, .97, .184),
    ]:
        sweep(at, length, gain, .75 if round(at*2) % 2 else -.75)
    for i in range(9):
        tap(3.47 + .083*i, .105 + .023*np.sin(i), .59*np.sin(i*.65), 1260+i*48)
    for i in range(12):
        tap(18.38 + .081*i, .105, -.48 + .32*(i % 4), 1090+i*62)
    for at, note, gain, pan in [
        (1.66, 81, .28, -.22), (2.17, 83, .30, .27), (4.16, 81, .31, -.20),
        (8.01, 83, .62, .14), (9.57, 76, .37, -.20), (11.41, 73, .31, .20),
        (15.36, 76, .31, -.06), (16.56, 83, .33, .09), (19, 79, .41, .23),
        (21.44, 76, .37, -.20), (23.43, 81, .59, -.19), (25.75, 74, .38, .13),
        (27.44, 86, .64, -.20), (51.08, 78, .40, .19), (53.26, 83, .31, -.36),
        (54.04, 86, .63, .05), (58.49, 81, .41, .34), (59.96, 76, .31, .40),
        (61.23, 86, .59, -.34), (61.51, 79, .61, .20), (64.58, 83, .65, -.27),
        (65.05, 81, .56, .15), (68.27, 81, .41, -.30), (70.04, 74, .47, .20),
    ]:
        droplet(at, note, gain, pan)
    for at, pan in [
        (9.32, .15), (20.15, -.23), (22.85, -.08), (24.91, .04),
        (18.82, .14), (21.07, -.13), (24.03, .16), (25.48, -.07),
        (25.75, .19), (33.35, .07), (52.32, -.11), (63.74, .10), (68.70, -.11), (69.39, .12), (69.74, -.12),
    ]:
        click(at, pan)
    # Eight entries fan out, then the cursor scans the command names.
    reveals = [29.26 + .136*i for i in range(8)]
    highlights = [30.53 + i/2.8 for i in range(6)]
    for i, at in enumerate(reveals + highlights):
        tap(at, rng.uniform(.17, .27), -.29+.04*i, rng.uniform(710, 1420))
        tap(at+.039, .107, .13-.02*i, 1640)
    for at, note in [(51.73, 90), (55.66, 86), (59.94, 90)]:
        chime(at, note)
    for i in range(12):
        tap(56.5+i*.285, .092, -.49+.075*i, 665+i*133)
    # A closing shuffle folds into the final chord.
    for i in range(8):
        tap(96.37+i*.072, .23, -.39+.08*i, 915-i*71)
        brush(96.37+i*.072, .113, .35-.08*i, .113)
    sweep(96.67, .59, .124, -.65)
    sweep(97.13, .53, .181, .65)
    pulse(grid(22, 0), .76)
    bass(96.49, 36, .49, .49, .67)


def interlude(start, end, chords, lift):
    """Fit whole bars between picture edits. Each chord is a bass root and three voices."""
    beat = (end-start) / (4 * len(chords))
    for i, (root, low, middle, high) in enumerate(chords):
        at = start + 4*i*beat
        # The low electric piano is intentionally sparse under the interface sounds.
        bass(at, root, beat*(.88 + .62*(1-lift)), .42+.24*lift, .05)
        key(at+.028, low, 1.2, .19, -.31)
        key(at+.047, middle, 1.1, .16, .33)
        pulse(at, .33+.29*lift)
        if lift >= .55:
            bass(at+beat*2.5, root+7, beat*.54, .35, -.12)
            pulse(at+beat*2, .29)
            snap(at+beat*1.017, .20*lift)
            brush(at+beat*.53, .053, -.31, .087)
            brush(at+beat*2.54, .065, .34, .10)
        if lift >= .95:
            bass(at+beat*1.54, root+12, beat*.33, .34)
            snap(at+beat*3.017, .235)
            brush(at+beat*3.77, .043, -.23, .059)
        if lift < .4:
            phrase = [(.56, high, .34), (2.55, middle, .30)]
        elif i % 2:
            phrase = [(0, high, .37), (1.55, middle, .39), (2.74, low, .375)]
        else:
            phrase = [(0, middle, .375), (1.54, high, .42),
                      (2.28, middle, .33), (3.51, low, .29)]
        if lift >= .95:
            phrase.extend([(2.98, high+12, .195), (3.25, middle+12, .16)])
        for offset, note, strength in phrase:
            key(at + beat*offset, note, .64 if lift < .4 else .43, strength,
                -.16 if offset > 2 else .15, offset < 1 or note >= 71)


def build_and_reveal():
    # The first 12 bars and the assembly sequence retain the original 98 BPM.
    # Eight new bars at 96 BPM bridge the 20-second design pass.
    start = grid(12, 0) - 20
    interlude(start, start+5, [(43, 59, 66, 69), (42, 57, 62, 66)], .32)
    interlude(start+5, start+15, [
        (40, 55, 59, 66), (45, 55, 61, 64),
        (47, 54, 62, 69), (42, 57, 64, 69),
    ], .76)
    interlude(start+15, start+20, [(43, 59, 62, 71), (45, 57, 61, 64)], .49)
    # Pull back for the edit, then open into a five-bar run at 100 BPM.
    interlude(grid(20, 4), 76, [(40, 55, 59, 66), (45, 55, 62, 69)], .28)
    interlude(76, 88, [
        (38, 57, 66, 69), (42, 57, 62, 71), (43, 59, 66, 74),
        (47, 57, 62, 71), (45, 55, 61, 76),
    ], 1)
    interlude(88, 94, [(40, 55, 59, 66), (43, 59, 66, 69)], .32)
    # Let a soft ninth linger behind the last grain of glass.
    for i, note in enumerate([50, 54, 64, 69]):
        key(97.08 + i*.026, note, 2.54, .129, -.37 + .24*i)


def pencil(at, length, pan):
    t = seconds(length)
    grain = noise(t, 1900, 6900) * (.86 + .14*np.sin(TAU*67*t))
    env = np.sin(np.pi*t/length)**1.9
    place(at, grain*env, .059, pan, .085)
    tap(at+length*.88, .108, pan, 1610)


def motion_cues():
    # Command expands, four lines unfold, the cyan tag locks into place.
    for at, length, gain, pan in [
        (29.45, .57, .107, -.58), (33.74, .73, .083, .51),
        (35.04, 1.02, .124, -.54), (38.28, .89, .090, .42),
        (39.96, 1.02, .127, -.52), (42.85, .58, .081, .39),
        (47.19, .69, .095, -.48), (50.02, .81, .132, .55),
        (71.44, .95, .117, -.64), (73.82, .57, .087, .54),
        (76.02, 1.23, .165, -.66), (78.43, .71, .103, .57),
        (80.81, .68, .123, -.51), (83.21, .81, .114, .63),
        (85.64, .78, .113, -.61), (88.02, 1.17, .152, .73),
        (89.91, 1.36, .116, .86), (91.57, 1.36, .125, -.86),
        (93.24, 1.24, .099, .86),
        (94.02, 1.21, .133, -.58),
    ]:
        sweep(at, length, gain, pan)
    for i in (6, 7):
        tap(30.53+i/2.8, .202, -.29+.04*i, 935+i*101)
    for i in range(4):
        tap(44.60+i*.2, .231, -.34+i*.17, 870+i*135)
    for at, pan in [(35.84, .08), (37.82, -.23), (39.20, .20), (47.42, -.16),
                    (73.42, .25), (75.60, -.06), (77.52, -.27), (84.03, .28)]:
        click(at, pan)
    for at, note, gain, pan in [
        (34.43, 81, .41, .15), (38.45, 81, .49, -.24),
        (38.79, 85, .24, -.07), (40.66, 78, .37, .23),
        (42.79, 81, .32, .29), (45.97, 86, .37, .13),
        (49.55, 81, .38, .14), (72.44, 78, .33, .17),
        (75.08, 81, .52, -.22), (76.11, 86, .41, .12),
        (81.69, 83, .43, .13), (85.15, 78, .37, -.23),
        (90.74, 83, .29, -.57), (92.41, 81, .34, .57),
    ]:
        droplet(at, note, gain, pan)
    # Attachment, mention and send. Each tool lands as its stroke completes.
    for start, end, pan in [(42.72, 43.70, -.37), (42.90, 44.00, -.24),
                            (43.05, 44.12, .37)]:
        pencil(start, .19, pan)
        pencil(end-.21, .21, pan)
    for i, at in enumerate([47.50, 47.65, 47.77, 47.87, 47.98, 48.09, 48.19,
                            48.29, 48.41, 48.55, 48.67, 48.79, 48.95, 49.17, 49.37]):
        tap(at, rng.uniform(.22, .35), -.14+.02*i, rng.uniform(630, 1180))
        tap(at+.044, .121, .14-.02*i, 1670)
    # Strike out the repeated labels, then place references and build out the new site.
    for i in range(3):
        tap(73.47+i*.27, .19, .18-i*.14, 1240-i*167)
        brush(73.48+i*.27, .075, .18-i*.14, .164)
    for at in [74.86, 77.82, 80.07, 82.31, 86.18]:
        for i in range(4):
            tap(at+i*.099, .136, -.32+.20*i, 914+i*175)
    chime(76.18, 81)
    chime(87.21, 85)
    for at, direction in [(89.08, -1), (90.74, 1), (92.41, -1)]:
        for i in range(14):
            pan = direction * (i/10 - .65)
            tap(at+i*.123, .067, pan, 550+int(pan*280))
    for i in range(5):
        tap(94.49 + .163*i, .145, -.22+.11*i, 1120+i*113)
    chime(95.63, 81)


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
    assert out.shape == (4_800_000, 2) and np.isfinite(out).all()
    OUTPUT.parent.mkdir(parents=True, exist_ok=True)
    wavfile.write(OUTPUT, RATE, np.rint(out * 32767).astype("<i2"))
    print(f"{OUTPUT.name}  {FRAMES/RATE:.3f} s  peak {20*np.log10(abs(out).max()):.2f} dBFS")


if __name__ == "__main__":
    harmony()
    theme()
    rhythm()
    picture()
    # Keep the opening's room impulse unchanged when adding later cues.
    room_state = rng.bit_generator.state
    build_and_reveal()
    motion_cues()
    rng.bit_generator.state = room_state
    master()
