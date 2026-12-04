"""Scene 2: build barriers, drains and ponds within budget. Retry, search, score or preview the settlement."""
import sys

import pygame as pg

from highground.engine import damage
from highground.engine.sim import P
from highground.game import render, ui
from highground.game.scenes.challenge import ChallengeScene
from highground.game.scenes.replay import ReplayScene
from highground.game.state import COST, stars
from highground.game.ui import Button
from highground.game.worker import ChallengeWorker, Job, score_town
from highground.search import library

SIDE = 772
TOOLS = ["barrier", "drain", "pond", "erase"]
LEVELS = [140, 420, 1120]  # PSO simulation budgets ("search effort")
JOB_TEXT = {"preview": "Simulating ordinary rain...", "retry": "Replaying last storm...",
            "score": "Scoring town: scoring set on this layout and undefended..."}


class DefendScene:
    editable = True
    HELP = ["1-4 or buttons: barrier, drain, pond, erase. Drag to paint, right click erases.",
            "Ctrl+Z undo. Clear defences removes all.",
            "Retry same storm: replay the last storm on this layout.",
            "Challenge settlement: PSO search for the worst storm.",
            "Score my town: the only way to earn stars (not in Sandbox).",
            "Preview ordinary rain: uniform storm replay.", "F5 save layout, F9 load layout."]

    def __init__(self, app):
        self.app = app
        self.tool = 0
        self.job = None
        self.job_kind = None
        self.job_world = None
        self.job_key = None
        self.job_genes = None
        self.choosing = False
        self.tool_btns = [
            Button((SIDE, 110 + 44 * k, 300, 36),
                   f"{k + 1}  {name}" + (f"   {COST[name]:,}" if name in COST else ""),
                   lambda k=k: self.select(k), hotkey=pg.K_1 + k)
            for k, name in enumerate(TOOLS)]
        self.retry_btn = Button((SIDE, 300, 300, 36), "Retry same storm", self.retry)
        self.challenge_btn = Button((SIDE, 346, 300, 36), "Challenge settlement", self.toggle_choose)
        self.score_btn = Button((SIDE, 520, 300, 36), "Score my town", self.score)
        self.preview_btn = Button((SIDE, 566, 300, 36), "Preview ordinary rain", self.preview)
        self.other_btns = [self.retry_btn, self.challenge_btn, self.score_btn, self.preview_btn,
                           Button((SIDE, 612, 300, 36), "Clear defences", app.session.clear_defences),
                           Button((SIDE, 658, 300, 36), "Undo  (Ctrl+Z)", self.undo)]
        self.level_btns = [Button((SIDE, 392 + 40 * k, 300, 34), f"Search effort {n}",
                                  lambda n=n: self.start(n))
                           for k, n in enumerate(LEVELS)]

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
        if self.job is None:
            world = self.s.to_world()
            self.job, self.job_kind, self.job_world = Job(lambda: damage.evaluate(world, None, record=True)), "preview", world
            self.job_key = (self.s.map_name, self.s.signature())
            self.app.say("Simulating ordinary rain...")

    def retry(self):
        if self.job is None and self.s.last is not None:
            world, self.job_genes = self.s.to_world(), self.s.last["genes"]
            genes = self.job_genes
            self.job, self.job_kind, self.job_world = Job(lambda: damage.evaluate(world, genes, record=True)), "retry", world

    def score(self):
        if self.job is None and self.s.buildings:
            s = self.s
            self.job = score_town(s.to_world(), s.to_world(defended=False), library.scoring_set(), self.app.pool)
            self.job_kind, self.job_key = "score", (s.map_name, s.signature())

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
        idle = self.job is None
        self.retry_btn.enabled = idle and self.s.last is not None
        self.score_btn.enabled = idle and bool(self.s.buildings)
        self.preview_btn.enabled = idle
        if self.job is None or not self.job.done:
            return
        job, kind, world, key = self.job, self.job_kind, self.job_world, self.job_key
        self.job = None
        if job.error:
            sys.stderr.write(job.error)
            self.app.say("Simulation failed (see console)")
        elif kind == "preview":
            self.app.set_scene(ReplayScene(self.app, job.result, world, "Ordinary rain"))
            self.app.uniform_cache[key] = job.result.damage  # for the debrief comparison
        elif kind == "retry":
            self._retry_done(job.result, world)
        else:
            self._score_done(job.result, key[1])

    def _retry_done(self, ev, world):
        s, thr = self.s, P["flood_depth_m"]
        old = s.last["depth"]
        new = {(i, j): float(d) for (i, j, _), d in zip(world.buildings, ev.depth)}
        common = [c for c in new if c in old]
        saved = sum(old[c] > thr and new[c] <= thr for c in common)
        flooded = sum(old[c] <= thr and new[c] > thr for c in common)
        s.last = {"genes": self.job_genes, "depth": new}
        self.app.set_scene(ReplayScene(self.app, ev, world,
                                       f"Retry vs last run: {saved} newly saved, {flooded} newly flooded",
                                       self.job_genes))

    def _score_done(self, res, sig):
        (dl, ul), s = res, self.s
        d, u = max(dl), max(ul)
        n = stars(d, u)
        s.scored = {"sig": sig, "defended": d, "undefended": u, "stars": n}
        if s.sandbox:
            self.app.say("Scored. Sandbox earns no stars.")
        elif sig != s.signature():
            self.app.say("Layout changed during scoring: no stars")
        else:
            self.app.stars[s.map_name] = max(self.app.stars.get(s.map_name, 0), n)
            self.app.say(f"Scored: {n} stars")

    def draw(self, screen):
        s, font, mouse = self.s, self.app.font, self.app.mouse
        screen.fill(render.BG)
        mode = "Sandbox, no stars  |  " if s.sandbox else ""
        ui.top_bar(screen, font, "High Ground  |  2 Defend",
                   f"{mode}Budget {s.spent():,} / {s.base.budget:,.0f}")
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
                                      f"Elevation {s.base.terrain_z[i, j]:.2f} m",
                                      f"Funds left {s.base.budget - s.spent():,.0f}", msg], mouse)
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
        ui.text(screen, font, "Drag to paint. Right-click erases.", (SIDE, 700), ui.DIM)
        ui.text(screen, font, f"Ponds {P['pond_depth_m']} m deep, drains {P['drain_capacity_m3s']} m3/s.",
                (SIDE, 720), ui.DIM)
        if s.scored:
            sc = s.scored
            cur = sc["sig"] == s.signature()
            avoided = 1 - sc["defended"] / sc["undefended"] if sc["undefended"] > 0 else float(sc["defended"] <= 0)
            tail = "Layout changed since scoring: no stars" if not cur else \
                "Sandbox: no stars" if s.sandbox else f"{sc['stars']} stars"
            ui.text(screen, font, f"Score {sc['defended']:,.0f} vs undefended {sc['undefended']:,.0f}: "
                    f"{100 * avoided:.1f}% avoided. {tail}", (SIDE, 742), ui.ACCENT if cur else ui.DIM)
        if self.job is not None:
            ui.text(screen, font, JOB_TEXT[self.job_kind], (SIDE, 764), ui.ACCENT)
