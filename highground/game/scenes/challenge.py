"""Scene 3: the storm search runs in the background and reports progress."""
import math
import sys

import pygame as pg

from highground.engine.sim import P
from highground.game import render, ui
from highground.game.ui import Button
from highground.game.worker import Job, rerun_worst

SIDE = 772
PARTICLES = int(P["pso_particles"])


def updates(evals):
    return max(0, math.ceil((evals - PARTICLES) / PARTICLES))


class ChallengeScene:
    HELP = ["Search runs in the background. Cancel (Esc) returns to defend.",
            "When the search ends, all saved storms are re-run here and the worst is replayed."]

    def __init__(self, app, worker, world, budget):
        self.app, self.worker, self.world, self.budget = app, worker, world, budget
        self.total = sum(v for *_, v in world.buildings)
        self.updates_total = updates(budget)
        self.rerun = None
        self.cancel_btn = Button((SIDE, 560, 300, 36), "Cancel  (Esc)", self.cancel, hotkey=pg.K_ESCAPE)

    def cancel(self):
        from highground.game.scenes.defend import DefendScene
        self.worker.cancel()
        self.app.set_scene(DefendScene(self.app))

    def handle(self, ev):
        self.cancel_btn.handle(ev)

    def update(self, dt):
        if self.rerun is not None:  # search done: saved storms re-run on this layout
            if not self.rerun.done:
                return
            job, self.rerun = self.rerun, None
            if job.error:
                sys.stderr.write(job.error)
                self.app.say("Re-run of saved storms failed (see console)")
                self.cancel()
                return
            losses, k, ev = job.result
            s = self.app.session
            for e, loss in zip(s.storm_library, losses):
                e["now"] = loss
            genes = s.storm_library[k]["genes"]
            s.attempts.append({"attempt": len(s.attempts) + 1, "spent": s.spent(), "sig": s.signature(),
                               "defences": len(s.defences), "worst": ev.damage})
            s.last = {"genes": genes, "depth": {(i, j): float(d) for (i, j, _), d in zip(self.world.buildings, ev.depth)}}
            from highground.game.scenes.replay import ReplayScene
            self.app.set_scene(ReplayScene(self.app, ev, self.world, "Worst of saved and new storms", genes))
            return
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
        s.storm_library.append({"id": len(s.storm_library) + 1, "genes": res.best_genes,
                                "found_damage": ev.damage, "attempt": len(s.attempts) + 1})
        genes = [e["genes"] for e in s.storm_library]
        self.rerun = Job(lambda: rerun_worst(self.world, genes, self.app.pool))

    def draw(self, screen):
        s, font, w = self.app.session, self.app.font, self.worker
        screen.fill(render.BG)
        ui.top_bar(screen, font, "High Ground  |  3 Challenge",
                   f"PSO search effort: {self.budget} simulations")
        render.draw_terrain(screen, s)
        render.draw_defences(screen, s.defences)
        render.draw_houses(screen, s.buildings)
        pct = 100 * w.best / self.total if self.total else 0
        lines = [f"Simulations done {w.evals} / {self.budget}",
                 f"Swarm updates {updates(w.evals)} / {self.updates_total}",
                 f"Best loss {w.best:,.0f}", f"  {pct:.1f}% of settlement value"]
        for k, t in enumerate(lines):
            ui.text(screen, font, t, (SIDE, 60 + 22 * k))
        ui.text(screen, font, "Search progress", (SIDE, 160), ui.DIM)
        ui.bar(screen, (SIDE, 180, 300, 14), w.evals / self.budget)
        ui.text(screen, font, "Best loss so far", (SIDE, 210), ui.DIM)
        ui.sparkline(screen, (SIDE, 232, 480, 240), w.history)
        if self.rerun is not None:
            ui.text(screen, font, f"Re-running {len(s.storm_library)} saved storms on this layout...",
                    (SIDE, 520), ui.ACCENT)
        self.cancel_btn.draw(screen, font, self.app.mouse)
