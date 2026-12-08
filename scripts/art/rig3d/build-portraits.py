"""Bake 128x128 boss bust portraits from the idle south views of rig3d sheets."""
import json
from pathlib import Path
from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parents[3]
OUT = ROOT / "production/qa/evidence/sprites/rig3d"
SPRITES = ROOT / "public/sprites"
for actor_id in ("sluiceRegent", "floodSmith"):
    source = Image.open(OUT / f"{actor_id}.png").convert("RGBA")
    # First animation row, south-facing direction, first idle frame.
    cell = source.crop((0, 2 * 160, 160, 3 * 160))
    portrait = Image.new("RGBA", (128, 128), "#152c32")
    draw = ImageDraw.Draw(portrait)
    draw.rectangle((3, 3, 124, 124), fill="#39464b")
    draw.rectangle((5, 5, 122, 122), fill="#152c32")
    left, top, right, bottom = cell.getchannel("A").getbbox()
    width, height = right - left, bottom - top
    crop_size = max(width, height) + 20
    cx, cy = (left + right) // 2, (top + bottom) // 2
    crop_left, crop_top = cx - crop_size // 2, cy - crop_size // 2
    bust = cell.crop((crop_left, crop_top, crop_left + crop_size, crop_top + crop_size)).resize((112, 112), Image.Resampling.NEAREST)
    portrait.alpha_composite(bust, (8, 8))
    draw = ImageDraw.Draw(portrait)
    for x, y in ((4, 4), (116, 4), (4, 122), (116, 122)):
        draw.rectangle((x, y, x + 7, y + 1), fill="#b39359")
    name = f"boss-portrait-{actor_id}"
    portrait.save(SPRITES / f"{name}.png")
    portrait.save(OUT / f"{name}.png")
    print(f"{name} 128x128")

manifest_path = SPRITES / "manifest.json"
manifest = json.loads(manifest_path.read_text(encoding="utf-8"))
for actor_id in ("sluiceRegent", "floodSmith"):
    name = f"boss-portrait-{actor_id}"
    manifest[name] = {
        "file": f"{name}.png", "cell": [128, 128], "anchor": [64, 64],
        "facing": "front", "rows": ["portrait"], "frames": {"portrait": 1}, "baked": True,
    }
manifest_path.write_text(json.dumps(manifest, indent=2) + "\n", encoding="utf-8")
