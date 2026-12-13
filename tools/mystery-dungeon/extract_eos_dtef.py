#!/usr/bin/env python3
"""Extract locally owned Explorers of Sky dungeon tilesets into Mondria's ONLY atlas path.

This tool does not download ROMs or publish their artwork. It uses SkyTemple's
Python libraries and keeps both the ROM and extracted images on the user's PC.
"""
from __future__ import annotations

import argparse
import json
import sys
from pathlib import Path
from shutil import copyfile
from typing import Any

BIOMES = ("overgrown", "moonstone", "ember")
# This is the sole asset destination; no output flag intentionally exists.
ATLAS_ROOT = Path(__file__).resolve().parents[2] / "client" / "public" / "dungeon" / "atlas"


def report(message: str) -> None:
    print(f"[mystery-dungeon] {message}", flush=True)


class PaletteSafeDpc:
    """Adapt SkyTemple DPC images whose Pillow palette is a one-shot iterator.

    Older SkyTemple image conversion can return an ImagePalette.palette backed by
    itertools.chain. Pillow.crop() clones the palette using [:], which requires a
    sliceable sequence. Normalize only this DPC image at the API boundary; do not
    monkey-patch Pillow or modify installed packages.
    """

    def __init__(self, dpc: Any):
        self._dpc = dpc

    def chunks_to_pil(self, *args: Any, **kwargs: Any) -> Any:
        image = self._dpc.chunks_to_pil(*args, **kwargs)
        palette = getattr(image, "palette", None)
        colors = getattr(palette, "palette", None)
        if colors is not None and not isinstance(colors, (bytes, bytearray, list)):
            palette.palette = list(colors)
        return image


def visible_floor_color(image: Any) -> tuple[int, int, int]:
    """Estimate the color of the DTEF floor portion (columns 12..17)."""
    area = image.convert("RGBA").crop((12 * 24, 0, 18 * 24, 8 * 24))
    red = green = blue = count = 0
    for r, g, b, a in area.getdata():
        if a < 96:
            continue
        red += r
        green += g
        blue += b
        count += 1
    if count == 0:
        return (0, 0, 0)
    return (red // count, green // count, blue // count)


def palette_score(biome: str, rgb: tuple[int, int, int]) -> float:
    red, green, blue = rgb
    if biome == "overgrown":
        return green - 0.65 * red - 0.55 * blue
    if biome == "moonstone":
        return blue - 0.55 * red - 0.35 * green
    if biome == "ember":
        return red - 0.62 * green - 0.48 * blue
    raise ValueError("Unsupported biome " + biome)


def choose_biomes(
    tilesets: list[dict[str, Any]],
    overrides: dict[str, int | None],
) -> dict[str, int]:
    """Heuristic defaults are preview choices, not asserted game biome IDs."""
    available = {item["id"] for item in tilesets}
    selected: dict[str, int] = {}
    used: set[int] = set()
    for biome in BIOMES:
        requested = overrides.get(biome)
        if requested is None:
            continue
        if requested not in available:
            raise ValueError(f"Tileset {requested} for {biome} is not present in this ROM.")
        if requested in used:
            raise ValueError("Each biome must select a different DTEF tileset.")
        selected[biome] = requested
        used.add(requested)
    for biome in BIOMES:
        if biome in selected:
            continue
        candidates = sorted(
            (item for item in tilesets if item["id"] not in used),
            key=lambda item: (-palette_score(biome, tuple(item["floorRgb"])), item["id"]),
        )
        if not candidates:
            raise ValueError("ROM does not contain enough distinct DTEF tilesets.")
        chosen = candidates[0]["id"]
        selected[biome] = chosen
        used.add(chosen)
    return selected


def parse_arguments() -> argparse.Namespace:
    parser = argparse.ArgumentParser(
        description="Extract SkyTemple DTEF terrain from your local .nds into client/public/dungeon/atlas."
    )
    parser.add_argument("--rom", required=True, type=Path,
                        help="Path to your local, legally obtained Explorers of Sky .nds")
    for biome in BIOMES:
        parser.add_argument("--" + biome, type=int, default=None,
                            help="Optional DTEF catalog ID to assign to this biome")
    parser.add_argument("--replace", action="store_true",
                        help="Overwrite previous local atlas images (never deletes other files)")
    return parser.parse_args()


def main() -> int:
    args = parse_arguments()
    rom_path = args.rom.expanduser().resolve()
    if not rom_path.is_file() or rom_path.suffix.lower() != ".nds":
        raise ValueError("Not an existing .nds file: " + str(rom_path))
    if not args.replace and (
        (ATLAS_ROOT / "catalog.json").exists()
        or (ATLAS_ROOT / "tilesets").exists()
        or any((ATLAS_ROOT / biome / "tileset_0.png").exists() for biome in BIOMES)
    ):
        raise FileExistsError(
            "Local dungeon atlas already exists (possibly a previous interrupted import). "
            "Review the files first, then rerun with --replace."
        )

    report("ROM path validated. Loading SkyTemple libraries...")
    try:
        from ndspy.rom import NintendoDSRom
        from skytemple_dtef.explorers_dtef import ExplorersDtef
        from skytemple_files.common.util import get_ppmdu_config_for_rom
        from skytemple_files.common.xml_util import prettify
        from skytemple_files.container.dungeon_bin.handler import DungeonBinHandler
    except ImportError as exc:
        raise RuntimeError(
            "Missing SkyTemple libraries for this Python version. Run: "
            f'"{sys.executable}" -m pip install -r '
            "tools/mystery-dungeon/requirements-dtef.txt"
        ) from exc

    report("Opening the .nds file...")
    rom = NintendoDSRom.fromFile(str(rom_path))
    report("Decoding DUNGEON/dungeon.bin...")
    dungeon_bin = DungeonBinHandler.deserialize(
        rom.getFileByName("DUNGEON/dungeon.bin"), get_ppmdu_config_for_rom(rom)
    )
    report("Preparing DTEF graphics. This can take several minutes...")
    # Prepare every set and validate selection before touching the output tree.
    catalog: list[dict[str, Any]] = []
    exports: list[tuple[Any, Any]] = []
    for file_index, _ in enumerate(dungeon_bin):
        filename = dungeon_bin.get_filename(file_index)
        if not filename.endswith(".dma"):
            continue
        base = filename[:-4]
        dtef = ExplorersDtef(
            dungeon_bin.get(base + ".dma"),
            PaletteSafeDpc(dungeon_bin.get(base + ".dpc")),
            dungeon_bin.get(base + ".dpci"),
            dungeon_bin.get(base + ".dpl"),
            dungeon_bin.get(base + ".dpla"),
        )
        images = dtef.get_tiles()
        if len(images) != 4 or images[0].size != (432, 192):
            raise ValueError(f"Unexpected DTEF tileset for {filename}.")
        names = dtef.get_filenames()
        if len(names) != 4 or any(
            Path(name).name != name or Path(name).suffix.lower() != ".png" for name in names
        ):
            raise ValueError(f"Unexpected DTEF filenames for {filename}.")
        tileset_id = len(catalog)
        exports.append((dtef, images))
        catalog.append({
            "id": tileset_id,
            "sourceName": filename,
            "floorRgb": list(visible_floor_color(images[0])),
            "localPath": f"tilesets/{tileset_id:03d}/tileset_0.png",
        })
        if len(catalog) == 1 or len(catalog) % 5 == 0:
            report(f"Decoded {len(catalog)} DTEF tilesets...")

    if len(catalog) < 3:
        raise ValueError("This ROM did not yield three dungeon tilesets.")
    overrides = {biome: getattr(args, biome) for biome in BIOMES}
    selected = choose_biomes(catalog, overrides)
    report(f"Writing {len(exports)} graphics sets exclusively to {ATLAS_ROOT}...")
    for tileset_id, (dtef, images) in enumerate(exports):
        folder = ATLAS_ROOT / "tilesets" / f"{tileset_id:03d}"
        folder.mkdir(parents=True, exist_ok=True)
        for image, name in zip(images, dtef.get_filenames()):
            image.save(folder / name)
        # The active renderer always looks for this canonical DTEF base filename.
        if "tileset_0.png" not in dtef.get_filenames():
            images[0].save(folder / "tileset_0.png")
        (folder / "tileset.dtef.xml").write_text(prettify(dtef.get_xml()), encoding="utf-8")
        if (tileset_id + 1) % 10 == 0 or tileset_id + 1 == len(exports):
            report(f"Saved {tileset_id + 1}/{len(exports)} DTEF tilesets...")
    report("Installing the three active biome atlases...")
    for biome, tileset_id in selected.items():
        target = ATLAS_ROOT / biome
        target.mkdir(parents=True, exist_ok=True)
        copyfile(
            ATLAS_ROOT / "tilesets" / f"{tileset_id:03d}" / "tileset_0.png",
            target / "tileset_0.png",
        )
    (ATLAS_ROOT / "catalog.json").write_text(json.dumps({
        "format": "SkyTemple-DTEF-local",
        "tileSize": 24,
        "selected": selected,
        "selectedBy": {biome: "manual" if overrides[biome] is not None else
                       "approximate-palette" for biome in BIOMES},
        "tilesets": catalog,
    }, indent=2) + "\n", encoding="utf-8")
    print(f"Extracted {len(catalog)} DTEF terrain sets into {ATLAS_ROOT}")
    for biome, tileset_id in selected.items():
        mode = "manual" if overrides[biome] is not None else "approximate color match"
        print(f"  {biome} <- tileset {tileset_id:03d} ({mode})")
    print("The ROM remains untouched. Atlas PNGs are gitignored.")
    print("To choose exact biomes, rerun with --replace and --overgrown ID --moonstone ID --ember ID.")
    return 0


if __name__ == "__main__":
    try:
        raise SystemExit(main())
    except KeyboardInterrupt:
        raise SystemExit(
            "\nDungeon import interrupted. The ROM was not modified. "
            "If partial files remain under client/public/dungeon/atlas/tilesets/, "
            "review them and rerun with --replace."
        )
    except (FileNotFoundError, FileExistsError, RuntimeError, ValueError, OSError) as error:
        raise SystemExit("Dungeon import failed: " + str(error))
