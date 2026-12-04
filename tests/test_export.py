import json
from pathlib import Path

import numpy as np

from highground.engine import damage, rain, world
from highground.experiments import export
from highground.search import library

ROOT = Path(__file__).resolve().parents[1]


def test_export_depths_and_losses_match_engine(tmp_path):
    genes = library.library()[7]
    storm = tmp_path / "storm.json"
    storm.write_text(json.dumps(rain.storm_record(genes)))
    export.export("riverside", ["A", "B"], storm, tmp_path / "out")
    doc = json.loads((tmp_path / "out" / "replay.json").read_text())
    assert doc["schema_version"] == export.SCHEMA_VERSION
    assert [lay["id"] for lay in doc["layouts"]] == ["A", "B"]
    for lay in doc["layouts"]:
        w = world.load(ROOT / "maps" / "riverside.json", ROOT / "layouts" / "exp" / f"riverside_{lay['id']}.json")
        ev = damage.evaluate(w, genes, record=True)
        depth = np.fromfile(tmp_path / "out" / lay["depth_file"], dtype="<f4").reshape(lay["depth_shape"])
        assert np.array_equal(depth, ev.result.frames.astype("<f4"))
        assert lay["house_loss"] == ev.per_building.tolist()
        assert lay["total_loss"] == ev.damage
        assert len(lay["frame_times_s"]) == depth.shape[0]
