"""Render three original looping cues. Requires Python 3 and NumPy."""
from pathlib import Path
import wave
import numpy as np

RATE = 24000
TAU = 2 * np.pi
OUT = Path(__file__).resolve().parents[1] / 'public/audio'


def score(name, bpm, bars):
    rng = np.random.default_rng(171)
    beat = 60 / bpm
    mix = np.zeros((round(RATE * beat * 4 * bars), 2))
    game = name == 'descent'

    def note(kind, at, pitch, duration, vol, pan=0):
        t = np.arange(round(duration * RATE)) / RATE
        f = 440 * 2 ** ((pitch - 69) / 12)
        phase = TAU * f * t
        noise = rng.standard_normal(len(t))
        if kind == 'bronze':
            y = sum(a * np.sin(r * phase) * np.exp(-t / d)
                    for r, a, d in [(1, .72, 1.2), (2.16, .27, .44), (3.05, .16, .31), (4.58, .1, .15)])
            y += .065 * noise * np.exp(-t / .02)
        elif kind == 'drum':
            y = np.sin(phase + TAU * 4.7 * (1 - np.exp(-t / .042))) * np.exp(-t / .095)
            y += .19 * noise * np.exp(-t / .028)
        elif kind == 'snare':
            y = (.57*noise + np.sin(phase)) * np.exp(-t/.056)
        elif kind == 'string':
            y = sum(np.sin(k*phase)/k for k in range(1, 7)) * np.exp(-t/.105)
        elif kind == 'reed':
            a = phase + .32 * np.sin(TAU * 4.6 * t)
            y = (np.sin(a) + .19 * np.sin(2*a) + .027*noise) * np.sin(np.pi*t/duration)**.64
        elif kind == 'pluck':
            y = (np.sin(phase) + .29*np.sin(2*phase) + .14*np.sin(3*phase)) * np.exp(-t/.19)
        else:
            y = (np.sin(phase) + .48*np.sin(phase*1.004) + .22*np.sin(2*phase)) * np.sin(np.pi*t/duration)**.6
        y *= vol * np.minimum(1, t/.004) * np.minimum(1, (duration-t)/.06)
        start = round(at*beat*RATE)
        # Fold tails and room reflections across the loop seam.
        for delay, gain, side in [(0,1,pan),(.163,.14,-pan),(.367,.075,pan)]:
            idx = (start + round(delay*RATE) + np.arange(len(t))) % len(mix)
            mix[idx] += (y*gain)[:,None] * np.sqrt([(1-side)/2, (1+side)/2])

    for bar in range(bars):
        b = bar*4
        if name == 'combat':
            # A running low D figure underneath alternating brass-like calls and drum breaks.
            root = [38,38,41,36,34,36,38,33,38,41,43,36,34,31,33,33][bar%16]
            if bar%4 == 0:
                note('bronze', b, 50, 2.6, .19, -.28)
            for pos in ([0,.75,1.5,2,2.75,3.5] if bar%2 == 0 else [0,1.5,2.5,3.25]):
                note('drum', b+pos, 34 if pos%1 == 0 else 43, .45, .38 if pos%1 == 0 else .24)
            for pos in ([1,3] if bar%4 != 3 else [1,2.5,3,3.5,3.75]):
                note('snare', b+pos, 53, .31, .17, .18)
            for j, step in enumerate([0,0,12,7,0,12,7,0]):
                if bar%8 == 7 and j >= 4: break
                note('string', b+j*.5, root+step, .32, .19 if j%2 == 0 else .115, (-1)**j*.22)
                if j in (1,4,6):
                    note('pluck', b+j*.5+.25, root+19, .29, .096, -.47)
            if bar%8 in (0,1,4,5) or bar%16 >= 8:
                phrase = [(74,69,72,74),(77,76,74,69),(79,77,76,74),(72,67,69,72),
                          (74,77,81,77),(79,76,72,67),(69,74,76,77),(76,73,69,73)][bar%8]
                for pos, pitch, length in zip([0,.75,1.5,3],phrase,[.7,.65,1.35,.86]):
                    note('reed', b+pos, pitch-(12 if bar//8 == 2 else 0), length*beat, .145, .22)
            continue
        root = [38,38,34,36,38,41,36,33][bar%8]
        note('bow', b-.35, root, 4.8*beat, .18)
        note('bow', b, root+19, 4.2*beat, .062, .32)
        if bar%2==0:
            note('bronze', b, root+12, 4.5, .21, -.37)
        for j, offset in enumerate([0,7,12,19,12,7,14,7]):
            if not game and j%2: continue
            if bar%8==7 and j>=5: continue
            note('pluck', b+j*.5, root+12+offset, .94, .115 if j%3 else .17, (-1)**j*.35)
        if game:
            for pos in ([0,1.5,2.5,3.75] if bar%2 else [0,.75,2,3.5]):
                note('drum', b+pos, 34 if pos%1==0 else 45, .53, .39 if pos%1==0 else .18)
            if bar%8 in (3,6,7):
                for j in range(4):
                    note('drum', b+2.25+j*.5, 54-j*2, .34, .105, .5-j*.22)
        if bar%8 in (1,2,4,5,6) or game and bar%16>=8:
            melody = [(69,72,74),(77,76,74),(72,69,65),(67,69,72),
                      (69,74,76),(77,81,79),(76,72,69),(67,64,62)][bar%8]
            for j, pitch in enumerate(melody):
                note('reed', b+[.25,1.75,2.5][j], pitch-(12 if bar//8%2 else 0),
                     beat*[1.5,.7,1.65][j], .133, -.2)
    mix = np.tanh(mix*1.4)
    with wave.open(str(OUT/(name+'.wav')), 'wb') as w:
        w.setparams((2,2,RATE,0,'NONE','NONE'))
        w.writeframes((mix * (27000 / np.max(np.abs(mix)))).astype('<i2').tobytes())


if __name__ == '__main__':
    OUT.mkdir(exist_ok=True)
    score('landing', 75, 8)
    score('descent', 112, 32)
    score('combat', 148, 32)
