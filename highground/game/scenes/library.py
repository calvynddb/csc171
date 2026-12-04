"""Scene 6: stored storms. Test all against current defences, or click a storm to replay it here."""
import sys

from highground.engine import damage
from highground.game import render, ui
from highground.game.ui import Button
from highground.game.worker import Job, test_all


class LibraryScene:
    HELP = ["Click a storm: replay it on the current layout.",
            "Test all: re-score every storm against the current defences.", "Back: return to defend."]

    def __init__(self, app, back=None):
        self.app, self.s, self.back_scene = app, app.session, back
        self.world = self.s.to_world()
        self.job, self.testing, self.target = None, False, None
        self.rows = [Button((40, 110 + 34 * k, 760, 30), "", lambda k=k: self.replay(k))
                     for k in range(min(len(self.s.storm_library), 20))]
        self.test_btn = Button((40, 700, 320, 34), "Test all against current defences", self.test_all)
        self.back_btn = Button((380, 700, 160, 34), "Back", self.back)

    def replay(self, k):
        if self.job is None:
            genes = self.s.storm_library[k]["genes"]
            self.job, self.target = Job(lambda: damage.evaluate(self.world, genes, record=True)), k

    def test_all(self):
        if self.job is None:
            self.job, self.testing = test_all(self.world, [e["genes"] for e in self.s.storm_library], self.app.pool), True

    def back(self):
        from highground.game.scenes.defend import DefendScene
        self.app.set_scene(self.back_scene or DefendScene(self.app))

    def handle(self, ev):
        for b in [self.test_btn, self.back_btn] + self.rows:
            if b.handle(ev):
                return

    def update(self, dt):
        if self.job is None or not self.job.done:
            return
        job, self.job = self.job, None
        if job.error:
            sys.stderr.write(job.error)
            self.app.say("Storm job failed (see console)")
        elif self.testing:
            for e, loss in zip(self.s.storm_library, job.result):
                e["now"] = loss
            self.testing = False
            self.app.say("Tested all storms against current defences")
        else:
            from highground.game.scenes.replay import ReplayScene
            e = self.s.storm_library[self.target]
            self.app.set_scene(ReplayScene(self.app, job.result, self.world, f"Storm {e['id']}", e["genes"]))

    def draw(self, screen):
        font, app = self.app.font, self.app
        storms = self.s.storm_library
        screen.fill(render.BG)
        ui.top_bar(screen, font, "High Ground  |  Storm library", f"{len(storms)} storms")
        ui.text(screen, font, "Storm        found loss    attempt    now (current defences)", (40, 80), ui.DIM)
        if not storms:
            ui.text(screen, font, "No storms yet. Run a challenge from defend.", (40, 112))
        for k, row in enumerate(self.rows):
            e = storms[k]
            now = "-" if "now" not in e else f"{e['now']:,.0f}"
            row.label = f"Storm {e['id']:<4}  {e['found_damage']:>12,.0f}    {e['attempt']:<8}   {now}"
            row.draw(screen, font, app.mouse)
        self.test_btn.enabled = bool(storms) and self.job is None
        self.test_btn.draw(screen, font, app.mouse)
        self.back_btn.draw(screen, font, app.mouse)
        if self.job is not None:
            ui.text(screen, font, "Working...", (40, 660), ui.ACCENT)
