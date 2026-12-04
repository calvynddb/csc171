import json
from pathlib import Path

import pytest

from highground.engine import world

ROOT = Path(__file__).resolve().parents[1]
MAP = ROOT / "maps" / "riverside.json"


def test_layout_override_round_trip(tmp_path):
    w = world.load(MAP)
    d = {**w.raw, "barriers": [{"row": 3, "col": 4, "height_m": 0.7}],
         "drains": [], "ponds": [{"row": 5, "col": 5, "depth_m": 1.0}]}
    p1, p2 = tmp_path / "a.json", tmp_path / "b.json"
    world.save_layout(d, p1)
    w2 = world.load(MAP, p1)
    assert w2.defences == {(3, 4): "barrier", (5, 5): "pond"}
    assert w2.grid.zb[3, 4] == pytest.approx(w.terrain_z[3, 4] + 0.7)
    assert w2.grid.drain.sum() == 0
    world.save_layout(w2, p2)
    assert json.loads(p1.read_text()) == json.loads(p2.read_text())


def test_overlapping_occupancy_rejected(tmp_path):
    w = world.load(MAP)
    i, j, _ = w.buildings[0]
    d = {**w.raw, "barriers": [{"row": i, "col": j, "height_m": 0.5}]}
    p = tmp_path / "bad.json"
    world.save_layout(d, p)
    with pytest.raises(ValueError, match="overlapping"):
        world.load(MAP, p)


def test_layout_for_other_map_rejected(tmp_path):
    w = world.load(MAP)
    p = tmp_path / "other.json"
    world.save_layout({**w.raw, "name": "basin"}, p)
    with pytest.raises(ValueError, match="layout is for map"):
        world.load(MAP, p)
