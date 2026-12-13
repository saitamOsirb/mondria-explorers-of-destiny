#!/usr/bin/env python3
"""Preview or select local SkyTemple DTEF terrain from ONE canonical asset root.

Never reads ROMs, downloads assets, or writes outside client/public/dungeon/atlas.
"""
from __future__ import annotations

import argparse
import json
from pathlib import Path
from shutil import copyfile
from typing import Any

ATLAS_ROOT = Path(__file__).resolve().parents[2] / "client" / "public" / "dungeon" / "atlas"
BIOMES = ("overgrown", "moonstone", "ember")
PREVIEW_PATH = ATLAS_ROOT / "catalog-preview.png"


def read_catalog() -> dict[str, Any]:
    path = ATLAS_ROOT / "catalog.json"
    if not path.is_file():
        raise ValueError("Missing atlas/catalog.json. Run extract_eos_dtef.py first.")
    result = json.loads(path.read_text(encoding="utf-8"))
    if not isinstance(result, dict) or not isinstance(result.get("tilesets"), list):
        raise ValueError("Invalid DTEF atlas catalog.")
    return result


def validate_selection(catalog: dict[str, Any], selected: dict[str, int | None]) -> dict[str, int]:
    available = {item.get("id") for item in catalog["tilesets"] if isinstance(item, dict)}
    if any(biome not in selected or selected[biome] is None for biome in BIOMES):
        raise ValueError("Select all three biomes with --overgrown, --moonstone, and --ember.")
    selected_ids = {biome: selected[biome] for biome in BIOMES}
    if any(type(value) is not int or value not in available for value in selected_ids.values()):
        raise ValueError("One or more tileset IDs are not present in catalog.json.")
    if len(set(selected_ids.values())) != len(BIOMES):
        raise ValueError("Select a different DTEF tileset ID for each biome.")
    return selected_ids  # type: ignore[return-value]


def preview(catalog: dict[str, Any]) -> None:
    from PIL import Image, ImageDraw, ImageFont

    entries = sorted(catalog["tilesets"], key=lambda item: item["id"])
    if not entries:
        raise ValueError("The catalog has no tile graphics to preview.")
    columns = 10
    cell_width, cell_height = 164, 130
    rows = (len(entries) + columns - 1) // columns
    sheet = Image.new("RGB", (columns * cell_width, rows * cell_height), "#142025")
    draw = ImageDraw.Draw(sheet)
    font = ImageFont.load_default()
    active = catalog.get("selected", {})
    selected_ids = {ident: biome for biome, ident in active.items()}
    for index, entry in enumerate(entries):
        identifier = entry["id"]
        source = ATLAS_ROOT / "tilesets" / f"{identifier:03d}" / "tileset_0.png"
        if not source.is_file():
            raise ValueError(f"Missing tileset {identifier:03d} at its canonical path.")
        x = (index % columns) * cell_width
        y = (index // columns) * cell_height
        biome = selected_ids.get(identifier, "")
        edge = "#f1bc63" if biome else "#4a6669"
        draw.rectangle((x + 2, y + 2, x + 161, y + 127), fill="#223339", outline=edge, width=2)
        label = f"#{identifier:03d}" + (f"  {biome}" if biome else "")
        draw.text((x + 7, y + 5), label, fill="#f4e5c7", font=font)
        with Image.open(source) as image:
            rgba = image.convert("RGBA")
            # DTEF format: wall section in columns 0..5 and floor in 12..17.
            walls = rgba.crop((0, 0, 144, 192)).resize((72, 96), Image.Resampling.NEAREST)
            floor = rgba.crop((288, 0, 432, 192)).resize((72, 96), Image.Resampling.NEAREST)
            sheet.paste(walls, (x + 7, y + 26), walls)
            sheet.paste(floor, (x + 83, y + 26), floor)
    sheet.save(PREVIEW_PATH)
    print(f"Previewed {len(entries)} local tilesets: {PREVIEW_PATH}")
    print("Each card: wall (left) and floor (right). Choose IDs with the select action.")


def write_transparent_variant(source: Path, destination: Path) -> None:
    """Prepare optional variant PNGs using DTEF's transparent palette entries."""
    from PIL import Image

    with Image.open(source) as image:
        if image.mode == "P":
            # DTEF index 0 of each 16-color subpalette denotes an empty pixel.
            indices = image.tobytes()
            alpha = Image.frombytes("L", image.size,
                                    bytes(0 if index % 16 == 0 else 255 for index in indices))
            rgba = image.convert("RGBA")
            rgba.putalpha(alpha)
        else:
            rgba = image.convert("RGBA")
        rgba.save(destination)


def select(catalog: dict[str, Any], selections: dict[str, int | None],
           manual: bool = True) -> None:
    chosen = validate_selection(catalog, selections)
    # Preflight every source before changing any active biome.
    sources = {
        biome: ATLAS_ROOT / "tilesets" / f"{identifier:03d}"
        for biome, identifier in chosen.items()
    }
    for folder in sources.values():
        for variation in range(3):
            path = folder / f"tileset_{variation}.png"
            if not path.is_file():
                raise FileNotFoundError(f"Missing source DTEF sheet: {path}")
    for biome, folder in sources.items():
        target = ATLAS_ROOT / biome
        target.mkdir(parents=True, exist_ok=True)
        copyfile(folder / "tileset_0.png", target / "tileset_0.png")
        for variation in (1, 2):
            write_transparent_variant(
                folder / f"tileset_{variation}.png", target / f"tileset_{variation}.png"
            )
        print(f"{biome} <- local tileset {chosen[biome]:03d} (base + 2 transparent variants)")
    catalog["selected"] = chosen
    if manual:
        catalog["selectedBy"] = {biome: "manual" for biome in BIOMES}
    (ATLAS_ROOT / "catalog.json").write_text(
        json.dumps(catalog, indent=2, ensure_ascii=False) + "\n", encoding="utf-8"
    )
    print("Reload the game page to see the updated biomes.")


def main() -> int:
    parser = argparse.ArgumentParser(description="Inspect or select local DTEF dungeon art.")
    parser.add_argument("action", choices=("preview", "select", "apply"))
    for biome in BIOMES:
        parser.add_argument("--" + biome, type=int, help="Catalog ID, required for 'select'")
    args = parser.parse_args()
    catalog = read_catalog()
    if args.action == "preview":
        preview(catalog)
    elif args.action == "select":
        select(catalog, {biome: getattr(args, biome) for biome in BIOMES})
    else:
        select(catalog, catalog.get("selected", {}), manual=False)
    return 0


if __name__ == "__main__":
    try:
        raise SystemExit(main())
    except (ValueError, FileNotFoundError, OSError, ImportError) as exc:
        raise SystemExit("DTEF catalog error: " + str(exc))
