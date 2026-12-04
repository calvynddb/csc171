"""Scene 0b: pick one of the four maps. Cards show terrain, best stars this session and a button."""
import pygame as pg

from highground.game import render, ui
from highground.game.state import Session
from highground.game.ui import Button

MAPS = {  # one-line descriptions from each map file (elevation range, inflow, ponds, outflow)
    "riverside": "River inflow, uneven ground",
    "flat": "Gentle relief, no river",
    "basin": "Wide relief, one pond",
    "slope": "Steep relief, edge outflow",
}
THUMB = 240


class MapSelectScene:
    HELP = ["Play: preset town, undefended intro, then defend. Sandbox: free houses, no stars.",
            "Esc returns to the title."]

    def __init__(self, app):
        self.app = app
        self.cards = []
        for k, name in enumerate(MAPS):
            x, y = 60 + 300 * k, 150
            self.cards.append((name, Session(name),
                               Button((x + 15, y + 395, 115, 34), "Play", lambda n=name: self.app.open_map(n)),
                               Button((x + 140, y + 395, 115, 34), "Sandbox",
                                      lambda n=name: self.app.open_map(n, sandbox=True))))
        self.back = Button((40, 680, 160, 34), "Back", self.back_to_title, hotkey=pg.K_ESCAPE)

    def back_to_title(self):
        from highground.game.scenes.title import TitleScene
        self.app.set_scene(TitleScene(self.app))

    def handle(self, ev):
        if self.back.handle(ev):
            return
        for _, _, *btns in self.cards:
            for b in btns:
                if b.handle(ev):
                    return

    def update(self, dt):
        pass

    def draw(self, screen):
        font = self.app.font
        screen.fill(render.BG)
        ui.top_bar(screen, font, "High Ground  |  Map select", "")
        for k, (name, sess, *btns) in enumerate(self.cards):
            x, y = 60 + 300 * k, 150
            pg.draw.rect(screen, ui.PANEL, (x, y, 270, 440), border_radius=6)
            screen.blit(render.thumb(sess, THUMB), (x + 15, y + 15))
            ui.text(screen, font, name.capitalize(), (x + 15, y + 270), ui.ACCENT)
            ui.text(screen, font, MAPS[name], (x + 15, y + 296), ui.DIM)
            best = self.app.stars.get(name, 0)
            ui.text(screen, font, "Best", (x + 15, y + 350), ui.DIM, "midleft")
            ui.stars(screen, (x + 150, y + 350), best)
            for b in btns:
                b.draw(screen, font, self.app.mouse)
        self.back.draw(screen, font, self.app.mouse)
