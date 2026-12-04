"""Fixed library of 140 deterministic storms (7 peak windows x 5 footprints x 4 widths), plus a scoring subset."""
import numpy as np

from highground.engine.rain import N_GENES

HEAVY_STARTS = (0, 1, 3, 4, 5, 7, 8)  # first block of each 4-block heavy window
CENTRES = ((.5, .5), (.25, .5), (.75, .5), (.5, .25), (.5, .75))  # gene pairs (cx, cy)
WIDTHS = (0.0, 0.33, 0.67, 1.0)  # width genes
# (heavy start, centre index, width index): 8 storms covering early, middle and late peaks and all centres
SCORING_IDX = [(0, 0, 2), (1, 2, 0), (3, 1, 3), (4, 3, 1), (5, 0, 0), (5, 4, 3), (7, 2, 2), (8, 1, 1)]


def _storm(start, c, w):
    g = np.zeros(N_GENES)
    g[:12] = 0.25
    g[start:start + 4] = 1.0
    g[12:14] = CENTRES[c]
    g[14] = WIDTHS[w]
    return g


def library():
    return np.array([_storm(s, c, w) for s in HEAVY_STARTS for c in range(len(CENTRES))
                     for w in range(len(WIDTHS))])


def scoring_set():
    return np.array([_storm(*idx) for idx in SCORING_IDX])
