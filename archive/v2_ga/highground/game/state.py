"""Game state: settlement, defences, costs, undo and attempts. No drawing here."""
from pathlib import Path

from highground.engine import world as W
from highground.engine.sim import P, RAW

ROOT = Path(__file__).resolve().parents[2]
LAYOUTS = ROOT / "layouts"
COST = {k: v["value"] for k, v in RAW["costs"].items()}
# kind -> (layout key, field, value), values from params.json
DEFENCE = {
    "barrier": ("barriers", "height_m", P["barrier_height_m"]),
    "drain": ("drains", "capacity_m3s", P["drain_capacity_m3s"]),
    "pond": ("ponds", "depth_m", P["pond_depth_m"]),
}


def stars(share):
    """Resilience stars from worst-storm loss share of settlement value."""
    return 3 if share < 0.05 else 2 if share < 0.15 else 1 if share < 0.30 else 0


class Session:
    def __init__(self, map_name="riverside"):
        self.map_name = map_name
        self.base = W.load(ROOT / "maps" / f"{map_name}.json")
        self.preset = list(self.base.buildings)
        self.buildings = []  # (row, col, value)
        self.preset_used = False
        self.locked = False
        self.defences = {}  # (row, col) -> kind
        self.undo_stack = []  # earlier defence dicts
        self.attempts = []
        self.storm_library = []

    def spent(self):
        return sum(COST[k] for k in self.defences.values())

    def signature(self):
        return tuple(sorted(self.buildings)), tuple(sorted(self.defences.items()))

    def layout_path(self):
        return LAYOUTS / f"{self.map_name}_player.json"

    def save(self):
        LAYOUTS.mkdir(exist_ok=True)
        W.save_layout(self.to_world(), self.layout_path())
        return self.layout_path()

    def load(self):
        p = self.layout_path()
        if not p.exists():
            return False
        w = W.load(ROOT / "maps" / f"{self.map_name}.json", p)
        self.buildings, self.defences = list(w.buildings), dict(w.defences)
        self.preset_used, self.undo_stack = False, []
        return True

    def settlement_value(self):
        return sum(v for *_, v in self.buildings)

    def can_lock(self):
        return self.preset_used or len(self.buildings) >= P["game_house_count"]

    def can_place(self, kind, cell):
        i, j = cell
        ny, nx = self.base.surface.shape
        if not (0 <= i < ny and 0 <= j < nx):
            return False, "Off map"
        s = self.base.surface[i, j]
        if s == "water":
            return False, "Can't build on water"
        if any((bi, bj) == cell for bi, bj, _ in self.buildings):
            return False, "House here"
        if kind == "house":
            if cell in self.defences:
                return False, "Defence here"
            if s == "road":
                return False, "Can't build on road"
            if len(self.buildings) >= P["game_house_count"]:
                return False, "Settlement full"
            return True, ""
        if self.defences.get(cell) == kind:
            return False, ""
        if cell in self.defences:
            return False, "Already defended, erase first"
        if self.spent() + COST[kind] > self.base.budget:
            return False, "Over budget"
        return True, ""

    def place(self, kind, cell):
        ok, msg = self.can_place(kind, cell)
        if ok:
            if kind == "house":
                self.buildings.append((cell[0], cell[1], P["game_house_value"]))
            else:
                self._snapshot()
                self.defences[cell] = kind
        return ok, msg

    def erase(self, cell):
        if cell not in self.defences:
            return False
        self._snapshot()
        del self.defences[cell]
        return True

    def remove_house(self, cell):
        n = len(self.buildings)
        self.buildings = [b for b in self.buildings if b[:2] != cell]
        return len(self.buildings) < n

    def use_preset(self):
        self.buildings = list(self.preset)
        self.preset_used = True

    def clear_defences(self):
        if self.defences:
            self._snapshot()
            self.defences = {}

    def undo(self):
        if not self.undo_stack:
            return False
        self.defences = self.undo_stack.pop()
        return True

    def _snapshot(self):
        self.undo_stack.append(dict(self.defences))

    def to_world(self):
        m = dict(self.base.raw)
        m["buildings"] = [{"row": i, "col": j, "value": v} for i, j, v in self.buildings]
        for key, _, _ in DEFENCE.values():
            m[key] = []
        for (i, j), kind in self.defences.items():
            key, field, val = DEFENCE[kind]
            m[key].append({"row": i, "col": j, field: val})
        return W.from_dict(m)
