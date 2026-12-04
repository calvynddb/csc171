"""Scene 0: title with tagline, start and quit."""
import pygame as pg

from highground.game import render, ui
from highground.game.scenes.map_select import MapSelectScene
from highground.game.ui import Button


class TitleScene:
    HELP = ["Start: choose a map.", "Quit: close the game.", "Enter starts, Esc quits."]

    def __init__(self, app):
        self.app = app
        self.big = pg.font.SysFont("consolas", 48, bold=True)
        self.btns = [Button((540, 400, 200, 40), "Start", self.start, hotkey=pg.K_RETURN),
                     Button((540, 452, 200, 40), "Quit", self.quit, hotkey=pg.K_ESCAPE)]

    def start(self):
        self.app.set_scene(MapSelectScene(self.app))

    def quit(self):
        self.app.running = False

    def handle(self, ev):
        for b in self.btns:
            if b.handle(ev):
                return

    def update(self, dt):
        pass

    def draw(self, screen):
        screen.fill(render.BG)
        img = self.big.render("High Ground", True, ui.ACCENT)
        screen.blit(img, img.get_rect(center=(640, 250)))
        ui.text(screen, self.app.font, "You build a settlement. The algorithm finds its weakness.",
                (640, 310), ui.TEXT, "midtop")
        for b in self.btns:
            b.draw(screen, self.app.font, self.app.mouse)
