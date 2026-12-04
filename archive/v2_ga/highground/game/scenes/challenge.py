"""Scene 3: the storm search runs in the background and reports progress."""
import math
import sys

import pygame as pg

from highground.engine.sim import P
from highground.game import render, ui
from highground.game.ui import Button

SIDE = 772


class ChallengeScene:
    HELP = ["Search runs in the background. Cancel (Esc) returns to defend.",
            "When the search ends, the worst storm found is replayed."]

    def __init__(self, app, worker, world, budget):
        self.app, self.worker, self.world, self.budget = app, worker, world, budget
        self.total = sum(v for *_, v in world.buildings)
        self.gens = math.ceil(budget / P["ga_pop"])
        self.cancel_btn = Button((SIDE, 560, 300, 36), "Cancel  (Esc)", self.cancel, hotkey=pg.K_ESCAPE)

    def cancel(self):
        from highground.game.scenes.defend import DefendScene
        self.worker.cancel()
        self.app.set_scene(DefendScene(self.app))

    def handle(self, ev):
        self.cancel_btn.handle(ev)

    def update(self, dt):
        w = self.worker
        if not w.done:
            return
        if w.error:
            sys.stderr.write(w.error)
            self.app.say("Storm search failed (see console)")
            self.cancel()
            return
        res, ev = w.result
        s = self.app.session
        s.attempts.append({"attempt": len(s.attempts) + 1, "spent": s.spent(), "sig": s.signature(),
                           "defences": len(s.defences), "worst": ev.damage})
        s.storm_library.append({"id": len(s.storm_library) + 1, "genes": res.best_genes,
                                "found_damage": ev.damage, "attempt": len(s.attempts)})
        from highground.game.scenes.replay import ReplayScene
        self.app.set_scene(ReplayScene(self.app, ev, self.world, "Worst storm found", res.best_genes))

    def draw(self, screen):
        s, font, w = self.app.session, self.app.font, self.worker
        screen.fill(render.BG)
        ui.top_bar(screen, font, "High Ground  |  3 Challenge",
                   f"Storm intelligence: {self.budget} evaluations")
        render.draw_terrain(screen, s)
        render.draw_defences(screen, s.defences)
        render.draw_houses(screen, s.buildings)
        pct = 100 * w.best / self.total if self.total else 0
        gen = min(w.evals // P["ga_pop"] + 1, self.gens)
        lines = [f"Generation {gen} / {self.gens}", f"Storms tried {w.evals} / {self.budget}",
                 f"Worst damage {w.best:,.0f}", f"  {pct:.1f}% of settlement value"]
        for k, t in enumerate(lines):
            ui.text(screen, font, t, (SIDE, 60 + 22 * k))
        ui.text(screen, font, "Search progress", (SIDE, 160), ui.DIM)
        ui.bar(screen, (SIDE, 180, 300, 14), w.evals / self.budget)
        ui.text(screen, font, "Worst damage so far", (SIDE, 210), ui.DIM)
        ui.sparkline(screen, (SIDE, 232, 480, 240), w.history)
        self.cancel_btn.draw(screen, font, self.app.mouse)
