"""Scene 4: play back a storm over the defended map."""
import numpy as np
import pygame as pg

from highground.engine.sim import P, RAW
from highground.game import render, ui
from highground.game.scenes.debrief import DebriefScene
from highground.game.ui import Button

SIM_RATE = 240.0  # sim seconds per real second at speed 1
HOLD_S = 2.0  # final frame shown this long before debrief
CURVE_D, CURVE_F = RAW["damage_curve"]["depth_m"], RAW["damage_curve"]["fraction"]
SIDE = 772
SCRUB = pg.Rect(SIDE, 436, 472, 16)


class ReplayScene:
    HELP = ["Space play/pause, Up/Down speed, Left/Right step, R restart.", "D depth, M max depth, F rain footprint.",
            "Timeline: click or drag. Click a house to pin its tile info.", "Debrief button or the end goes to debrief."]

    def __init__(self, app, ev, world, label, genes=None, intro=False):
        self.app, self.ev, self.world, self.label, self.genes = app, ev, world, label, genes
        self.intro = intro  # map intro: fast, skippable, lists the first houses to flood
        self.frames = ev.result.frames
        self.frame_s = float(P["frame_interval_s"])
        self.duration = (len(self.frames) - 1) * self.frame_s
        self.cum = np.maximum.accumulate(self.frames, axis=0)  # running max depth per cell
        self.rain = ev.rain
        self.block_mm = self.rain.mean(axis=(1, 2))
        self.bi = np.array([i for i, _, _ in world.buildings], dtype=int)
        self.bj = np.array([j for _, j, _ in world.buildings], dtype=int)
        self.values = np.array([v for *_, v in world.buildings], dtype=float)
        foot = self.rain.sum(axis=0)
        self.foot_surf = render.overlay(np.zeros(foot.shape + (3,)) + render.HEAT,
                                        0.25 * (foot / max(foot.max(), 1e-9)) ** 2)  # faint, core only
        self.t, self.playing, self.speed = 0.0, True, 4.0 if intro else 1.0
        wet = self.frames[:, self.bi, self.bj] > P["flood_depth_m"]  # (frames, houses)
        t_first = np.where(wet.any(axis=0), wet.argmax(axis=0) * self.frame_s, np.inf)
        self.first = [(t_first[n], n) for n in np.argsort(t_first)[:6] if np.isfinite(t_first[n])]
        self.hold = None  # seconds the final frame has been held
        self.show = {"D": True, "M": False, "F": False}
        self.pinned = None
        self.scrub_drag = False
        self.ground_f = None  # terrain with footprint, built on first use
        self.wall = 0.0
        self.layer_btns = [
            Button((SIDE + 104 * k, 296, 96, 30), f"{name} {key}", lambda key=key: self.toggle(key),
                   hotkey=hk)
            for k, (key, name, hk) in enumerate([("D", "Depth", pg.K_d), ("M", "Max", pg.K_m),
                                                  ("F", "Rain", pg.K_f)])]
        self.play_btn = Button((SIDE, 346, 150, 34), "Pause", self.toggle_play, hotkey=pg.K_SPACE)
        self.restart_btn = Button((SIDE + 160, 346, 150, 34), "Restart (R)", self.restart, hotkey=pg.K_r)
        self.back_btn = Button((SIDE, 480, 150, 34), "Skip intro" if intro else "Back to defend", self.back)
        self.debrief_btn = Button((SIDE + 160, 480, 150, 34), "Continue" if intro else "Debrief", self.to_debrief)
        self.buttons = self.layer_btns + [self.play_btn, self.restart_btn, self.back_btn, self.debrief_btn]

    def _frame(self):
        x = min(self.t / self.frame_s, len(self.frames) - 1)
        k0 = int(x)
        k1 = min(k0 + 1, len(self.frames) - 1)
        return k0, k1, x - k0

    def depth_now(self):
        k0, k1, f = self._frame()
        return self.frames[k0] * (1 - f) + self.frames[k1] * f

    def rain_block(self):
        """Index of the current 5-min block, or None after the storm."""
        if self.t >= P["storm_duration_s"]:
            return None
        return min(int(self.t // P["rain_block_s"]), len(self.rain) - 1)

    def toggle(self, key):
        self.show[key] = not self.show[key]

    def toggle_play(self):
        if self.t >= self.duration:
            self.t = 0.0
        self.hold = None
        self.playing = not self.playing

    def restart(self):
        self.t, self.playing, self.hold = 0.0, True, None

    def back(self):
        from highground.game.scenes.defend import DefendScene
        self.app.set_scene(DefendScene(self.app))

    def to_debrief(self):
        if self.intro:
            return self.back()
        self.app.set_scene(DebriefScene(self.app, self.ev, self.label, self.world, self.genes))

    def seek(self, x):
        self.t = min(max((x - SCRUB.x) / SCRUB.w, 0.0), 1.0) * self.duration
        self.hold = None

    def handle(self, ev):
        for b in self.buttons:
            if b.handle(ev):
                return
        if ev.type == pg.KEYDOWN:
            if ev.key == pg.K_UP:
                self.speed = min(self.speed * 2, 8.0)
            elif ev.key == pg.K_DOWN:
                self.speed = max(self.speed / 2, 0.25)
            elif ev.key in (pg.K_LEFT, pg.K_RIGHT):  # 4 frames
                step = 4 * self.frame_s * (1 if ev.key == pg.K_RIGHT else -1)
                self.t, self.hold = min(max(self.t + step, 0.0), self.duration), None
        elif ev.type == pg.MOUSEBUTTONDOWN and ev.button == 1:
            if SCRUB.collidepoint(ev.pos):
                self.scrub_drag = True
                self.seek(ev.pos[0])
            else:
                cell = render.cell_at(ev.pos)
                if cell is not None and any((bi, bj) == cell for bi, bj in zip(self.bi, self.bj)):
                    self.pinned = None if self.pinned == cell else cell
        elif ev.type == pg.MOUSEBUTTONUP:
            self.scrub_drag = False
        elif ev.type == pg.MOUSEMOTION and self.scrub_drag:
            self.seek(ev.pos[0])

    def update(self, dt):
        self.wall += dt
        self.play_btn.label = "Pause" if self.playing else "Play"
        if self.hold is not None:  # final frame held before debrief
            self.hold += dt
            if self.hold >= HOLD_S:
                self.to_debrief()
            return
        if not self.playing:
            return
        self.t += dt * SIM_RATE * self.speed
        if self.t >= self.duration:
            self.t, self.playing, self.hold = self.duration, False, 0.0

    def tile_lines(self, cell, depth, k0):
        i, j = cell
        w = self.world
        lines = [f"Tile {i},{j}  {w.surface[i, j]}", f"Elevation {w.terrain_z[i, j]:.2f} m",
                 f"Water now {depth[i, j]:.2f} m", f"Max depth so far {self.cum[k0][i, j]:.2f} m"]
        for k, (bi, bj, v) in enumerate(w.buildings):
            if (bi, bj) == cell:
                lines += [f"House value {v:,.0f}", f"Storm loss {self.ev.per_building[k]:,.0f}"]
        return lines

    def draw(self, screen):
        s, font, mouse = self.app.session, self.app.font, self.app.mouse
        k0, _, _ = self._frame()
        depth = self.depth_now()
        screen.fill(render.BG)
        ui.top_bar(screen, font, f"High Ground  |  4 Replay: {self.label}",
                   f"Storm total {self.ev.damage:,.0f}")
        if self.show["F"]:  # footprint baked into a cached ground copy, no per-frame alpha blit
            if self.ground_f is None:
                self.ground_f = render.terrain(s).copy()
                self.ground_f.blit(self.foot_surf, (0, 0))
            render.draw_terrain(screen, s, self.ground_f)
        else:
            render.draw_terrain(screen, s)
        layers = []  # merged at 40x40 so only one alpha blit per frame
        if self.show["D"]:
            layers.append(render.water_layer(depth, self.wall))
        if self.show["M"]:
            layers.append(render.max_layer(self.cum[k0]))
        if layers:
            screen.blit(render.overlay(*render.over(layers)), (render.MAP_X, render.MAP_Y))
        render.draw_defences(screen, s.defences)
        hurt = np.interp(self.cum[k0], CURVE_D, CURVE_F)
        render.draw_houses(screen, self.world.buildings, depth, hurt)
        block = self.rain_block()
        if block is not None:
            render.draw_rain(screen, self.rain[block])
        self._sidebar(screen, k0, block)
        cell = render.cell_at(mouse)
        if cell and cell != self.pinned:
            ui.tooltip(screen, font, self.tile_lines(cell, depth, k0), mouse)
        if self.pinned:
            ui.box(screen, font, self.tile_lines(self.pinned, depth, k0), SIDE, 560)

    def _sidebar(self, screen, k0, block):
        font = self.app.font
        loss_now = float((np.interp(np.minimum(self.cum[k0][self.bi, self.bj], self.ev.depth), CURVE_D, CURVE_F) * self.values).sum())
        ui.text(screen, font, f"Time {int(self.t // 60)} min {int(self.t % 60):02d} s   x{self.speed:g}"
                f"  {'playing' if self.playing else 'paused'}", (SIDE, 56))
        if block is None:
            ui.text(screen, font, "Storm over, draining", (SIDE, 80))
        else:
            ui.text(screen, font, f"Rain now {self.block_mm[block]:.0f} mm/h", (SIDE, 80))
        ui.text(screen, font, "Rain per 5-min block (mm/h)", (SIDE, 106), ui.DIM)
        ui.bars(screen, (SIDE, 126, 472, 90), self.block_mm, highlight=block,
                vmax=P["storm_peak_mmh"])
        ui.text(screen, font, f"Loss to date {loss_now:,.0f}", (SIDE, 226), ui.ACCENT)
        ui.text(screen, font, f"Storm total (final) {self.ev.damage:,.0f}", (SIDE, 248))
        ui.text(screen, font, f"Houses over 5% loss {self.ev.affected} / {len(self.world.buildings)}", (SIDE, 270))
        for b in self.layer_btns:
            b.draw(screen, font, self.app.mouse, selected=self.show[b.label.split()[-1]])
        self.play_btn.draw(screen, font, self.app.mouse)
        self.restart_btn.draw(screen, font, self.app.mouse)
        ui.text(screen, font, f"Speed x{self.speed:g}  (Up/Down, Left/Right step)", (SIDE, 392), ui.DIM)
        ui.text(screen, font, "Timeline (click or drag)", (SIDE, 416), ui.DIM)
        ui.bar(screen, SCRUB, self.t / self.duration)
        self.back_btn.draw(screen, font, self.app.mouse)
        self.debrief_btn.draw(screen, font, self.app.mouse)
        if self.intro:
            ui.text(screen, font, "First houses to flood (ordinary rain)", (SIDE, 530), ui.DIM)
            for k, (t, n) in enumerate(self.first):
                i, j, _ = self.world.buildings[n]
                ui.text(screen, font, f"House {i},{j} wet at {int(t // 60)} min {int(t % 60):02d} s", (SIDE, 552 + 20 * k))
            if not self.first:
                ui.text(screen, font, "No house floods under ordinary rain", (SIDE, 552))
