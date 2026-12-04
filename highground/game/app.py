"""Main loop, scene manager and shared Session."""
import os
from concurrent.futures import ProcessPoolExecutor

import pygame as pg

from highground.game import ui
from highground.game.scenes.intro import IntroScene
from highground.game.scenes.settle import SettleScene
from highground.game.scenes.title import TitleScene
from highground.game.state import Session

WIDTH, HEIGHT, FPS = 1280, 800, 30
FADE_S = 0.15


class App:
    def __init__(self, pool):
        pg.init()
        pg.display.set_caption("High Ground")
        self.screen = pg.display.set_mode((WIDTH, HEIGHT))
        self.clock = pg.time.Clock()
        self.font = pg.font.SysFont("consolas", 15)
        self.pool = pool
        self.session = None  # set by open_map
        self.stars, self.uniform_cache = {}, {}  # best stars per map; ordinary loss per layout
        self.toasts = ui.Toasts()
        self.mouse = (0, 0)
        self.running = True
        self.show_help = False
        self.fade = 0.0
        self.veil = pg.Surface((WIDTH, HEIGHT))
        self.veil.fill((0, 0, 0))
        self.scene = TitleScene(self)

    def set_scene(self, scene):
        self.scene = scene
        self.fade = FADE_S

    def open_map(self, name, sandbox=False):
        self.session = Session(name)
        if sandbox:
            self.session.sandbox = True
            self.set_scene(SettleScene(self))
        else:  # play: preset town, undefended intro, then defend
            self.session.use_preset()
            self.session.locked = True
            self.set_scene(IntroScene(self))

    def say(self, msg):
        self.toasts.add(msg)

    def tick(self, events, dt):
        for ev in events:
            if ev.type == pg.QUIT:
                self.running = False
            elif ev.type == pg.MOUSEMOTION:
                self.mouse = ev.pos
            if ev.type == pg.KEYDOWN and (ev.key == pg.K_h or self.show_help and ev.key == pg.K_ESCAPE):
                self.show_help = not self.show_help
            elif ev.type == pg.KEYDOWN and ev.key in (pg.K_F5, pg.K_F9) and getattr(self.scene, "editable", False):
                if ev.key == pg.K_F5:
                    self.say(f"Saved {self.session.save().name}")
                else:
                    self.say("Layout loaded" if self.session.load() else "No saved layout for this map")
            elif not self.show_help:
                self.scene.handle(ev)
        self.scene.update(dt)
        self.scene.draw(self.screen)
        if self.fade > 0:  # 150 ms fade in from black
            self.veil.set_alpha(int(255 * self.fade / FADE_S))
            self.screen.blit(self.veil, (0, 0))
            self.fade = max(self.fade - dt, 0.0)
        self.toasts.update(dt)
        self.toasts.draw(self.screen, self.font)
        if self.show_help:
            ui.box(self.screen, self.font, ["Help (H or Esc closes)"] + getattr(self.scene, "HELP", []), 40, 60)
        pg.display.flip()

    def run(self):
        while self.running:
            dt = self.clock.tick(FPS) / 1000
            self.tick(pg.event.get(), dt)


def main():
    workers = max(1, min(8, (os.cpu_count() or 1) - 2))  # 16 GB RAM: larger pools hit the paging limit
    pool = ProcessPoolExecutor(workers)
    try:
        App(pool).run()
    finally:
        pool.shutdown(wait=False, cancel_futures=True)
        pg.quit()
