"""Scene 2: build barriers, drains and ponds within budget, then test the settlement."""
import sys

import pygame as pg

from highground.engine import damage
from highground.engine.sim import P
from highground.game import render, ui
from highground.game.scenes.challenge import ChallengeScene
from highground.game.scenes.replay import ReplayScene
from highground.game.state import COST
from highground.game.ui import Button
from highground.game.worker import ChallengeWorker, Job

SIDE = 772
TOOLS = ["barrier", "drain", "pond", "erase"]
LEVELS = [("Quick", 140), ("Normal", 420), ("Thorough", 1120)]


class DefendScene:
    editable = True
    HELP = ["1-4 or buttons: barrier, drain, pond, erase. Drag to paint, right click erases.",
            "Ctrl+Z undo. Clear defences removes all.",
            "Preview ordinary rain: uniform storm replay.",
            "Challenge settlement: search for the worst storm.", "F5 save layout, F9 load layout."]

    def __init__(self, app):
        self.app = app
        self.tool = 0
        self.job = None
        self.job_world = None
        self.choosing = False
        self.tool_btns = [
            Button((SIDE, 110 + 44 * k, 300, 36),
                   f"{k + 1}  {name}" + (f"   {COST[name]:,}" if name in COST else ""),
                   lambda k=k: self.select(k), hotkey=pg.K_1 + k)
            for k, name in enumerate(TOOLS)]
        self.other_btns = [
            Button((SIDE, 300, 300, 36), "Preview ordinary rain", self.preview),
            Button((SIDE, 346, 300, 36), "Challenge settlement", self.toggle_choose),
            Button((SIDE, 540, 300, 36), "Clear defences", app.session.clear_defences),
            Button((SIDE, 586, 300, 36), "Undo  (Ctrl+Z)", self.undo),
        ]
        self.level_btns = [Button((SIDE, 392 + 40 * k, 300, 34), f"{name}  ({n} storms)",
                                  lambda n=n: self.start(n))
                           for k, (name, n) in enumerate(LEVELS)]

    @property
    def s(self):
        return self.app.session

    def select(self, k):
        self.tool = k

    def toggle_choose(self):
        self.choosing = not self.choosing

    def undo(self):
        if not self.s.undo():
            self.app.say("Nothing to undo")

    def preview(self):
        if self.job is not None:
            return
        self.job_world = self.s.to_world()
        self.job_key = (self.s.map_name, self.s.signature())
        self.job = Job(lambda: damage.evaluate(self.job_world, None, record=True))
        self.app.say("Simulating ordinary rain...")

    def start(self, budget):
        world = self.s.to_world()
        worker = ChallengeWorker(world, budget, len(self.s.attempts) + 1, self.app.pool)
        self.app.set_scene(ChallengeScene(self.app, worker, world, budget))

    def paint(self, pos, erase, msg):
        cell = render.cell_at(pos)
        if cell is None:
            return
        if erase:
            self.s.erase(cell)
            return
        ok, text = self.s.place(TOOLS[self.tool], cell)
        if text and msg:
            self.app.say(text)

    def handle(self, ev):
        btns = self.tool_btns + self.other_btns + (self.level_btns if self.choosing else [])
        for b in btns:
            if b.handle(ev):
                return
        if ev.type == pg.KEYDOWN and ev.key == pg.K_z and ev.mod & pg.KMOD_CTRL:
            self.undo()
        elif ev.type == pg.MOUSEBUTTONDOWN and ev.button in (1, 3):
            self.paint(ev.pos, erase=ev.button == 3 or self.tool == 3, msg=True)
        elif ev.type == pg.MOUSEMOTION and (ev.buttons[0] or ev.buttons[2]):
            self.paint(ev.pos, erase=bool(ev.buttons[2]) or self.tool == 3, msg=False)

    def update(self, dt):
        if self.job is not None and self.job.done:
            job, self.job = self.job, None
            if job.error:
                sys.stderr.write(job.error)
                self.app.say("Simulation failed (see console)")
            else:
                self.app.set_scene(ReplayScene(self.app, job.result, self.job_world, "Ordinary rain"))
                self.app.uniform_cache[self.job_key] = job.result.damage  # for the debrief comparison

    def draw(self, screen):
        s, font, mouse = self.s, self.app.font, self.app.mouse
        screen.fill(render.BG)
        ui.top_bar(screen, font, "High Ground  |  2 Defend",
                   f"Budget {s.spent():,} / {s.base.budget:,.0f}")
        render.draw_terrain(screen, s)
        render.draw_defences(screen, s.defences)
        render.draw_houses(screen, s.buildings)
        cell = render.cell_at(mouse)
        if cell:
            i, j = cell
            if self.tool == 3:
                ok = cell in s.defences
                msg = "" if ok else "Nothing to erase"
            else:
                ok, msg = s.can_place(TOOLS[self.tool], cell)
            render.cursor(screen, cell, ok)
            ui.tooltip(screen, font, [f"Tile {i},{j}  {s.base.surface[i, j]}",
                                      f"Elevation {s.base.terrain_z[i, j]:.2f} m", msg], mouse)
        ui.text(screen, font, "Spent / budget", (SIDE, 56))
        ui.bar(screen, (SIDE, 76, 300, 14), s.spent() / s.base.budget)
        ui.text(screen, font, "Tools (1-4)", (SIDE, 92), ui.DIM)
        for k, b in enumerate(self.tool_btns):
            b.draw(screen, font, mouse, selected=k == self.tool)
        for b in self.other_btns:
            b.draw(screen, font, mouse)
        if self.choosing:
            for b in self.level_btns:
                b.draw(screen, font, mouse)
        ui.text(screen, font, "Drag to paint. Right-click erases.", (SIDE, 640), ui.DIM)
        ui.text(screen, font, f"Ponds {P['pond_depth_m']} m deep, drains {P['drain_capacity_m3s']} m3/s.",
                (SIDE, 660), ui.DIM)
        if self.job is not None:
            ui.text(screen, font, "Simulating ordinary rain...", (SIDE, 690), ui.ACCENT)
