"""Start of a Play map: undefended preset town under ordinary rain, replayed once and skippable."""
import sys

import pygame as pg

from highground.engine import damage
from highground.game import render, ui
from highground.game.scenes.defend import DefendScene
from highground.game.scenes.replay import ReplayScene
from highground.game.ui import Button
from highground.game.worker import Job

SIDE = 772


class IntroScene:
    HELP = ["Skip intro (Esc): go straight to defend.", "Undefended preset town under ordinary rain."]

    def __init__(self, app):
        self.app = app
        self.world = app.session.to_world(defended=False)
        self.job = Job(lambda: damage.evaluate(self.world, None, record=True))
        self.skip_btn = Button((SIDE, 560, 300, 36), "Skip intro  (Esc)", self.skip, hotkey=pg.K_ESCAPE)

    def skip(self):
        self.app.set_scene(DefendScene(self.app))

    def handle(self, ev):
        self.skip_btn.handle(ev)

    def update(self, dt):
        if not self.job.done:
            return
        if self.job.error:
            sys.stderr.write(self.job.error)
            self.app.say("Intro failed (see console)")
            self.skip()
            return
        self.app.set_scene(ReplayScene(self.app, self.job.result, self.world,
                                       "Undefended town: ordinary rain", None, intro=True))

    def draw(self, screen):
        s, font = self.app.session, self.app.font
        screen.fill(render.BG)
        ui.top_bar(screen, font, f"High Ground  |  Intro: {s.map_name}", "")
        render.draw_terrain(screen, s)
        render.draw_houses(screen, s.buildings)
        ui.text(screen, font, "Undefended preset town under ordinary rain.", (SIDE, 60))
        ui.text(screen, font, "Simulating. The replay starts when ready.", (SIDE, 84), ui.DIM)
        self.skip_btn.draw(screen, font, self.app.mouse)
