#!/usr/bin/env python3
"""Install user-exported SkyTemple/SpriteBot sheets for local Mondria dungeon testing.

Usage:
  py -3.13 tools/mystery-dungeon/install_actor_sprites.py --zip <Pokemon.zip> --species 25

Input is a local sprite ZIP exported with SkyTemple from your own NDS ROM.
No extracted Nintendo artwork belongs in commits, releases, or public hosting.
Output is fixed at client/public/dungeon/actors/0000/ (the appropriate species).
"""
from __future__ import annotations

import argparse
import json
import re
import struct
import xml.etree.ElementTree as ET
import zipfile
from pathlib import Path, PurePosixPath

ASSETS_ROOT = Path(__file__).resolve().parents[2] / "client" / "public" / "dungeon" / "actors"
PNG_SIGNATURE = b"\x89PNG\r\n\x1a\n"
ANIM_NAME = re.compile(r"^[A-Za-z][A-Za-z0-9_-]{0,48}$")
MAX_FILE_SIZE = 16 * 1024 * 1024


def png_dimensions(content: bytes) -> tuple[int, int]:
    if len(content) < 24 or content[:8] != PNG_SIGNATURE or content[12:16] != b"IHDR":
        raise ValueError("Not a PNG image")
    return struct.unpack(">II", content[16:24])


def xml_text(element: ET.Element, tag: str) -> str:
    return (element.findtext(tag) or "").strip()


def install(zip_path: Path, species: int) -> int:
    if not 1 <= species <= 2000:
        raise ValueError("Species ID must be between 1 and 2000")
    if not zip_path.is_file():
        raise FileNotFoundError(zip_path)
    destination = ASSETS_ROOT / f"{species:04d}"
    with zipfile.ZipFile(zip_path) as archive:
        files: dict[str, zipfile.ZipInfo] = {}
        for entry in archive.infolist():
            if entry.is_dir():
                continue
            name = PurePosixPath(entry.filename.replace("\\", "/")).name
            if not name:
                continue
            if name.lower() in files:
                raise ValueError(f"Duplicate ZIP filename: {name}")
            files[name.lower()] = entry
        xml_info = files.get("animdata.xml")
        if xml_info is None or xml_info.file_size > MAX_FILE_SIZE:
            raise ValueError("Sprite ZIP must contain AnimData.xml")
        root = ET.fromstring(archive.read(xml_info))
        manifests: dict[str, dict] = {}
        to_copy: dict[str, bytes] = {}
        aliases: list[tuple[str, str]] = []
        for animation in root.findall(".//Anim"):
            name = xml_text(animation, "Name")
            if not ANIM_NAME.fullmatch(name):
                continue
            copied = xml_text(animation, "CopyOf")
            if copied:
                aliases.append((name, copied))
                continue
            width = int(xml_text(animation, "FrameWidth") or "0")
            height = int(xml_text(animation, "FrameHeight") or "0")
            if not 1 <= width <= 256 or not 1 <= height <= 256:
                raise ValueError(f"Invalid frame size for {name}")
            png_name = name + "-Anim.png"
            info = files.get(png_name.lower())
            if info is None or info.file_size > MAX_FILE_SIZE:
                raise ValueError(f"Missing/oversized animation: {png_name}")
            pixels = archive.read(info)
            image_width, image_height = png_dimensions(pixels)
            if not image_width % width == 0 or not image_height % height == 0:
                raise ValueError(f"Misaligned frames in {png_name}")
            frames, directions = image_width // width, image_height // height
            if not 1 <= frames <= 120 or directions not in (1, 8):
                raise ValueError(f"Unexpected directions or frames in {png_name}")
            durations = [int(node.text or "0") for node in animation.findall("./Durations/Duration")]
            if len(durations) != frames or not all(1 <= tick <= 600 for tick in durations):
                raise ValueError(f"Invalid frame durations for {png_name}")
            manifests[name] = {
                "sheet": png_name,
                "frameWidth": width,
                "frameHeight": height,
                "frames": frames,
                "directions": directions,
                "durations": durations,
            }
            to_copy[png_name] = pixels
        for name, copied in aliases:
            if copied in manifests:
                manifests[name] = dict(manifests[copied])
        if not manifests or "Idle" not in manifests:
            raise ValueError("At least the Idle animation is required")
    destination.mkdir(parents=True, exist_ok=True)
    for filename, content in to_copy.items():
        (destination / filename).write_bytes(content)
    (destination / "manifest.json").write_text(json.dumps({
        "schemaVersion": 1,
        "species": species,
        "animations": manifests,
    }, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(f"[mystery-dungeon] Installed {len(manifests)} animations into {destination}")
    print("[mystery-dungeon] Source ZIP untouched; generated graphics remain gitignored.")
    return 0


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--zip", type=Path, required=True, help="Local SkyTemple SpriteBot export ZIP")
    parser.add_argument("--species", type=int, required=True, help="Mondria Pokédex sprite number")
    args = parser.parse_args()
    try:
        return install(args.zip, args.species)
    except (ValueError, FileNotFoundError, zipfile.BadZipFile, ET.ParseError) as error:
        parser.error(str(error))


if __name__ == "__main__":
    raise SystemExit(main())
