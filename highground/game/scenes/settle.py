"""Scene 1: place houses by clicking, or use the map's own preset settlement."""
import pygame as pg

from highground.engine.sim import P
from highground.game import render, ui
from highground.game.scenes.defend import DefendScene
from highground.game.ui import Button

SIDE = 772


class SettleScene:
    editable = True
    HELP = ["Left click: place a house. Right click: remove one.", "Preset: the map's own houses.",
            "Lock settlement: go to defend (needs 20 houses or the preset).", "F5 save layout, F9 load layout."]

    def __init__(self, app):
        self.app = app
        self.lock_btn = Button((SIDE, 180, 300, 36), "Lock settlement", self.lock, enabled=False)
        self.btns = [Button((SIDE, 130, 300, 36), "Use preset settlement", self.use_preset), self.lock_btn]

    @property
    def s(self):
        return self.app.session

    def count_label(self):
        n = len(self.s.buildings)
        if self.s.preset_used:
            return f"Preset: {n} houses"
        return f"{n} / {P['game_house_count']} houses placed"

    def use_preset(self):
        self.s.use_preset()
        self.app.say(f"Preset loaded: {len(self.s.buildings)} houses")

    def lock(self):
        self.s.locked = True
        self.app.set_scene(DefendScene(self.app))

    def handle(self, ev):
        for b in self.btns:
            if b.handle(ev):
                return
        cell = render.cell_at(ev.pos) if ev.type == pg.MOUSEBUTTONDOWN else None
        if cell is None:
            return
        if ev.button == 1:
            ok, msg = self.s.place("house", cell)
            if msg:
                self.app.say(msg)
        elif ev.button == 3:
            self.s.remove_house(cell)
            self.s.preset_used = False

    def update(self, dt):
        self.lock_btn.enabled = self.s.can_lock()

    def draw(self, screen):
        s, font, mouse = self.s, self.app.font, self.app.mouse
        screen.fill(render.BG)
        label = self.count_label()
        ui.top_bar(screen, font, "High Ground  |  1 Sandbox", label)
        render.draw_terrain(screen, s)
        render.draw_houses(screen, s.buildings)
        cell = render.cell_at(mouse)
        if cell:
            ok, msg = s.can_place("house", cell)
            render.cursor(screen, cell, ok)
            i, j = cell
            ui.tooltip(screen, font, [f"Tile {i},{j}  {s.base.surface[i, j]}",
                                      f"Elevation {s.base.terrain_z[i, j]:.2f} m", msg], mouse)
        ui.text(screen, font, "Click the map to place houses.", (SIDE, 60))
        ui.text(screen, font, "Right-click removes a house.", (SIDE, 80))
        ui.text(screen, font, label, (SIDE, 240), ui.ACCENT)
        ui.text(screen, font, "Preset: the map's own buildings.", (SIDE, 280), ui.DIM)
        ui.text(screen, font, "Sandbox: houses only mark where damage is measured.", (SIDE, 320), ui.DIM)
        ui.text(screen, font, "Sandbox earns no stars.", (SIDE, 340), ui.DIM)
        for b in self.btns:
            b.draw(screen, font, mouse)
