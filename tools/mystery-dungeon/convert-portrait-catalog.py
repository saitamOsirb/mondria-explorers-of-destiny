"""Batch lossless WebP conversion without one FFmpeg process per portrait."""
import json
import sys
from pathlib import Path

try:
    from PIL import Image, features
except ImportError as exc:
    raise SystemExit("Pillow required: python -m pip install Pillow") from exc

if not features.check("webp"):
    raise SystemExit("Pillow must support WebP")

source, stage, list_path = map(Path, sys.argv[1:])
names = json.loads(list_path.read_text(encoding="utf-8"))
for index, name in enumerate(names, 1):
    inp = source / name
    out = (stage / name).with_suffix(".webp")
    out.parent.mkdir(parents=True, exist_ok=True)
    with Image.open(inp) as image:
        if image.size != (40, 40) or image.format != "PNG":
            raise ValueError(f"Invalid 40x40 PNG: {name}")
        rgba = image.convert("RGBA")
        rgba.save(out, format="WEBP", lossless=True, method=6, exact=True)
        with Image.open(out) as check:
            if check.size != (40, 40) or check.convert("RGBA").tobytes() != rgba.tobytes():
                raise ValueError(f"Lossless pixel verification failed: {name}")
    if index % 500 == 0 or index == len(names):
        print(f"Converted and verified {index}/{len(names)} portraits", flush=True)
