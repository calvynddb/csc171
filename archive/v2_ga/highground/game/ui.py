"""Widgets: Button, text, bars, sparkline, toasts, tooltips."""
import math

import pygame as pg

from highground.game.render import ACCENT, BG, DIM, EDGE, PANEL, TEXT  # one palette, in render.py


def text(screen, font, s, pos, color=TEXT, anchor="topleft"):
    img = font.render(s, True, color)
    screen.blit(img, img.get_rect(**{anchor: pos}))


def bar(screen, rect, frac):
    rect = pg.Rect(rect)
    pg.draw.rect(screen, PANEL, rect)
    pg.draw.rect(screen, (90, 200, 120) if frac <= 1 else (230, 80, 70),
                 (rect.x, rect.y, rect.w * min(frac, 1), rect.h))
    pg.draw.rect(screen, EDGE, rect, 1)


def sparkline(screen, rect, values, color=(120, 220, 140)):
    if len(values) < 2:
        return
    rect = pg.Rect(rect)
    pg.draw.rect(screen, PANEL, rect)
    top = max(max(values), 1e-9)
    pts = [(rect.x + k * rect.w / (len(values) - 1), rect.bottom - v / top * rect.h)
           for k, v in enumerate(values)]
    pg.draw.lines(screen, color, False, pts, 2)


def bars(screen, rect, values, highlight=None, vmax=1.0):
    rect = pg.Rect(rect)
    w = rect.w / len(values)
    for k, v in enumerate(values):
        h = min(v / vmax, 1) * rect.h
        col = (255, 255, 255) if k == highlight else (90, 160, 240)
        pg.draw.rect(screen, col, (rect.x + k * w + 2, rect.bottom - h, w - 4, h))


def stars(screen, c, n, r=10):
    """Three stars centred on c, the first n filled."""
    for s in range(3):
        cx = c[0] + (s - 1) * 2.4 * r
        pts = [(cx + (r if k % 2 == 0 else r * 0.45) * math.cos(-math.pi / 2 + k * math.pi / 5),
                c[1] + (r if k % 2 == 0 else r * 0.45) * math.sin(-math.pi / 2 + k * math.pi / 5))
               for k in range(10)]
        pg.draw.polygon(screen, ACCENT if s < n else EDGE, pts, 0 if s < n else 1)


def top_bar(screen, font, title, info=""):
    pg.draw.rect(screen, (30, 34, 42), (0, 0, screen.get_width(), 40))
    text(screen, font, title, (16, 20), ACCENT, "midleft")
    text(screen, font, info, (1264, 20), TEXT, "midright")


class Button:
    def __init__(self, rect, label, on_click, hotkey=None, enabled=True):
        self.rect = pg.Rect(rect)
        self.label, self.on_click, self.hotkey, self.enabled = label, on_click, hotkey, enabled

    def handle(self, ev):
        hit = ev.type == pg.MOUSEBUTTONDOWN and ev.button == 1 and self.rect.collidepoint(ev.pos)
        key = ev.type == pg.KEYDOWN and self.hotkey is not None and ev.key == self.hotkey
        if (hit or key) and self.enabled:
            self.on_click()
            return True
        return False

    def draw(self, screen, font, mouse, selected=False):
        hover = self.enabled and self.rect.collidepoint(mouse)
        col = (70, 90, 130) if selected else (56, 64, 84) if hover else PANEL
        if not self.enabled:
            col = (34, 36, 42)
        pg.draw.rect(screen, col, self.rect, border_radius=4)
        pg.draw.rect(screen, EDGE, self.rect, 1, border_radius=4)
        text(screen, font, self.label, (self.rect.x + 10, self.rect.centery),
             DIM if not self.enabled else TEXT, "midleft")


class Toasts:
    def __init__(self):
        self.msg, self.ttl = "", 0.0

    def add(self, msg):
        self.msg, self.ttl = msg, 2.0

    def update(self, dt):
        self.ttl = max(self.ttl - dt, 0.0)

    def draw(self, screen, font):
        if self.ttl <= 0 or not self.msg:
            return
        img = font.render(self.msg, True, TEXT)
        pg.draw.rect(screen, (18, 20, 26), (16, 778, img.get_width() + 16, 22), border_radius=4)
        screen.blit(img, (24, 780))


def box(screen, font, lines, x, y):
    imgs = [font.render(t, True, TEXT) for t in lines]
    w = max(im.get_width() for im in imgs) + 16
    h = sum(im.get_height() for im in imgs) + 12
    pg.draw.rect(screen, (18, 20, 26), (x, y, w, h), border_radius=4)
    pg.draw.rect(screen, EDGE, (x, y, w, h), 1, border_radius=4)
    yy = y + 6
    for im in imgs:
        screen.blit(im, (x + 8, yy))
        yy += im.get_height()


def tooltip(screen, font, lines, pos):
    if not lines:
        return
    imgs = [font.render(t, True, TEXT) for t in lines]
    w = max(im.get_width() for im in imgs) + 16
    h = sum(im.get_height() for im in imgs) + 12
    x = min(pos[0] + 16, screen.get_width() - w)
    y = min(pos[1] + 16, screen.get_height() - h)
    box(screen, font, lines, x, y)
