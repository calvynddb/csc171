"""Procedural map art and sprites. Terrain is cached per map. Per-frame work stays at 40x40 or sprite level."""
import numpy as np
import pygame as pg

from highground.engine.sim import RAW

MAP_X, MAP_Y, CELL = 16, 56, 18
SIZE = 40 * CELL  # 720 px map
BG = (24, 26, 32)
EDGE = (70, 76, 92)
PANEL = (40, 45, 58)
TEXT = (225, 228, 235)
DIM = (150, 155, 165)
ACCENT = (240, 190, 90)
SHALLOW, DEEP = np.array([70, 160, 235.0]), np.array([12, 34, 120.0])
AMBER, HEAT = (240, 170, 40), (235, 70, 40)
STONE = (150, 140, 125)
SURF = {"grass": (104, 152, 78), "bare": (178, 152, 112), "road": (118, 118, 126),
        "water": (56, 116, 186), "roof": (150, 96, 80)}
CURVE_D, CURVE_F = RAW["damage_curve"]["depth_m"], RAW["damage_curve"]["fraction"]
_TERRAIN = {}
_rng = np.random.default_rng()


def cell_xy(i, j):
    return MAP_X + j * CELL, MAP_Y + i * CELL


def cell_at(pos):
    x, y = pos[0] - MAP_X, pos[1] - MAP_Y
    if 0 <= x < SIZE and 0 <= y < SIZE:
        return y // CELL, x // CELL
    return None


def overlay(rgb, a):
    """rgb (ny,nx,3) and alpha 0..1 (ny,nx) -> smooth-upscaled RGBA surface of the map size."""
    ny, nx = a.shape
    px = np.concatenate([np.clip(rgb, 0, 255), (a * 255)[..., None]], axis=-1).astype(np.uint8)
    small = pg.image.frombytes(np.ascontiguousarray(px).tobytes(), (nx, ny), "RGBA")
    return pg.transform.smoothscale(small, (nx * CELL, ny * CELL))


def water_layer(depth, wall):
    f = np.clip(depth / 1.5, 0, 1)[..., None]
    rgb = SHALLOW + (DEEP - SHALLOW) * f
    ii, jj = np.indices(depth.shape)
    rgb = rgb + (np.sin(wall * 2.5 + (ii + jj) * 0.9) * 10 * (depth >= 0.3))[..., None]  # shimmer
    a = np.clip((depth - 0.02) / 0.03, 0, 1) * (0.55 + 0.35 * f[..., 0])  # 0 below 0.02 m, >=0.55 at 0.05 m
    return rgb, a


def max_layer(cum):
    """Max depth so far: amber, stronger with depth."""
    return np.zeros(cum.shape + (3,)) + AMBER, 0.6 * np.clip(cum, 0, 1) * (cum > 0.02)


def over(layers):
    """Composite (rgb, alpha) layers, back to front, at cell resolution."""
    rgb, a = np.zeros(layers[0][1].shape + (3,)), np.zeros(layers[0][1].shape)
    for c, al in layers:
        out = al + a * (1 - al)
        rgb = (c * al[..., None] + rgb * (a * (1 - al))[..., None]) / np.maximum(out, 1e-9)[..., None]
        a = out
    return rgb, a


def _build_terrain(base):
    z = base.terrain_z
    gy, gx = np.gradient(z, base.grid.dx)
    n = np.stack([-4 * gx, -4 * gy, np.ones_like(z)], axis=-1)  # 4x vertical exaggeration
    n /= np.linalg.norm(n, axis=-1, keepdims=True)
    light = np.array([-1.0, -1.0, 1.0]) / np.sqrt(3)  # light from the north-west
    shade = np.clip(1 + 1.2 * (n @ light - 1 / np.sqrt(3)), 0.7, 1.2)
    rgb = np.zeros(z.shape + (3,))
    for name, c in SURF.items():
        rgb[base.surface == name] = c
    big = np.repeat(np.repeat(rgb * shade[..., None], CELL, axis=0), CELL, axis=1)
    band = np.floor(z / 1.0)  # contour every 1 m, drawn as 1 px darkened pixel lines
    er = np.zeros(z.shape, bool)
    er[:, :-1] = band[:, :-1] != band[:, 1:]
    eb = np.zeros(z.shape, bool)
    eb[:-1] = band[:-1] != band[1:]
    px_r = np.repeat(np.repeat(er, CELL, 0), CELL, 1) & (np.arange(big.shape[1]) % CELL == CELL - 1)[None, :]
    px_b = np.repeat(np.repeat(eb, CELL, 0), CELL, 1) & (np.arange(big.shape[0]) % CELL == CELL - 1)[:, None]
    big[px_r | px_b] *= 0.85
    big += np.random.default_rng(7).normal(0, 5, big.shape[:2])[..., None]  # per-pixel speckle
    return pg.image.frombytes(np.clip(big, 0, 255).astype(np.uint8).tobytes(),
                              (big.shape[1], big.shape[0]), "RGB")


_THUMBS = {}


def thumb(s, size):
    """Cached terrain scaled to size x size, for cards and the debrief map."""
    key = (s.map_name, size)
    if key not in _THUMBS:
        _THUMBS[key] = pg.transform.smoothscale(terrain(s), (size, size))
    return _THUMBS[key]


def terrain(s):
    if s.map_name not in _TERRAIN:
        _TERRAIN[s.map_name] = _build_terrain(s.base)
    return _TERRAIN[s.map_name]


def draw_terrain(screen, s, surf=None):
    screen.blit(terrain(s) if surf is None else surf, (MAP_X, MAP_Y))
    pg.draw.rect(screen, EDGE, (MAP_X - 1, MAP_Y - 1, SIZE + 2, SIZE + 2), 1)


def _barrier(screen, i, j, defences):
    x, y = cell_xy(i, j)
    pg.draw.rect(screen, STONE, (x + 3, y + 3, CELL - 6, CELL - 6))
    pg.draw.rect(screen, (95, 88, 78), (x + 3, y + 3, CELL - 6, CELL - 6), 1)
    links = (((-1, 0), (x + 6, y, 6, 4)), ((1, 0), (x + 6, y + CELL - 4, 6, 4)),
             ((0, -1), (x, y + 6, 4, 6)), ((0, 1), (x + CELL - 4, y + 6, 4, 6)))
    for (di, dj), r in links:  # connect to adjacent barriers
        if defences.get((i + di, j + dj)) == "barrier":
            pg.draw.rect(screen, STONE, r)


def _drain(screen, x, y):
    c = (x + CELL // 2, y + CELL // 2)
    pg.draw.circle(screen, (40, 44, 52), c, CELL // 2 - 2)
    pg.draw.circle(screen, (185, 190, 200), c, CELL // 2 - 2, 2)
    for k in (-4, 0, 4):
        pg.draw.line(screen, (150, 155, 165), (c[0] - 5, c[1] + k), (c[0] + 5, c[1] + k))


def _pond(screen, x, y):
    box = (x + 1, y + 4, CELL - 2, CELL - 8)
    pg.draw.ellipse(screen, (30, 58, 96), box)
    pg.draw.ellipse(screen, (150, 175, 195), box, 2)


def draw_defences(screen, defences):
    for (i, j), kind in defences.items():
        x, y = cell_xy(i, j)
        if kind == "barrier":
            _barrier(screen, i, j, defences)
        elif kind == "drain":
            _drain(screen, x, y)
        else:
            _pond(screen, x, y)


def draw_houses(screen, buildings, depth=None, hurt=None):
    """buildings: (row, col, value). depth: water depth grid. hurt: loss fraction grid."""
    for i, j, _ in buildings:
        x, y = cell_xy(i, j)
        d = 0.0 if depth is None else float(depth[i, j])
        h = 0.0 if hurt is None else min(float(hurt[i, j]), 1.0)
        roof = (int(150 + 60 * h), int(84 - 44 * h), int(62 - 26 * h))
        pg.draw.rect(screen, (236, 224, 198), (x + 4, y + 8, CELL - 8, CELL - 10))
        pg.draw.polygon(screen, roof, [(x + 2, y + 9), (x + CELL // 2, y + 2), (x + CELL - 2, y + 9)])
        if d > 0.02:  # water line on the walls
            hh = max(1, round(min(d, 1.0) * 6))
            pg.draw.rect(screen, (70, 150, 235), (x + 4, y + CELL - 2 - hh, CELL - 8, hh))
        if h > 0.6:  # cracked roof
            pg.draw.lines(screen, (60, 30, 30), False, [(x + 7, y + 4), (x + 9, y + 7), (x + 8, y + 10)], 1)


def cursor(screen, cell, ok):
    pg.draw.rect(screen, (90, 220, 120) if ok else (230, 80, 70), (*cell_xy(*cell), CELL, CELL), 2)


def draw_rain(screen, field):
    """field (ny,nx) mm/h. Streak count and placement follow local intensity."""
    tot = float(field.sum())
    if tot <= 0:
        return
    n = min(300, int(field.mean() * 5))
    idx = _rng.choice(field.size, size=n, p=(field / tot).ravel())
    for k in idx:
        i, j = divmod(int(k), field.shape[1])
        x = MAP_X + (j + _rng.random()) * CELL
        y = MAP_Y + (i + _rng.random()) * CELL
        pg.draw.line(screen, (196, 214, 240), (x, y), (x - 3, y + 7))
        pg.draw.circle(screen, (200, 220, 245), (x - 3, y + 8), 1)  # splash
