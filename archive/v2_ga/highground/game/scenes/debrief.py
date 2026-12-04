"""Scene 5: loss totals, resilience stars, storm card, mini damage map and attempts table."""
import sys

import numpy as np
import pygame as pg

from highground.engine import damage
from highground.engine.sim import P
from highground.game import render, ui
from highground.game.state import stars
from highground.game.ui import Button
from highground.game.worker import Job

HEAT = (235, 70, 40)


class DebriefScene:
    HELP = ["Replay: watch the worst storm again.", "Redesign defences: back to defend.",
            "Storm library: every storm found this session.", "Map select: choose another map."]

    def __init__(self, app, ev, label, world, genes=None):
        self.app, self.ev, self.label, self.world, self.genes = app, ev, label, world, genes
        s = app.session
        self.key = (s.map_name, s.signature())
        self.total = sum(v for *_, v in world.buildings)
        self.n = len(world.buildings)
        self.share = ev.damage / self.total if self.total else 0.0
        self.n_stars = stars(self.share)
        app.stars[s.map_name] = max(app.stars.get(s.map_name, 0), self.n_stars)
        self.job = None
        if self.key not in app.uniform_cache:  # ordinary rain is evaluated once per layout
            self.job = Job(lambda: damage.evaluate(world, None).damage)
        foot = ev.rain.sum(axis=0)
        self.foot = pg.transform.smoothscale(
            render.overlay(np.zeros(foot.shape + (3,)) + render.HEAT, 0.9 * foot / max(foot.max(), 1e-9)), (160, 160))
        self.block_mm = ev.rain.mean(axis=(1, 2))
        self.worst5 = np.argsort(-ev.per_building)[:5]
        self.buttons = [Button((40 + 190 * k, 700, 180, 34), name, fn) for k, (name, fn) in enumerate([
            ("Replay", self.replay), ("Redesign defences", self.redesign),
            ("Storm library", self.library), ("Map select", self.map_select)])]

    def replay(self):
        from highground.game.scenes.replay import ReplayScene
        self.app.set_scene(ReplayScene(self.app, self.ev, self.world, self.label, self.genes))

    def redesign(self):
        from highground.game.scenes.defend import DefendScene
        self.app.set_scene(DefendScene(self.app))

    def library(self):
        from highground.game.scenes.library import LibraryScene
        self.app.set_scene(LibraryScene(self.app, self))

    def map_select(self):
        from highground.game.scenes.map_select import MapSelectScene
        self.app.set_scene(MapSelectScene(self.app))

    def handle(self, ev):
        for b in self.buttons:
            if b.handle(ev):
                return

    def update(self, dt):
        if self.job is None or not self.job.done:
            return
        job, self.job = self.job, None
        if job.error:
            sys.stderr.write(job.error)
            self.app.say("Ordinary rain failed (see console)")
        else:
            self.app.uniform_cache[self.key] = job.result

    def _lag_text(self):
        if self.genes is None:
            return "Uniform storm: no river lag"
        if not self.world.grid.inflow_w.any():
            return "No river inflow on this map"
        return f"River lag {(self.genes[15] * 2 - 1) * P['river_lag_max_s'] / 60:+.0f} min"

    def draw(self, screen):
        font, app = self.app.font, self.app
        screen.fill(render.BG)
        ui.top_bar(screen, font, f"High Ground  |  5 Debrief: {self.label}", f"Storm total {self.ev.damage:,.0f}")
        ordinary = app.uniform_cache.get(self.key)
        ord_txt = "computing..." if ordinary is None else f"{ordinary:,.0f}"
        lines = [(f"Total loss {self.ev.damage:,.0f}", ui.TEXT),
                 (f"{100 * self.share:.1f}% of settlement value", ui.TEXT),
                 (f"Houses affected {self.ev.affected} / {self.n}", ui.TEXT),
                 (f"Ordinary rain: {ord_txt}, worst storm found: {self.ev.damage:,.0f}", ui.ACCENT)]
        for k, (t, col) in enumerate(lines):
            ui.text(screen, font, t, (40, 60 + 24 * k), col)
        ui.text(screen, font, "Resilience", (40, 176), ui.DIM, "midleft")
        ui.stars(screen, (185, 176), self.n_stars)
        ui.text(screen, font, "Storm card: rain per 5-min block (mm/h)", (40, 210), ui.DIM)
        ui.bars(screen, (40, 232, 400, 100), self.block_mm, vmax=P["storm_peak_mmh"])
        pg.draw.rect(screen, ui.PANEL, (40, 350, 160, 160))
        screen.blit(self.foot, (40, 350))
        ui.text(screen, font, "Rain footprint (total)", (220, 350), ui.DIM)
        ui.text(screen, font, self._lag_text(), (220, 376))
        ui.text(screen, font, f"Storm total {self.ev.damage:,.0f}", (220, 400))
        self._minimap(screen)
        self._attempts(screen)
        for b in self.buttons:
            b.draw(screen, font, app.mouse)

    def _minimap(self, screen):
        screen.blit(render.thumb(self.app.session, 360), (680, 76))
        ui.text(screen, self.app.font, "Map: five worst houses outlined", (680, 52), ui.DIM)
        for i, j, _ in self.world.buildings:
            pg.draw.rect(screen, (236, 224, 198), (680 + j * 9 + 2, 76 + i * 9 + 2, 5, 5))
        for k in self.worst5:
            i, j, _ = self.world.buildings[k]
            pg.draw.rect(screen, HEAT, (680 + j * 9, 76 + i * 9, 9, 9), 2)

    def _attempts(self, screen):
        font, s = self.app.font, self.app.session
        ui.text(screen, font, "Attempts", (680, 440), ui.DIM)
        cols = [("#", 680), ("Spent", 730), ("Defences", 830), ("Worst loss", 940), ("Ordinary", 1080)]
        for name, x in cols:
            ui.text(screen, font, name, (x, 462), ui.DIM)
        for k, a in enumerate(s.attempts[-8:]):
            ordv = self.app.uniform_cache.get((s.map_name, a["sig"]))
            vals = [str(a["attempt"]), f"{a['spent']:,}", str(a["defences"]), f"{a['worst']:,.0f}",
                    "-" if ordv is None else f"{ordv:,.0f}"]
            for (_, x), v in zip(cols, vals):
                ui.text(screen, font, v, (x, 484 + 22 * k))
